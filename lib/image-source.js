import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_MESSAGES, ShareError, classifyName, extractTextSnippet, normalizeTitle, throwIfAborted,
} from './util.js';
import { readAttachmentData, readSessionSource } from './session-source.js';

const MAX_EXPORT_IMAGE_COUNT = 12;
const MAX_EXPORT_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_EXPORT_IMAGE_TOTAL_BYTES = 12 * 1024 * 1024;
const MARKDOWN_IMAGE = /!\[([^\]]*)\]\(([^)\n]+)\)/g;

function detectImageMime(input) {
  const data = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (data.length >= 8
    && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47
    && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a) return 'image/png';
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  const start = data.subarray(0, 6).toString('ascii');
  if (start === 'GIF87a' || start === 'GIF89a') return 'image/gif';
  if (data.length >= 12 && data.subarray(0, 4).toString('ascii') === 'RIFF'
    && data.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

function dataUrlForImage(mime, data) {
  return `data:${mime};base64,${Buffer.from(data).toString('base64')}`;
}

function normalizeImageTarget(value) {
  let target = String(value ?? '').trim();
  if (target.startsWith('<')) target = target.slice(1);
  if (target.endsWith('>')) target = target.slice(0, -1);
  return target.trim();
}

async function resolveLocalImage(cwd, rawTarget, { signal } = {}) {
  throwIfAborted(signal);
  if (typeof cwd !== 'string' || cwd === '') return null;
  const target = normalizeImageTarget(rawTarget);
  if (target === '' || target.includes('\u0000')) return null;
  let root;
  try {
    root = await fs.realpath(cwd);
  } catch {
    return null;
  }
  const candidates = [target];
  if (target.includes('%')) {
    try {
      const decoded = decodeURIComponent(target);
      if (decoded !== target) candidates.push(decoded);
    } catch {
      // A literal percent sign in a file name is fine; keep the raw candidate.
    }
  }
  for (const candidateTarget of candidates) {
    let candidatePath = candidateTarget;
    if (/^file:/i.test(candidatePath)) {
      try {
        candidatePath = fileURLToPath(candidatePath);
      } catch {
        continue;
      }
    } else if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(candidatePath) && !/^[A-Za-z]:[\\/]/.test(candidatePath)) {
      // Remote URLs and non-file schemes are deliberately not fetched for a
      // local image export.
      continue;
    }
    const resolvedPath = path.resolve(root, candidatePath);
    let realPath;
    try {
      realPath = await fs.realpath(resolvedPath);
    } catch {
      continue;
    }
    const relative = path.relative(root, realPath);
    if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      continue;
    }
    let stat;
    try {
      stat = await fs.stat(realPath);
    } catch {
      continue;
    }
    if (!stat.isFile() || stat.size === 0 || stat.size > MAX_EXPORT_IMAGE_BYTES) continue;
    const classification = classifyName(realPath);
    if (classification === null || classification.kind !== 'image') continue;
    let data;
    try {
      data = await fs.readFile(realPath);
    } catch {
      continue;
    }
    throwIfAborted(signal);
    const mime = detectImageMime(data);
    if (mime === null || data.length > MAX_EXPORT_IMAGE_BYTES) continue;
    return {
      dataUrl: dataUrlForImage(mime, data),
      bytes: data.length,
      name: path.basename(realPath),
    };
  }
  return null;
}

/**
 * Validate and resolve the selected messages for an image-only share. Images
 * intentionally carry message text and structure only; attachment files are
 * never included.
 */
export async function resolveImageRequest(ctx, request, { signal } = {}) {
  if (typeof request !== 'object' || request === null) throw new ShareError('bad_request', 400, 'Request body must be an object');
  if (typeof request.sessionId !== 'string' || request.sessionId.trim() === '') {
    throw new ShareError('session_not_found', 404, 'Session id is required');
  }
  if (!Array.isArray(request.messageIds)) throw new ShareError('no_messages', 400, 'Message ids must be an array');
  const messageIds = [...new Set(request.messageIds.filter((id) => typeof id === 'string' && id !== ''))];
  if (messageIds.length === 0) throw new ShareError('no_messages', 400, 'Select at least one message');
  if (messageIds.length > MAX_MESSAGES) throw new ShareError('too_many_messages', 400, 'Too many messages selected');
  const source = await readSessionSource(ctx, request.sessionId);
  if (signal?.aborted) {
    const error = new Error('The operation was cancelled');
    error.name = 'AbortError';
    error.code = 'cancelled';
    throw error;
  }
  const byId = new Map(source.messages.map((message) => [message.id, message]));
  for (const id of messageIds) {
    if (!byId.has(id)) throw new ShareError('message_not_found', 400, 'A selected message is no longer available');
  }
  const selected = source.messages.filter((message) => messageIds.includes(message.id));
  let title = normalizeTitle(request.title);
  if (title === '') title = normalizeTitle(source.title);
  if (title === '') title = normalizeTitle(extractTextSnippet(selected, 80));
  if (title === '') title = 'Shared conversation';
  const resolvedImages = [];
  const imageCache = new Map();
  let imageCount = 0;
  let imageTotalBytes = 0;
  const acceptImage = (bytes) => {
    if (bytes > MAX_EXPORT_IMAGE_BYTES) return false;
    if (imageCount >= MAX_EXPORT_IMAGE_COUNT) return false;
    if (imageTotalBytes + bytes > MAX_EXPORT_IMAGE_TOTAL_BYTES) return false;
    imageCount += 1;
    imageTotalBytes += bytes;
    return true;
  };
  for (const message of selected) {
    throwIfAborted(signal);
    const images = new Map();
    const targets = new Set();
    for (const match of message.text.matchAll(MARKDOWN_IMAGE)) {
      const target = normalizeImageTarget(match[2]);
      if (target !== '') targets.add(target);
    }
    for (const target of targets) {
      throwIfAborted(signal);
      if (imageCache.has(target)) {
        const cached = imageCache.get(target);
        if (cached !== null) images.set(target, cached);
        continue;
      }
      const resolved = await resolveLocalImage(source.cwd, target, { signal });
      if (resolved === null || !acceptImage(resolved.bytes)) {
        imageCache.set(target, null);
        continue;
      }
      imageCache.set(target, resolved.dataUrl);
      images.set(target, resolved.dataUrl);
    }
    const attachmentImages = [];
    for (const attachment of message.attachments) {
      throwIfAborted(signal);
      if (attachment.kind !== 'image') continue;
      try {
        const loaded = await readAttachmentData(ctx, attachment, signal);
        const data = Buffer.from(loaded.data);
        const mime = detectImageMime(data);
        if (mime === null || !acceptImage(data.length)) continue;
        attachmentImages.push({
          name: attachment.name,
          mime,
          dataUrl: dataUrlForImage(mime, data),
        });
      } catch (error) {
        if (signal?.aborted) throwIfAborted(signal);
        // A missing image attachment should not prevent the remaining
        // conversation content from being exported.
      }
    }
    resolvedImages.push({
      id: message.id,
      role: message.role,
      time: message.time,
      text: message.text,
      images,
      attachmentImages,
      hasAttachments: message.attachments.length > 0,
      hasOmittedFiles: message.attachments.some((attachment) => attachment.kind !== 'image'),
    });
  }
  return {
    title,
    sessionTitle: normalizeTitle(source.title),
    messages: resolvedImages,
  };
}
