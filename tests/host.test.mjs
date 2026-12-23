import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { renderMarkdown } from '../lib/markdown.js';
import { ShareStore } from '../lib/share-store.js';
import {
  listMessageWorkspaceFiles, listWorkspaceFiles, resolveWorkspaceFile, scanSessionMessages,
} from '../lib/session-source.js';
import { renderSharePage } from '../lib/viewer.js';
import { renderOssViewerPage } from '../lib/oss-viewer.js';
import { prepareShareFixture } from './fixtures.mjs';
import { apply as applyPlugin } from '../index.js';

test('markdown escapes raw HTML and rejects javascript links', () => {
  const html = renderMarkdown(
    'Hello **bold** and *italic* with [safe](https://example.com/a?x=1&y=2) and [bad](javascript:alert(1)).\n\n'
    + '<script>alert(1)</script>\n\n```html\n<img src=x onerror=alert(1)>\n```',
  );
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /href="https:\/\/example\.com\/a\?x=1&amp;y=2"/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /<span>bad<\/span> <code>javascript:alert\(1\)<\/code>/);
  assert.doesNotMatch(html, /\[bad\]\(/);
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /<img /);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<pre><code>&lt;img src=x onerror=alert\(1\)&gt;<\/code><\/pre>/);
});

test('markdown renders GFM tables and keeps local or unsafe links inert', () => {
  const html = renderMarkdown([
    '| Check | State | Reference |',
    '|---|:---:|---:|',
    '| **bold** | `<script>alert(1)</script>` | [local](D:/nas/file.js#L1-L2) |',
    '| a & b | *italic* | [bad](javascript:alert(1)) |',
  ].join('\n'));
  assert.match(html, /<div class="table-wrap"><table><thead><tr>/);
  assert.match(html, /<th>Check<\/th><th class="align-center">State<\/th><th class="align-right">Reference<\/th>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/code>/);
  assert.match(html, /<span>local<\/span> <code>D:\/nas\/file\.js#L1-L2<\/code>/);
  assert.match(html, /<td class="align-center"><em>italic<\/em><\/td>/);
  assert.match(html, /<span>bad<\/span> <code>javascript:alert\(1\)<\/code>/);
  assert.doesNotMatch(html, /href="(?:D:|javascript:)/);
  assert.doesNotMatch(html, /\|---\|/);
  assert.doesNotMatch(html, /<script/);
});

test('viewer keeps attachment-only messages visible when their files are excluded', () => {
  const html = renderSharePage({
    token: 'viewer-token', title: 'Attachment message', createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(), expiresAt: null, locale: 'en',
    messages: [{ id: 'm1', role: 'user', time: 1, text: '', attachments: [] }],
    files: [],
  });
  assert.match(html, /This message contained only files that are not included in this share\./);
  assert.match(html, /1 message/);
});

test('session extraction keeps only durable user and assistant messages', () => {
  const fixture = prepareShareFixture();
  const messages = scanSessionMessages(fixture.events);
  assert.deepEqual(messages.map((message) => message.id), ['u1', 'u2', 'a1']);
  assert.equal(messages[0].role, 'user');
  assert.equal(messages[0].text, 'Hello **world**');
  assert.equal(messages[1].attachments.length, 3);
  assert.deepEqual(messages[1].attachments.map((attachment) => attachment.kind), ['image', 'text', 'text']);
  assert.equal(messages[2].role, 'assistant');
  assert.match(messages[2].text, /<script>/);
});

test('workspace resolution rejects traversal, hidden files, unsupported types, and escapes', async () => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  await assert.rejects(() => resolveWorkspaceFile(fixture.cwd, '../outside.txt'), (error) => error.code === 'file_outside_workspace');
  await assert.rejects(() => resolveWorkspaceFile(fixture.cwd, path.join(fixture.cwd, 'notes.md')), (error) => error.code === 'file_outside_workspace');
  await assert.rejects(() => resolveWorkspaceFile(fixture.cwd, '.env'), (error) => error.code === 'file_outside_workspace');
  await assert.rejects(() => resolveWorkspaceFile(fixture.cwd, 'data/bin.zip'), (error) => error.code === 'unsupported_file');
  await assert.rejects(() => resolveWorkspaceFile(fixture.cwd, 'missing.md'), (error) => error.code === 'file_not_found');
  const resolved = await resolveWorkspaceFile(fixture.cwd, 'report.docx');
  assert.equal(resolved.kind, 'office');
  assert.equal(resolved.ext, 'docx');
});

test('workspace listing only exposes bounded viewable files', async () => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  const files = await listWorkspaceFiles(fixture.cwd);
  assert.deepEqual(files.map((file) => file.path), ['notes.md', 'photo.png', 'plain.txt', 'report.docx', 'sub/code.js']);
  assert.equal(files.find((file) => file.path === 'report.docx').kind, 'office');
});

test('share service creates immutable snapshots, previews files, and enforces link lifecycle', async (t) => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  t.after(async () => { await fixture.cleanup(); });
  const { store, service, officeKit } = fixture.createService();

  const sessionContext = await service.sessionContext({ sessionId: 'session-test' });
  assert.equal(sessionContext.title, 'Test session');
  assert.equal(sessionContext.cwdName, path.basename(fixture.cwd));
  assert.deepEqual(sessionContext.messages.map((message) => message.id), ['u1', 'u2', 'a1']);
  assert.equal(sessionContext.messages[1].preview, 'Look at these.');
  assert.deepEqual(sessionContext.workspaceFiles.map((file) => file.path), ['notes.md', 'report.docx']);
  assert.deepEqual(sessionContext.workspaceFiles.map((file) => file.messageIds), [['a1'], ['a1']]);

  const expiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const created = await service.create({
    sessionId: 'session-test',
    messageIds: ['a1', 'u1', 'u2'],
    title: '',
    expiresAt: expiry,
    locale: 'zh-CN',
    includeFiles: true,
    attachments: [
      { messageId: 'u2', attachmentId: 'sha256:img' },
      { messageId: 'u2', attachmentId: 'sha256:doc' },
      { messageId: 'u2', attachmentId: 'sha256:html' },
    ],
    workspaceFiles: ['report.docx', 'notes.md'],
  });
  assert.equal(created.share.title, 'Test session');
  assert.equal(created.share.messageCount, 3);
  assert.equal(created.share.fileCount, 5);
  assert.equal(created.share.mode, 'cloudflare');
  assert.equal(created.share.url, `https://share.example.com${created.share.urlPath}`);
  assert.equal(created.status.status, 'ready');
  assert.match(created.share.urlPath, /^\/s\/[A-Za-z0-9_-]{20,}$/);
  assert.deepEqual(officeKit.calls, ['docx']);

  const stored = store.getById(created.share.id);
  assert.deepEqual(stored.messages.map((message) => message.id), ['u1', 'u2', 'a1']);
  assert.equal(stored.files.length, 5);
  const office = stored.files.find((file) => file.name === 'report.docx');
  assert.ok(office);
  assert.equal(office.kind, 'office');
  assert.ok(office.preview);
  assert.deepEqual([...await store.readStoredFile(stored.id, office.preview.storedName)], [...Buffer.from('%PDF-1.4 fake')]);
  assert.equal(stored.files.find((file) => file.name === 'shot.png').source, 'attachment');
  assert.equal(stored.files.find((file) => file.name === 'notes.md').source, 'workspace');

  const textPreviews = await service.readTextPreviews(stored);
  const notesPreview = textPreviews[stored.files.find((file) => file.name === 'notes.md').id];
  assert.equal(notesPreview.markdown, true);
  assert.match(notesPreview.text, /# Notes/);

  const list = service.list();
  assert.equal(list.shares.length, 1);
  assert.equal(list.shares[0].snippet, 'Hello **world**');
  assert.equal(list.shares[0].files.length, 5);

  const pageResponse = await service.publicResource(new Request(`http://local${created.share.urlPath}`));
  assert.equal(pageResponse.status, 200);
  assert.match(pageResponse.headers.get('content-type'), /^text\/html/);
  assert.equal(pageResponse.headers.get('cache-control'), 'no-store');
  assert.match(pageResponse.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match(pageResponse.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(pageResponse.headers.get('content-security-policy'), /script-src|default-src 'none'/);
  const html = await pageResponse.text();
  assert.match(html, /共享对话/);
  assert.match(html, /只读快照/);
  assert.match(html, /Hello <strong>world<\/strong>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /shot\.png/);
  assert.match(html, /report\.docx/);
  assert.match(html, /预览 PDF/);

  const image = stored.files.find((file) => file.name === 'shot.png');
  const imageResponse = await service.publicResource(new Request(`http://local${created.share.urlPath}/files/${image.id}?inline=1`));
  assert.equal(imageResponse.status, 200);
  assert.equal(imageResponse.headers.get('content-type'), 'image/png');
  assert.match(imageResponse.headers.get('content-disposition'), /^inline;/);
  assert.deepEqual([...new Uint8Array(await imageResponse.arrayBuffer())], [...fixture.imageBytes]);

  const htmlAttachment = stored.files.find((file) => file.name === 'evil.html');
  const htmlFileResponse = await service.publicResource(new Request(`http://local${created.share.urlPath}/files/${htmlAttachment.id}?inline=1`));
  assert.equal(htmlFileResponse.status, 200);
  assert.match(htmlFileResponse.headers.get('content-type'), /^text\/plain/);
  assert.match(htmlFileResponse.headers.get('content-disposition'), /^attachment;/);

  const previewResponse = await service.publicResource(new Request(`http://local${created.share.urlPath}/view/${office.id}`));
  assert.equal(previewResponse.status, 200);
  assert.equal(previewResponse.headers.get('content-type'), 'application/pdf');
  assert.match(previewResponse.headers.get('content-disposition'), /^inline;/);
  assert.equal(Buffer.from(await previewResponse.arrayBuffer()).toString('utf8'), '%PDF-1.4 fake');

  const noInlinePdf = await service.publicResource(new Request(`http://local${created.share.urlPath}/files/${office.id}`));
  assert.equal(noInlinePdf.status, 200);
  assert.match(noInlinePdf.headers.get('content-disposition'), /^attachment;/);

  const missingFile = await service.publicResource(new Request(`http://local${created.share.urlPath}/files/does-not-exist`));
  assert.equal(missingFile.status, 404);
  const unknown = await service.publicResource(new Request('http://local/nope'));
  assert.equal(unknown.status, 404);

  const updated = await service.update({ id: created.share.id, title: 'New title', expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() });
  assert.equal(updated.share.title, 'New title');
  assert.equal(updated.share.expired, false);

  await store.update(created.share.id, { expiresAt: new Date(Date.now() - 1000).toISOString() });
  const expiredPage = await service.publicResource(new Request(`http://local${created.share.urlPath}`));
  assert.equal(expiredPage.status, 410);
  assert.match(await expiredPage.text(), /链接已过期/);
  const expiredFile = await service.publicResource(new Request(`http://local${created.share.urlPath}/files/${image.id}?inline=1`));
  assert.equal(expiredFile.status, 410);
  const revived = await service.update({ id: created.share.id, expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString() });
  assert.equal(revived.share.expired, false);
  assert.equal((await service.publicResource(new Request(`http://local${created.share.urlPath}`))).status, 200);

  await service.delete({ id: created.share.id });
  assert.equal(store.getById(created.share.id), undefined);
  assert.equal((await service.publicResource(new Request(`http://local${created.share.urlPath}`))).status, 404);
  await assert.rejects(() => fs.stat(store.shareDir(created.share.id)), (error) => error.code === 'ENOENT');
  await assert.rejects(() => service.delete({ id: created.share.id }), (error) => error.code === 'share_not_found');
});

test('share service rejects invalid requests with stable codes', async (t) => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  t.after(async () => { await fixture.cleanup(); });
  const { service } = fixture.createService();

  await assert.rejects(
    () => service.create({ sessionId: 'session-test', messageIds: [], expiresAt: null }),
    (error) => error.code === 'no_messages',
  );
  await assert.rejects(
    () => service.create({ sessionId: 'session-test', messageIds: ['missing'], expiresAt: null }),
    (error) => error.code === 'message_not_found',
  );
  await assert.rejects(
    () => service.create({ sessionId: 'session-test', messageIds: ['u1'], expiresAt: new Date(Date.now() - 5000).toISOString() }),
    (error) => error.code === 'invalid_expiry',
  );
  await assert.rejects(
    () => service.create({
      sessionId: 'session-test', messageIds: ['u2'], expiresAt: null,
      attachments: [{ messageId: 'u2', attachmentId: 'sha256:missing' }],
    }),
    (error) => error.code === 'attachment_missing',
  );
  await assert.rejects(
    () => service.create({ sessionId: 'session-test', messageIds: ['u1'], expiresAt: null, workspaceFiles: ['../outside.txt'] }),
    (error) => error.code === 'file_outside_workspace',
  );
  await assert.rejects(
    () => service.sessionContext({}),
    (error) => error.code === 'session_not_found',
  );
  await assert.rejects(
    () => service.update({ id: 'missing', title: 'x' }),
    (error) => error.code === 'share_not_found',
  );
});

test('cancelling share creation stops Office conversion and leaves no orphan share', async (t) => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  t.after(async () => { await fixture.cleanup(); });
  const { service, store, officeKit } = fixture.createService();
  await store.init();
  const controller = new AbortController();
  let conversionStarted = false;
  officeKit.convert = async (_request, signal) => {
    conversionStarted = true;
    await new Promise((_resolve, reject) => {
      const fail = () => {
        const error = new Error('Aborted');
        error.name = 'AbortError';
        reject(error);
      };
      if (signal.aborted) fail();
      else signal.addEventListener('abort', fail, { once: true });
    });
  };
  const pending = service.create({
    sessionId: 'session-test', messageIds: ['a1'], expiresAt: null,
    includeFiles: true, workspaceFiles: ['report.docx'],
  }, { signal: controller.signal });
  const deadline = Date.now() + 2000;
  while (!conversionStarted && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(conversionStarted, true);
  controller.abort();
  await assert.rejects(pending, (error) => error.name === 'AbortError' || error.code === 'cancelled');
  assert.equal(store.list().length, 0);
  assert.deepEqual(await fs.readdir(store.sharesDir), []);

  const alreadyAborted = new AbortController();
  alreadyAborted.abort();
  await assert.rejects(
    () => service.create({
      sessionId: 'session-test', messageIds: ['a1'], expiresAt: null, workspaceFiles: ['notes.md'],
    }, { signal: alreadyAborted.signal }),
    (error) => error.name === 'AbortError' || error.code === 'cancelled',
  );
  assert.equal(store.list().length, 0);
});

test('data persists across store restarts and corrupt metadata is backed up', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const store = new ShareStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await store.init();
  const share = await store.create({
    title: 'Persisted',
    expiresAt: null,
    locale: 'en',
    sessionId: 'session-test',
    sessionTitle: 'Test session',
    messages: [{ id: 'u1', role: 'user', time: 1, text: 'hello', attachments: [] }],
    files: [{
      id: 'file1', name: 'hello.txt', kind: 'text', mime: 'text/plain; charset=utf-8', ext: 'txt',
      bytes: 5, data: Buffer.from('hello'), source: 'workspace', sourcePath: 'hello.txt',
    }],
  });
  const reopened = new ShareStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await reopened.init();
  assert.equal(reopened.list().length, 1);
  assert.equal(reopened.getByToken(share.token).title, 'Persisted');
  assert.equal((await reopened.readStoredFile(share.id, 'file1.txt')).toString(), 'hello');

  await fs.writeFile(path.join(fixture.dataDir, 'shares.json'), '{broken', 'utf8');
  const damaged = new ShareStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await damaged.init();
  assert.equal(damaged.list().length, 0);
  const entries = await fs.readdir(fixture.dataDir);
  assert.ok(entries.some((entry) => entry.startsWith('shares.json.corrupt-')));
});

test('oversized or hostile file selections are refused before anything is stored', async (t) => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  t.after(async () => { await fixture.cleanup(); });
  const { service, store } = fixture.createService();

  await assert.rejects(
    () => service.create({
      sessionId: 'session-test', messageIds: ['a1'], expiresAt: null, workspaceFiles: ['big.txt'],
    }),
    (error) => error.code === 'file_too_large',
  );
  assert.equal(store.list().length, 0);
});

test('workspace file candidates come from message references even when the workspace has thousands of unrelated files', async (t) => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  t.after(async () => { await fixture.cleanup(); });
  await fs.mkdir(path.join(fixture.cwd, 'bulk'), { recursive: true });
  await Promise.all(Array.from({ length: 450 }, (_, index) => (
    fs.writeFile(path.join(fixture.cwd, 'bulk', `a-${String(index).padStart(3, '0')}.txt`), 'unrelated\n', 'utf8')
  )));
  const { service, store } = fixture.createService();

  const context = await service.sessionContext({ sessionId: 'session-test' });
  // The old whole-workspace listing stopped at 400 files. Related files are
  // resolved directly from messages and are not affected by that bound.
  assert.ok((await listWorkspaceFiles(fixture.cwd)).length <= 400);
  assert.deepEqual(context.workspaceFiles.map((file) => file.path), ['notes.md', 'report.docx']);
  assert.ok(context.workspaceFiles.every((file) => file.messageIds.length === 1 && file.messageIds[0] === 'a1'));
  assert.ok(context.workspaceFiles.every((file) => Object.keys(file).sort().join(',') === 'bytes,ext,kind,messageIds,mime,name,path'));
  assert.ok(!context.workspaceFiles.some((file) => file.path.startsWith('bulk/')));

  // An existing, otherwise shareable file is still refused when only an
  // unrelated message is selected. Relation is evaluated per selected message.
  await assert.rejects(
    () => service.create({ sessionId: 'session-test', messageIds: ['u1'], expiresAt: null, workspaceFiles: ['notes.md'] }),
    (error) => error.code === 'workspace_file_not_related',
  );
  await assert.rejects(
    () => service.create({ sessionId: 'session-test', messageIds: ['a1'], expiresAt: null, workspaceFiles: ['plain.txt'] }),
    (error) => error.code === 'workspace_file_not_related',
  );
  assert.equal(store.list().length, 0);
});

test('deliverable links with absolute paths, spaces, and CJK names resolve without unrelated files', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const deliverables = path.join(fixture.cwd, 'deliverables', 'roi study');
  await fs.mkdir(deliverables, { recursive: true });
  const workbook = path.join(deliverables, 'GPT用户直充_Token差价_ROI测算模板.xlsx');
  const notes = path.join(deliverables, '新业务模式_测算口径与结论.md');
  await fs.writeFile(workbook, 'fake spreadsheet', 'utf8');
  await fs.writeFile(notes, '# 结论\n', 'utf8');
  await fs.writeFile(path.join(deliverables, 'build_direct_model.py'), 'print("not a deliverable")\n', 'utf8');

  const workbookForward = workbook.split(path.sep).join('/');
  const notesForward = notes.split(path.sep).join('/');
  const events = [
    {
      type: 'assistant/message', seq: 1, time: 1,
      data: { turn: 5, message: { id: 'final-answer', role: 'assistant', content: [{ type: 'text',
        text: `已输出两个文件：\n\n- [工作簿](<${workbookForward}>)\n- [测算结论](<${notesForward}>)` }] } },
    },
    {
      type: 'deliverables/presented', seq: 2, time: 2,
      data: { turn: 5, callId: 'present-1', files: [{ path: workbook, description: '工作簿' }, { path: notes, description: '说明' }] },
    },
  ];
  const messages = scanSessionMessages(events);
  const files = await listMessageWorkspaceFiles(fixture.cwd, { events }, messages);
  assert.deepEqual(files.map((file) => file.path), [
    'deliverables/roi study/GPT用户直充_Token差价_ROI测算模板.xlsx',
    'deliverables/roi study/新业务模式_测算口径与结论.md',
  ]);
  assert.deepEqual(files.map((file) => file.name), ['GPT用户直充_Token差价_ROI测算模板.xlsx', '新业务模式_测算口径与结论.md']);
  assert.deepEqual(files.map((file) => file.kind), ['office', 'text']);
  assert.deepEqual(files.map((file) => file.messageIds), [['final-answer'], ['final-answer']]);
  assert.ok(!files.some((file) => file.name === 'build_direct_model.py'));

  // Exercise the real service boundary as well: the paths returned by the
  // context endpoint must be accepted for that selected message, persisted as
  // workspace files, and have an Office preview generated.
  fixture.events.push(...events);
  const { service, store, officeKit } = fixture.createService();
  const context = await service.sessionContext({ sessionId: 'session-test' });
  assert.deepEqual(context.workspaceFiles.map((file) => file.path), files.map((file) => file.path));
  const created = await service.create({
    sessionId: 'session-test', messageIds: ['final-answer'], title: '', expiresAt: null,
    locale: 'zh-CN', includeFiles: true, workspaceFiles: context.workspaceFiles.map((file) => file.path),
  });
  const stored = store.getById(created.share.id);
  assert.deepEqual(stored.files.map((file) => file.name).sort(), ['GPT用户直充_Token差价_ROI测算模板.xlsx', '新业务模式_测算口径与结论.md'].sort());
  assert.ok(stored.files.every((file) => file.source === 'workspace'));
  assert.deepEqual(officeKit.calls, ['xlsx']);
});

test('Markdown link extraction ignores code examples and remote URLs', async (t) => {
  const fixture = prepareShareFixture();
  await fixture.writeWorkspace();
  t.after(async () => { await fixture.cleanup(); });
  const events = [
    {
      type: 'assistant/message', seq: 1, time: 1,
      data: { turn: 2, message: { id: 'examples', role: 'assistant', content: [{ type: 'text', text: [
        'Example code: `[not a file](plain.txt)`',
        '```md',
        '[also an example](photo.png)',
        '```',
        'Remote links never become workspace files: [web](https://example.com/report.docx), [mail](mailto:a@example.com).',
        'Outside the workspace: [outside](../outside.txt).',
        'Inline code like `[still code](notes.md)` is ignored too.',
      ].join('\n\n') }] } },
    },
  ];
  const messages = scanSessionMessages(events);
  assert.deepEqual(await listMessageWorkspaceFiles(fixture.cwd, { events }, messages), []);
});

test('the host entry registers the new Share routes with cleanup and starts unconfigured', async (t) => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-share-entry-'));
  t.after(async () => { await fs.rm(dataDir, { recursive: true, force: true }); });
  const fetchRoutes = [];
  const webRoutes = [];
  const cleanups = [];
  const ctx = {
    logger: { warn() {} },
    get() { return undefined; },
    effect(callback) {
      const dispose = callback();
      if (typeof dispose === 'function') cleanups.push(dispose);
    },
    webServer: {
      register(route) {
        webRoutes.push(route);
        return async () => {};
      },
    },
    connection: {
      fetch: {
        register(route) {
          fetchRoutes.push(route);
          return async () => {};
        },
      },
    },
  };
  await applyPlugin(ctx, { dataDir });
  assert.deepEqual(
    fetchRoutes.map((route) => route.path).sort(),
    [
      '/api/share.create', '/api/share.delete', '/api/share.image.create', '/api/share.image.delete',
      '/api/share.image.read', '/api/share.image.source', '/api/share.list', '/api/share.session',
      '/api/share.settings.get', '/api/share.settings.save', '/api/share.update',
    ].sort(),
  );
  assert.ok(fetchRoutes.every((route) => route.methods.includes('POST')));
  assert.ok(fetchRoutes.filter((route) => route.path !== '/api/share.image.create').every((route) => route.requestBody === 'buffered'));
  assert.equal(fetchRoutes.find((route) => route.path === '/api/share.image.create').requestBody, 'streaming');
  assert.equal(webRoutes.length, 1);
  assert.equal(webRoutes[0].path, '/s');
  assert.equal(webRoutes[0].auth, 'anonymous');

  const settingsFile = JSON.parse(await fs.readFile(path.join(dataDir, 'settings.json'), 'utf8'));
  assert.equal(settingsFile.mode, null);

  const byPath = (pathname) => fetchRoutes.find((route) => route.path === pathname);
  const bad = await byPath('/api/share.list').fetch(new Request('http://localhost/api/share.list', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad',
  }));
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'bad_request');

  const current = await byPath('/api/share.settings.get').fetch(new Request('http://localhost/api/share.settings.get', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  }));
  assert.equal(current.status, 200);
  const payload = await current.json();
  assert.equal(payload.settings.mode, null);
  assert.equal(payload.status.status, 'unconfigured');

  await Promise.all(cleanups.map((dispose) => Promise.resolve(dispose())));
});

test('markdown resolves images only through the provided image resolver', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZU8AAAAASUVORK5CYII=';
  const html = renderMarkdown(
    '![shot](photo.png)\n\n![remote](https://example.com/x.png)\n\n`![inline](photo.png)`',
    { imageResolver: (target) => target === 'photo.png' ? png : null },
  );
  assert.match(html, /<img src="data:image\/png;base64,[A-Za-z0-9+/=]+" alt="shot">/);
  assert.doesNotMatch(html, /<img[^>]*remote/);
  assert.match(html, /<code>!\[inline\]\(photo\.png\)<\/code>/);
});

test('link viewers share the same warm light theme as exported images', () => {
  const local = renderSharePage({
    token: 'theme-test',
    title: 'Theme check',
    createdAt: '2026-12-17T00:00:00.000Z',
    expiresAt: null,
    locale: 'zh-CN',
    messages: [{ id: 'm1', role: 'assistant', time: 1, text: 'Body', attachments: [] }],
    files: [],
  });
  const oss = renderOssViewerPage({ locale: 'zh-CN' });
  for (const page of [local, oss]) {
    assert.match(page, /--bg:\s*#f7f3ea/i);
    assert.match(page, /--surface:\s*#fffdf8/i);
    assert.match(page, /--text:\s*#333333/i);
    assert.match(page, /--accent:\s*#946036/i);
    assert.doesNotMatch(page, /prefers-color-scheme:\s*dark/i);
    assert.doesNotMatch(page, /class="eyebrow"/);
  }
});
