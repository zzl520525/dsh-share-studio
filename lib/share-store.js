import fs from 'node:fs/promises';
import path from 'node:path';
import {
  FORMAT_VERSION, ShareError, newShareId, newToken, normalizeTitle,
  resolveStoredPath, sanitizeFileName, storageExtension, throwIfAborted,
} from './util.js';

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isShareRecord(share) {
  return isObject(share)
    && typeof share.id === 'string' && share.id !== ''
    && typeof share.token === 'string' && share.token !== ''
    && typeof share.title === 'string'
    && Array.isArray(share.messages)
    && Array.isArray(share.files)
    && share.messages.every((message) => isObject(message)
      && typeof message.id === 'string' && typeof message.role === 'string'
      && typeof message.text === 'string' && Array.isArray(message.attachments))
    && share.files.every((file) => isObject(file)
      && typeof file.id === 'string' && typeof file.name === 'string'
      && typeof file.kind === 'string' && typeof file.storedName === 'string')
    && (share.mode === undefined || typeof share.mode === 'string')
    && (share.publicUrl === undefined || share.publicUrl === null || typeof share.publicUrl === 'string')
    && (share.provider === undefined || share.provider === null || isObject(share.provider));
}

/**
 * Durable share storage. Metadata lives in `<dataDir>/shares.json`; each share's
 * copied files live in `<dataDir>/shares/<shareId>/`. Writes are serialized and
 * published through an atomic rename, so a failed write leaves the prior state.
 */
export class ShareStore {
  constructor({ dataDir, logger }) {
    this.dataDir = path.resolve(dataDir);
    this.stateFile = path.join(this.dataDir, 'shares.json');
    this.sharesDir = path.join(this.dataDir, 'shares');
    this.logger = logger;
    this.shares = new Map();
    this.order = [];
    this._queue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.sharesDir, { recursive: true });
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
      if (!isObject(parsed) || parsed.format !== FORMAT_VERSION || !Array.isArray(parsed.shares)) {
        throw new Error('Unsupported share store format');
      }
    } catch (error) {
      this.logger?.warn?.(`conversation-share: ${this.stateFile} is unreadable (${error instanceof Error ? error.message : String(error)}); starting with an empty link list and keeping a backup`);
      try {
        await fs.rename(this.stateFile, `${this.stateFile}.corrupt-${Date.now()}`);
      } catch {
        // Keeping the damaged file in place is safer than deleting it.
      }
      return;
    }
    const shares = new Map();
    const order = [];
    for (const candidate of parsed.shares) {
      if (!isShareRecord(candidate) || shares.has(candidate.id)) {
        this.logger?.warn?.('conversation-share: skipped an invalid stored share record');
        continue;
      }
      shares.set(candidate.id, {
        ...candidate,
        mode: typeof candidate.mode === 'string' && candidate.mode !== '' ? candidate.mode : 'legacy',
        publicUrl: typeof candidate.publicUrl === 'string' && candidate.publicUrl !== '' ? candidate.publicUrl : null,
        provider: isObject(candidate.provider) ? candidate.provider : null,
      });
      order.push(candidate.id);
    }
    this.shares = shares;
    this.order = order;
  }

  list() {
    return this.order.map((id) => this.shares.get(id)).filter(Boolean);
  }

  getById(id) {
    return this.shares.get(id);
  }

  getByToken(token) {
    for (const share of this.shares.values()) {
      if (share.token === token) return share;
    }
    return undefined;
  }

  shareDir(id) {
    return path.join(this.sharesDir, id);
  }

  async readStoredFile(shareId, storedName) {
    const fullPath = resolveStoredPath(this.shareDir(shareId), storedName);
    try {
      return await fs.readFile(fullPath);
    } catch (error) {
      if (error?.code === 'ENOENT') throw new ShareError('file_not_found', 404, 'Shared file is missing');
      throw error;
    }
  }

  /**
   * Persist one prepared share. Files are written first; metadata is appended only
   * after every file exists, and a failed create removes the partial directory.
   */
  async create(draft, options = {}) {
    const signal = options.signal;
    throwIfAborted(signal);
    const id = newShareId();
    const token = newToken();
    const now = new Date().toISOString();
    const dir = this.shareDir(id);
    try {
      await fs.mkdir(dir, { recursive: true });
      throwIfAborted(signal);
      const files = [];
      for (const draftFile of draft.files) {
        throwIfAborted(signal);
        const ext = storageExtension(draftFile.ext);
        const storedName = `${draftFile.id}.${ext}`;
        await fs.writeFile(path.join(dir, storedName), draftFile.data, { flag: 'wx' });
        throwIfAborted(signal);
        let preview = null;
        if (draftFile.previewData !== undefined && draftFile.previewData !== null) {
          const previewName = `${draftFile.id}.preview.pdf`;
          await fs.writeFile(path.join(dir, previewName), draftFile.previewData, { flag: 'wx' });
          throwIfAborted(signal);
          preview = {
            storedName: previewName,
            mime: 'application/pdf',
            bytes: draftFile.previewData.length,
          };
        }
        const file = {
          id: draftFile.id,
          name: sanitizeFileName(draftFile.name),
          kind: draftFile.kind,
          mime: draftFile.mime,
          ext,
          bytes: draftFile.bytes,
          storedName,
          preview,
          source: draftFile.source,
        };
        if (typeof draftFile.sourcePath === 'string' && draftFile.sourcePath !== '') {
          file.sourcePath = draftFile.sourcePath;
        }
        files.push(file);
      }
      const share = {
        id,
        token,
        title: normalizeTitle(draft.title) || 'Shared conversation',
        createdAt: now,
        updatedAt: now,
        expiresAt: draft.expiresAt ?? null,
        locale: draft.locale ?? 'en',
        sessionId: draft.sessionId,
        sessionTitle: normalizeTitle(draft.sessionTitle),
        messages: draft.messages.map((message) => ({
          id: message.id,
          role: message.role,
          time: message.time,
          text: message.text,
          attachments: [...message.attachments],
        })),
        files,
        mode: typeof draft.mode === 'string' && draft.mode !== '' ? draft.mode : 'legacy',
        publicUrl: typeof draft.publicUrl === 'string' && draft.publicUrl !== '' ? draft.publicUrl : null,
        provider: isObject(draft.provider) ? draft.provider : null,
      };
      await this._enqueue(async () => {
        throwIfAborted(signal);
        const nextShares = new Map(this.shares);
        nextShares.set(id, share);
        const nextOrder = [id, ...this.order];
        await this._writeState(nextOrder, nextShares);
        this.shares = nextShares;
        this.order = nextOrder;
      });
      return share;
    } catch (error) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  }

  async update(id, patch) {
    return this._enqueue(async () => {
      const existing = this.shares.get(id);
      if (existing === undefined) throw new ShareError('share_not_found', 404, 'Share not found');
      const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      const nextShares = new Map(this.shares);
      nextShares.set(id, updated);
      await this._writeState(this.order, nextShares);
      this.shares = nextShares;
      return updated;
    });
  }

  async delete(id) {
    const removed = await this._enqueue(async () => {
      const existing = this.shares.get(id);
      if (existing === undefined) throw new ShareError('share_not_found', 404, 'Share not found');
      const nextShares = new Map(this.shares);
      nextShares.delete(id);
      const nextOrder = this.order.filter((candidate) => candidate !== id);
      await this._writeState(nextOrder, nextShares);
      this.shares = nextShares;
      this.order = nextOrder;
      return existing;
    });
    try {
      await fs.rm(this.shareDir(id), { recursive: true, force: true });
    } catch (error) {
      this.logger?.warn?.(`conversation-share: removed share ${id}, but could not remove its files: ${error instanceof Error ? error.message : String(error)}`);
    }
    return removed;
  }

  _enqueue(task) {
    const run = this._queue.then(task, task);
    this._queue = run.then(() => undefined, () => undefined);
    return run;
  }

  async _writeState(order, shares) {
    await fs.mkdir(this.dataDir, { recursive: true });
    const body = JSON.stringify({
      format: FORMAT_VERSION,
      shares: order.map((id) => shares.get(id)).filter(Boolean),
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
