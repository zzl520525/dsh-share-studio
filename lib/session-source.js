import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_FILE_BYTES, MAX_WORKSPACE_FILES, ShareError,
  classifyAttachmentName, classifyName, extensionOf, sanitizeFileName, throwIfAborted,
} from './util.js';

const SKIP_DIRECTORIES = new Set([
  'node_modules', '.git', '.svn', '.hg', 'dist', 'build', 'out', 'target', 'coverage',
  '__pycache__', '.venv', 'venv', '.next', '.nuxt', '.turbo', '.cache', '.idea', '.vscode',
]);
const MAX_DEPTH = 6;
const MAX_SCANNED_ENTRIES = 6000;

function extensionForImageMediaType(mediaType) {
  switch (mediaType) {
    case 'image/png': return 'png';
    case 'image/jpeg': return 'jpg';
    case 'image/webp': return 'webp';
    case 'image/gif': return 'gif';
    default: return undefined;
  }
}

function imageName(name, mediaType) {
  let safe = sanitizeFileName(name);
  const ext = extensionForImageMediaType(mediaType);
  if (extensionOf(safe) === '') {
    if (ext !== undefined) safe = `${safe}.${ext}`;
    else safe = `${safe}.img`;
  }
  return safe;
}

/**
 * Turn one stored user/assistant event into a shareable message, or null when
 * the event is injected context or carries neither text nor attachments.
 */
function extractEventMessage(event) {
  let message;
  let role;
  if (event.type === 'user/message') {
    message = event.data;
    if (message?.role !== 'user' || message?.source?.kind !== 'user') return null;
    role = 'user';
  } else if (event.type === 'assistant/message') {
    message = event.data?.message;
    if (message?.role !== 'assistant') return null;
    role = 'assistant';
  } else {
    return null;
  }
  if (typeof message.id !== 'string' || message.id === '') return null;

  const textParts = [];
  const attachments = [];
  const seenAttachments = new Set();
  for (const block of message.content ?? []) {
    if (block?.type === 'text' && typeof block.text === 'string') {
      if (block.text !== '') textParts.push(block.text);
      continue;
    }
    if ((block?.type === 'image' || block?.type === 'file') && block.attachment?.attachmentId) {
      const ref = block.attachment;
      const key = ref.attachmentId;
      if (seenAttachments.has(key)) continue;
      seenAttachments.add(key);
      if (block.type === 'image') {
        const name = imageName(ref.name ?? 'image', ref.mediaType);
        attachments.push({
          kind: 'image',
          attachmentId: ref.attachmentId,
          name,
          bytes: Number(ref.bytes) || 0,
          mediaType: ref.mediaType,
          ref,
          blockType: 'image',
        });
      } else {
        const name = sanitizeFileName(ref.name ?? 'file');
        const cls = classifyAttachmentName(name);
        attachments.push({
          kind: cls.kind,
          attachmentId: ref.attachmentId,
          name,
          bytes: Number(ref.bytes) || 0,
          ext: cls.ext,
          mime: cls.mime,
          ref,
          blockType: 'file',
        });
      }
    }
  }
  const text = textParts.join('\n\n').trim();
  if (text === '' && attachments.length === 0) return null;
  return {
    id: message.id,
    role,
    time: Number.isFinite(event.time) ? event.time : 0,
    seq: Number.isFinite(event.seq) ? event.seq : 0,
    turn: role === 'assistant' && Number.isInteger(event.data?.turn) ? event.data.turn : undefined,
    text,
    attachments,
  };
}

/** Return the shareable messages of one session, in log order. */
export function scanSessionMessages(events) {
  const messages = [];
  const seen = new Set();
  for (const event of events ?? []) {
    const message = extractEventMessage(event);
    if (message === null || seen.has(message.id)) continue;
    seen.add(message.id);
    messages.push(message);
  }
  return messages;
}

/**
 * Return the path-like targets of inline Markdown links in a message.
 * Fenced code and inline code are skipped so examples are not mistaken for
 * attachments; images are included because a selected message may also refer
 * to a local workspace image.
 */
function markdownLinkTargets(text) {
  const withoutCode = String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\r\n]*`/g, ' ');
  const targets = [];
  const pattern = /!?\[[^\]\r\n]*\]\(\s*(?:<([^>\r\n]+)>|([^\s)\r\n]+))(?:\s+(?:"[^"\r\n]*"|'[^'\r\n]*'|\([^)\r\n]*\)))?\s*\)/g;
  let match;
  while ((match = pattern.exec(withoutCode)) !== null) {
    const target = (match[1] ?? match[2] ?? '').trim();
    if (target !== '') targets.push(target);
  }
  return targets;
}

/**
 * Convert a link target (absolute or relative) into a workspace-relative
 * candidate, or null when it cannot name a file inside this workspace.
 * No filesystem access happens here.
 */
function workspaceRelativeCandidate(cwd, rawTarget) {
  if (typeof cwd !== 'string' || cwd === '' || rawTarget.includes('\u0000')) return null;
  let target = rawTarget.trim();
  try {
    target = decodeURIComponent(target);
  } catch {
    // Not percent-encoded; keep the literal path.
  }
  if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim();
  if (target === '') return null;
  const windowsDrive = /^[A-Za-z]:[\\/]/.test(target);
  if (/^file:/i.test(target)) {
    try {
      target = fileURLToPath(new URL(target));
    } catch {
      return null;
    }
  } else {
    const withoutFragment = target.replace(/#.*$/, '').replace(/\?.*$/, '');
    target = withoutFragment;
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(target) && !windowsDrive) return null;
  }
  if (target === '') return null;
  const root = path.resolve(cwd);
  const absolute = path.isAbsolute(target) ? path.resolve(target) : path.resolve(root, target);
  const relative = path.relative(root, absolute);
  if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return null;
  }
  return relative;
}

/**
 * Find workspace-relative files explicitly referenced by individual messages:
 * Markdown links in their text plus files presented with that turn.
 */
export function messageWorkspaceCandidates(cwd, snapshot, messages) {
  const byMessage = new Map(messages.map((message) => [message.id, new Set()]));
  const lastAssistantByTurn = new Map();
  for (const message of messages) {
    for (const target of markdownLinkTargets(message.text)) {
      const relative = workspaceRelativeCandidate(cwd, target);
      if (relative !== null) byMessage.get(message.id).add(relative);
    }
    if (message.role === 'assistant' && Number.isInteger(message.turn)) {
      // The final answer is the last text-bearing assistant message of a turn.
      // Earlier tool-use commentary in the same turn is not its deliverable.
      lastAssistantByTurn.set(message.turn, message);
    }
  }
  for (const event of snapshot.events ?? []) {
    if (event?.type !== 'deliverables/presented') continue;
    const turn = event.data?.turn;
    const files = Array.isArray(event.data?.files) ? event.data.files : [];
    if (!Number.isInteger(turn) || files.length === 0) continue;
    const message = lastAssistantByTurn.get(turn);
    if (message === undefined) continue;
    for (const file of files) {
      if (typeof file?.path !== 'string') continue;
      const relative = workspaceRelativeCandidate(cwd, file.path);
      if (relative !== null) byMessage.get(message.id).add(relative);
    }
  }
  return byMessage;
}

/**
 * Resolve only the files that selected messages actually reference. This is
 * intentionally independent of the bounded whole-workspace listing: a
 * reference from the current message must still be discoverable in a large
 * workspace. Missing, hidden, unsupported, escaped, or oversized targets are
 * simply not offered.
 */
export async function listMessageWorkspaceFiles(cwd, snapshot, messages, candidates = messageWorkspaceCandidates(cwd, snapshot, messages)) {
  if (typeof cwd !== 'string' || cwd === '') return [];
  const byRealPath = new Map();
  search: for (const message of messages) {
    for (const relative of candidates.get(message.id)) {
      if (byRealPath.size >= MAX_WORKSPACE_FILES) break search;
      let resolved;
      try {
        resolved = await resolveWorkspaceFile(cwd, relative);
      } catch {
        continue;
      }
      let entry = byRealPath.get(resolved.realPath);
      if (entry === undefined) {
        entry = {
          path: resolved.relativePath,
          name: resolved.name,
          kind: resolved.kind,
          ext: resolved.ext,
          mime: resolved.mime,
          bytes: resolved.bytes,
          messageIds: [],
        };
        byRealPath.set(resolved.realPath, entry);
      }
      if (!entry.messageIds.includes(message.id)) entry.messageIds.push(message.id);
    }
  }
  return [...byRealPath.values()];
}

export function relatedWorkspacePaths(candidates) {
  return new Set([...candidates.values()].flatMap((paths) => [...paths].map((relative) => relative.split(/[\\/]+/).join('/'))));
}

export function summarizeMessage(message) {
  const plain = message.text.replace(/\s+/g, ' ').trim();
  return {
    id: message.id,
    role: message.role,
    time: message.time,
    preview: plain.length > 260 ? `${plain.slice(0, 259)}…` : plain,
    attachments: message.attachments.map((attachment) => ({
      attachmentId: attachment.attachmentId,
      name: attachment.name,
      kind: attachment.kind,
      bytes: attachment.bytes,
    })),
  };
}

async function readSnapshot(ctx, sessionId) {
  try {
    return await ctx.sessionQuery.readSession(sessionId);
  } catch (error) {
    const code = String(error?.code ?? '').toLowerCase();
    const text = String(error?.message ?? '').toLowerCase();
    if (code.includes('not_found') || code.includes('not-found') || code.includes('unknown')
      || code === 'enoent' || text.includes('not found') || text.includes('no such session')
      || text.includes('unknown session')) {
      throw new ShareError('session_not_found', 404, 'Session not found');
    }
    throw error;
  }
}

/** Read a session header, title, messages, and its current workspace directory. */
export async function readSessionSource(ctx, sessionId) {
  const snapshot = await readSnapshot(ctx, sessionId);
  let title = '';
  try {
    const titleSnapshot = await ctx.sessionQuery.readTitle(sessionId);
    title = typeof titleSnapshot?.title === 'string' ? titleSnapshot.title : '';
  } catch {
    // A title is optional; the first user message is a fine fallback later.
  }
  let cwd = snapshot.session.cwd;
  try {
    const live = ctx.get('sessions')?.get(sessionId);
    const directory = live === undefined ? undefined : ctx.get('workingDirectory')?.get(live);
    if (typeof directory === 'string' && directory !== '') cwd = directory;
  } catch {
    // Fall back to the header's original working directory.
  }
  const messages = scanSessionMessages(snapshot.events);
  const candidates = messageWorkspaceCandidates(cwd, snapshot, messages);
  const workspaceFiles = await listMessageWorkspaceFiles(cwd, snapshot, messages, candidates);
  return { snapshot, title, cwd, messages, workspaceFiles, workspaceRelatedPaths: relatedWorkspacePaths(candidates) };
}

/** List the viewable, bounded files in a session workspace. */
export async function listWorkspaceFiles(cwd) {
  if (typeof cwd !== 'string' || cwd === '') return [];
  const root = path.resolve(cwd);
  try {
    const stat = await fs.stat(root);
    if (!stat.isDirectory()) return [];
  } catch {
    return [];
  }
  const results = [];
  const queue = [{ dir: root, rel: '', depth: 0 }];
  let scanned = 0;
  while (queue.length > 0 && results.length < MAX_WORKSPACE_FILES && scanned < MAX_SCANNED_ENTRIES) {
    const current = queue.shift();
    let entries;
    try {
      entries = await fs.readdir(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      scanned += 1;
      if (scanned > MAX_SCANNED_ENTRIES) break;
      if (entry.name.startsWith('.')) continue;
      const full = path.join(current.dir, entry.name);
      const rel = current.rel === '' ? entry.name : `${current.rel}/${entry.name}`;
      if (entry.isDirectory()) {
        if (current.depth < MAX_DEPTH && !SKIP_DIRECTORIES.has(entry.name)) {
          queue.push({ dir: full, rel, depth: current.depth + 1 });
        }
        continue;
      }
      if (!entry.isFile()) continue;
      const cls = classifyName(entry.name);
      if (cls === null) continue;
      let fileStat;
      try {
        fileStat = await fs.stat(full);
      } catch {
        continue;
      }
      if (!fileStat.isFile() || fileStat.size > MAX_FILE_BYTES) continue;
      results.push({
        path: rel,
        name: entry.name,
        kind: cls.kind,
        ext: extensionOf(entry.name),
        mime: cls.mime,
        bytes: fileStat.size,
      });
      if (results.length >= MAX_WORKSPACE_FILES) break;
    }
  }
  results.sort((left, right) => left.path.localeCompare(right.path));
  return results;
}

/**
 * Resolve one workspace-relative path, refusing absolute paths, traversal,
 * hidden entries, symlink escapes, unsupported types, and oversized files.
 */
export async function resolveWorkspaceFile(cwd, relativePath) {
  if (typeof cwd !== 'string' || cwd === '') throw new ShareError('workspace_unavailable', 400, 'Workspace is unavailable');
  if (typeof relativePath !== 'string' || relativePath.includes('\u0000')) {
    throw new ShareError('file_outside_workspace', 400, 'Invalid workspace file path');
  }
  if (path.isAbsolute(relativePath) || /^[A-Za-z]:/.test(relativePath)) {
    throw new ShareError('file_outside_workspace', 400, 'Workspace file path must be relative');
  }
  const parts = relativePath.split(/[\\/]+/).filter(Boolean);
  if (parts.length === 0 || parts.some((part) => part === '.' || part === '..' || part.startsWith('.'))) {
    throw new ShareError('file_outside_workspace', 400, 'Workspace file path is not allowed');
  }
  let realRoot;
  try {
    realRoot = await fs.realpath(cwd);
  } catch {
    throw new ShareError('workspace_unavailable', 400, 'Workspace directory is unavailable');
  }
  const candidate = path.resolve(realRoot, ...parts);
  let real;
  try {
    real = await fs.realpath(candidate);
  } catch {
    throw new ShareError('file_not_found', 400, 'Workspace file is missing');
  }
  const relative = path.relative(realRoot, real);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new ShareError('file_outside_workspace', 400, 'Workspace file escapes the workspace');
  }
  let stat;
  try {
    stat = await fs.stat(real);
  } catch {
    throw new ShareError('file_not_found', 400, 'Workspace file is missing');
  }
  if (!stat.isFile()) throw new ShareError('unsupported_file', 400, 'Workspace entry is not a regular file');
  const name = path.basename(real);
  const cls = classifyName(name);
  if (cls === null) throw new ShareError('unsupported_file', 400, `Unsupported file type: ${name}`);
  if (stat.size > MAX_FILE_BYTES) throw new ShareError('file_too_large', 400, `File is too large: ${name}`);
  return {
    realPath: real,
    name,
    relativePath: parts.join('/'),
    kind: cls.kind,
    ext: extensionOf(name),
    mime: cls.mime,
    bytes: stat.size,
  };
}

async function collectStream(stream, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    total += bytes.length;
    if (total > maxBytes) throw new ShareError('file_too_large', 400, 'Attachment is too large');
    chunks.push(Buffer.from(bytes));
  }
  return Buffer.concat(chunks, total);
}

/** Read the bytes of one durable message attachment. */
export async function readAttachmentData(ctx, attachment, signal) {
  throwIfAborted(signal);
  const attachments = ctx.get('attachments');
  if (attachments === undefined) throw new ShareError('attachment_missing', 400, 'Attachments are unavailable');
  if (attachment.bytes > MAX_FILE_BYTES) throw new ShareError('file_too_large', 400, `File is too large: ${attachment.name}`);
  try {
    if (attachment.blockType === 'image') {
      const stored = await attachments.readImage(attachment.ref, signal);
      throwIfAborted(signal);
      const data = Buffer.from(stored.data);
      if (data.length > MAX_FILE_BYTES) throw new ShareError('file_too_large', 400, `File is too large: ${attachment.name}`);
      return { data, mediaType: stored.ref?.mediaType ?? attachment.mediaType };
    }
    const stream = attachments.readFileStream(attachment.ref, signal);
    const data = await collectStream(stream, MAX_FILE_BYTES);
    throwIfAborted(signal);
    return { data };
  } catch (error) {
    if (signal && signal.aborted) throwIfAborted(signal);
    if (error && (error.name === 'AbortError' || error.code === 'cancelled')) throw error;
    if (error instanceof ShareError) throw error;
    throw new ShareError('attachment_missing', 400, `Attachment is unavailable: ${attachment.name}`);
  }
}

/** Convert one Office document to PDF through the optional Host office-kit service. */
export async function convertOfficePreview(ctx, { data, officeExtension, key, signal, requestSignal }) {
  const officeKit = ctx.get('officeKit');
  if (officeKit === undefined || typeof officeKit.convert !== 'function') {
    return { status: 'unavailable', data: null };
  }
  throwIfAborted(requestSignal);
  try {
    const result = await officeKit.convert({
      extension: officeExtension,
      priority: 'foreground',
      source: {
        key,
        version: '1',
        bytes: data.length,
        read: async () => ({ bytes: new Uint8Array(data), version: '1' }),
      },
    }, signal);
    throwIfAborted(requestSignal);
    if (!(result?.pdf instanceof Uint8Array) || result.pdf.length === 0) {
      return { status: 'failed', data: null };
    }
    return { status: 'ready', data: Buffer.from(result.pdf) };
  } catch (error) {
    if (requestSignal && requestSignal.aborted) throwIfAborted(requestSignal);
    ctx.logger?.warn?.(`conversation-share: Office preview failed for ${key}: ${error instanceof Error ? error.message : String(error)}`);
    return { status: 'failed', data: null };
  }
}
