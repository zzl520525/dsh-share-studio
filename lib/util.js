import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

export const FORMAT_VERSION = 1;
export const MAX_FILES = 50;
export const MAX_MESSAGES = 200;
export const MAX_WORKSPACE_FILES = 400;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 160;
export const MAX_TEXT_PREVIEW = 100_000;

export class ShareError extends Error {
  constructor(code, status = 400, message = code) {
    super(message);
    this.name = 'ShareError';
    this.code = code;
    this.status = status;
  }
}

/** Throw a stable AbortError when the caller cancelled the operation. */
export function throwIfAborted(signal) {
  if (signal && signal.aborted) {
    const error = new Error('The operation was cancelled');
    error.name = 'AbortError';
    error.code = 'cancelled';
    error.cause = signal.reason;
    throw error;
  }
}

export const KINDS = Object.freeze({
  image: 'image',
  text: 'text',
  pdf: 'pdf',
  office: 'office',
  file: 'file',
});

const EXTENSION_CLASSES = new Map([
  // Images a browser can render safely without executing document content.
  ['png', { kind: 'image', mime: 'image/png' }],
  ['jpg', { kind: 'image', mime: 'image/jpeg' }],
  ['jpeg', { kind: 'image', mime: 'image/jpeg' }],
  ['webp', { kind: 'image', mime: 'image/webp' }],
  ['gif', { kind: 'image', mime: 'image/gif' }],
  // Text and source files are always displayed escaped, never as HTML.
  ['txt', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['text', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['md', { kind: 'text', mime: 'text/markdown; charset=utf-8' }],
  ['markdown', { kind: 'text', mime: 'text/markdown; charset=utf-8' }],
  ['json', { kind: 'text', mime: 'application/json; charset=utf-8' }],
  ['csv', { kind: 'text', mime: 'text/csv; charset=utf-8' }],
  ['tsv', { kind: 'text', mime: 'text/tab-separated-values; charset=utf-8' }],
  ['log', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['yaml', { kind: 'text', mime: 'application/yaml; charset=utf-8' }],
  ['yml', { kind: 'text', mime: 'application/yaml; charset=utf-8' }],
  ['xml', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['ini', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['toml', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['css', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['js', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['mjs', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['cjs', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['jsx', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['ts', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['tsx', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['py', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['go', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['rs', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['java', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['c', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['h', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['cpp', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['hpp', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['cs', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['rb', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['php', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['sh', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['ps1', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['sql', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['html', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  ['htm', { kind: 'text', mime: 'text/plain; charset=utf-8' }],
  // PDF is previewed by the browser's PDF viewer.
  ['pdf', { kind: 'pdf', mime: 'application/pdf' }],
  // Office formats preview through the Host office-kit converter when available.
  ['doc', { kind: 'office', mime: 'application/msword', office: 'doc' }],
  ['docx', { kind: 'office', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', office: 'docx' }],
  ['xls', { kind: 'office', mime: 'application/vnd.ms-excel', office: 'xls' }],
  ['xlsx', { kind: 'office', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', office: 'xlsx' }],
  ['ppt', { kind: 'office', mime: 'application/vnd.ms-powerpoint', office: 'ppt' }],
  ['pptx', { kind: 'office', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', office: 'pptx' }],
]);

export function extensionOf(name) {
  return path.extname(String(name ?? '')).slice(1).toLowerCase();
}

/** Return the classification for a viewable file extension, or null when unsupported. */
export function classifyExtension(ext) {
  return EXTENSION_CLASSES.get(String(ext ?? '').toLowerCase()) ?? null;
}

/** Classify a file name. Unsupported workspace files return null. */
export function classifyName(name) {
  return classifyExtension(extensionOf(name));
}

/** Classify an arbitrary chat attachment. Unknown types remain downloadable as opaque files. */
export function classifyAttachmentName(name) {
  const ext = extensionOf(name);
  const known = classifyExtension(ext);
  if (known) return { ext, ...known };
  const safeExt = /^[a-z0-9]{1,8}$/.test(ext) ? ext : 'bin';
  return { ext: safeExt, kind: 'file', mime: 'application/octet-stream' };
}

/** MIME type used when a stored file is downloaded. */
export function mimeForDownload(ext) {
  return classifyExtension(ext)?.mime ?? 'application/octet-stream';
}

/** Safe extension fragment for a stored object name. */
export function storageExtension(ext) {
  const value = String(ext ?? '').toLowerCase();
  return /^[a-z0-9]{1,12}$/.test(value) ? value : 'bin';
}

export function sanitizeFileName(name) {
  let value = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '');
  value = value.replace(/\\/g, '/');
  value = value.split('/').pop() ?? '';
  value = value.trim();
  if (value === '') return 'file';
  if (value.length > 180) {
    const ext = path.extname(value).slice(0, 16);
    value = value.slice(0, 180 - ext.length) + ext;
  }
  return value;
}

export function newId(bytes = 9) {
  return randomBytes(bytes).toString('base64url');
}

export function newShareId() {
  return randomUUID();
}

export function newToken() {
  return randomBytes(24).toString('base64url');
}

export function newFileId() {
  return randomBytes(9).toString('base64url');
}

export function normalizeTitle(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH);
}

export function normalizeLocaleTag(value) {
  const tag = String(value ?? '').trim();
  if (tag.length <= 35 && /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(tag)) return tag;
  return 'en';
}

export function parseExpiry(value, { allowNull = true } = {}) {
  if (value === null || value === undefined) {
    if (allowNull) return null;
    throw new ShareError('invalid_expiry', 400, 'Expiry is required');
  }
  if (typeof value !== 'string') throw new ShareError('invalid_expiry', 400, 'Expiry must be an ISO time');
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new ShareError('invalid_expiry', 400, 'Expiry is not a valid time');
  if (time <= Date.now()) throw new ShareError('invalid_expiry', 400, 'Expiry must be in the future');
  return new Date(time).toISOString();
}

export function isExpired(share, now = Date.now()) {
  return typeof share.expiresAt === 'string' && Date.parse(share.expiresAt) <= now;
}

export function makeSnippet(messages, limit = 180) {
  for (const message of messages ?? []) {
    const text = String(message.text ?? '').replace(/\s+/g, ' ').trim();
    if (text !== '') return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
  }
  return '';
}

export function extractTextSnippet(messages, limit = 80) {
  return makeSnippet(messages, limit).replace(/…$/, '');
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10 * 1024 ? 1 : 0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(value < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function contentDisposition(name, type = 'attachment') {
  const safe = sanitizeFileName(name);
  const fallback = safe.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'file';
  const encoded = encodeURIComponent(safe).replace(/['()*]/g, (ch) => {
    return `%${ch.charCodeAt(0).toString(16).toUpperCase()}`;
  });
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export function isLoopbackHostname(hostname) {
  const value = String(hostname ?? '').replace(/^\[|\]$/g, '').toLowerCase();
  return value === 'localhost' || value === '::1' || value === '0.0.0.0' || value.startsWith('127.');
}

export function isLoopbackUrl(url) {
  try {
    return isLoopbackHostname(new URL(url).hostname);
  } catch {
    return true;
  }
}

/** Normalize a configured or advertised public base URL, without a trailing slash. */
export function normalizeBaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.href.replace(/\/+$/, '');
  } catch {
    return undefined;
  }
}

/** Build a stable file path inside one share directory from a stored object name. */
export function resolveStoredPath(shareDir, storedName) {
  if (typeof storedName !== 'string' || !/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(storedName)) {
    throw new ShareError('file_not_found', 404, 'Stored file name is invalid');
  }
  const absoluteDir = path.resolve(shareDir);
  const resolved = path.resolve(absoluteDir, storedName);
  if (resolved !== path.join(absoluteDir, storedName)) {
    throw new ShareError('file_not_found', 404, 'Stored file escapes the share directory');
  }
  return resolved;
}
