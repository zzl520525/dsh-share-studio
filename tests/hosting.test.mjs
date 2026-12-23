import test from 'node:test';
import assert from 'node:assert/strict';
import { ShareHosting } from '../lib/hosting.js';

class FakeProvider {
  constructor(options) {
    this.options = options;
    this.status = {
      mode: 'cloudflare', provider: 'cloudflare-named-tunnel', status: 'idle',
      baseUrl: `https://${options.hostname}`, error: null, errorCode: null,
    };
    this.startCount = 0;
    this.stopCount = 0;
  }
  start() {
    this.startCount += 1;
    this.status = { ...this.status, status: 'ready' };
    this.options.onChange?.(this.status);
  }
  getStatus() {
    return { ...this.status };
  }
  async stop() {
    this.stopCount += 1;
    this.status = { ...this.status, status: 'stopped' };
  }
}

function makeHostingFactory() {
  const providers = [];
  return {
    providers,
    factory: (options) => {
      const provider = new FakeProvider(options);
      providers.push(provider);
      return provider;
    },
  };
}

function makeSettings(mode) {
  const settings = {
    mode,
    instanceId: 'fixture-instance',
    cloudflare: {
      accountId: '0123456789abcdef0123456789abcdef',
      hostname: 'share.example.com',
      tunnelId: null,
      tunnelName: null,
      zoneId: null,
      zoneName: null,
      dnsRecordId: null,
    },
    oss: {},
    frp: {},
  };
  return {
    settings,
    apiToken: 'cf-api-token',
    updates: [],
    get() {
      return {
        ...settings,
        cloudflare: { ...settings.cloudflare },
        oss: { ...settings.oss },
      };
    },
    async cloudflareSecrets() {
      return { apiToken: this.apiToken };
    },
    async updateCloudflareRuntime(fields) {
      this.updates.push(fields);
      Object.assign(settings.cloudflare, fields);
    },
  };
}

test('hosting switches modes, starts and stops the dedicated server with the Cloudflare connector, and treats hosted mode as static', async (t) => {
  const settings = makeSettings('image');
  const { providers, factory } = makeHostingFactory();
  let handlerCalls = 0;
  const hosting = new ShareHosting({
    dataDir: 'unused',
    shareHandler: async () => {
      handlerCalls += 1;
      return new Response('share server', { status: 200, headers: { 'content-type': 'text/plain' } });
    },
    settings,
    logger: { warn() {}, info() {} },
    cloudflareProviderFactory: factory,
  });
  t.after(async () => { await hosting.stop(); });

  let status = await hosting.apply();
  assert.equal(status.mode, 'image');
  assert.equal(status.status, 'ready');
  assert.equal(providers.length, 0);

  settings.settings.mode = 'cloudflare';
  status = await hosting.apply();
  assert.equal(providers.length, 1);
  const provider = providers[0];
  assert.equal(provider.startCount, 1);
  assert.equal(provider.options.accountId, '0123456789abcdef0123456789abcdef');
  assert.equal(provider.options.apiToken, 'cf-api-token');
  assert.equal(provider.options.hostname, 'share.example.com');
  assert.equal(provider.options.origin.startsWith('http://127.0.0.1:'), true);
  assert.equal(status.status, 'ready');
  assert.equal(status.baseUrl, 'https://share.example.com');
  const origin = provider.options.origin;
  const page = await fetch(`${origin}/s/test`);
  assert.equal(page.status, 200);
  assert.equal(await page.text(), 'share server');
  assert.equal(handlerCalls, 1);
  provider.options.onTunnelInfo({ tunnelId: 'tunnel-current' });
  assert.deepEqual(settings.updates, [{ tunnelId: 'tunnel-current' }]);

  settings.settings.mode = 'oss';
  status = await hosting.apply();
  assert.equal(provider.stopCount, 1);
  assert.equal(status.mode, 'oss');
  assert.equal(status.status, 'ready');
  assert.equal(hosting.provider, null);
  assert.equal(hosting.server, null);
  // A connector from the previous mode must not write stale metadata after
  // the mode has changed.
  provider.options.onTunnelInfo({ tunnelId: 'tunnel-stale' });
  assert.deepEqual(settings.updates, [{ tunnelId: 'tunnel-current' }]);
  await assert.rejects(() => fetch(`${origin}/s/test`));

  settings.settings.mode = 'frp';
  status = await hosting.apply();
  assert.equal(status.mode, 'frp');
  assert.equal(status.status, 'ready');
  assert.equal(status.errorCode, null);

  settings.settings.mode = 'cloudflare';
  settings.apiToken = '';
  status = await hosting.apply();
  assert.equal(status.status, 'error');
  assert.equal(status.errorCode, 'cloudflare-settings-incomplete');
  assert.equal(providers.length, 1);
});

test('hosting stops its connector and share server when disposed', async () => {
  const settings = makeSettings('cloudflare');
  const { providers, factory } = makeHostingFactory();
  const hosting = new ShareHosting({
    dataDir: 'unused',
    shareHandler: async () => new Response('ok'),
    settings,
    logger: {},
    cloudflareProviderFactory: factory,
  });
  await hosting.apply();
  assert.equal(providers.length, 1);
  await hosting.stop();
  assert.equal(providers[0].stopCount, 1);
  assert.equal(hosting.provider, null);
  assert.equal(hosting.server, null);
});
