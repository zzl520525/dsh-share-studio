import fs from 'node:fs/promises';
import path from 'node:path';
import { ShareError, newShareId, normalizeTitle } from './util.js';

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 30_000;
export const MAX_IMAGE_PIXELS = 64_000_000;
const IMAGE_FORMAT = 1;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isImageRecord(image) {
  return isObject(image)
    && typeof image.id === 'string' && image.id !== ''
    && typeof image.title === 'string'
    && typeof image.createdAt === 'string'
    && typeof image.storedName === 'string'
    && Number.isFinite(image.bytes) && image.bytes > 0
    && Number.isFinite(image.width) && image.width > 0
    && Number.isFinite(image.height) && image.height > 0;
}

/** Read the IHDR dimensions of a PNG without decoding its pixels. */
export function parsePngDimensions(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24) return null;
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  if (buffer.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) return null;
  return { width, height };
}

/**
 * Durable store for locally generated conversation images. These records are
 * never uploaded to a public service; owners download them through the
 * authenticated Host API.
 */
export class ImageStore {
  constructor({ dataDir, logger }) {
    this.dataDir = path.resolve(dataDir);
    this.stateFile = path.join(this.dataDir, 'images.json');
    this.imagesDir = path.join(this.dataDir, 'images');
    this.logger = logger;
    this.images = new Map();
    this.order = [];
    this._queue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.imagesDir, { recursive: true });
    let text;
    try {
      text = await fs.readFile(this.stateFile, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') return;
      throw error;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
      if (!isObject(parsed) || parsed.format !== IMAGE_FORMAT || !Array.isArray(parsed.images)) {
        throw new Error('Unsupported image store format');
      }
    } catch (error) {
      this.logger?.warn?.(`conversation-share: ${this.stateFile} is unreadable (${error instanceof Error ? error.message : String(error)}); starting with an empty image list and keeping a backup`);
      try {
        await fs.rename(this.stateFile, `${this.stateFile}.corrupt-${Date.now()}`);
      } catch {
        // Keep the damaged file rather than deleting it.
      }
      return;
    }
    for (const candidate of parsed.images) {
      if (!isImageRecord(candidate) || this.images.has(candidate.id)) {
        this.logger?.warn?.('conversation-share: skipped an invalid stored image record');
        continue;
      }
      this.images.set(candidate.id, candidate);
      this.order.push(candidate.id);
    }
  }

  list() {
    return this.order.map((id) => this.images.get(id)).filter(Boolean);
  }

  getById(id) {
    return this.images.get(id);
  }

  imageDir(id) {
    return path.join(this.imagesDir, id);
  }

  async create({ title, sessionId, sessionTitle, messageCount, locale, png, signal }) {
    if (!Buffer.isBuffer(png) && !(png instanceof Uint8Array)) {
      throw new ShareError('image_invalid', 400, 'The generated image is not a PNG file');
    }
    const buffer = Buffer.isBuffer(png) ? png : Buffer.from(png);
    if (buffer.length === 0) throw new ShareError('image_invalid', 400, 'The generated image is empty');
    if (buffer.length > MAX_IMAGE_BYTES) throw new ShareError('image_too_large', 413, 'The generated image is too large');
    const dimensions = parsePngDimensions(buffer);
    if (dimensions === null) throw new ShareError('image_invalid', 400, 'The generated image is not a valid PNG file');
    if (dimensions.width > MAX_IMAGE_SIDE || dimensions.height > MAX_IMAGE_SIDE || dimensions.width * dimensions.height > MAX_IMAGE_PIXELS) {
      throw new ShareError('image_invalid', 400, 'The generated image has unsupported dimensions');
    }
    const id = newShareId();
    const dir = this.imageDir(id);
    const storedName = 'image.png';
    const now = new Date().toISOString();
    const record = {
      id,
      title: normalizeTitle(title) || 'Shared conversation image',
      createdAt: now,
      sessionId: typeof sessionId === 'string' ? sessionId : '',
      sessionTitle: normalizeTitle(sessionTitle),
      messageCount: Number.isFinite(messageCount) ? messageCount : 0,
      locale: typeof locale === 'string' ? locale : 'en',
      bytes: buffer.length,
      width: dimensions.width,
      height: dimensions.height,
      storedName,
    };
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, storedName), buffer, { flag: 'wx' });
      await this._enqueue(async () => {
        const nextImages = new Map(this.images);
        nextImages.set(id, record);
        const nextOrder = [id, ...this.order];
        await this._writeState(nextOrder, nextImages);
        this.images = nextImages;
        this.order = nextOrder;
      });
      return record;
    } catch (error) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  }

  async readImage(id) {
    const record = this.images.get(id);
    if (record === undefined) throw new ShareError('image_not_found', 404, 'Image not found');
    try {
      return await fs.readFile(path.join(this.imageDir(record.id), record.storedName));
    } catch (error) {
      if (error?.code === 'ENOENT') throw new ShareError('image_not_found', 404, 'Image data is missing');
      throw error;
    }
  }

  async delete(id) {
    const removed = await this._enqueue(async () => {
      const existing = this.images.get(id);
      if (existing === undefined) throw new ShareError('image_not_found', 404, 'Image not found');
      const nextImages = new Map(this.images);
      nextImages.delete(id);
      const nextOrder = this.order.filter((candidate) => candidate !== id);
      await this._writeState(nextOrder, nextImages);
      this.images = nextImages;
      this.order = nextOrder;
      return existing;
    });
    try {
      await fs.rm(this.imageDir(id), { recursive: true, force: true });
    } catch (error) {
      this.logger?.warn?.(`conversation-share: removed image ${id}, but could not remove its file: ${error instanceof Error ? error.message : String(error)}`);
    }
    return removed;
  }

  _enqueue(task) {
    const run = this._queue.then(task, task);
    this._queue = run.then(() => undefined, () => undefined);
    return run;
  }

  async _writeState(order, images) {
    await fs.mkdir(this.dataDir, { recursive: true });
    const body = JSON.stringify({
      format: IMAGE_FORMAT,
      images: order.map((id) => images.get(id)).filter(Boolean),
    }, null, 2);
    const temporary = `${this.stateFile}.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`;
    try {
      await fs.writeFile(temporary, body, 'utf8');
      await fs.rename(temporary, this.stateFile);
    } catch (error) {
      await fs.rm(temporary, { force: true }).catch(() => {});
      throw error;
    }
  }
}
