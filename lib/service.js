import path from 'node:path';
import {
  MAX_TITLE_LENGTH, ShareError, contentDisposition, escapeHtml, isExpired,
  makeSnippet, normalizeLocaleTag, normalizeTitle, parseExpiry, throwIfAborted,
} from './util.js';
import { prepareShare } from './create-share.js';
import { readSessionSource, summarizeMessage } from './session-source.js';
import { resolveImageRequest } from './image-source.js';
import { renderMarkdown } from './markdown.js';
import {
  localeFromAcceptLanguage, renderExpiredPage, renderNotFoundPage,
  renderNoticePage, renderSharePage, viewerStrings,
} from './viewer.js';
import { MAX_IMAGE_BYTES } from './image-store.js';

export const PUBLIC_PREFIX = '/s';
const MAX_TEXT_PREVIEW_BYTES = 128 * 1024;
const VIEWER_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "img-src 'self'",
  "style-src 'unsafe-inline'",
  "frame-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value, code, message) {
  if (typeof value !== 'string' || value.trim() === '') throw new ShareError(code, 400, message);
  return value;
}

function htmlResponse(status, html) {
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'content-security-policy': VIEWER_CONTENT_SECURITY_POLICY,
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
    },
  });
}

function textResponse(status, text) {
  return new Response(text, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function decodePngBase64(value) {
  if (typeof value !== 'string' || value === '') throw new ShareError('image_invalid', 400, 'The generated image is required');
  const encoded = value.replace(/\s+/g, '');
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new ShareError('image_invalid', 400, 'The generated image is not valid base64');
  }
  const estimated = Math.floor((encoded.length * 3) / 4) - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0);
  if (estimated > MAX_IMAGE_BYTES) throw new ShareError('image_too_large', 413, 'The generated image is too large');
  return Buffer.from(encoded, 'base64');
}

/**
 * One Host service for local and remote sharing. Owner-only APIs are exposed
 * through Connection's exact Fetch routes; only `/s` runs anonymously.
 */
export class ShareService {
  constructor({ ctx, store, settings, hosting, imageStore, ossPublisher, hostedPublisher, logger }) {
    this.ctx = ctx;
    this.store = store;
    this.settings = settings;
    this.hosting = hosting;
    this.imageStore = imageStore ?? null;
    this.ossPublisher = ossPublisher ?? null;
    this.hostedPublisher = hostedPublisher ?? null;
    this.logger = logger;
  }

  #mode() {
    return this.settings.get().mode;
  }

  #tunnelBaseUrl() {
    if (this.#mode() !== 'cloudflare') return null;
    const status = this.hosting.getStatus();
    return status.status === 'ready' && typeof status.baseUrl === 'string' && status.baseUrl !== ''
      ? status.baseUrl.replace(/\/+$/, '')
      : null;
  }

  #shareUrl(share) {
    if (share.mode === 'oss' || share.mode === 'frp') {
      return typeof share.publicUrl === 'string' && share.publicUrl !== '' ? share.publicUrl : null;
    }
    const base = this.#tunnelBaseUrl();
    return base === null ? null : `${base}/s/${share.token}`;
  }

  summarizeImage(image) {
    return {
      id: image.id,
      title: image.title,
      createdAt: image.createdAt,
      sessionId: image.sessionId ?? '',
      sessionTitle: image.sessionTitle ?? '',
      messageCount: image.messageCount ?? 0,
      bytes: image.bytes,
      width: image.width,
      height: image.height,
    };
  }

  summarize(share) {
    return {
      id: share.id,
      title: share.title,
      createdAt: share.createdAt,
      updatedAt: share.updatedAt,
      expiresAt: share.expiresAt ?? null,
      expired: isExpired(share),
      sessionId: share.sessionId,
      sessionTitle: share.sessionTitle ?? '',
      messageCount: share.messages.length,
      fileCount: share.files.length,
      snippet: makeSnippet(share.messages, 200),
      files: share.files.map((file) => ({
        id: file.id,
        name: file.name,
        kind: file.kind,
        bytes: file.bytes,
      })),
      mode: share.mode ?? 'legacy',
      url: this.#shareUrl(share),
      urlPath: share.mode === 'oss' || share.mode === 'frp' ? null : `${PUBLIC_PREFIX}/${share.token}`,
    };
  }

  list() {
    return {
      mode: this.#mode(),
      status: this.hosting.getStatus(),
      shares: this.store.list().map((share) => this.summarize(share)),
      images: this.imageStore === null ? [] : this.imageStore.list().map((image) => this.summarizeImage(image)),
    };
  }

  async settingsView() {
    return {
      settings: await this.settings.publicView(),
      status: this.hosting.getStatus(),
    };
  }

  async saveSettings(body) {
    const result = await this.settings.save(body);
    await this.hosting.apply();
    return {
      settings: result.settings,
      status: this.hosting.getStatus(),
    };
  }

  async sessionContext(body) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const sessionId = requireString(body.sessionId, 'session_not_found', 'Session id is required');
    const source = await readSessionSource(this.ctx, sessionId);
    return {
      sessionId,
      title: source.title ?? '',
      cwdName: typeof source.cwd === 'string' && source.cwd !== '' ? path.basename(source.cwd) : '',
      messages: source.messages.map(summarizeMessage),
      workspaceFiles: source.workspaceFiles,
      sharing: {
        mode: this.#mode(),
        status: this.hosting.getStatus(),
      },
    };
  }

  async imageSource(body, { signal } = {}) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const mode = this.#mode();
    if (mode === null) throw new ShareError('mode_unconfigured', 400, 'Choose a sharing method in Shares first');
    if (mode !== 'image') throw new ShareError('mode_changed', 409, 'The sharing method changed. Reopen the Share dialog.');
    if (body.mode !== undefined && body.mode !== 'image') throw new ShareError('mode_changed', 409, 'The sharing method changed. Reopen the Share dialog.');
    const resolved = await resolveImageRequest(this.ctx, body, { signal });
    return {
      title: resolved.title,
      sessionTitle: resolved.sessionTitle,
      messages: resolved.messages.map((message) => {
        let html = renderMarkdown(message.text, {
          imageResolver: (target) => (message.images ? message.images.get(target) ?? null : null),
        });
        for (const image of message.attachmentImages || []) {
          html += `<p class="dsh-export-attachment-image"><img src="${image.dataUrl}" alt="${escapeHtml(image.name)}"></p>`;
        }
        return {
          id: message.id,
          role: message.role,
          time: message.time,
          text: message.text,
          html,
          hasAttachments: message.hasAttachments,
          hasOmittedFiles: Boolean(message.hasOmittedFiles),
          hasImages: Boolean(
            (message.images && message.images.size > 0)
            || (message.attachmentImages && message.attachmentImages.length > 0),
          ),
        };
      }),
    };
  }

  async createImage(body, { signal } = {}) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const mode = this.#mode();
    if (mode === null) throw new ShareError('mode_unconfigured', 400, 'Choose a sharing method in Shares first');
    if (mode !== 'image') throw new ShareError('mode_changed', 409, 'The sharing method changed. Reopen the Share dialog.');
    if (body.mode !== undefined && body.mode !== 'image') throw new ShareError('mode_changed', 409, 'The sharing method changed. Reopen the Share dialog.');
    const resolved = await resolveImageRequest(this.ctx, body, { signal });
    throwIfAborted(signal);
    if (this.imageStore === null) throw new ShareError('host_unavailable', 500, 'Image storage is unavailable');
    const png = decodePngBase64(body.imageBase64);
    const image = await this.imageStore.create({
      title: resolved.title,
      sessionId: body.sessionId,
      sessionTitle: resolved.sessionTitle,
      messageCount: resolved.messages.length,
      locale: normalizeLocaleTag(body.locale),
      png,
      signal,
    });
    return { image: this.summarizeImage(image) };
  }

  async readImage(body) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const id = requireString(body.id, 'image_not_found', 'Image id is required');
    if (this.imageStore === null) throw new ShareError('host_unavailable', 500, 'Image storage is unavailable');
    const image = this.imageStore.getById(id);
    if (image === undefined) throw new ShareError('image_not_found', 404, 'Image not found');
    const bytes = await this.imageStore.readImage(id);
    return { image: this.summarizeImage(image), dataBase64: bytes.toString('base64') };
  }

  async deleteImage(body) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const id = requireString(body.id, 'image_not_found', 'Image id is required');
    if (this.imageStore === null) throw new ShareError('host_unavailable', 500, 'Image storage is unavailable');
    await this.imageStore.delete(id);
    return { deleted: true, id };
  }

  async create(body, { signal } = {}) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const mode = this.#mode();
    if (mode === null) throw new ShareError('mode_unconfigured', 400, 'Choose a sharing method in Shares first');
    if (mode === 'image') throw new ShareError('mode_changed', 409, 'Image mode creates an image instead of a link');
    if (body.mode !== undefined && body.mode !== mode) throw new ShareError('mode_changed', 409, 'The sharing method changed. Reopen the Share dialog.');
    if (mode === 'cloudflare') {
      const status = this.hosting.getStatus();
      if (status.status !== 'ready' || typeof status.baseUrl !== 'string' || status.baseUrl === '') {
        throw new ShareError('sharing_not_ready', 409, 'The Cloudflare tunnel is not ready yet. Check the tunnel status in Shares and try again.');
      }
    }
    const sessionId = requireString(body.sessionId, 'session_not_found', 'Session id is required');
    if (body.messageIds !== undefined && !Array.isArray(body.messageIds)) {
      throw new ShareError('no_messages', 400, 'Message ids must be an array');
    }
    if (body.title !== undefined && typeof body.title !== 'string') {
      throw new ShareError('invalid_title', 400, 'Title must be text');
    }
    if (body.title !== undefined && body.title.length > MAX_TITLE_LENGTH * 4) {
      throw new ShareError('invalid_title', 400, 'Title is too long');
    }
    if (body.attachments !== undefined && !Array.isArray(body.attachments)) {
      throw new ShareError('bad_request', 400, 'Attachments must be an array');
    }
    if (body.workspaceFiles !== undefined && !Array.isArray(body.workspaceFiles)) {
      throw new ShareError('bad_request', 400, 'Workspace files must be an array');
    }
    const expiresAt = parseExpiry(body.expiresAt);
    throwIfAborted(signal);
    const source = await readSessionSource(this.ctx, sessionId);
    throwIfAborted(signal);
    const draft = await prepareShare(this.ctx, { ...body, sessionId }, source, { signal });
    throwIfAborted(signal);
    const share = await this.store.create({
      ...draft,
      mode,
      expiresAt,
      locale: normalizeLocaleTag(body.locale),
      sessionTitle: source.title,
    }, { signal });

    if (signal && signal.aborted) {
      await this.#rollbackCreatedShare(share);
      throwIfAborted(signal);
    }

    if (mode === 'oss') {
      if (this.ossPublisher === null) {
        await this.#rollbackCreatedShare(share);
        throw new ShareError('host_unavailable', 500, 'OSS storage is unavailable');
      }
      let published;
      let cleanedUp = false;
      try {
        published = await this.ossPublisher.publishShare(share, { signal });
        if (signal && signal.aborted) throwIfAborted(signal);
        const updated = await this.store.update(share.id, {
          publicUrl: published.publicUrl,
          provider: published.provider,
        });
        if (signal && signal.aborted) {
          cleanedUp = true;
          await this.ossPublisher.deleteShare({ ...updated, ...published }).catch(() => {});
          await this.#rollbackCreatedShare(share);
          throwIfAborted(signal);
        }
        return {
          share: this.summarize(updated),
          status: this.hosting.getStatus(),
        };
      } catch (error) {
        if (published !== undefined && !cleanedUp) {
          await this.ossPublisher.deleteShare({ ...share, ...published }).catch(() => {});
        }
        if (!cleanedUp) await this.#rollbackCreatedShare(share);
        throw error;
      }
    }

    if (mode === 'frp') {
      if (this.hostedPublisher === null) {
        await this.#rollbackCreatedShare(share);
        throw new ShareError('host_unavailable', 500, 'The official hosted share service is unavailable');
      }
      let published;
      let cleanedUp = false;
      try {
        published = await this.hostedPublisher.publishShare(share, { signal });
        if (signal && signal.aborted) throwIfAborted(signal);
        const updated = await this.store.update(share.id, {
          publicUrl: published.publicUrl,
          provider: published.provider,
          expiresAt: published.expiresAt ?? share.expiresAt,
        });
        if (signal && signal.aborted) {
          cleanedUp = true;
          await this.hostedPublisher.deleteShare({ ...updated, ...published }).catch(() => {});
          await this.#rollbackCreatedShare(share);
          throwIfAborted(signal);
        }
        return {
          share: this.summarize(updated),
          status: this.hosting.getStatus(),
        };
      } catch (error) {
        if (published !== undefined && !cleanedUp) {
          await this.hostedPublisher.deleteShare({ ...share, ...published }).catch(() => {});
        }
        if (!cleanedUp) await this.#rollbackCreatedShare(share);
        throw error;
      }
    }

    return {
      share: this.summarize(share),
      status: this.hosting.getStatus(),
    };
  }

  async #rollbackCreatedShare(share) {
    try {
      await this.store.delete(share.id);
    } catch (error) {
      this.logger?.warn?.(`conversation-share: could not roll back failed share ${share.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async update(body) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const id = requireString(body.id, 'bad_request', 'Share id is required');
    const existing = this.store.getById(id);
    if (existing === undefined) throw new ShareError('share_not_found', 404, 'Share not found');
    const patch = {};
    if (Object.prototype.hasOwnProperty.call(body, 'title')) {
      if (typeof body.title !== 'string') throw new ShareError('invalid_title', 400, 'Title must be text');
      const title = normalizeTitle(body.title);
      if (title === '') throw new ShareError('invalid_title', 400, 'Title cannot be empty');
      patch.title = title;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'expiresAt')) {
      patch.expiresAt = parseExpiry(body.expiresAt);
    }
    if (Object.keys(patch).length === 0) throw new ShareError('bad_request', 400, 'No supported changes were provided');
    if (existing.mode === 'oss' && this.ossPublisher === null) {
      throw new ShareError('host_unavailable', 500, 'OSS storage is unavailable');
    }
    if (existing.mode === 'frp' && this.hostedPublisher === null) {
      throw new ShareError('host_unavailable', 500, 'The official hosted share service is unavailable');
    }
    let share;
    if (existing.mode === 'oss') {
      const candidate = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      try {
        await this.ossPublisher.refreshManifest(candidate);
      } catch (error) {
        throw error instanceof ShareError ? error : new ShareError('oss_update_failed', 502, `Could not update the encrypted OSS share: ${error instanceof Error ? error.message : String(error)}`);
      }
      share = await this.store.update(id, patch);
    } else if (existing.mode === 'frp') {
      const candidate = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      let updated;
      try {
        updated = await this.hostedPublisher.updateShare(candidate);
      } catch (error) {
        throw error instanceof ShareError ? error : new ShareError('hosted_update_failed', 502, `Could not update the official hosted share: ${error instanceof Error ? error.message : String(error)}`);
      }
      share = await this.store.update(id, {
        ...patch,
        ...(updated?.expiresAt ? { expiresAt: updated.expiresAt } : {}),
      });
    } else {
      share = await this.store.update(id, patch);
    }
    return {
      share: this.summarize(share),
      status: this.hosting.getStatus(),
    };
  }

  async delete(body) {
    if (!isObject(body)) throw new ShareError('bad_request', 400, 'Request body must be an object');
    const id = requireString(body.id, 'bad_request', 'Share id is required');
    const existing = this.store.getById(id);
    if (existing === undefined) throw new ShareError('share_not_found', 404, 'Share not found');
    if (existing.mode === 'oss') {
      if (this.ossPublisher === null) throw new ShareError('host_unavailable', 500, 'OSS storage is unavailable');
      try {
        await this.ossPublisher.deleteShare(existing);
      } catch (error) {
        throw error instanceof ShareError ? error : new ShareError('oss_delete_failed', 502, `Could not delete the OSS objects: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (existing.mode === 'frp') {
      if (this.hostedPublisher === null) {
        throw new ShareError('host_unavailable', 500, 'The official hosted share service is unavailable');
      }
      try {
        await this.hostedPublisher.deleteShare(existing);
      } catch (error) {
        throw error instanceof ShareError ? error : new ShareError('hosted_delete_failed', 502, `Could not delete the official hosted share: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    await this.store.delete(id);
    return { deleted: true, id };
  }

  async readTextPreviews(share) {
    const previews = {};
    for (const file of share.files) {
      if (file.kind !== 'text') continue;
      try {
        const bytes = await this.store.readStoredFile(share.id, file.storedName);
        previews[file.id] = {
          text: bytes.subarray(0, MAX_TEXT_PREVIEW_BYTES).toString('utf8'),
          truncated: bytes.length > MAX_TEXT_PREVIEW_BYTES,
          markdown: file.ext === 'md' || file.ext === 'markdown',
        };
      } catch {
        // The download link still works when a preview read fails.
      }
    }
    return previews;
  }

  /** Answer one GET/HEAD request matched under `/s`. */
  async publicResource(request) {
    const url = new URL(request.url);
    const language = localeFromAcceptLanguage(request.headers.get('accept-language'));
    let parts;
    try {
      parts = url.pathname.slice(PUBLIC_PREFIX.length).split('/').filter(Boolean).map((part) => decodeURIComponent(part));
    } catch {
      const strings = viewerStrings(language);
      return htmlResponse(400, renderNoticePage({
        title: strings.invalidTitle,
        heading: strings.invalidTitle,
        message: strings.invalidBody,
        locale: language,
      }));
    }
    if (parts.length === 0) return htmlResponse(404, renderNotFoundPage({ locale: language }));

    const [token, action, fileId] = parts;
    const share = this.store.getByToken(token);
    if (share === undefined) return htmlResponse(404, renderNotFoundPage({ locale: language }));
    // Static OSS/hosted shares are served by their remote encrypted site, never
    // from the local plaintext viewer. Old local-route shares remain available
    // for the active tunnel mode.
    if (share.mode === 'oss' || share.mode === 'frp') {
      return htmlResponse(404, renderNotFoundPage({ locale: language }));
    }

    if (parts.length === 1) {
      if (isExpired(share)) {
        return htmlResponse(410, renderExpiredPage({ locale: share.locale, expiresAt: share.expiresAt }));
      }
      const textPreviews = await this.readTextPreviews(share);
      return htmlResponse(200, renderSharePage(share, { textPreviews }));
    }

    if (parts.length !== 3 || (action !== 'files' && action !== 'view')) {
      return htmlResponse(404, renderNotFoundPage({ locale: share.locale }));
    }
    const file = share.files.find((candidate) => candidate.id === fileId);
    if (file === undefined) return textResponse(404, 'not found');
    if (isExpired(share)) return textResponse(410, 'expired');

    if (action === 'files') {
      let bytes;
      try {
        bytes = await this.store.readStoredFile(share.id, file.storedName);
      } catch (error) {
        if (error instanceof ShareError) return textResponse(404, 'not found');
        throw error;
      }
      const inline = url.searchParams.get('inline') === '1' && file.kind === 'image';
      const headers = {
        'content-type': inline ? file.mime : (file.mime || 'application/octet-stream'),
        'content-disposition': contentDisposition(file.name, inline ? 'inline' : 'attachment'),
        'cache-control': 'no-store',
        'content-length': String(bytes.length),
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      };
      if (inline) headers['content-security-policy'] = "default-src 'none'; sandbox";
      return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers });
    }

    // action === 'view': an inline PDF preview of an original PDF or a converted Office file.
    let storedName;
    let downloadName = file.name;
    if (file.kind === 'pdf') {
      storedName = file.storedName;
    } else if (file.kind === 'office' && file.preview?.storedName) {
      storedName = file.preview.storedName;
      downloadName = `${file.name.replace(/\.[^.]+$/, '') || file.name}.pdf`;
    } else {
      return textResponse(404, 'not found');
    }
    let bytes;
    try {
      bytes = await this.store.readStoredFile(share.id, storedName);
    } catch (error) {
      if (error instanceof ShareError) return textResponse(404, 'not found');
      throw error;
    }
    return new Response(request.method === 'HEAD' ? null : bytes, {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': contentDisposition(downloadName, 'inline'),
        'cache-control': 'no-store',
        'content-length': String(bytes.length),
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      },
    });
  }
}

/** Public error-page helpers re-exported for the public route wrapper. */
export function renderPublicError(locale = 'en') {
  const strings = viewerStrings(locale);
  return htmlResponse(500, renderNoticePage({
    title: strings.errorTitle,
    heading: strings.errorTitle,
    message: strings.errorBody,
    locale: locale ?? 'en',
  }));
}
