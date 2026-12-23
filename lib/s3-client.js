import { createHash, createHmac } from 'node:crypto';

const DEFAULT_TIMEOUT_MS = 120_000;
const ERROR_BODY_LIMIT_BYTES = 16 * 1024;
const SIGNATURE_ALGORITHM = 'AWS4-HMAC-SHA256';
const SIGNATURE_SERVICE = 's3';
const EMPTY_PAYLOAD_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

/** Error thrown when an S3-compatible endpoint rejects a request. */
export class S3RequestError extends Error {
  constructor(message, { status, code, requestId, method, cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'S3RequestError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.method = method;
  }
}

function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

function hmacSha256(key, value) {
  return createHmac('sha256', key).update(value).digest();
}

function deriveSigningKey(secretAccessKey, dateStamp, region, service) {
  const dateKey = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const regionKey = hmacSha256(dateKey, region);
  const serviceKey = hmacSha256(regionKey, service);
  return hmacSha256(serviceKey, 'aws4_request');
}

function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeObjectKey(key) {
  if (typeof key !== 'string' || key.length === 0) {
    throw new TypeError('S3 object key must be a non-empty string');
  }
  const segments = key.split('/');
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    throw new TypeError("S3 object key must not contain '.' or '..' path segments");
  }
  try {
    return segments.map(encodeRfc3986).join('/');
  } catch {
    throw new TypeError('S3 object key contains invalid Unicode characters');
  }
}

function reencodePathSegment(segment) {
  let result = '';
  for (let index = 0; index < segment.length;) {
    const character = segment[index];
    if (character === '%' && /^[0-9a-fA-F]{2}$/.test(segment.slice(index + 1, index + 3))) {
      result += `%${segment.slice(index + 1, index + 3).toUpperCase()}`;
      index += 3;
      continue;
    }
    const codePoint = segment.codePointAt(index);
    const text = String.fromCodePoint(codePoint);
    result += /^[A-Za-z0-9\-._~]$/.test(text) ? text : encodeRfc3986(text);
    index += text.length;
  }
  return result;
}

function normalizeEndpointPath(pathname) {
  const trimmed = pathname.replace(/\/+$/, '');
  if (trimmed === '') return '';
  return trimmed.split('/').map(reencodePathSegment).join('/');
}

function parseEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.trim() === '') {
    throw new TypeError('S3 endpoint must be a non-empty URL string');
  }
  let url;
  try {
    url = new URL(endpoint.trim());
  } catch {
    throw new TypeError('S3 endpoint must be a valid http(s) URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new TypeError('S3 endpoint must use http or https');
  }
  if (url.username !== '' || url.password !== '') {
    throw new TypeError('S3 endpoint must not contain credentials');
  }
  if (url.search !== '' || url.hash !== '') {
    throw new TypeError('S3 endpoint must not include a query string or fragment');
  }
  return url;
}

function requireNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new TypeError(`${name} must be a non-empty string`);
  }
  return value;
}

function validateBucket(bucket) {
  if (typeof bucket !== 'string' || bucket.length === 0) {
    throw new TypeError('S3 bucket must be a non-empty string');
  }
  if (!/^[A-Za-z0-9._-]+$/.test(bucket)) {
    throw new TypeError('S3 bucket contains characters that cannot be used in a request URL');
  }
  return bucket;
}

function normalizeHeaderValue(value, name) {
  if (typeof value !== 'string') {
    throw new TypeError(`S3 ${name} must be a string`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new TypeError(`S3 ${name} contains characters that are not allowed in an HTTP header`);
  }
  return value.trim();
}

function canonicalHeaderValue(value) {
  return String(value).trim().replace(/[ \t]+/g, ' ');
}

function formatAmzDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError('S3 request clock returned an invalid date');
  }
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

async function normalizeRequestBody(body) {
  if (typeof body === 'string') return new TextEncoder().encode(body);
  if (Buffer.isBuffer(body)) return body;
  if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return new Uint8Array(await body.arrayBuffer());
  }
  throw new TypeError('S3 object body must be a string, Buffer, Uint8Array, ArrayBuffer, ArrayBufferView, or Blob');
}

async function cancelResponseBody(response) {
  try {
    await response.body?.cancel();
  } catch {
    // The body may already be consumed, locked, or absent.
  }
}

async function readBoundedText(response, limitBytes) {
  const body = response.body;
  if (body === null || body === undefined) return '';
  if (typeof body.getReader !== 'function') {
    if (typeof response.text !== 'function') return '';
    return (await response.text()).slice(0, limitBytes);
  }
  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  let finished = false;
  try {
    while (total < limitBytes) {
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        break;
      }
      if (!value || value.byteLength === 0) continue;
      const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
      const remaining = limitBytes - total;
      if (bytes.byteLength >= remaining) {
        chunks.push(bytes.subarray(0, remaining));
        total += remaining;
        break;
      }
      chunks.push(bytes);
      total += bytes.byteLength;
    }
  } finally {
    if (!finished) {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancellation failures while handling an error response.
      }
    }
    try {
      reader.releaseLock();
    } catch {
      // Ignore a lock that was already released.
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function decodeXmlEntities(text) {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (match, entity) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    const codePoint = entity.startsWith('#x') ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
    if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) return match;
    try {
      return String.fromCodePoint(codePoint);
    } catch {
      return match;
    }
  });
}

function extractXmlTag(xml, tag) {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(xml);
  return match ? match[1] : undefined;
}

function cleanErrorText(value, maxLength) {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned === '') return undefined;
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength)}...` : cleaned;
}

function parseErrorBody(text) {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (trimmed === '') return {};
  if (trimmed.startsWith('{')) {
    try {
      const data = JSON.parse(trimmed);
      if (data && typeof data === 'object') {
        const error = data.error && typeof data.error === 'object' ? data.error : data;
        const code = cleanErrorText(error.Code ?? error.code, 128);
        const message = cleanErrorText(error.Message ?? error.message, 512);
        const requestId = cleanErrorText(error.RequestId ?? error.requestId ?? error.request_id, 128);
        if (code || message || requestId) return { code, message, requestId };
      }
    } catch {
      // Fall through to the XML parser.
    }
  }
  return {
    code: cleanErrorText(decodeXmlEntities(extractXmlTag(trimmed, 'Code') ?? ''), 128),
    message: cleanErrorText(decodeXmlEntities(extractXmlTag(trimmed, 'Message') ?? ''), 512),
    requestId: cleanErrorText(decodeXmlEntities(extractXmlTag(trimmed, 'RequestId') ?? ''), 128),
  };
}

async function readS3ErrorInfo(response) {
  let info = {};
  try {
    info = parseErrorBody(await readBoundedText(response, ERROR_BODY_LIMIT_BYTES));
  } catch {
    await cancelResponseBody(response);
  }
  const headers = response.headers;
  const header = (name) => (headers && typeof headers.get === 'function' ? headers.get(name) ?? '' : '');
  return {
    code: info.code ?? cleanErrorText(header('x-amz-error-code'), 128),
    message: info.message ?? cleanErrorText(header('x-amz-error-message'), 512),
    requestId: info.requestId ?? cleanErrorText(header('x-amz-request-id'), 128),
  };
}

function isSuccessStatus(status) {
  return status >= 200 && status < 300;
}

async function responseError(response, method) {
  const info = await readS3ErrorInfo(response);
  const statusText = cleanErrorText(response.statusText ?? '', 128);
  let message = `S3 ${method} request failed with HTTP ${response.status}${statusText ? ` ${statusText}` : ''}`;
  if (info.code || info.message) {
    if (info.code) message += `: ${info.code}`;
    if (info.message) message += `${info.code ? ' -' : ':'} ${info.message}`;
  }
  if (info.requestId) message += ` (request id: ${info.requestId})`;
  return new S3RequestError(message, {
    status: response.status,
    code: info.code,
    requestId: info.requestId,
    method,
  });
}

function abortReasonOf(signal) {
  if (signal.reason !== undefined) return signal.reason;
  const error = new Error('The S3 request was aborted');
  error.name = 'AbortError';
  return error;
}

function createRequestSignal(callerSignal, timeoutMs) {
  if (callerSignal !== undefined && callerSignal !== null) {
    if (typeof callerSignal !== 'object' || typeof callerSignal.aborted !== 'boolean' || typeof callerSignal.addEventListener !== 'function') {
      throw new TypeError('S3 request signal must be an AbortSignal');
    }
  }
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!callerSignal) {
    return {
      signal: timeoutSignal,
      callerSignal: undefined,
      isTimedOut: () => timeoutSignal.aborted,
      cleanup() {},
    };
  }
  if (typeof AbortSignal.any === 'function') {
    return {
      signal: AbortSignal.any([callerSignal, timeoutSignal]),
      callerSignal,
      isTimedOut: () => timeoutSignal.aborted && !callerSignal.aborted,
      cleanup() {},
    };
  }
  const controller = new AbortController();
  const abortFromCaller = () => { controller.abort(abortReasonOf(callerSignal)); };
  const abortFromTimeout = () => { controller.abort(abortReasonOf(timeoutSignal)); };
  let listening = false;
  if (callerSignal.aborted) {
    controller.abort(abortReasonOf(callerSignal));
  } else if (timeoutSignal.aborted) {
    controller.abort(abortReasonOf(timeoutSignal));
  } else {
    callerSignal.addEventListener('abort', abortFromCaller, { once: true });
    timeoutSignal.addEventListener('abort', abortFromTimeout, { once: true });
    listening = true;
  }
  return {
    signal: controller.signal,
    callerSignal,
    isTimedOut: () => timeoutSignal.aborted && !callerSignal.aborted,
    cleanup() {
      if (!listening) return;
      callerSignal.removeEventListener('abort', abortFromCaller);
      timeoutSignal.removeEventListener('abort', abortFromTimeout);
    },
  };
}

function timeoutErrorFor(method, timeoutMs) {
  return new S3RequestError(`S3 ${method} request timed out after ${timeoutMs} ms`, {
    code: 'RequestTimeout',
    method,
  });
}

/**
 * Minimal S3-compatible client using AWS Signature Version 4.
 *
 * The client is intentionally limited to the bucket/object operations needed by
 * the share feature. Every non-2xx response becomes an S3RequestError.
 */
export class S3Client {
  #endpointUrl;
  #pathPrefix;
  #region;
  #bucket;
  #accessKeyId;
  #secretAccessKey;
  #sessionToken;
  #forcePathStyle;
  #fetchImpl;
  #now;
  #timeoutMs;

  constructor({
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    sessionToken,
    forcePathStyle = false,
    fetchImpl = (input, init) => fetch(input, init),
    timeoutMs = DEFAULT_TIMEOUT_MS,
    now = () => new Date(),
  } = {}) {
    const endpointUrl = parseEndpoint(endpoint);
    requireNonEmptyString(region, 'S3 region');
    if (/[\s/]/.test(region)) {
      throw new TypeError('S3 region must not contain whitespace or slashes');
    }
    const validBucket = validateBucket(bucket);
    const validAccessKeyId = requireNonEmptyString(accessKeyId, 'S3 accessKeyId');
    if (/[\s,/\u0000-\u001f\u007f]/.test(validAccessKeyId)) {
      throw new TypeError('S3 accessKeyId contains characters that cannot be used in a signed request');
    }
    const validSecretAccessKey = requireNonEmptyString(secretAccessKey, 'S3 secretAccessKey');
    let token;
    if (sessionToken !== undefined && sessionToken !== null) {
      const normalized = normalizeHeaderValue(sessionToken, 'sessionToken');
      if (normalized !== '') token = normalized;
    }
    if (typeof fetchImpl !== 'function') {
      throw new TypeError('S3 fetchImpl must be a function');
    }
    if (typeof now !== 'function') {
      throw new TypeError('S3 now must be a function');
    }
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new TypeError('S3 timeoutMs must be a positive number');
    }

    this.#endpointUrl = endpointUrl;
    this.#pathPrefix = normalizeEndpointPath(endpointUrl.pathname);
    this.#region = region;
    this.#bucket = validBucket;
    this.#accessKeyId = validAccessKeyId;
    this.#secretAccessKey = validSecretAccessKey;
    this.#sessionToken = token;
    this.#forcePathStyle = Boolean(forcePathStyle);
    this.#fetchImpl = fetchImpl;
    this.#now = now;
    this.#timeoutMs = timeoutMs;
    // Fail early if the endpoint and addressing style cannot form a valid URL.
    this.#target(null);
  }

  #target(encodedKey) {
    const endpoint = this.#endpointUrl;
    if (this.#forcePathStyle) {
      const bucketPath = `${this.#pathPrefix}/${encodeRfc3986(this.#bucket)}`;
      const path = encodedKey === null ? bucketPath : `${bucketPath}/${encodedKey}`;
      return { href: `${endpoint.protocol}//${endpoint.host}${path}`, path, host: endpoint.host };
    }
    if (endpoint.hostname.startsWith('[') || endpoint.hostname.includes(':')) {
      throw new TypeError('S3 endpoint cannot be used with virtual-host addressing; set forcePathStyle: true');
    }
    const port = endpoint.port ? `:${endpoint.port}` : '';
    const host = `${this.#bucket.toLowerCase()}.${endpoint.hostname}${port}`;
    const path = encodedKey === null ? (this.#pathPrefix || '/') : `${this.#pathPrefix}/${encodedKey}`;
    return { href: `${endpoint.protocol}//${host}${path}`, path, host };
  }

  async #send(method, { key, body, payloadHash, extraHeaders = {}, signal, handle }) {
    const encodedKey = key === undefined ? null : encodeObjectKey(key);
    const target = this.#target(encodedKey);
    const amzDate = formatAmzDate(this.#now());
    const dateStamp = amzDate.slice(0, 8);
    const headers = {
      host: target.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };
    if (this.#sessionToken !== undefined) headers['x-amz-security-token'] = this.#sessionToken;
    for (const [name, value] of Object.entries(extraHeaders)) headers[name] = value;

    const signedHeaderNames = Object.keys(headers).filter((name) => name !== 'content-length').sort();
    const canonicalHeaders = signedHeaderNames
      .map((name) => `${name}:${canonicalHeaderValue(headers[name])}\n`)
      .join('');
    const signedHeaders = signedHeaderNames.join(';');
    const credentialScope = `${dateStamp}/${this.#region}/${SIGNATURE_SERVICE}/aws4_request`;
    const canonicalRequest = [method, target.path, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const stringToSign = [SIGNATURE_ALGORITHM, amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');
    const signingKey = deriveSigningKey(this.#secretAccessKey, dateStamp, this.#region, SIGNATURE_SERVICE);
    const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
    headers.authorization = `${SIGNATURE_ALGORITHM} Credential=${this.#accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const signalState = createRequestSignal(signal, this.#timeoutMs);
    try {
      if (signalState.callerSignal?.aborted) throw abortReasonOf(signalState.callerSignal);
      const init = { method, headers, signal: signalState.signal, redirect: 'manual' };
      if (body !== undefined) init.body = body;
      let response;
      try {
        response = await this.#fetchImpl(target.href, init);
      } catch (error) {
        if (signalState.isTimedOut()) throw timeoutErrorFor(method, this.#timeoutMs);
        throw error;
      }
      if (!response || typeof response.status !== 'number') {
        throw new TypeError('S3 fetchImpl must resolve to a Response-like object');
      }
      try {
        return await handle(response);
      } catch (error) {
        if (signalState.isTimedOut() && !(error instanceof S3RequestError)) {
          throw timeoutErrorFor(method, this.#timeoutMs);
        }
        throw error;
      }
    } finally {
      signalState.cleanup();
    }
  }

  async putObject(key, body, { contentType = 'application/octet-stream', cacheControl = 'no-store', signal } = {}) {
    const bytes = await normalizeRequestBody(body);
    const payloadHash = sha256Hex(bytes);
    const extraHeaders = { 'content-length': String(bytes.byteLength) };
    if (contentType !== undefined && contentType !== null) {
      const value = normalizeHeaderValue(contentType, 'contentType');
      if (value !== '') extraHeaders['content-type'] = value;
    }
    if (cacheControl !== undefined && cacheControl !== null) {
      const value = normalizeHeaderValue(cacheControl, 'cacheControl');
      if (value !== '') extraHeaders['cache-control'] = value;
    }
    return this.#send('PUT', {
      key,
      body: bytes,
      payloadHash,
      extraHeaders,
      signal,
      handle: async (response) => {
        if (!isSuccessStatus(response.status)) throw await responseError(response, 'PUT');
        const etag = response.headers.get('etag');
        await cancelResponseBody(response);
        const result = { status: response.status };
        if (etag !== null && etag !== undefined) result.etag = etag;
        return result;
      },
    });
  }

  async deleteObject(key, { signal } = {}) {
    return this.#send('DELETE', {
      key,
      payloadHash: EMPTY_PAYLOAD_SHA256,
      signal,
      handle: async (response) => {
        if (response.status === 404) {
          await cancelResponseBody(response);
          return { status: 404 };
        }
        if (!isSuccessStatus(response.status)) throw await responseError(response, 'DELETE');
        await cancelResponseBody(response);
        return { status: response.status };
      },
    });
  }

  async headBucket({ signal } = {}) {
    return this.#send('HEAD', {
      payloadHash: EMPTY_PAYLOAD_SHA256,
      signal,
      handle: async (response) => {
        if (!isSuccessStatus(response.status)) throw await responseError(response, 'HEAD');
        await cancelResponseBody(response);
        return { status: response.status };
      },
    });
  }

  async getObject(key, { signal } = {}) {
    return this.#send('GET', {
      key,
      payloadHash: EMPTY_PAYLOAD_SHA256,
      signal,
      handle: async (response) => {
        if (!isSuccessStatus(response.status)) throw await responseError(response, 'GET');
        return await response.arrayBuffer();
      },
    });
  }

  #derivedPublicBaseUrl() {
    const target = this.#target(null);
    const path = this.#forcePathStyle ? target.path : this.#pathPrefix;
    return `${this.#endpointUrl.protocol}//${target.host}${path}`;
  }

  /** Return the configured public CDN/base URL, or the derived bucket URL. */
  publicBaseUrl(publicBaseUrl = '') {
    const override = publicBaseUrl === undefined || publicBaseUrl === null ? '' : String(publicBaseUrl).trim();
    if (override !== '') {
      const trimmed = override.replace(/\/+$/, '');
      if (trimmed !== '') return trimmed;
    }
    return this.#derivedPublicBaseUrl();
  }

  /** Return a public URL for an object, encoding each key segment per RFC 3986. */
  publicObjectUrl(key, publicBaseUrl = '') {
    const encodedKey = encodeObjectKey(key);
    const base = this.publicBaseUrl(publicBaseUrl);
    return `${base}/${encodedKey}`;
  }
}
