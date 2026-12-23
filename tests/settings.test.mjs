import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ShareSettings } from '../lib/settings.js';

class FakeCredentials {
  constructor() {
    this.records = new Map();
  }

  async readRecord(key) {
    return this.records.get(key);
  }

  async modifyRecord(key, mutate) {
    const current = this.records.get(key);
    const next = await mutate(current);
    if (next === undefined) return current;
    this.records.set(key, next);
    return next;
  }

  async deleteRecord(key) {
    this.records.delete(key);
  }
}

async function makeSettings(t, credentials = new FakeCredentials()) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-settings-test-'));
  t.after(async () => { await fs.rm(dataDir, { recursive: true, force: true }); });
  const settings = new ShareSettings({ dataDir, credentials, logger: { warn() {} } });
  await settings.init();
  return { dataDir, settings, credentials };
}

const CLOUDFLARE_INPUT = {
  mode: 'cloudflare',
  cloudflare: {
    accountId: '0123456789abcdef0123456789abcdef',
    hostname: 'https://Share.Example.com/',
    apiToken: 'cf-token-secret',
  },
};

test('settings start unconfigured and keep the source of truth local without exposing secrets', async (t) => {
  const { settings, credentials, dataDir } = await makeSettings(t);
  const view = await settings.publicView();
  assert.equal(view.mode, null);
  assert.equal(view.secrets.cloudflareApiToken, false);
  assert.equal(view.credentialsAvailable, true);

  const saved = await settings.save(CLOUDFLARE_INPUT);
  assert.equal(saved.settings.mode, 'cloudflare');
  assert.equal(saved.settings.cloudflare.hostname, 'share.example.com');
  assert.equal(saved.settings.secrets.cloudflareApiToken, true);
  assert.equal('apiToken' in saved.settings.cloudflare, false);

  const file = await fs.readFile(path.join(dataDir, 'settings.json'), 'utf8');
  assert.doesNotMatch(file, /cf-token-secret/);
  assert.match(file, /"mode": "cloudflare"/);
  assert.equal((await settings.cloudflareSecrets()).apiToken, 'cf-token-secret');
  const record = credentials.records.get('conversation-share/cloudflare');
  assert.equal(record.kind, 'grant');
  assert.equal(record.payload.apiToken, 'cf-token-secret');
});

test('saving later fields with a blank secret retains the stored secret and resets stale tunnel metadata', async (t) => {
  const { settings } = await makeSettings(t);
  await settings.save(CLOUDFLARE_INPUT);
  await settings.updateCloudflareRuntime({ tunnelId: 'tunnel-1', zoneId: 'zone-1', zoneName: 'example.com', dnsRecordId: 'dns-1' });

  await settings.save({
    mode: 'cloudflare',
    cloudflare: { hostname: 'other.example.com' },
  });
  const view = await settings.publicView();
  assert.equal(view.cloudflare.hostname, 'other.example.com');
  assert.equal(view.secrets.cloudflareApiToken, true);
  assert.equal((await settings.cloudflareSecrets()).apiToken, 'cf-token-secret');
  const stored = settings.get();
  assert.equal(stored.cloudflare.zoneId, null);
  assert.equal(stored.cloudflare.zoneName, null);
  assert.equal(stored.cloudflare.dnsRecordId, null);
  assert.equal(stored.cloudflare.tunnelId, 'tunnel-1');

  await assert.rejects(
    () => settings.save({ mode: 'cloudflare', cloudflare: { accountId: 'bad' } }),
    (error) => error.code === 'settings_invalid',
  );
  await assert.rejects(
    () => settings.save({ mode: 'cloudflare', cloudflare: { hostname: 'not a host' } }),
    (error) => error.code === 'settings_invalid',
  );
});

test('OSS and frp modes require an available credential store and store only non-secret fields in settings.json', async (t) => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-settings-no-creds-'));
  t.after(async () => { await fs.rm(dataDir, { recursive: true, force: true }); });
  const noCreds = new ShareSettings({ dataDir, credentials: null, logger: { warn() {} } });
  await noCreds.init();
  const view = await noCreds.publicView();
  assert.equal(view.credentialsAvailable, false);
  await assert.rejects(
    () => noCreds.save({
      mode: 'oss',
      oss: {
        endpoint: 'https://s3.example.com',
        region: 'us-east-1',
        bucket: 'bucket',
        accessKeyId: 'AKIAEXAMPLE',
        secretAccessKey: 'secret',
      },
    }),
    (error) => error.code === 'credentials_unavailable',
  );
  // Image mode never needs credentials.
  const savedImage = await noCreds.save({ mode: 'image' });
  assert.equal(savedImage.settings.mode, 'image');

  const { settings, dataDir: dir2 } = await makeSettings(t);
  await settings.save({ mode: 'image' });
  const saved = await settings.save({
    mode: 'oss',
    oss: {
      endpoint: 'https://s3.example.com/',
      region: 'us-east-1',
      bucket: 'my-bucket',
      prefix: '/share/prefix/',
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'oss-secret',
    },
  });
  assert.equal(saved.settings.oss.endpoint, 'https://s3.example.com');
  assert.equal(saved.settings.oss.prefix, 'share/prefix');
  assert.equal(saved.settings.oss.accessKeyId, 'AKIAEXAMPLE');
  assert.equal(saved.settings.secrets.ossSecretAccessKey, true);
  const file = await fs.readFile(path.join(dir2, 'settings.json'), 'utf8');
  assert.doesNotMatch(file, /oss-secret/);
  assert.equal((await settings.ossSecrets()).secretAccessKey, 'oss-secret');

  const savedFrp = await settings.save({ mode: 'frp', frp: { apiKey: 'frp-secret' } });
  assert.equal(savedFrp.settings.mode, 'frp');
  assert.equal(savedFrp.settings.secrets.frpApiKey, true);
  assert.equal((await settings.frpSecrets()).apiKey, 'frp-secret');
});

test('corrupt settings are backed up and replaced with safe defaults', async (t) => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-settings-corrupt-'));
  t.after(async () => { await fs.rm(dataDir, { recursive: true, force: true }); });
  await fs.writeFile(path.join(dataDir, 'settings.json'), '{broken', 'utf8');
  const settings = new ShareSettings({ dataDir, credentials: new FakeCredentials(), logger: { warn() {} } });
  await settings.init();
  assert.equal(settings.get().mode, null);
  const entries = await fs.readdir(dataDir);
  assert.ok(entries.some((entry) => entry.startsWith('settings.json.corrupt-')));
});

test('OSS settings reject values the S3 request signer cannot use', async (t) => {
  const { settings } = await makeSettings(t);
  const base = {
    endpoint: 'https://s3.example.com',
    region: 'us-east-1',
    bucket: 'my-bucket',
    accessKeyId: 'AKIAEXAMPLE',
    secretAccessKey: 'secret',
  };
  for (const invalid of [
    { region: 'us east 1' },
    { bucket: 'bad/bucket' },
    { bucket: 'bad bucket' },
    { accessKeyId: 'bad key' },
    { accessKeyId: 'bad,key' },
  ]) {
    await assert.rejects(
      () => settings.save({ mode: 'oss', oss: { ...base, ...invalid } }),
      (error) => error.code === 'settings_invalid',
    );
  }
  await settings.save({ mode: 'oss', oss: base });
  assert.equal(settings.get().mode, 'oss');
});
