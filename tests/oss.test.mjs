import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ShareSettings } from '../lib/settings.js';
import { ShareStore } from '../lib/share-store.js';
import { OSS_VIEWER_VERSION, OssPublisher, decryptBytes } from '../lib/oss-publisher.js';
import { renderOssViewerPage } from '../lib/oss-viewer.js';
import { prepareShareFixture } from './fixtures.mjs';

class FakeCredentials {
  constructor() { this.records = new Map(); }
  async readRecord(key) { return this.records.get(key); }
  async modifyRecord(key, mutate) {
    const current = this.records.get(key);
    const next = await mutate(current);
    if (next === undefined) return current;
    this.records.set(key, next);
    return next;
  }
}

class FakeS3Client {
  constructor(options, failOnKey, objects = new Map()) {
    this.options = options;
    this.failOnKey = failOnKey;
    this.objects = objects;
  }
  async putObject(key, body, options = {}) {
    if (this.failOnKey === key) throw new Error('simulated upload failure');
    this.objects.set(key, {
      body: Buffer.from(body),
      contentType: options.contentType,
      cacheControl: options.cacheControl,
    });
    return { status: 200, etag: 'fake' };
  }
  async deleteObject(key) {
    return { status: this.objects.delete(key) ? 204 : 404 };
  }
  publicObjectUrl(key, publicBaseUrl) {
    return `${String(publicBaseUrl).replace(/\/+$/, '')}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }
}

async function makePublisher(t, { failOnKey } = {}) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-oss-test-'));
  t.after(async () => { await fs.rm(dataDir, { recursive: true, force: true }); });
  const logger = { warn() {}, info() {} };
  const credentials = new FakeCredentials();
  const settings = new ShareSettings({ dataDir, credentials, logger });
  await settings.init();
  await settings.save({
    mode: 'oss',
    oss: {
      endpoint: 'https://s3.example.com',
      region: 'us-east-1',
      bucket: 'shares-bucket',
      prefix: 'conversation-share',
      publicBaseUrl: 'https://cdn.example.com',
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'oss-secret-value',
    },
  });
  const store = new ShareStore({ dataDir, logger });
  await store.init();
  const createdClients = [];
  const objectStore = new Map();
  const publisher = new OssPublisher({
    settings,
    store,
    logger,
    s3ClientFactory: (options) => {
      const client = new FakeS3Client(options, failOnKey, objectStore);
      createdClients.push(client);
      return client;
    },
  });
  return { dataDir, settings, store, publisher, createdClients, credentials };
}

async function createShare(store) {
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from('fake-image-payload')]);
  return store.create({
    title: 'Encrypted OSS share',
    expiresAt: null,
    locale: 'en',
    sessionId: 'session-test',
    sessionTitle: 'Test session',
    messages: [
      {
        id: 'u1', role: 'user', time: 1,
        text: 'Hello **world** <script>alert(1)</script>',
        attachments: [],
      },
    ],
    files: [
      {
        id: 'image1', name: 'shot.png', kind: 'image', mime: 'image/png', ext: 'png',
        bytes: png.length, data: png, source: 'attachment',
      },
      {
        id: 'notes1', name: 'notes.md', kind: 'text', mime: 'text/markdown; charset=utf-8', ext: 'md',
        bytes: 17, data: Buffer.from('# Notes\n\nhello'), source: 'workspace',
      },
    ],
    mode: 'oss',
  });
}

test('OSS publishing encrypts the manifest and files, embeds no credentials, and rotates no key on refresh', async (t) => {
  const { store, publisher, createdClients, settings } = await makePublisher(t);
  const share = await createShare(store);
  const { publicUrl, provider } = await publisher.publishShare(share);
  assert.match(publicUrl, /^https:\/\/cdn\.example\.com\/conversation-share\/[^/]+\/index\.html#k=[A-Za-z0-9_-]{43}$/);
  const key = new URL(publicUrl).hash.slice(3);
  assert.equal(key, provider.key);
  assert.equal(provider.type, 'oss');
  assert.deepEqual(provider.objects.map((keyName) => keyName.split('/').slice(-1)[0]).sort(), ['image1.bin', 'index.html', 'manifest.bin', 'notes1.bin']);
  const client = createdClients[0];
  assert.equal(client.options.endpoint, 'https://s3.example.com');
  assert.equal(client.options.bucket, 'shares-bucket');
  assert.equal(client.options.region, 'us-east-1');
  assert.equal(client.options.accessKeyId, 'AKIAEXAMPLE');
  assert.equal(client.options.secretAccessKey, 'oss-secret-value');
  assert.equal(client.options.forcePathStyle, false);

  const prefix = provider.objectPrefix;
  const index = client.objects.get(`${prefix}/index.html`);
  assert.match(index.body.toString('utf8'), /^<!doctype html>/);
  assert.match(index.contentType, /^text\/html/);
  assert.equal(index.cacheControl, 'no-store');
  assert.match(index.body.toString('utf8'), /script-src 'sha256-/);
  assert.doesNotMatch(index.body.toString('utf8'), new RegExp(key));
  assert.doesNotMatch(index.body.toString('utf8'), /oss-secret-value|AKIAEXAMPLE|s3\.example\.com|shares-bucket/);

  const manifestBlob = client.objects.get(`${prefix}/manifest.bin`);
  assert.equal(manifestBlob.contentType, 'application/octet-stream');
  assert.equal(manifestBlob.cacheControl, 'no-store');
  const manifest = JSON.parse(decryptBytes(key, manifestBlob.body).toString('utf8'));
  assert.equal(manifest.format, 1);
  assert.equal(manifest.title, 'Encrypted OSS share');
  assert.equal(manifest.files.length, 2);
  assert.match(manifest.messages[0].html, /<strong>world<\/strong>/);
  assert.match(manifest.messages[0].html, /&lt;script&gt;/);
  assert.match(manifest.files.find((file) => file.id === 'notes1').previewHtml, /<h2>Notes<\/h2>/);
  assert.equal(JSON.stringify(manifest).includes('oss-secret-value'), false);
  assert.equal(JSON.stringify(manifest).includes('s3.example.com'), false);

  const encryptedImage = client.objects.get(`${prefix}/files/image1.bin`);
  assert.notDeepEqual([...encryptedImage.body.subarray(0, 8)], [...Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])]);
  const original = await store.readStoredFile(share.id, share.files.find((file) => file.id === 'image1').storedName);
  assert.deepEqual(decryptBytes(key, encryptedImage.body), original);

  const before = client.objects.get(`${prefix}/manifest.bin`).body;
  const candidate = { ...share, title: 'Updated title', expiresAt: new Date(Date.now() + 3600_000).toISOString(), provider };
  await publisher.refreshManifest(candidate);
  const after = client.objects.get(`${prefix}/manifest.bin`).body;
  assert.notDeepEqual([...after], [...before]);
  const updatedManifest = JSON.parse(decryptBytes(key, after).toString('utf8'));
  assert.equal(updatedManifest.title, 'Updated title');
  assert.equal(updatedManifest.expiresAt, candidate.expiresAt);
  assert.equal(provider.key, key);
});

test('OSS publishing cleans up uploaded objects when an upload fails', async (t) => {
  const { store, settings } = await makePublisher(t);
  const share = await createShare(store);
  const prefix = `conversation-share/${share.id}`;
  let lastClient;
  const failing = new OssPublisher({
    settings,
    store,
    logger: { warn() {} },
    s3ClientFactory: (options) => {
      const client = new FakeS3Client(options, `${prefix}/index.html`);
      lastClient = client;
      return client;
    },
  });
  await assert.rejects(() => failing.publishShare(share), (error) => error.code === 'oss_upload_failed');
  assert.equal(lastClient.objects.size, 0);
});

test('an OSS share delete removes every object and reports a failed remote delete', async (t) => {
  const { store, publisher, createdClients } = await makePublisher(t);
  const share = await createShare(store);
  const { provider } = await publisher.publishShare(share);
  const stored = await store.update(share.id, { provider });
  const client = createdClients[0];
  assert.equal(client.objects.size, 4);
  await publisher.deleteShare(stored);
  assert.equal(client.objects.size, 0);

  const second = await createShare(store);
  const secondPublished = await publisher.publishShare(second);
  const secondStored = await store.update(second.id, { provider: secondPublished.provider });
  const originalDeleteObject = FakeS3Client.prototype.deleteObject;
  FakeS3Client.prototype.deleteObject = async function () { throw new Error('delete denied'); };
  try {
    await assert.rejects(() => publisher.deleteShare(secondStored), (error) => error.code === 'oss_delete_failed');
  } finally {
    FakeS3Client.prototype.deleteObject = originalDeleteObject;
  }
});

test('an OSS share delete identifies a missing DeleteObject permission', async (t) => {
  const { store, publisher } = await makePublisher(t);
  const share = await createShare(store);
  const { provider } = await publisher.publishShare(share);
  const stored = await store.update(share.id, { provider });
  const originalDeleteObject = FakeS3Client.prototype.deleteObject;
  FakeS3Client.prototype.deleteObject = async function () {
    const error = new Error('AccessDenied');
    error.status = 403;
    error.code = 'AccessDenied';
    throw error;
  };
  try {
    await assert.rejects(() => publisher.deleteShare(stored), (error) => error.code === 'oss_delete_denied');
  } finally {
    FakeS3Client.prototype.deleteObject = originalDeleteObject;
  }
});

test('outdated OSS viewer pages are refreshed on startup migration', async (t) => {
  const { store, publisher, createdClients } = await makePublisher(t);
  const share = await createShare(store);
  const { provider } = await publisher.publishShare(share);
  assert.equal(provider.viewerVersion, OSS_VIEWER_VERSION);
  const indexKey = `${provider.objectPrefix}/index.html`;
  const objectStore = createdClients[0].objects;
  const { viewerVersion, ...outdatedProvider } = provider;
  await store.update(share.id, { provider: outdatedProvider });
  objectStore.delete(indexKey);

  await publisher.migrateViewerPages();

  assert.ok(objectStore.has(indexKey));
  assert.match(objectStore.get(indexKey).body.toString('utf8'), /--bg:\s*#f7f3ea/);
  assert.equal(store.getById(share.id).provider.viewerVersion, OSS_VIEWER_VERSION);
});

test('the generic viewer page contains a hash-authorized script and no share data', () => {
  const html = renderOssViewerPage({ locale: 'zh-CN' });
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match);
  const hash = createHash('sha256').update(match[1], 'utf8').digest('base64');
  assert.match(html, new RegExp(`script-src 'sha256-${hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`));
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /manifest\.bin#k=|AKIAEXAMPLE|secret/i);
});

test('OSS is a full share-service mode with update and remote delete', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const logger = fixture.logger;
  const settings = new ShareSettings({
    dataDir: fixture.dataDir,
    credentials: new FakeCredentials(),
    logger,
  });
  await settings.init();
  await settings.save({
    mode: 'oss',
    oss: {
      endpoint: 'https://s3.example.com',
      region: 'us-east-1',
      bucket: 'shares-bucket',
      prefix: 'conversation-share',
      publicBaseUrl: 'https://cdn.example.com',
      forcePathStyle: false,
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'oss-secret-value',
    },
  });
  const store = new ShareStore({ dataDir: fixture.dataDir, logger });
  await store.init();
  const objects = new Map();
  const publisher = new OssPublisher({
    settings,
    store,
    logger,
    s3ClientFactory: (options) => new FakeS3Client(options, undefined, objects),
  });
  const { service } = fixture.createService({ mode: 'oss', settings, store, ossPublisher: publisher });

  const created = await service.create({
    sessionId: 'session-test',
    messageIds: ['u1'],
    title: 'OSS service share',
    locale: 'en',
    includeFiles: false,
    attachments: [],
    workspaceFiles: [],
  });
  assert.equal(created.share.mode, 'oss');
  assert.equal(created.share.urlPath, null);
  assert.match(created.share.url, /^https:\/\/cdn\.example\.com\/conversation-share\/[^/]+\/index\.html#k=/);
  assert.equal(created.status.mode, 'oss');
  assert.equal(service.list().shares.length, 1);
  assert.equal(service.list().shares[0].url, created.share.url);
  const key = new URL(created.share.url).hash.slice(3);
  const prefix = `conversation-share/${created.share.id}`;
  let manifest = JSON.parse(decryptBytes(key, objects.get(`${prefix}/manifest.bin`).body).toString('utf8'));
  assert.equal(manifest.title, 'OSS service share');
  assert.equal(objects.size, 2);

  const updated = await service.update({ id: created.share.id, title: 'Updated OSS service share' });
  assert.equal(updated.share.title, 'Updated OSS service share');
  assert.equal(updated.share.url, created.share.url);
  const updatedStored = store.getById(created.share.id);
  assert.equal(updatedStored.title, 'Updated OSS service share');
  manifest = JSON.parse(decryptBytes(key, objects.get(`${prefix}/manifest.bin`).body).toString('utf8'));
  assert.equal(manifest.title, 'Updated OSS service share');

  await service.delete({ id: created.share.id });
  assert.equal(objects.size, 0);
  assert.equal(service.list().shares.length, 0);
  await assert.rejects(
    () => service.imageSource({ sessionId: 'session-test', messageIds: ['u1'] }),
    (error) => error.code === 'mode_changed',
  );
});
