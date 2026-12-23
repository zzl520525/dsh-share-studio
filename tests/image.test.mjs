import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ImageStore, parsePngDimensions, MAX_IMAGE_BYTES } from '../lib/image-store.js';
import { prepareShareFixture } from './fixtures.mjs';

function makePng(width = 20, height = 12, extra = 0) {
  const buffer = Buffer.alloc(33 + extra);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

test('image mode resolves message HTML and stores an immutable local PNG', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const imageStore = new ImageStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await imageStore.init();
  const { service } = fixture.createService({ mode: 'image', imageStore });
  const source = await service.imageSource({
    sessionId: 'session-test',
    messageIds: ['u1', 'u2'],
    mode: 'image',
  });
  assert.equal(source.messages.length, 2);
  assert.equal(source.messages[0].text, 'Hello **world**');
  assert.match(source.messages[0].html, /<strong>world<\/strong>/);
  assert.equal(source.messages[1].hasAttachments, true);
  assert.equal('files' in source, false);

  const png = makePng(20, 12);
  const created = await service.createImage({
    sessionId: 'session-test',
    messageIds: ['u1'],
    title: 'Exported image',
    mode: 'image',
    imageBase64: png.toString('base64'),
    locale: 'en',
  });
  assert.equal(created.image.title, 'Exported image');
  assert.equal(created.image.width, 20);
  assert.equal(created.image.height, 12);
  assert.equal(created.image.bytes, png.length);
  assert.equal(created.image.messageCount, 1);
  assert.equal('dataBase64' in created, false);
  assert.equal('files' in created, false);

  const bytes = await imageStore.readImage(created.image.id);
  assert.deepEqual(bytes, png);
  const read = await service.readImage({ id: created.image.id });
  assert.equal(read.dataBase64, png.toString('base64'));
  const list = service.list();
  assert.equal(list.mode, 'image');
  assert.equal(list.images.length, 1);
  assert.equal(list.images[0].title, 'Exported image');

  await service.deleteImage({ id: created.image.id });
  assert.equal(service.list().images.length, 0);
  await assert.rejects(() => imageStore.readImage(created.image.id), (error) => error.code === 'image_not_found');
});

test('image mode embeds workspace Markdown images and image attachments without leaking outside files', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  await fs.writeFile(path.join(fixture.cwd, 'photo.png'), fixture.imageBytes);
  await fs.writeFile(path.join(fixture.root, 'outside.png'), fixture.imageBytes);
  const absolutePhoto = path.join(fixture.cwd, 'photo.png');
  fixture.events.push({
    type: 'assistant/message', seq: 100, time: 1_700_000_100_000,
    data: {
      message: {
        id: 'image-markdown',
        role: 'assistant',
        content: [{
          type: 'text',
          text: `Before ![shot](photo.png) absolute ![abs](${absolutePhoto}) after ![outside](../outside.png)`,
        }],
      },
      stream: [],
    },
  });
  const { service } = fixture.createService({ mode: 'image' });
  const source = await service.imageSource({
    sessionId: 'session-test', messageIds: ['image-markdown', 'u2'], mode: 'image',
  });
  const markdown = source.messages.find((message) => message.id === 'image-markdown');
  assert.match(markdown.html, /<img src="data:image\/png;base64,[A-Za-z0-9+/=]+" alt="shot">/);
  assert.match(markdown.html, /<img src="data:image\/png;base64,[A-Za-z0-9+/=]+" alt="abs">/);
  assert.doesNotMatch(markdown.html, /alt="outside"/);
  assert.equal(markdown.hasImages, true);
  assert.equal(markdown.hasOmittedFiles, false);

  const attachment = source.messages.find((message) => message.id === 'u2');
  assert.equal(attachment.hasAttachments, true);
  assert.equal(attachment.hasOmittedFiles, true);
  assert.equal(attachment.hasImages, true);
  assert.match(attachment.html, /<p class="dsh-export-attachment-image"><img src="data:image\/png;base64,[A-Za-z0-9+/=]+"/);
});

test('image mode rejects malformed files, oversized payloads, wrong modes and missing messages', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const imageStore = new ImageStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await imageStore.init();
  const { service } = fixture.createService({ mode: 'image', imageStore });
  const baseBody = {
    sessionId: 'session-test',
    messageIds: ['u1'],
    mode: 'image',
  };
  await assert.rejects(
    () => service.createImage({ ...baseBody, imageBase64: Buffer.from('not a png').toString('base64') }),
    (error) => error.code === 'image_invalid',
  );
  await assert.rejects(
    () => service.createImage({ ...baseBody, imageBase64: 'not base64!!!' }),
    (error) => error.code === 'image_invalid',
  );
  await assert.rejects(
    () => service.createImage({ ...baseBody, messageIds: ['missing'], imageBase64: makePng().toString('base64') }),
    (error) => error.code === 'message_not_found',
  );
  await assert.rejects(
    () => service.createImage({ ...baseBody, messageIds: [], imageBase64: makePng().toString('base64') }),
    (error) => error.code === 'no_messages',
  );
  const tooLarge = Buffer.alloc(MAX_IMAGE_BYTES + 1, 1);
  await assert.rejects(
    () => imageStore.create({ title: 'large', sessionId: 's', messageCount: 1, png: tooLarge }),
    (error) => error.code === 'image_too_large',
  );

  const other = fixture.createService({ mode: 'oss', imageStore });
  await assert.rejects(
    () => other.service.imageSource({ sessionId: 'session-test', messageIds: ['u1'] }),
    (error) => error.code === 'mode_changed',
  );
});

test('PNG header parsing rejects non-PNG data and extracts dimensions', () => {
  assert.equal(parsePngDimensions(Buffer.from('not png')), null);
  assert.deepEqual(parsePngDimensions(makePng(640, 480)), { width: 640, height: 480 });
});

test('image store persists across restarts and backs up corrupt metadata', async (t) => {
  const fixture = prepareShareFixture();
  t.after(async () => { await fixture.cleanup(); });
  const store = new ImageStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await store.init();
  const created = await store.create({
    title: 'Persisted', sessionId: 'session-test', messageCount: 2, locale: 'en', png: makePng(8, 9),
  });
  const reopened = new ImageStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await reopened.init();
  assert.equal(reopened.list().length, 1);
  assert.equal(reopened.getById(created.id).title, 'Persisted');
  await (await import('node:fs/promises')).writeFile(`${fixture.dataDir}/images.json`, '{broken', 'utf8');
  const damaged = new ImageStore({ dataDir: fixture.dataDir, logger: fixture.logger });
  await damaged.init();
  assert.equal(damaged.list().length, 0);
});
