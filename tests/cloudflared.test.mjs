import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PublicShareServer } from '../lib/public-server.js';
import {
  CLOUDFLARED_VERSION, cloudflaredDownloadUrls, ensureCloudflaredBinary,
  resolveCloudflaredAsset,
} from '../lib/cloudflared-binary.js';

test('cloudflared release assets, mirrors, checksums, and custom binary validation', async () => {
  assert.equal(CLOUDFLARED_VERSION, '2026.12.0');
  for (const key of ['win32-x64', 'linux-x64', 'linux-arm64', 'darwin-x64', 'darwin-arm64']) {
    const [platform, arch] = key.split('-');
    const asset = resolveCloudflaredAsset(platform, arch);
    assert.ok(asset, `asset for ${key}`);
    assert.match(asset.sha256, /^[0-9a-f]{64}$/);
    const urls = cloudflaredDownloadUrls(asset);
    assert.ok(urls.at(-1).startsWith('https://github.com/cloudflare/cloudflared/releases/download/2026.12.0/'));
    assert.ok(urls[0].endsWith(asset.name));
  }
  assert.equal(resolveCloudflaredAsset('plan9', 'mips'), null);

  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-cloudflared-path-'));
  try {
    const binary = path.join(directory, 'custom-cloudflared');
    await fs.writeFile(binary, 'fake binary', 'utf8');
    assert.equal(await ensureCloudflaredBinary({ dataDir: directory, platform: 'plan9', arch: 'mips', customPath: binary }), binary);
    await assert.rejects(
      () => ensureCloudflaredBinary({ dataDir: directory, platform: 'plan9', arch: 'mips', customPath: path.join(directory, 'missing') }),
      (error) => error.code === 'binary-invalid',
    );
    await assert.rejects(
      () => ensureCloudflaredBinary({ dataDir: directory, platform: 'plan9', arch: 'mips' }),
      (error) => error.code === 'unsupported-platform',
    );
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('dedicated public server exposes only /s share paths', async (t) => {
  let calls = 0;
  const server = new PublicShareServer({
    handler: async (request) => {
      calls += 1;
      assert.equal(new URL(request.url).pathname, '/s/abc');
      return new Response('<h1>shared</h1>', {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'x-content-type-options': 'nosniff',
          'cache-control': 'no-store',
        },
      });
    },
    logger: { warn() {} },
  });
  const origin = await server.start();
  t.after(async () => { await server.stop(); });
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);

  const page = await fetch(`${origin}/s/abc?x=1`);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await page.text(), /<h1>shared<\/h1>/);
  assert.equal(calls, 1);

  const outside = await fetch(`${origin}/api/share.list`);
  assert.equal(outside.status, 404);
  assert.equal(calls, 1);
  const post = await fetch(`${origin}/s/abc`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(calls, 1);
});
