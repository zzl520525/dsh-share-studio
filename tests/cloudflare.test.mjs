import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CloudflareNamedTunnel } from '../lib/cloudflare-tunnel.js';
import { PublicShareServer } from '../lib/public-server.js';
import { prepareShareFixture } from './fixtures.mjs';

const ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
const HOSTNAME = 'share.example.com';
const ZONE_ID = 'zone-1';
const TUNNEL_NAME = 'dsh-conversation-share-test';

function response(result, { success = true, status = 200, errors = [] } = {}) {
  return new Response(JSON.stringify({ success, errors, messages: [], result }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

class FakeChild extends EventEmitter {
  constructor() {
    super();
    this.stdout = new EventEmitter();
    this.stderr = new EventEmitter();
    this.exitCode = null;
    this.signalCode = null;
    this.killed = false;
  }
  kill(signal) {
    if (this.exitCode !== null) return true;
    this.killed = true;
    this.exitCode = 0;
    this.signalCode = signal ?? null;
    queueMicrotask(() => {
      this.emit('exit', 0, this.signalCode);
      this.emit('close', 0, this.signalCode);
    });
    return true;
  }
}

async function waitFor(predicate, timeoutMs = 3000, intervalMs = 5) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error('Timed out waiting for condition');
}

function makeApiFetch(state, { failZones = false } = {}) {
  return async (url, init = {}) => {
    const parsed = new URL(url);
    const method = (init.method ?? 'GET').toUpperCase();
    if (!parsed.href.startsWith('https://api.cloudflare.com/client/v4/')) {
      if (parsed.hostname === HOSTNAME && parsed.pathname === '/s/') {
        return new Response('not found', { status: 404, headers: { 'x-content-type-options': 'nosniff' } });
      }
      throw new Error(`Unexpected fetch ${method} ${url}`);
    }
    state.calls.push({ method, pathname: parsed.pathname, search: parsed.search });
    if (failZones && parsed.pathname === '/client/v4/zones') {
      return response(null, { success: false, status: 403, errors: [{ code: 403, message: 'Forbidden zone access' }] });
    }
    if (parsed.pathname === '/client/v4/zones' && method === 'GET') {
      const name = parsed.searchParams.get('name');
      if (name === 'example.com') {
        return response([{ id: ZONE_ID, name: 'example.com', account: { id: ACCOUNT_ID } }]);
      }
      return response([]);
    }
    if (parsed.pathname === `/client/v4/accounts/${ACCOUNT_ID}/cfd_tunnel` && method === 'POST') {
      const body = JSON.parse(init.body);
      state.tunnel = { id: 'tunnel-new', name: body.name, config_src: body.config_src ?? 'local' };
      return response(state.tunnel);
    }
    const tunnelMatch = parsed.pathname.match(/^\/client\/v4\/accounts\/[^/]+\/cfd_tunnel\/([^/]+)$/);
    if (tunnelMatch && method === 'GET') {
      const id = decodeURIComponent(tunnelMatch[1]);
      if (state.tunnel && state.tunnel.id === id) return response(state.tunnel);
      return response(null, { success: false, status: 404, errors: [{ code: 1003, message: 'Could not find tunnel' }] });
    }
    const ingressMatch = parsed.pathname.match(/^\/client\/v4\/accounts\/[^/]+\/cfd_tunnel\/([^/]+)\/configurations$/);
    if (ingressMatch && method === 'PUT') {
      const body = JSON.parse(init.body);
      state.ingress = body.config.ingress;
      return response({ tunnel_id: state.tunnel?.id, source: 'cloudflare', config: body.config });
    }
    const tokenMatch = parsed.pathname.match(/^\/client\/v4\/accounts\/[^/]+\/cfd_tunnel\/([^/]+)\/token$/);
    if (tokenMatch && method === 'GET') {
      return response(state.tunnelToken ?? 'cf-tunnel-token-secret');
    }
    const dnsListMatch = parsed.pathname === `/client/v4/zones/${ZONE_ID}/dns_records` && method === 'GET';
    if (dnsListMatch) return response(state.dnsRecords);
    if (parsed.pathname === `/client/v4/zones/${ZONE_ID}/dns_records` && method === 'POST') {
      const body = JSON.parse(init.body);
      const record = { id: `dns-${state.dnsRecords.length + 1}`, ...body };
      state.dnsRecords.push(record);
      return response(record);
    }
    const dnsUpdateMatch = parsed.pathname.match(new RegExp(`^/client/v4/zones/${ZONE_ID}/dns_records/([^/]+)$`));
    if (dnsUpdateMatch && method === 'PUT') {
      const id = decodeURIComponent(dnsUpdateMatch[1]);
      const body = JSON.parse(init.body);
      const record = { id, ...body };
      state.dnsRecords = state.dnsRecords.map((entry) => entry.id === id ? record : entry);
      return response(record);
    }
    throw new Error(`Unhandled fake Cloudflare request: ${method} ${parsed.pathname}`);
  };
}

async function makeTunnel(t, {
  state = { calls: [], tunnel: null, dnsRecords: [], tunnelToken: 'cf-tunnel-token-secret' },
  failZones = false,
  binaryPath,
  spawnImpl,
  fetchImpl,
  retryInitialMs = 60_000,
  extra = {},
} = {}) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-cf-test-'));
  const binary = path.join(dataDir, 'fake-cloudflared');
  await fs.writeFile(binary, 'fake binary', 'utf8');
  t.after(async () => { await fs.rm(dataDir, { recursive: true, force: true }); });
  const spawned = [];
  const children = [];
  const statuses = [];
  const tunnel = new CloudflareNamedTunnel({
    dataDir,
    logger: { warn() {}, info() {} },
    accountId: ACCOUNT_ID,
    hostname: HOSTNAME,
    apiToken: 'cf-api-token-secret',
    instanceId: 'fixture-instance',
    tunnelName: TUNNEL_NAME,
    tunnelId: state.tunnel?.id ?? null,
    origin: 'http://127.0.0.1:45678',
    onChange: (status) => statuses.push(status),
    fetchImpl: fetchImpl ?? makeApiFetch(state, { failZones }),
    downloader: async () => binary,
    spawnImpl: spawnImpl ?? ((command, args, options) => {
      spawned.push({ command, args, options });
      const child = new FakeChild();
      children.push(child);
      return child;
    }),
    probeSettleMs: 0,
    healthTimeoutMs: 1000,
    healthIntervalMs: 10,
    probeTimeoutMs: 200,
    retryInitialMs,
    retryMaxMs: retryInitialMs,
    ...extra,
  });
  return { tunnel, state, spawned, children, statuses, dataDir, binary };
}

test('Cloudflare provider creates a remote tunnel, DNS record and ingress, then runs cloudflared without a token argument', async (t) => {
  const { tunnel, state, spawned, children, statuses } = await makeTunnel(t);
  t.after(async () => { await tunnel.stop(); });
  tunnel.start();
  await waitFor(() => tunnel.getStatus().status === 'ready');
  const ready = tunnel.getStatus();
  assert.equal(ready.baseUrl, `https://${HOSTNAME}`);
  assert.equal(ready.provider, 'cloudflare-named-tunnel');
  assert.ok(statuses.some((status) => status.status === 'starting'));
  assert.ok(statuses.some((status) => status.status === 'ready'));
  assert.equal(state.tunnel.config_src, 'cloudflare');
  assert.equal(state.tunnel.name, TUNNEL_NAME);
  assert.deepEqual(state.ingress, [
    { hostname: HOSTNAME, service: 'http://127.0.0.1:45678' },
    { service: 'http_status:404' },
  ]);
  assert.equal(state.dnsRecords.length, 1);
  assert.equal(state.dnsRecords[0].type, 'CNAME');
  assert.equal(state.dnsRecords[0].name, HOSTNAME);
  assert.equal(state.dnsRecords[0].content, 'tunnel-new.cfargotunnel.com');
  assert.equal(state.dnsRecords[0].proxied, true);
  assert.equal(spawned.length, 1);
  assert.deepEqual(spawned[0].args, ['tunnel', '--no-autoupdate', 'run']);
  assert.equal(spawned[0].options.windowsHide, true);
  assert.equal(spawned[0].options.env.TUNNEL_TOKEN, 'cf-tunnel-token-secret');
  assert.equal(spawned[0].args.includes('cf-tunnel-token-secret'), false);
  assert.equal(JSON.stringify(spawned[0].args).includes('cf-tunnel-token-secret'), false);
  await tunnel.stop();
  assert.equal(tunnel.getStatus().status, 'stopped');
  assert.equal(children[0].killed, true);
  assert.ok(state.calls.some((call) => call.method === 'POST' && call.pathname.endsWith('/cfd_tunnel')));
  assert.ok(!state.calls.some((call) => call.pathname.includes('cf-api-token-secret')));
});

test('Cloudflare provider reuses an existing remote tunnel and matching DNS record', async (t) => {
  const state = {
    calls: [],
    tunnel: { id: 'tunnel-existing', name: TUNNEL_NAME, config_src: 'cloudflare' },
    dnsRecords: [{ id: 'dns-existing', type: 'CNAME', name: HOSTNAME, content: 'tunnel-existing.cfargotunnel.com', proxied: true }],
    tunnelToken: 'cf-tunnel-token-existing',
  };
  const { tunnel, spawned } = await makeTunnel(t, { state });
  await tunnel.start();
  await waitFor(() => tunnel.getStatus().status === 'ready');
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].options.env.TUNNEL_TOKEN, 'cf-tunnel-token-existing');
  assert.equal(state.calls.filter((call) => call.method === 'POST' && call.pathname.endsWith('/cfd_tunnel')).length, 0);
  assert.equal(state.calls.filter((call) => call.method === 'POST' && call.pathname.endsWith('/dns_records')).length, 0);
  await tunnel.stop();
});

test('Cloudflare provider refuses to overwrite an unrelated DNS record and reports a permission failure without retrying', async (t) => {
  const conflictState = {
    calls: [],
    tunnel: null,
    dnsRecords: [{ id: 'dns-a', type: 'A', name: HOSTNAME, content: '203.0.113.7', proxied: true }],
  };
  const conflict = await makeTunnel(t, { state: conflictState });
  conflict.tunnel.start();
  await waitFor(() => conflict.tunnel.getStatus().status === 'error');
  assert.match(conflict.tunnel.getStatus().error, /already has a A record|already has an A record/);
  assert.equal(conflict.spawned.length, 0);
  await conflict.tunnel.stop();

  const denied = await makeTunnel(t, { failZones: true });
  denied.tunnel.start();
  await waitFor(() => denied.tunnel.getStatus().status === 'error');
  assert.match(denied.tunnel.getStatus().error, /Forbidden zone access/);
  assert.equal(denied.spawned.length, 0);
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(denied.spawned.length, 0);
  await denied.tunnel.stop();
});

test('Cloudflare provider reconnects after the connector exits, using a fresh tunnel token', async (t) => {
  const { tunnel, spawned, children } = await makeTunnel(t, { retryInitialMs: 10 });
  t.after(async () => { await tunnel.stop(); });
  tunnel.start();
  await waitFor(() => tunnel.getStatus().status === 'ready');
  assert.equal(spawned.length, 1);
  children[0].exitCode = 7;
  children[0].emit('exit', 7, null);
  await waitFor(() => spawned.length === 2);
  await waitFor(() => tunnel.getStatus().status === 'ready');
  assert.equal(tunnel.getStatus().status, 'ready');
  assert.equal(spawned.length, 2);
});

test('the dedicated share server exposes the readiness probe as a nosniff 404 page', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const { service } = fixture.createService({ mode: 'cloudflare' });
  const server = new PublicShareServer({
    handler: (request) => service.publicResource(request),
    logger: fixture.logger,
  });
  const origin = await server.start();
  try {
    const response = await fetch(`${origin}/s/`);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    await response.body?.cancel?.();
  } finally {
    await server.stop();
  }
});
