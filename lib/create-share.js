import fs from 'node:fs/promises';
import {
  MAX_FILES, MAX_FILE_BYTES, MAX_MESSAGES, MAX_TOTAL_BYTES, ShareError,
  classifyAttachmentName, extractTextSnippet, newFileId, normalizeTitle, throwIfAborted,
} from './util.js';
import {
  convertOfficePreview, readAttachmentData, resolveWorkspaceFile,
  messageWorkspaceCandidates, relatedWorkspacePaths,
} from './session-source.js';

const PREVIEWABLE_OFFICE = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']);
const OFFICE_PREVIEW_TIMEOUT_MS = 45_000;

function imageExtensionForMime(mediaType) {
  switch (mediaType) {
    case 'image/png': return 'png';
    case 'image/jpeg': return 'jpg';
    case 'image/webp': return 'webp';
    case 'image/gif': return 'gif';
    default: return undefined;
  }
}

function previewSignal(signal) {
  const timeout = AbortSignal.timeout(OFFICE_PREVIEW_TIMEOUT_MS);
  if (signal !== undefined && typeof AbortSignal.any === 'function') {
    return AbortSignal.any([signal, timeout]);
  }
  return timeout;
}

/**
 * Build one immutable share draft from a session snapshot and explicit user
 * choices. Reads attachment/workspace bytes and generates PDF previews for
 * Office files when the optional office-kit service is available.
 */
export async function prepareShare(ctx, request, source, { signal } = {}) {
  throwIfAborted(signal);
  const messageIds = Array.isArray(request.messageIds) ? [...new Set(request.messageIds.filter((id) => typeof id === 'string' && id !== ''))] : [];
  if (messageIds.length === 0) throw new ShareError('no_messages', 400, 'Select at least one message');
  if (messageIds.length > MAX_MESSAGES) throw new ShareError('too_many_messages', 400, 'Too many messages selected');

  const byId = new Map(source.messages.map((message) => [message.id, message]));
  for (const id of messageIds) {
    if (!byId.has(id)) throw new ShareError('message_not_found', 400, 'A selected message is no longer available');
  }
  const selectedSet = new Set(messageIds);
  const selectedMessages = source.messages.filter((message) => selectedSet.has(message.id));

  const includeFiles = request.includeFiles !== false;
  const preparedMessages = selectedMessages.map((message) => ({
    id: message.id,
    role: message.role,
    time: message.time,
    text: message.text,
    attachments: [],
  }));
  const messageById = new Map(preparedMessages.map((message) => [message.id, message]));
  const files = [];
  let totalBytes = 0;

  const reserve = (bytes) => {
    if (files.length >= MAX_FILES) throw new ShareError('too_many_files', 400, 'Too many files selected');
    if (totalBytes + bytes > MAX_TOTAL_BYTES) throw new ShareError('total_too_large', 400, 'Selected files exceed the total size limit');
  };

  async function makeDraftFile({ name, kind, mime, ext, office, data, source, sourcePath }) {
    throwIfAborted(signal);
    reserve(data.length);
    const fileId = newFileId();
    let previewData;
    if (kind === 'office' && PREVIEWABLE_OFFICE.has(office)) {
      const preview = await convertOfficePreview(ctx, {
        data,
        officeExtension: office,
        key: `share-file:${fileId}`,
        signal: previewSignal(signal),
        requestSignal: signal,
      });
      throwIfAborted(signal);
      if (preview.status === 'ready') previewData = preview.data;
    }
    const draft = {
      id: fileId,
      name,
      kind,
      mime,
      ext,
      bytes: data.length,
      data,
      previewData,
      source,
    };
    if (sourcePath !== undefined) draft.sourcePath = sourcePath;
    files.push(draft);
    totalBytes += data.length;
    return fileId;
  }

  if (includeFiles) {
    // Attachment choices: omitted means all attachments in selected messages;
    // an explicit list limits the share to exactly those selected attachments.
    const explicit = Array.isArray(request.attachments);
    const wantedKeys = new Set();
    const consumedKeys = new Set();
    if (explicit) {
      for (const item of request.attachments) {
        if (typeof item !== 'object' || item === null || typeof item.messageId !== 'string' || typeof item.attachmentId !== 'string') {
          throw new ShareError('attachment_missing', 400, 'An attachment choice is invalid');
        }
        wantedKeys.add(`${item.messageId}\u0000${item.attachmentId}`);
      }
    }

    const attachmentFileIds = new Map();
    for (const message of selectedMessages) {
      throwIfAborted(signal);
      const record = messageById.get(message.id);
      for (const attachment of message.attachments) {
        const key = `${message.id}\u0000${attachment.attachmentId}`;
        if (explicit && !wantedKeys.has(key)) continue;
        consumedKeys.add(key);
        const cached = attachmentFileIds.get(attachment.attachmentId);
        if (cached !== undefined) {
          if (!record.attachments.includes(cached)) record.attachments.push(cached);
          continue;
        }
        const read = await readAttachmentData(ctx, attachment, signal);
        throwIfAborted(signal);
        let cls;
        if (attachment.blockType === 'image') {
          const imageExt = imageExtensionForMime(read.mediaType);
          if (imageExt !== undefined) {
            cls = { kind: 'image', mime: read.mediaType, ext: imageExt };
          } else {
            cls = classifyAttachmentName(attachment.name);
          }
        } else {
          cls = classifyAttachmentName(attachment.name);
        }
        const fileId = await makeDraftFile({
          name: attachment.name,
          kind: cls.kind,
          mime: cls.mime,
          ext: cls.ext,
          office: cls.office,
          data: read.data,
          source: 'attachment',
        });
        attachmentFileIds.set(attachment.attachmentId, fileId);
        record.attachments.push(fileId);
      }
    }
    if (explicit) {
      for (const key of wantedKeys) {
        if (!consumedKeys.has(key)) throw new ShareError('attachment_missing', 400, 'A selected attachment is no longer available');
      }
    }

    // Explicit workspace files.
    if (Array.isArray(request.workspaceFiles)) {
      // With a session snapshot, relation is recomputed for the selected
      // messages only: a file shown for message A must not become admissible
      // just because another selected message B mentions it.
      let relatedPaths;
      if (source.snapshot && Array.isArray(source.messages)) {
        relatedPaths = relatedWorkspacePaths(messageWorkspaceCandidates(source.cwd, source.snapshot, selectedMessages));
      } else if (source.workspaceRelatedPaths instanceof Set) {
        relatedPaths = source.workspaceRelatedPaths;
      } else {
        relatedPaths = Array.isArray(source.workspaceFiles) ? new Set(source.workspaceFiles.map((file) => file.path)) : null;
      }
      const seenPaths = new Set();
      const seenRealPaths = new Set();
      for (const requestedPath of request.workspaceFiles) {
        throwIfAborted(signal);
        if (typeof requestedPath !== 'string') throw new ShareError('file_outside_workspace', 400, 'Invalid workspace file path');
        if (seenPaths.has(requestedPath)) continue;
        seenPaths.add(requestedPath);
        const resolved = await resolveWorkspaceFile(source.cwd, requestedPath);
        if (relatedPaths !== null && !relatedPaths.has(resolved.relativePath)) {
          throw new ShareError('workspace_file_not_related', 400, 'A workspace file is not referenced by the selected messages');
        }
        if (seenRealPaths.has(resolved.realPath)) continue;
        seenRealPaths.add(resolved.realPath);
        let data;
        try {
          data = await fs.readFile(resolved.realPath, signal ? { signal } : undefined);
        } catch (error) {
          if (signal && signal.aborted) throwIfAborted(signal);
          if (error && (error.name === 'AbortError' || error.code === 'cancelled')) throw error;
          throw new ShareError('file_not_found', 400, `Workspace file is missing: ${resolved.name}`);
        }
        throwIfAborted(signal);
        if (data.length > MAX_FILE_BYTES) throw new ShareError('file_too_large', 400, `File is too large: ${resolved.name}`);
        await makeDraftFile({
          name: resolved.name,
          kind: resolved.kind,
          mime: resolved.mime,
          ext: resolved.ext,
          office: classifyAttachmentName(resolved.name).office,
          data,
          source: 'workspace',
          sourcePath: resolved.relativePath,
        });
      }
    }
  }

  let title = normalizeTitle(request.title);
  if (title === '') title = normalizeTitle(source.title);
  if (title === '') title = normalizeTitle(extractTextSnippet(selectedMessages, 80));
  if (title === '') title = 'Shared conversation';
  throwIfAborted(signal);

  return {
    title,
    sessionId: request.sessionId,
    sessionTitle: normalizeTitle(source.title),
    messages: preparedMessages,
    files,
  };
}
