import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareShareFixture } from './fixtures.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;

test('hosted mode publishes a share, refreshes it, and revokes it through the service', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const calls = [];
  const effectiveExpiry = new Date(Date.now() + 2 * DAY_MS).toISOString();
  const updatedExpiry = new Date(Date.now() + 3 * DAY_MS).toISOString();
  const hostedPublisher = {
    async publishShare(share) {
      calls.push({ action: 'publish', expiresAt: share.expiresAt });
      return {
        publicUrl: 'https://share.fanquanr.com.cn/s/shr_demo/#k=testkey',
        expiresAt: effectiveExpiry,
        provider: {
          type: 'hosted', version: 1, baseUrl: 'https://share.fanquanr.com.cn',
          shareId: 'shr_demo', key: 'testkey',
        },
      };
    },
    async updateShare(share) {
      calls.push({ action: 'update', title: share.title, expiresAt: share.expiresAt });
      return { expiresAt: updatedExpiry };
    },
    async deleteShare(share) {
      calls.push({ action: 'delete', provider: share.provider });
    },
  };
  const { service, store } = fixture.createService({ mode: 'frp', hostedPublisher });
  const created = await service.create({
    sessionId: 'session-test',
    messageIds: ['u1'],
    title: 'Hosted service share',
    locale: 'en',
    includeFiles: false,
    attachments: [],
    workspaceFiles: [],
  });
  assert.equal(created.share.mode, 'frp');
  assert.equal(created.share.url, 'https://share.fanquanr.com.cn/s/shr_demo/#k=testkey');
  assert.equal(created.share.urlPath, null);
  assert.equal(created.share.expiresAt, effectiveExpiry);
  assert.equal(created.status.status, 'ready');
  assert.equal(calls[0].action, 'publish');
  const stored = store.getById(created.share.id);
  assert.equal(stored.provider.type, 'hosted');
  assert.equal(stored.provider.shareId, 'shr_demo');
  assert.equal(stored.expiresAt, effectiveExpiry);
  const localView = await service.publicResource(new Request(`http://local/s/${stored.token}`));
  assert.equal(localView.status, 404);

  const updated = await service.update({
    id: created.share.id,
    title: 'Updated hosted share',
    expiresAt: new Date(Date.now() + DAY_MS).toISOString(),
  });
  assert.equal(updated.share.title, 'Updated hosted share');
  assert.equal(updated.share.expiresAt, updatedExpiry);
  assert.equal(calls[1].action, 'update');
  assert.equal(calls[1].title, 'Updated hosted share');

  const deleted = await service.delete({ id: created.share.id });
  assert.equal(deleted.deleted, true);
  assert.equal(calls[2].action, 'delete');
  assert.equal(service.list().shares.length, 0);
});
