import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { HostedPublisher } from '../lib/hosted-publisher.js';
import { decryptBytes } from '../lib/oss-publisher.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function makeShare(overrides = {}) {
  const now = Date.now();
  return {
    id: 'local-share-1',
    title: 'Hosted test',
    createdAt: new Date(now - 1000).toISOString(),
    updatedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 3 * DAY_MS).toISOString(),
    locale: 'zh-CN',
    messages: [
      { id: 'm1', role: 'assistant', time: 1, text: 'Hello **hosted**' },
    ],
    files: [
      { id: 'img_1', name: 'shot.png', kind: 'image', mime: 'image/png', bytes: 11, storedName: 'shot.png' },
      { id: 'note_1', name: 'note.md', kind: 'text', mime: 'text/markdown', ext: 'md', bytes: 16, storedName: 'note.md' },
      {
        id: 'doc_1', name: 'report.docx', kind: 'office', mime: 'application/octet-stream', bytes: 9,
        storedName: 'report.docx', preview: { storedName: 'report.pdf' },
      },
    ],
    ...overrides,
  };
}

const FILE_BYTES = {
  'shot.png': Buffer.from('image-bytes'),
  'note.md': Buffer.from('# Hosted notes\n'),
  'report.docx': Buffer.from('doc-bytes'),
  'report.pdf': Buffer.from('preview-bytes'),
};

function makeStore() {
  return {
    async readStoredFile(shareId, storedName) {
      assert.equal(shareId, 'local-share-1');
      const value = FILE_BYTES[storedName];
      if (value === undefined) throw new Error(`missing fixture file ${storedName}`);
      return value;
    },
  };
}

const TEST_INSTANCE_ID = '11111111-1111-4111-8111-111111111111';

function makeSettings(apiKey = 'tms_test_key', instanceId = TEST_INSTANCE_ID) {
  return { get: () => ({ instanceId }), frpSecrets: async () => ({ apiKey }) };
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function makeHostedFetch({ remoteId = 'shr_remote1', failFinalize = false, failCreateStatus = null, expireAt = null } = {}) {
  const calls = [];
  const effectiveExpiry = expireAt ?? Date.now() + 5 * DAY_MS;
  let finalized = false;
  const shareInfo = (status) => ({
    id: remoteId,
    status,
    expiresAtMs: effectiveExpiry,
    publicUrl: `https://hosted.example/s/${remoteId}/`,
    sizeBytes: 0,
    createdAtMs: Date.now(),
    finalizedAtMs: status === 'active' ? Date.now() : null,
  });
  const fetchImpl = async (url, init) => {
    const parsed = new URL(url);
    calls.push({ method: init.method, path: parsed.pathname, headers: init.headers, body: init.body });
    const path = parsed.pathname;
    if (init.method === 'POST' && path === '/api/v1/shares') {
      if (failCreateStatus === 401) {
        return jsonResponse(401, { ok: false, error: { code: 'invalid_api_key', message: 'API Key 无效' } });
      }
      if (failCreateStatus === 403) {
        return jsonResponse(403, {
          ok: false,
          error: { code: 'device_limit_exceeded', message: '此 APIKEY 最多允许 3 台设备同时使用。' },
        });
      }
      return jsonResponse(201, { ok: true, share: shareInfo('uploading') });
    }
    if (init.method === 'PUT' && path === `/api/v1/shares/${remoteId}/manifest`) {
      return jsonResponse(200, { ok: true, object: 'manifest.bin', sizeBytes: 1, share: shareInfo('uploading') });
    }
    if (init.method === 'PUT' && path.startsWith(`/api/v1/shares/${remoteId}/files/`)) {
      return jsonResponse(200, { ok: true, object: path, sizeBytes: 1, share: shareInfo('uploading') });
    }
    if (init.method === 'POST' && path === `/api/v1/shares/${remoteId}/finalize`) {
      if (failFinalize) {
        return jsonResponse(403, { ok: false, error: { code: 'storage_quota_exceeded', message: 'The API key has reached its storage limit' } });
      }
      finalized = true;
      return jsonResponse(200, { ok: true, share: shareInfo('active') });
    }
    if (init.method === 'PATCH' && path === `/api/v1/shares/${remoteId}`) {
      return jsonResponse(200, { ok: true, share: shareInfo('active') });
    }
    if (init.method === 'DELETE' && path === `/api/v1/shares/${remoteId}`) {
      return jsonResponse(200, { ok: true, deleted: true });
    }
    return jsonResponse(404, { ok: false, error: { code: 'not_found', message: 'not found' } });
  };
  return { fetchImpl, calls, effectiveExpiry, wasFinalized: () => finalized };
}

test('hosted publishing encrypts a complete manifest and file blobs, then finalizes', async () => {
  const service = makeHostedFetch();
  const publisher = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  const share = makeShare();
  const result = await publisher.publishShare(share);
  assert.equal(result.provider.type, 'hosted');
  assert.equal(result.provider.shareId, 'shr_remote1');
  assert.equal(service.wasFinalized(), true);
  assert.equal(result.expiresAt, new Date(service.effectiveExpiry).toISOString());
  assert.match(result.publicUrl, /^https:\/\/hosted\.example\/s\/shr_remote1\/#k=/);
  assert.equal(result.publicUrl.endsWith(`#k=${result.provider.key}`), true);

  const createCall = service.calls.find((call) => call.path === '/api/v1/shares');
  assert.equal(createCall.method, 'POST');
  assert.equal(createCall.headers.authorization, 'Bearer tms_test_key');
  assert.equal(createCall.headers['x-device-id'], TEST_INSTANCE_ID);
  assert.equal(createCall.headers['x-device-name'], encodeURIComponent(os.hostname()));
  assert.equal(
    createCall.headers['x-device-platform'],
    { win32: 'windows', darwin: 'macos' }[process.platform] ?? 'linux',
  );
  for (const call of service.calls) {
    assert.equal(call.headers['x-device-id'], TEST_INSTANCE_ID, `${call.method} ${call.path} must identify the device`);
  }
  assert.equal(JSON.parse(createCall.body).expiresAt, share.expiresAt);

  const fileCalls = service.calls.filter((call) => call.method === 'PUT' && call.path.includes('/files/'));
  assert.deepEqual(
    fileCalls.map((call) => decodeURIComponent(call.path.split('/').pop())).sort(),
    ['doc_1.bin', 'doc_1.preview.pdf.bin', 'img_1.bin', 'note_1.bin'],
  );
  for (const call of fileCalls) {
    assert.match(call.headers['content-type'], /application\/octet-stream/);
  }
  const manifestCall = service.calls.find((call) => call.method === 'PUT' && call.path.endsWith('/manifest'));
  const manifest = JSON.parse(decryptBytes(result.provider.key, manifestCall.body).toString('utf8'));
  assert.equal(manifest.format, 1);
  assert.equal(manifest.title, 'Hosted test');
  assert.equal(manifest.expiresAt, result.expiresAt);
  assert.equal(manifest.messages[0].html, '<p>Hello <strong>hosted</strong></p>');
  assert.equal(manifest.files.find((file) => file.id === 'note_1').previewHtml, '<h2>Hosted notes</h2>');
  const uploadedImage = fileCalls.find((call) => call.path.endsWith('/img_1.bin'));
  assert.deepEqual(decryptBytes(result.provider.key, uploadedImage.body), FILE_BYTES['shot.png']);

  const finalizedCall = service.calls.find((call) => call.method === 'POST' && call.path.endsWith('/finalize'));
  assert.equal(finalizedCall.headers.authorization, 'Bearer tms_test_key');
});

test('hosted publishing maps quota failures and cleans up the remote share', async () => {
  const service = makeHostedFetch({ failFinalize: true });
  const publisher = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  await assert.rejects(
    () => publisher.publishShare(makeShare()),
    (error) => error.code === 'hosted_quota_exceeded',
  );
  const deleteCall = service.calls.find((call) => call.method === 'DELETE' && call.path === '/api/v1/shares/shr_remote1');
  assert.ok(deleteCall, 'remote share should be deleted after a failed finalize');
});

test('hosted publisher reports invalid keys and missing credentials clearly', async () => {
  const service = makeHostedFetch({ failCreateStatus: 401 });
  const missing = new HostedPublisher({
    settings: makeSettings(''),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  await assert.rejects(
    () => missing.publishShare(makeShare()),
    (error) => error.code === 'hosted_credentials_missing',
  );
  const invalid = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  await assert.rejects(
    () => invalid.publishShare(makeShare()),
    (error) => error.code === 'hosted_credentials_invalid',
  );

  const limited = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: makeHostedFetch({ failCreateStatus: 403 }).fetchImpl,
  });
  await assert.rejects(
    () => limited.publishShare(makeShare()),
    (error) => error.code === 'hosted_device_limit_exceeded'
      && error.status === 403
      && error.message.includes('最多允许 3 台设备'),
  );
});

test('hosted publisher keeps a stable valid device id when settings has no instanceId', async () => {
  const service = makeHostedFetch();
  const publisher = new HostedPublisher({
    settings: { frpSecrets: async () => ({ apiKey: 'tms_test_key' }) },
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  await publisher.publishShare(makeShare());
  const ids = new Set(service.calls.map((call) => call.headers['x-device-id']));
  assert.equal(ids.size, 1);
  const [deviceId] = ids;
  assert.match(deviceId, /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/);
});

test('hosted updates patch the service expiry and re-upload the encrypted manifest', async () => {
  const service = makeHostedFetch();
  const publisher = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  const published = await publisher.publishShare(makeShare());
  const candidate = makeShare({
    title: 'Updated hosted title',
    expiresAt: new Date(Date.now() + 8 * DAY_MS).toISOString(),
    provider: published.provider,
    publicUrl: published.publicUrl,
  });
  service.calls.length = 0;
  const updated = await publisher.updateShare(candidate);
  assert.equal(updated.expiresAt, new Date(service.effectiveExpiry).toISOString());
  const patch = service.calls.find((call) => call.method === 'PATCH');
  assert.ok(patch);
  assert.equal(JSON.parse(patch.body).expiresAt, candidate.expiresAt);
  const manifestCall = service.calls.find((call) => call.method === 'PUT' && call.path.endsWith('/manifest'));
  const manifest = JSON.parse(decryptBytes(published.provider.key, manifestCall.body).toString('utf8'));
  assert.equal(manifest.title, 'Updated hosted title');
  assert.equal(manifest.expiresAt, updated.expiresAt);
});

test('hosted deletion ignores an already-missing remote share', async () => {
  const service = makeHostedFetch();
  const publisher = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: service.fetchImpl,
  });
  const share = makeShare({
    provider: { type: 'hosted', shareId: 'shr_remote1', key: 'k', baseUrl: 'https://hosted.example' },
  });
  await publisher.deleteShare(share);
  assert.ok(service.calls.some((call) => call.method === 'DELETE'));
  const missingService = {
    fetchImpl: async () => jsonResponse(404, { ok: false, error: { code: 'share_not_found', message: 'gone' } }),
  };
  const missing = new HostedPublisher({
    settings: makeSettings(),
    store: makeStore(),
    logger: { warn() {} },
    baseUrl: 'https://hosted.example',
    fetchImpl: missingService.fetchImpl,
  });
  await missing.deleteShare(share);
});
