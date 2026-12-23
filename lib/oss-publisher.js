import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { S3Client } from './s3-client.js';
import { escapeHtml, ShareError } from './util.js';
import { renderMarkdown } from './markdown.js';
import { renderOssViewerPage } from './oss-viewer.js';

const MAX_TEXT_PREVIEW_BYTES = 128 * 1024;
const OSS_MANIFEST_FORMAT = 1;
export const OSS_VIEWER_VERSION = 2;

/** A random 256-bit share key encoded as URL-safe base64 (43 characters). */
export function generateShareKey() {
  return randomBytes(32).toString('base64url');
}

/** AES-256-GCM payload layout: 12-byte IV || ciphertext || 16-byte tag. */
export function encryptBytes(keyText, bytes) {
  const key = Buffer.from(String(keyText), 'base64url');
  if (key.length !== 32) throw new ShareError('oss_key_invalid', 500, 'The share encryption key is invalid');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)), cipher.final()]);
  return Buffer.concat([iv, ciphertext, cipher.getAuthTag()]);
}

/** Reverse of encryptBytes, used by tests and local verification. */
export function decryptBytes(keyText, payload) {
  const key = Buffer.from(String(keyText), 'base64url');
  if (key.length !== 32) throw new ShareError('oss_key_invalid', 500, 'The share encryption key is invalid');
  const buffer = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  if (buffer.length < 28) throw new Error('Encrypted payload is too short');
  const iv = buffer.subarray(0, 12);
  const ciphertext = buffer.subarray(12, buffer.length - 16);
  const tag = buffer.subarray(buffer.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

function isDeletePermissionDenied(error) {
  if (error === null || typeof error !== 'object') return false;
  return error.status === 403 || String(error.code ?? '').toLowerCase() === 'accessdenied';
}

function trimSlashes(value) {
  return String(value ?? '').replace(/^\/+|\/+$/g, '');
}

function normalizedPrefix(value) {
  const prefix = trimSlashes(value);
  return prefix === '' ? '' : `${prefix}/`;
}

export function makeBlobPath(fileId, suffix) {
  return `files/${encodeURIComponent(fileId)}${suffix}`;
}

/**
 * Build the encrypted-manifest payload shape shared by the OSS and official
 * hosted services. `expiresAt` is chosen by the service for hosted shares, so
 * callers can pass a share copy with the effective expiry already applied.
 */
export async function buildShareManifest(share, { store, logger } = {}) {
  const messages = [];
  for (const message of share.messages) {
    messages.push({
      role: message.role,
      time: message.time,
      html: renderMarkdown(message.text),
    });
  }
  const files = [];
  for (const file of share.files) {
    const entry = {
      id: file.id,
      name: file.name,
      kind: file.kind,
      mime: file.mime,
      bytes: file.bytes,
      blob: makeBlobPath(file.id, '.bin'),
    };
    if (file.kind === 'office' && file.preview?.storedName) {
      entry.previewBlob = makeBlobPath(file.id, '.preview.pdf.bin');
    }
    if (file.kind === 'text') {
      try {
        const bytes = await store.readStoredFile(share.id, file.storedName);
        const truncated = bytes.length > MAX_TEXT_PREVIEW_BYTES;
        const text = bytes.subarray(0, MAX_TEXT_PREVIEW_BYTES).toString('utf8');
        entry.previewHtml = file.ext === 'md' || file.ext === 'markdown'
          ? renderMarkdown(text)
          : `<pre class="text-preview">${escapeHtml(text)}</pre>`;
        entry.truncated = truncated;
      } catch (error) {
        logger?.warn?.(`conversation-share: could not read text preview for ${file.id}: ${messageOf(error)}`);
      }
    }
    files.push(entry);
  }
  return {
    format: OSS_MANIFEST_FORMAT,
    title: share.title,
    createdAt: share.createdAt,
    updatedAt: share.updatedAt,
    expiresAt: share.expiresAt ?? null,
    locale: share.locale ?? 'en',
    messages,
    files,
  };
}

/**
 * Build the encrypted manifest and upload it with the encrypted file blobs and
 * generic static viewer. The S3 credentials and endpoint never enter the
 * manifest, the viewer HTML, or the public link. The AES key is returned only
 * inside the link fragment and is kept in the local share record.
 */
export class OssPublisher {
  constructor({ settings, store, logger, s3ClientFactory, viewerRenderer = renderOssViewerPage }) {
    this.settings = settings;
    this.store = store;
    this.logger = logger;
    this.s3ClientFactory = s3ClientFactory ?? ((options) => new S3Client(options));
    this.viewerRenderer = viewerRenderer;
  }

  async #ossClient(config, secrets, overrides = {}) {
    if (config.endpoint === '' || config.bucket === '') {
      throw new ShareError('oss_config_missing', 400, 'Configure the S3 endpoint and bucket first');
    }
    if (config.accessKeyId === '' || secrets.secretAccessKey === '') {
      throw new ShareError('oss_credentials_missing', 400, 'S3 access key credentials are not configured');
    }
    return this.s3ClientFactory({
      endpoint: overrides.endpoint ?? config.endpoint,
      region: overrides.region ?? config.region,
      bucket: overrides.bucket ?? config.bucket,
      accessKeyId: config.accessKeyId,
      secretAccessKey: secrets.secretAccessKey,
      forcePathStyle: overrides.forcePathStyle ?? config.forcePathStyle,
    });
  }

  async #currentClient() {
    const config = this.settings.get().oss;
    const secrets = await this.settings.ossSecrets();
    return {
      config,
      client: await this.#ossClient(config, secrets),
    };
  }

  async #clientForShare(share) {
    const provider = share?.provider;
    if (provider === null || provider === undefined || provider.type !== 'oss') {
      throw new ShareError('oss_share_invalid', 500, 'The OSS share metadata is incomplete');
    }
    const config = this.settings.get().oss;
    const secrets = await this.settings.ossSecrets();
    const client = await this.#ossClient(config, secrets, {
      endpoint: provider.endpoint ?? config.endpoint,
      region: provider.region ?? config.region,
      bucket: provider.bucket ?? config.bucket,
      forcePathStyle: provider.forcePathStyle ?? config.forcePathStyle,
    });
    return { provider, client };
  }

  async #buildManifest(share) {
    return buildShareManifest(share, { store: this.store, logger: this.logger });
  }

  async #deleteKeys(client, keys) {
    for (const key of keys) {
      try {
        await client.deleteObject(key);
      } catch (error) {
        this.logger?.warn?.(`conversation-share: could not delete OSS object ${key}: ${messageOf(error)}`);
      }
    }
  }

  async publishShare(share, { signal } = {}) {
    const { config, client } = await this.#currentClient();
    const prefix = normalizedPrefix(config.prefix);
    const objectPrefix = `${prefix}${share.id}`;
    const key = generateShareKey();
    const manifest = await this.#buildManifest(share);
    const viewerHtml = this.viewerRenderer({ locale: share.locale });
    const objects = [];
    const put = async (path, body, contentType) => {
      const objectKey = `${objectPrefix}/${path}`;
      await client.putObject(objectKey, body, {
        contentType,
        cacheControl: 'no-store',
        signal,
      });
      objects.push(objectKey);
      return objectKey;
    };
    try {
      for (const file of share.files) {
        const bytes = await this.store.readStoredFile(share.id, file.storedName);
        await put(makeBlobPath(file.id, '.bin'), encryptBytes(key, bytes), 'application/octet-stream');
        if (file.kind === 'office' && file.preview?.storedName) {
          const preview = await this.store.readStoredFile(share.id, file.preview.storedName);
          await put(makeBlobPath(file.id, '.preview.pdf.bin'), encryptBytes(key, preview), 'application/octet-stream');
        }
      }
      const manifestBytes = encryptBytes(key, Buffer.from(JSON.stringify(manifest), 'utf8'));
      await put('manifest.bin', manifestBytes, 'application/octet-stream');
      const indexKey = await put('index.html', Buffer.from(viewerHtml, 'utf8'), 'text/html; charset=utf-8');
      const publicUrl = `${client.publicObjectUrl(indexKey, config.publicBaseUrl)}#k=${key}`;
      return {
        publicUrl,
        provider: {
          type: 'oss',
          version: 1,
          viewerVersion: OSS_VIEWER_VERSION,
          endpoint: config.endpoint,
          region: config.region,
          bucket: config.bucket,
          forcePathStyle: config.forcePathStyle,
          objectPrefix,
          objects,
          key,
          publicBaseUrl: config.publicBaseUrl,
        },
      };
    } catch (error) {
      await this.#deleteKeys(client, objects);
      if (error instanceof ShareError) throw error;
      throw new ShareError('oss_upload_failed', 502, `Could not upload the encrypted share: ${messageOf(error)}`);
    }
  }

  async refreshManifest(share) {
    const { provider, client } = await this.#clientForShare(share);
    if (typeof provider.key !== 'string' || provider.key === '') throw new ShareError('oss_share_invalid', 500, 'The OSS share key is missing');
    const manifest = await this.#buildManifest(share);
    const manifestBytes = encryptBytes(provider.key, Buffer.from(JSON.stringify(manifest), 'utf8'));
    try {
      await client.putObject(`${provider.objectPrefix}/manifest.bin`, manifestBytes, {
        contentType: 'application/octet-stream',
        cacheControl: 'no-store',
      });
    } catch (error) {
      throw new ShareError('oss_update_failed', 502, `Could not update the encrypted share: ${messageOf(error)}`);
    }
  }

  async refreshViewer(share) {
    const { provider, client } = await this.#clientForShare(share);
    const viewerKey = `${provider.objectPrefix}/index.html`;
    if (!Array.isArray(provider.objects) || !provider.objects.includes(viewerKey)) {
      throw new ShareError('oss_share_invalid', 500, 'The OSS share viewer path is missing');
    }
    const viewerHtml = this.viewerRenderer({ locale: share.locale });
    try {
      await client.putObject(viewerKey, Buffer.from(viewerHtml, 'utf8'), {
        contentType: 'text/html; charset=utf-8',
        cacheControl: 'no-store',
      });
    } catch (error) {
      throw new ShareError('oss_update_failed', 502, `Could not update the OSS viewer page: ${messageOf(error)}`);
    }
  }

  /** Bring the public viewer pages of older OSS shares onto the current design. */
  async migrateViewerPages() {
    const shares = this.store.list().filter((share) => share.mode === 'oss' && share.provider?.type === 'oss');
    if (shares.length === 0) return;
    const config = this.settings.get().oss;
    if (config.endpoint === '' || config.bucket === '' || config.accessKeyId === '') return;
    const secrets = await this.settings.ossSecrets();
    if (secrets.secretAccessKey === '') return;
    for (const share of shares) {
      if (share.provider.viewerVersion === OSS_VIEWER_VERSION) continue;
      try {
        await this.refreshViewer(share);
        await this.store.update(share.id, {
          provider: { ...share.provider, viewerVersion: OSS_VIEWER_VERSION },
        });
        this.logger?.info?.(`conversation-share: refreshed OSS viewer page for ${share.id}`);
      } catch (error) {
        this.logger?.warn?.(`conversation-share: could not refresh OSS viewer for ${share.id}: ${messageOf(error)}`);
      }
    }
  }

  async deleteShare(share) {
    const { provider, client } = await this.#clientForShare(share);
    if (!Array.isArray(provider.objects) || provider.objects.length === 0) return;
    const failures = [];
    let permissionDenied = false;
    for (const key of provider.objects) {
      try {
        await client.deleteObject(key);
      } catch (error) {
        if (isDeletePermissionDenied(error)) permissionDenied = true;
        failures.push(`${key}: ${messageOf(error)}`);
      }
    }
    if (failures.length > 0) {
      if (permissionDenied) {
        throw new ShareError(
          'oss_delete_denied',
          502,
          `Could not delete ${failures.length} OSS object(s): the credentials lack oss:DeleteObject permission for this bucket/prefix (${failures.slice(0, 2).join('; ')})`,
        );
      }
      throw new ShareError('oss_delete_failed', 502, `Could not delete ${failures.length} OSS object(s): ${failures.slice(0, 2).join('; ')}`);
    }
  }
}
