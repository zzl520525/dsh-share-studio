import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash, createHmac } from 'node:crypto';
import { S3Client, S3RequestError } from '../lib/s3-client.js';

const AWS_EXAMPLE_ACCESS_KEY = 'AKIAIOSFODNN7EXAMPLE';
const AWS_EXAMPLE_SECRET_KEY = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';

function independentSha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

function headerMap(headers) {
  if (headers instanceof Headers) {
    return Object.fromEntries(Array.from(headers.entries(), ([name, value]) => [name.toLowerCase(), value]));
  }
  return Object.fromEntries(
    Object.entries(headers ?? {}).map(([name, value]) => [name.toLowerCase(), String(value)]),
  );
}

function bodyToBuffer(body) {
  if (body === undefined || body === null) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (ArrayBuffer.isView(body)) return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (typeof body === 'string') return Buffer.from(body, 'utf8');
  throw new TypeError('Unexpected request body type');
}

function parseAuthorization(authorization) {
  const match = /^AWS4-HMAC-SHA256 Credential=([^,]+), SignedHeaders=([^,]+), Signature=([0-9a-f]{64})$/.exec(
    String(authorization ?? ''),
  );
  assert.ok(match !== null, `unexpected Authorization header: ${String(authorization)}`);
  const credentialParts = match[1].split('/');
  assert.equal(credentialParts.length, 5, 'credential scope has five parts');
  const [accessKeyId, dateStamp, region, service, terminator] = credentialParts;
  assert.equal(service, 's3');
  assert.equal(terminator, 'aws4_request');
  return {
    accessKeyId,
    dateStamp,
    region,
    service,
    terminator,
    signedHeaderNames: match[2].split(';'),
    signature: match[3],
  };
}

function independentSignature({
  method,
  path,
  signedHeaderNames,
  headers,
  payloadHash,
  amzDate,
  region,
  accessKeyId,
  secretAccessKey,
}) {
  const canonicalHeaders = signedHeaderNames
    .map((name) => `${name}:${String(headers[name]).trim().replace(/[ \t]+/g, ' ')}\n`)
    .join('');
  const signedHeaders = signedHeaderNames.join(';');
  const canonicalRequest = `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${independentSha256(canonicalRequest)}`;
  const dateKey = createHmac('sha256', `AWS4${secretAccessKey}`).update(dateStamp).digest();
  const regionKey = createHmac('sha256', dateKey).update(region).digest();
  const serviceKey = createHmac('sha256', regionKey).update('s3').digest();
  const signingKey = createHmac('sha256', serviceKey).update('aws4_request').digest();
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

function verifySignedRequest(record, { accessKeyId, secretAccessKey, region, sessionToken, expectedPayloadHash }) {
  const headers = headerMap(record.headers);
  const actualPayloadHash = independentSha256(record.body);
  assert.equal(headers['x-amz-content-sha256'], actualPayloadHash);
  if (expectedPayloadHash !== undefined) {
    assert.equal(headers['x-amz-content-sha256'], expectedPayloadHash);
  }
  if (sessionToken === undefined) {
    assert.equal(headers['x-amz-security-token'], undefined);
  } else {
    assert.equal(headers['x-amz-security-token'], sessionToken);
  }
  const parsed = parseAuthorization(headers.authorization);
  assert.equal(parsed.accessKeyId, accessKeyId);
  assert.equal(parsed.region, region);
  assert.match(headers['x-amz-date'], /^\d{8}T\d{6}Z$/);
  assert.equal(parsed.dateStamp, headers['x-amz-date'].slice(0, 8));
  for (const name of ['host', 'x-amz-content-sha256', 'x-amz-date']) {
    assert.ok(parsed.signedHeaderNames.includes(name), `SignedHeaders must include ${name}`);
  }
  if (sessionToken !== undefined) {
    assert.ok(parsed.signedHeaderNames.includes('x-amz-security-token'));
  }
  assert.deepEqual(parsed.signedHeaderNames, [...parsed.signedHeaderNames].sort());
  for (const name of parsed.signedHeaderNames) {
    assert.equal(name, name.toLowerCase());
    assert.ok(Object.hasOwn(headers, name), `signed header ${name} must be sent`);
  }
  assert.equal(record.requestTarget.includes('?'), false);
  const expected = independentSignature({
    method: record.method,
    path: record.requestTarget,
    signedHeaderNames: parsed.signedHeaderNames,
    headers,
    payloadHash: actualPayloadHash,
    amzDate: headers['x-amz-date'],
    region,
    accessKeyId,
    secretAccessKey,
  });
  assert.equal(headers.authorization, expected);
  return { parsed, headers };
}

function createRecordingFetch(responder) {
  const requests = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(String(input));
    const record = {
      requestUrl: url.href,
      requestTarget: url.pathname,
      method: init.method,
      headers: init.headers ?? {},
      body: bodyToBuffer(init.body),
      init,
    };
    requests.push(record);
    if (responder) return responder(record, requests.length - 1);
    if (record.method === 'PUT') {
      return new Response(null, { status: 200, headers: { etag: '"etag-mock"' } });
    }
    if (record.method === 'DELETE') return new Response(null, { status: 204 });
    return new Response(null, { status: 200 });
  };
  return { requests, fetchImpl };
}

function errorXml(code, message, requestId) {
  return `<Error><Code>${code}</Code><Message>${message}</Message><RequestId>${requestId}</RequestId></Error>`;
}

async function startFakeS3Server(t, handler) {
  const requests = [];
  const server = http.createServer((request, response) => {
    const chunks = [];
    request.on('data', (chunk) => { chunks.push(chunk); });
    request.on('end', () => {
      const record = {
        requestUrl: request.url,
        requestTarget: request.url,
        method: request.method,
        headers: request.headers,
        body: Buffer.concat(chunks),
      };
      requests.push(record);
      try {
        handler(record, response);
      } catch (error) {
        if (!response.headersSent) response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
        response.end(String(error?.stack ?? error));
      }
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => { server.close(resolve); });
  });
  return { baseUrl: `http://127.0.0.1:${port}`, port, requests };
}

test('publicObjectUrl follows path-style, virtual-host, override, and RFC 3986 rules', () => {
  const pathStyle = new S3Client({
    endpoint: 'https://S3.Example.COM:9443/prefix//',
    region: 'us-east-1',
    bucket: 'my-bucket',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
    forcePathStyle: true,
  });
  assert.equal(pathStyle.publicBaseUrl(), 'https://s3.example.com:9443/prefix/my-bucket');
  assert.equal(pathStyle.publicObjectUrl("folder/a b!c'd(e)f*g~h.txt"), 'https://s3.example.com:9443/prefix/my-bucket/folder/a%20b%21c%27d%28e%29f%2Ag~h.txt');
  assert.equal(pathStyle.publicObjectUrl('中文/文件.txt'), 'https://s3.example.com:9443/prefix/my-bucket/%E4%B8%AD%E6%96%87/%E6%96%87%E4%BB%B6.txt');
  assert.equal(pathStyle.publicBaseUrl(' https://cdn.example.com/assets/// '), 'https://cdn.example.com/assets');
  assert.equal(pathStyle.publicObjectUrl('folder/a b!.txt', 'https://cdn.example.com/assets/'), 'https://cdn.example.com/assets/folder/a%20b%21.txt');
  assert.equal(pathStyle.publicObjectUrl('folder/a b!.txt', ' https://cdn.example.com/assets/// '), 'https://cdn.example.com/assets/folder/a%20b%21.txt');

  const virtualHost = new S3Client({
    endpoint: 'https://s3.example.com/prefix/',
    region: 'eu-west-1',
    bucket: 'my-bucket',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
  });
  assert.equal(virtualHost.publicBaseUrl(), 'https://my-bucket.s3.example.com/prefix');
  assert.equal(virtualHost.publicObjectUrl('a/b.txt'), 'https://my-bucket.s3.example.com/prefix/a/b.txt');
  assert.equal(virtualHost.publicObjectUrl('a/b.txt', ''), 'https://my-bucket.s3.example.com/prefix/a/b.txt');
  assert.equal(virtualHost.publicObjectUrl('a/b.txt', 'https://cdn.example.com'), 'https://cdn.example.com/a/b.txt');

  const bareVirtualHost = new S3Client({
    endpoint: 'http://localhost:9000/',
    region: 'us-east-1',
    bucket: 'assets',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
  });
  assert.equal(bareVirtualHost.publicBaseUrl(), 'http://assets.localhost:9000');
  assert.equal(bareVirtualHost.publicObjectUrl('x y.txt'), 'http://assets.localhost:9000/x%20y.txt');

  const ipEndpoint = new S3Client({
    endpoint: 'http://127.0.0.1:9000/',
    region: 'us-east-1',
    bucket: 'assets',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
  });
  assert.equal(ipEndpoint.publicBaseUrl(), 'http://assets.127.0.0.1:9000');
  assert.equal(ipEndpoint.publicObjectUrl('x y.txt'), 'http://assets.127.0.0.1:9000/x%20y.txt');
});

test('S3Client validates addressing inputs, keys, and options', async () => {
  const base = {
    endpoint: 'https://s3.example.com',
    region: 'us-east-1',
    bucket: 'bucket',
    accessKeyId: 'access',
    secretAccessKey: 'secret',
    forcePathStyle: true,
  };
  assert.throws(() => new S3Client({ ...base, endpoint: 'ftp://s3.example.com' }), /http or https/);
  assert.throws(() => new S3Client({ ...base, endpoint: 'not a url' }), /valid http\(s\) URL/);
  assert.throws(() => new S3Client({ ...base, endpoint: 'https://user:pass@s3.example.com' }), /credentials/);
  assert.throws(() => new S3Client({ ...base, endpoint: 'https://s3.example.com/?x=1' }), /query string or fragment/);
  assert.throws(() => new S3Client({ ...base, bucket: '' }), /bucket/);
  assert.throws(() => new S3Client({ ...base, bucket: 'bad/bucket' }), /bucket/);
  assert.throws(() => new S3Client({ ...base, region: '' }), /region/);
  assert.throws(() => new S3Client({ ...base, accessKeyId: '' }), /accessKeyId/);
  assert.throws(() => new S3Client({ ...base, secretAccessKey: '' }), /secretAccessKey/);
  assert.throws(() => new S3Client({ ...base, fetchImpl: 'fetch' }), /fetchImpl/);
  assert.throws(() => new S3Client({ ...base, timeoutMs: 0 }), /timeoutMs/);
  assert.throws(() => new S3Client({ ...base, sessionToken: 'bad\r\ntoken' }), /sessionToken/);

  const client = new S3Client(base);
  for (const key of ['', 42]) {
    assert.throws(() => client.publicObjectUrl(key), /non-empty/);
  }
  for (const key of ['.', 'a/./b', 'a/../b', '..']) {
    assert.throws(() => client.publicObjectUrl(key), /path segments/);
  }
  await assert.rejects(() => client.putObject('', 'x'), /non-empty string/);
  await assert.rejects(() => client.putObject('key', 42), /object body/);
});

test('requests use the right URLs, methods, headers, and SigV4 signatures in both addressing styles', async () => {
  const fixedDate = new Date('2024-05-06T07:08:09.000Z');
  const accessKeyId = 'test-access-key';
  const secretAccessKey = 'test-secret-key';
  const region = 'us-east-1';
  const bucket = 'my-bucket';

  const recorder = createRecordingFetch((record) => {
    if (record.method === 'PUT') {
      return new Response(null, { status: 200, headers: { etag: '"put-etag"' } });
    }
    if (record.method === 'GET') {
      return new Response('stored-object', { status: 200, headers: { 'content-type': 'text/plain' } });
    }
    if (record.method === 'DELETE') return new Response(null, { status: 204 });
    return new Response(null, { status: 200 });
  });
  const pathClient = new S3Client({
    endpoint: 'http://localhost:9000/s3-prefix/',
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: true,
    fetchImpl: recorder.fetchImpl,
    now: () => fixedDate,
  });

  const put = await pathClient.putObject('dir/a b!c.txt', 'hello', {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'public, max-age=60',
  });
  assert.deepEqual(put, { status: 200, etag: '"put-etag"' });
  assert.equal(recorder.requests.length, 1);
  let request = recorder.requests[0];
  assert.equal(request.requestUrl, 'http://localhost:9000/s3-prefix/my-bucket/dir/a%20b%21c.txt');
  assert.equal(request.method, 'PUT');
  assert.equal(request.body.toString('utf8'), 'hello');
  let headers = headerMap(request.headers);
  assert.equal(headers.host, 'localhost:9000');
  assert.equal(headers['content-type'], 'text/plain; charset=utf-8');
  assert.equal(headers['cache-control'], 'public, max-age=60');
  assert.equal(headers['content-length'], '5');
  assert.equal(headers['x-amz-content-sha256'], independentSha256('hello'));
  let verified = verifySignedRequest(request, {
    accessKeyId,
    secretAccessKey,
    region,
    expectedPayloadHash: independentSha256('hello'),
  });
  assert.equal(verified.headers['x-amz-date'], '20240506T070809Z');
  assert.equal(verified.parsed.dateStamp, '20240506');
  assert.equal(
    verified.parsed.signedHeaderNames.join(';'),
    'cache-control;content-type;host;x-amz-content-sha256;x-amz-date',
  );
  assert.match(
    verified.headers.authorization,
    /^AWS4-HMAC-SHA256 Credential=test-access-key\/20240506\/us-east-1\/s3\/aws4_request, SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
  );

  assert.deepEqual(await pathClient.deleteObject('dir/a b!c.txt'), { status: 204 });
  request = recorder.requests[1];
  assert.equal(request.requestUrl, 'http://localhost:9000/s3-prefix/my-bucket/dir/a%20b%21c.txt');
  assert.equal(request.method, 'DELETE');
  assert.equal(request.init.body, undefined);
  verified = verifySignedRequest(request, { accessKeyId, secretAccessKey, region });
  assert.equal(verified.headers['x-amz-content-sha256'], independentSha256(''));
  assert.equal(verified.parsed.signedHeaderNames.join(';'), 'host;x-amz-content-sha256;x-amz-date');

  assert.deepEqual(await pathClient.headBucket(), { status: 200 });
  request = recorder.requests[2];
  assert.equal(request.requestUrl, 'http://localhost:9000/s3-prefix/my-bucket');
  assert.equal(request.method, 'HEAD');
  verifySignedRequest(request, { accessKeyId, secretAccessKey, region });
  assert.equal(headerMap(request.headers)['x-amz-content-sha256'], independentSha256(''));

  const downloaded = await pathClient.getObject('dir/a b!c.txt');
  assert.equal(Buffer.from(downloaded).toString('utf8'), 'stored-object');
  request = recorder.requests[3];
  assert.equal(request.requestUrl, 'http://localhost:9000/s3-prefix/my-bucket/dir/a%20b%21c.txt');
  assert.equal(request.method, 'GET');
  verifySignedRequest(request, { accessKeyId, secretAccessKey, region });

  const virtualRecorder = createRecordingFetch((record) => {
    if (record.method === 'PUT') {
      return new Response(null, { status: 200, headers: { etag: '"virtual-etag"' } });
    }
    return new Response(null, { status: 200 });
  });
  const sessionToken = 'session-token-xyz';
  const virtualClient = new S3Client({
    endpoint: 'https://s3.example.com:9443/prefix/',
    region: 'eu-west-1',
    bucket,
    accessKeyId,
    secretAccessKey,
    sessionToken,
    fetchImpl: virtualRecorder.fetchImpl,
    now: () => fixedDate,
  });

  const rawBody = Buffer.from([0, 1, 2, 255]);
  const virtualPut = await virtualClient.putObject('dir/a b!c.txt', rawBody, {
    contentType: 'application/octet-stream',
  });
  assert.deepEqual(virtualPut, { status: 200, etag: '"virtual-etag"' });
  request = virtualRecorder.requests[0];
  assert.equal(request.requestUrl, 'https://my-bucket.s3.example.com:9443/prefix/dir/a%20b%21c.txt');
  assert.equal(request.method, 'PUT');
  verified = verifySignedRequest(request, {
    accessKeyId,
    secretAccessKey,
    region: 'eu-west-1',
    sessionToken,
    expectedPayloadHash: independentSha256(rawBody),
  });
  headers = verified.headers;
  assert.equal(headers.host, 'my-bucket.s3.example.com:9443');
  assert.equal(headers['cache-control'], 'no-store');
  assert.equal(headers['content-type'], 'application/octet-stream');
  assert.equal(headers['content-length'], '4');
  assert.equal(headers['x-amz-security-token'], sessionToken);
  assert.ok(verified.parsed.signedHeaderNames.includes('x-amz-security-token'));
  assert.equal(
    verified.parsed.signedHeaderNames.join(';'),
    'cache-control;content-type;host;x-amz-content-sha256;x-amz-date;x-amz-security-token',
  );
  assert.match(
    headers.authorization,
    /^AWS4-HMAC-SHA256 Credential=test-access-key\/20240506\/eu-west-1\/s3\/aws4_request, SignedHeaders=/,
  );

  assert.deepEqual(await virtualClient.headBucket(), { status: 200 });
  request = virtualRecorder.requests[1];
  assert.equal(request.requestUrl, 'https://my-bucket.s3.example.com:9443/prefix');
  assert.equal(request.method, 'HEAD');
  verifySignedRequest(request, { accessKeyId, secretAccessKey, region: 'eu-west-1', sessionToken });

  await virtualClient.deleteObject('dir/a b!c.txt');
  request = virtualRecorder.requests[2];
  assert.equal(request.method, 'DELETE');
  assert.equal(request.requestUrl, 'https://my-bucket.s3.example.com:9443/prefix/dir/a%20b%21c.txt');
  verifySignedRequest(request, { accessKeyId, secretAccessKey, region: 'eu-west-1', sessionToken });
});

test('putObject hashes and sends raw bytes for strings, views, ArrayBuffer, and Blob', async () => {
  const accessKeyId = 'access-key';
  const secretAccessKey = 'secret-key';
  const region = 'us-east-1';
  const recorder = createRecordingFetch(() => new Response(null, { status: 200 }));
  const client = new S3Client({
    endpoint: 'http://localhost:9000',
    region,
    bucket: 'bucket',
    accessKeyId,
    secretAccessKey,
    forcePathStyle: true,
    fetchImpl: recorder.fetchImpl,
    now: () => new Date('2024-05-06T07:08:09.000Z'),
  });
  const backing = new Uint8Array([9, 9, 1, 2, 3, 9]);
  const cases = [
    { name: 'utf8 string', body: 'héllo', expected: Buffer.from('héllo', 'utf8') },
    { name: 'Uint8Array', body: new Uint8Array([0, 255, 1, 2]), expected: Buffer.from([0, 255, 1, 2]) },
    { name: 'subarray view', body: backing.subarray(2, 5), expected: Buffer.from([1, 2, 3]) },
    { name: 'ArrayBuffer', body: Uint8Array.from([4, 5, 6]).buffer, expected: Buffer.from([4, 5, 6]) },
    { name: 'Blob', body: new Blob(['blob ', 'body']), expected: Buffer.from('blob body', 'utf8') },
  ];
  for (const [index, testCase] of cases.entries()) {
    const result = await client.putObject('objects/item.bin', testCase.body, {
      contentType: 'application/octet-stream',
      cacheControl: 'no-store',
    });
    assert.deepEqual(result, { status: 200 }, testCase.name);
    const request = recorder.requests[index];
    assert.ok(request.body.equals(testCase.expected), `${testCase.name} body bytes`);
    const headers = headerMap(request.headers);
    assert.equal(headers['content-length'], String(testCase.expected.byteLength), `${testCase.name} content-length`);
    assert.equal(
      headers['x-amz-content-sha256'],
      independentSha256(testCase.expected),
      `${testCase.name} payload hash`,
    );
    verifySignedRequest(request, { accessKeyId, secretAccessKey, region });
  }
  assert.equal(recorder.requests.length, cases.length);
});

test('SigV4 signature matches a fixed independent expectation for the AWS example credentials', async () => {
  const recorder = createRecordingFetch(() => new Response(null, { status: 200, headers: { etag: '"etag"' } }));
  const client = new S3Client({
    endpoint: 'https://s3.amazonaws.com',
    region: 'us-east-1',
    bucket: 'examplebucket',
    accessKeyId: AWS_EXAMPLE_ACCESS_KEY,
    secretAccessKey: AWS_EXAMPLE_SECRET_KEY,
    fetchImpl: recorder.fetchImpl,
    now: () => new Date('2013-05-24T00:00:00.000Z'),
  });
  const result = await client.putObject('test.txt', 'Welcome to Amazon S3.');
  assert.deepEqual(result, { status: 200, etag: '"etag"' });

  const request = recorder.requests[0];
  assert.equal(request.requestUrl, 'https://examplebucket.s3.amazonaws.com/test.txt');
  assert.equal(request.method, 'PUT');
  const headers = headerMap(request.headers);
  assert.equal(headers['x-amz-date'], '20130524T000000Z');
  assert.equal(
    headers['x-amz-content-sha256'],
    '44ce7dd67c959e0d3524ffac1771dfbba87d2b6b4b4e99e42034a8b803f8b072',
  );
  assert.equal(headers['content-length'], '21');
  assert.equal(
    headers.authorization,
    'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date, Signature=30f4bb8341263a142b1f578adfb4a28fc7f983e164096d014b40898bbf767d92',
  );
  verifySignedRequest(request, {
    accessKeyId: AWS_EXAMPLE_ACCESS_KEY,
    secretAccessKey: AWS_EXAMPLE_SECRET_KEY,
    region: 'us-east-1',
    expectedPayloadHash: headers['x-amz-content-sha256'],
  });
});

test('SigV4 signature matches the AWS documented path-style GET Object vector', async () => {
  const recorder = createRecordingFetch(() => new Response(new Uint8Array([65, 66, 67]), { status: 200 }));
  const client = new S3Client({
    endpoint: 'https://s3.amazonaws.com',
    region: 'us-east-1',
    bucket: 'examplebucket',
    accessKeyId: AWS_EXAMPLE_ACCESS_KEY,
    secretAccessKey: AWS_EXAMPLE_SECRET_KEY,
    forcePathStyle: true,
    fetchImpl: recorder.fetchImpl,
    now: () => new Date('2013-05-24T00:00:00.000Z'),
  });
  const data = await client.getObject('test.txt');
  assert.equal(Buffer.from(data).toString('utf8'), 'ABC');

  const request = recorder.requests[0];
  assert.equal(request.requestUrl, 'https://s3.amazonaws.com/examplebucket/test.txt');
  assert.equal(request.method, 'GET');
  const headers = headerMap(request.headers);
  assert.equal(headers['x-amz-date'], '20130524T000000Z');
  assert.equal(
    headers['x-amz-content-sha256'],
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  );
  assert.equal(
    headers.authorization,
    'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=0fcb291c4b47980ad34dd9a29532ceae67b48e45de3d6054873b430740567ec2',
  );
  verifySignedRequest(request, {
    accessKeyId: AWS_EXAMPLE_ACCESS_KEY,
    secretAccessKey: AWS_EXAMPLE_SECRET_KEY,
    region: 'us-east-1',
  });
});

test('local fake S3 server accepts signed requests and maps errors', async (t) => {
  const objectPrefix = '/s3/test-bucket';
  const objects = new Map();
  const accessKeyId = 'LOCALACCESSKEY';
  const secretAccessKey = 'local-secret-key/with+chars';
  const region = 'us-west-2';
  const sessionToken = 'local-session-token';

  const { baseUrl, requests } = await startFakeS3Server(t, (record, response) => {
    let validSignature = true;
    try {
      verifySignedRequest(record, { accessKeyId, secretAccessKey, region, sessionToken });
    } catch {
      validSignature = false;
    }
    if (!validSignature) {
      const errorHeaders = { 'content-type': 'application/xml' };
      if (record.method === 'HEAD') {
        errorHeaders['x-amz-error-code'] = 'SignatureDoesNotMatch';
        errorHeaders['x-amz-error-message'] = 'The request signature we calculated does not match the signature you provided.';
        errorHeaders['x-amz-request-id'] = 'req-signature';
      }
      response.writeHead(403, errorHeaders);
      response.end(record.method === 'HEAD' ? '' : errorXml(
        'SignatureDoesNotMatch',
        'The request signature we calculated does not match the signature you provided.',
        'req-signature',
      ));
      return;
    }

    const headers = headerMap(record.headers);
    if (record.method === 'HEAD') {
      response.writeHead(record.requestTarget === objectPrefix ? 200 : 404);
      response.end();
      return;
    }
    if (record.method === 'PUT') {
      if (record.requestTarget === `${objectPrefix}/forbidden.txt`) {
        response.writeHead(403, { 'content-type': 'application/xml' });
        response.end(errorXml('AccessDenied', 'Access Denied', 'req-forbidden'));
        return;
      }
      objects.set(record.requestTarget, {
        body: record.body,
        contentType: headers['content-type'],
        cacheControl: headers['cache-control'],
      });
      response.writeHead(200, { etag: '"etag-1"' });
      response.end();
      return;
    }

    const stored = objects.get(record.requestTarget);
    if (record.method === 'GET') {
      if (!stored) {
        response.writeHead(404, { 'content-type': 'application/xml' });
        response.end(errorXml('NoSuchKey', 'The specified key does not exist.', 'req-get-missing'));
        return;
      }
      response.writeHead(200, { 'content-type': stored.contentType ?? 'application/octet-stream' });
      response.end(stored.body);
      return;
    }
    if (record.method === 'DELETE') {
      if (!stored) {
        response.writeHead(404, { 'content-type': 'application/xml' });
        response.end(errorXml('NoSuchKey', 'The specified key does not exist.', 'req-delete-missing'));
        return;
      }
      objects.delete(record.requestTarget);
      response.writeHead(204);
      response.end();
      return;
    }
    response.writeHead(405);
    response.end();
  });

  const client = new S3Client({
    endpoint: `${baseUrl}/s3/`,
    region,
    bucket: 'test-bucket',
    accessKeyId,
    secretAccessKey,
    sessionToken,
    forcePathStyle: true,
  });

  assert.deepEqual(await client.headBucket(), { status: 200 });
  assert.deepEqual(await client.putObject('folder/hello world.txt', 'hello s3', {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'public, max-age=60',
  }), { status: 200, etag: '"etag-1"' });
  assert.deepEqual(objects.get(`${objectPrefix}/folder/hello%20world.txt`), {
    body: Buffer.from('hello s3', 'utf8'),
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'public, max-age=60',
  });
  const downloaded = await client.getObject('folder/hello world.txt');
  assert.ok(downloaded instanceof ArrayBuffer);
  assert.equal(Buffer.from(downloaded).toString('utf8'), 'hello s3');
  assert.deepEqual(await client.deleteObject('folder/hello world.txt'), { status: 204 });
  assert.deepEqual(await client.deleteObject('folder/hello world.txt'), { status: 404 });

  await assert.rejects(() => client.getObject('missing.txt'), (error) => {
    assert.ok(error instanceof S3RequestError);
    assert.equal(error.status, 404);
    assert.equal(error.code, 'NoSuchKey');
    assert.equal(error.requestId, 'req-get-missing');
    assert.match(error.message, /HTTP 404/);
    assert.match(error.message, /NoSuchKey/);
    assert.match(error.message, /The specified key does not exist\./);
    return true;
  });

  await assert.rejects(() => client.putObject('forbidden.txt', 'nope'), (error) => {
    assert.ok(error instanceof S3RequestError);
    assert.equal(error.status, 403);
    assert.equal(error.code, 'AccessDenied');
    assert.equal(error.requestId, 'req-forbidden');
    assert.match(error.message, /HTTP 403/);
    assert.match(error.message, /AccessDenied - Access Denied/);
    assert.match(error.message, /req-forbidden/);
    assert.equal(error.message.includes(secretAccessKey), false);
    assert.equal(error.message.includes(sessionToken), false);
    return true;
  });

  const wrongClient = new S3Client({
    endpoint: `${baseUrl}/s3/`,
    region,
    bucket: 'test-bucket',
    accessKeyId,
    secretAccessKey: 'wrong-secret-key',
    sessionToken,
    forcePathStyle: true,
  });
  await assert.rejects(() => wrongClient.headBucket(), (error) => {
    assert.ok(error instanceof S3RequestError);
    assert.equal(error.status, 403);
    assert.match(error.message, /HTTP 403/);
    assert.equal(error.code, 'SignatureDoesNotMatch');
    assert.equal(error.requestId, 'req-signature');
    assert.match(error.message, /SignatureDoesNotMatch/);
    assert.equal(error.message.includes(secretAccessKey), false);
    assert.equal(error.message.includes(sessionToken), false);
    assert.equal(error.message.includes('wrong-secret-key'), false);
    return true;
  });

  assert.deepEqual(requests.map((request) => `${request.method} ${request.requestTarget}`), [
    'HEAD /s3/test-bucket',
    'PUT /s3/test-bucket/folder/hello%20world.txt',
    'GET /s3/test-bucket/folder/hello%20world.txt',
    'DELETE /s3/test-bucket/folder/hello%20world.txt',
    'DELETE /s3/test-bucket/folder/hello%20world.txt',
    'GET /s3/test-bucket/missing.txt',
    'PUT /s3/test-bucket/forbidden.txt',
    'HEAD /s3/test-bucket',
  ]);
  const putHeaders = headerMap(requests[1].headers);
  assert.equal(putHeaders['content-length'], '8');
  assert.equal(putHeaders['content-type'], 'text/plain; charset=utf-8');
  assert.equal(putHeaders['cache-control'], 'public, max-age=60');
  assert.equal(putHeaders['x-amz-security-token'], sessionToken);
  assert.equal(
    parseAuthorization(putHeaders.authorization).signedHeaderNames.join(';'),
    'cache-control;content-type;host;x-amz-content-sha256;x-amz-date;x-amz-security-token',
  );
  assert.equal(headerMap(requests[2].headers)['x-amz-content-sha256'], independentSha256(''));
  assert.equal(headerMap(requests[3].headers)['x-amz-content-sha256'], independentSha256(''));
});

test('requests honor caller aborts and the built-in timeout', async () => {
  const base = {
    endpoint: 'http://127.0.0.1:9',
    region: 'us-east-1',
    bucket: 'bucket',
    accessKeyId: 'access',
    secretAccessKey: 'secret',
    forcePathStyle: true,
    now: () => new Date('2024-05-06T07:08:09.000Z'),
  };
  const hangingFetch = (onStart) => (input, init) => new Promise((resolve, reject) => {
    // Keep the test event loop alive while the fake request hangs; real fetch
    // calls hold a socket, but this promise alone does not.
    const guard = setTimeout(() => reject(new Error('hanging fetch guard expired')), 1000);
    const abort = () => {
      clearTimeout(guard);
      reject(init.signal.reason ?? new Error('aborted'));
    };
    if (init.signal.aborted) {
      abort();
      return;
    }
    init.signal.addEventListener('abort', abort, { once: true });
    onStart?.();
  });

  const timedClient = new S3Client({ ...base, fetchImpl: hangingFetch(), timeoutMs: 20 });
  await assert.rejects(() => timedClient.headBucket(), (error) => {
    assert.ok(error instanceof S3RequestError);
    assert.equal(error.code, 'RequestTimeout');
    assert.equal(error.method, 'HEAD');
    assert.match(error.message, /timed out after 20 ms/);
    return true;
  });

  let markStarted;
  const started = new Promise((resolve) => { markStarted = resolve; });
  const controller = new AbortController();
  const abortClient = new S3Client({ ...base, fetchImpl: hangingFetch(markStarted) });
  const pending = abortClient.deleteObject('some-key', { signal: controller.signal });
  await started;
  controller.abort(new Error('caller cancelled'));
  await assert.rejects(pending, (error) => error.message === 'caller cancelled');

  const preAborted = new AbortController();
  preAborted.abort(new Error('already aborted'));
  let fetchCalled = false;
  const preAbortedClient = new S3Client({
    ...base,
    fetchImpl: async () => {
      fetchCalled = true;
      return new Response(null, { status: 200 });
    },
  });
  await assert.rejects(
    () => preAbortedClient.headBucket({ signal: preAborted.signal }),
    (error) => error.message === 'already aborted',
  );
  assert.equal(fetchCalled, false);
});
