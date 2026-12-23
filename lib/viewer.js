import { escapeHtml, formatBytes } from './util.js';
import { renderMarkdown } from './markdown.js';
import { VIEWER_CSS } from './viewer-theme.js';

const EN = {
  eyebrow: 'Shared conversation',
  readOnly: 'Read-only snapshot',
  created: 'Shared',
  expires: 'Link expires',
  neverExpires: 'Never expires',
  messages: (count) => `${count} message${count === 1 ? '' : 's'}`,
  files: (count) => `${count} file${count === 1 ? '' : 's'}`,
  roleUser: 'User',
  roleAssistant: 'Assistant',
  filesTitle: 'Files',
  download: 'Download',
  openImage: 'Open image',
  previewPdf: 'Preview PDF',
  previewText: 'Preview text',
  previewUnavailable: 'This file can be downloaded, but a browser preview is not available.',
  truncated: 'Showing the beginning of this file.',
  empty: 'No messages were included in this share.',
  messageEmpty: 'This message contained only files that are not included in this share.',
  footer: 'This page is a read-only snapshot. It remains available until the link expires or the owner deletes it.',
  kinds: { image: 'Image', text: 'Text', pdf: 'PDF', office: 'Office', file: 'File' },
  missingTitle: 'Link not found',
  missingBody: 'This share link does not exist or was removed.',
  expiredTitle: 'This link has expired',
  expiredBody: (date) => `This share link expired on ${date}.`,
  invalidTitle: 'Invalid link',
  invalidBody: 'This share link is malformed.',
  errorTitle: 'Link unavailable',
  errorBody: 'This share link could not be opened right now. Try again later.',
};

const ZH = {
  eyebrow: '共享对话',
  readOnly: '只读快照',
  created: '分享于',
  expires: '链接过期时间',
  neverExpires: '长期有效',
  messages: (count) => `${count} 条消息`,
  files: (count) => `${count} 个文件`,
  roleUser: '用户',
  roleAssistant: '助手',
  filesTitle: '文件',
  download: '下载',
  openImage: '打开图片',
  previewPdf: '预览 PDF',
  previewText: '预览文本',
  previewUnavailable: '此文件可下载，但当前无法在浏览器中预览。',
  truncated: '仅显示文件开头部分。',
  empty: '此分享中没有包含消息。',
  messageEmpty: '这条消息只包含未纳入分享的文件。',
  footer: '本页是只读快照，在链接过期或分享者删除之前均可访问。',
  kinds: { image: '图片', text: '文本', pdf: 'PDF', office: 'Office', file: '文件' },
  missingTitle: '链接不存在',
  missingBody: '这个分享链接不存在或已被删除。',
  expiredTitle: '链接已过期',
  expiredBody: (date) => `这个分享链接已于 ${date} 过期。`,
  invalidTitle: '链接无效',
  invalidBody: '这个分享链接格式不正确。',
  errorTitle: '链接暂时无法打开',
  errorBody: '暂时无法打开这个分享链接，请稍后再试。',
};

export function viewerStrings(locale) {
  return /^zh(?:-|$)/i.test(String(locale ?? '')) ? ZH : EN;
}

export function localeFromAcceptLanguage(header) {
  return /(?:^|,)\s*zh(?:-|,|;|$)/i.test(String(header ?? '')) ? 'zh-CN' : 'en';
}

function formatDate(value, locale) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  } catch {
    return date.toISOString();
  }
}

function timeTag(value, locale) {
  if (typeof value !== 'string') return '';
  return `<time datetime="${escapeHtml(value)}">${escapeHtml(formatDate(value, locale))}</time>`;
}

function fileBadge(kind, strings) {
  return strings.kinds[kind] ?? strings.kinds.file;
}

function renderFileCard(file, { base, strings, textPreviews }) {
  const inlineUrl = `${base}/files/${encodeURIComponent(file.id)}?inline=1`;
  const downloadUrl = `${base}/files/${encodeURIComponent(file.id)}`;
  const viewUrl = `${base}/view/${encodeURIComponent(file.id)}`;
  const name = escapeHtml(file.name);
  const badge = escapeHtml(fileBadge(file.kind, strings));
  const meta = formatBytes(file.bytes);
  const download = `<a class="file-download" href="${downloadUrl}" download="${name}">${escapeHtml(strings.download)}</a>`;
  let preview = '';
  if (file.kind === 'image') {
    preview = `<a class="image-frame" href="${inlineUrl}" target="_blank" rel="noopener noreferrer">
      <img src="${inlineUrl}" alt="${name}" loading="lazy">
    </a>`;
  } else if (file.kind === 'text') {
    const item = textPreviews?.[file.id];
    if (item !== undefined) {
      const body = item.markdown
        ? `<div class="markdown">${renderMarkdown(item.text)}</div>`
        : `<pre class="text-preview">${escapeHtml(item.text)}</pre>`;
      preview = `<details class="file-preview">
        <summary>${escapeHtml(strings.previewText)}</summary>
        ${body}
        ${item.truncated ? `<p class="file-note">${escapeHtml(strings.truncated)}</p>` : ''}
      </details>`;
    }
  } else if (file.kind === 'pdf' || (file.kind === 'office' && file.preview !== null && file.preview !== undefined)) {
    preview = `<details class="file-preview">
      <summary>${escapeHtml(strings.previewPdf)}</summary>
      <iframe class="pdf-frame" src="${viewUrl}" title="${name}" loading="lazy"></iframe>
    </details>`;
  } else if (file.kind === 'office') {
    preview = `<p class="file-note">${escapeHtml(strings.previewUnavailable)}</p>`;
  }
  const imageLink = file.kind === 'image'
    ? `<a class="file-open" href="${inlineUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(strings.openImage)}</a>`
    : '';
  return `<article class="file-card" id="file-${escapeHtml(file.id)}">
    <div class="file-head">
      <div class="file-heading">
        <span class="file-kind">${badge}</span>
        <h3 class="file-name">${name}</h3>
        <p class="file-meta">${escapeHtml(meta)}</p>
      </div>
      <div class="file-actions">${imageLink}${download}</div>
    </div>
    ${preview}
  </article>`;
}

function renderMessage(message, { base, strings, filesById }) {
  const text = message.text === '' ? '' : `<div class="message-text markdown">${renderMarkdown(message.text)}</div>`;
  const inlineFiles = [];
  for (const fileId of message.attachments ?? []) {
    const file = filesById.get(fileId);
    if (file === undefined) continue;
    const inlineUrl = `${base}/files/${encodeURIComponent(file.id)}?inline=1`;
    const downloadUrl = `${base}/files/${encodeURIComponent(file.id)}`;
    if (file.kind === 'image') {
      inlineFiles.push(`<a class="inline-image" href="${inlineUrl}" target="_blank" rel="noopener noreferrer">
        <img src="${inlineUrl}" alt="${escapeHtml(file.name)}" loading="lazy">
      </a>`);
    } else {
      inlineFiles.push(`<a class="inline-file" href="${downloadUrl}" download="${escapeHtml(file.name)}">
        <span class="inline-file-kind">${escapeHtml(fileBadge(file.kind, strings))}</span>
        <span class="inline-file-name">${escapeHtml(file.name)}</span>
      </a>`);
    }
  }
  const attachments = inlineFiles.length === 0 ? '' : `<div class="message-files">${inlineFiles.join('\n')}</div>`;
  const emptyMessage = text === '' && attachments === ''
    ? `<p class="message-empty">${escapeHtml(strings.messageEmpty)}</p>`
    : '';
  const roleClass = message.role === 'user' ? 'user' : 'assistant';
  const roleLabel = message.role === 'user' ? strings.roleUser : strings.roleAssistant;
  return `<article class="message ${roleClass}">
    <div class="message-role">${escapeHtml(roleLabel)}</div>
    ${text}
    ${attachments}
    ${emptyMessage}
  </article>`;
}

function htmlDocument({ lang, title, body, extraHead = '' }) {
  return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
${extraHead}
<style>${VIEWER_CSS}</style>
</head>
<body>
${body}
</body>
</html>`;
}

/**
 * Render one complete public share page. All dynamic values are escaped and the
 * page carries no script; text previews and Office previews stay read-only.
 * @param {object} share - stored share metadata.
 * @param {{ textPreviews?: Record<string, { text: string, truncated: boolean, markdown: boolean }> }} [options]
 */
export function renderSharePage(share, { textPreviews = {} } = {}) {
  const strings = viewerStrings(share.locale);
  const lang = /^zh(?:-|$)/i.test(String(share.locale ?? '')) ? 'zh-CN' : 'en';
  const base = `/s/${encodeURIComponent(share.token)}`;
  const filesById = new Map(share.files.map((file) => [file.id, file]));
  const messageHtml = share.messages
    .map((message) => renderMessage(message, { base, strings, filesById }))
    .filter(Boolean)
    .join('\n');
  const messagesBlock = messageHtml === ''
    ? `<div class="empty-state"><p>${escapeHtml(strings.empty)}</p></div>`
    : `<section class="messages" aria-label="${escapeHtml(strings.eyebrow)}">${messageHtml}</section>`;
  const filesHtml = share.files
    .map((file) => renderFileCard(file, { base, strings, textPreviews }))
    .join('\n');
  const filesSection = share.files.length === 0
    ? ''
    : `<h2 class="section-title">${escapeHtml(strings.filesTitle)} · ${share.files.length}</h2>
       <section class="files">${filesHtml}</section>`;
  const expires = typeof share.expiresAt === 'string'
    ? `${escapeHtml(strings.expires)} ${timeTag(share.expiresAt, lang)}`
    : escapeHtml(strings.neverExpires);
  const metaParts = [
    `${escapeHtml(strings.created)} ${timeTag(share.createdAt, lang)}`,
    escapeHtml(strings.messages(share.messages.length)),
  ];
  if (share.files.length > 0) metaParts.push(escapeHtml(strings.files(share.files.length)));
  metaParts.push(expires);
  const body = `<main class="page">
  <header class="page-header">
    <h1>${escapeHtml(share.title)}</h1>
    <p class="header-meta">${metaParts.join(' · ')}</p>
  </header>
  ${messagesBlock}
  ${filesSection}
  <footer class="page-footer">${escapeHtml(strings.footer)}</footer>
</main>`;
  return htmlDocument({ lang, title: share.title, body });
}

export function renderNoticePage({ title, heading, message, locale = 'en' }) {
  const lang = /^zh(?:-|$)/i.test(String(locale ?? '')) ? 'zh-CN' : 'en';
  const body = `<main class="page">
  <section class="notice" role="main">
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(message)}</p>
  </section>
</main>`;
  return htmlDocument({ lang, title, body });
}

export function renderNotFoundPage({ locale = 'en' } = {}) {
  const strings = viewerStrings(locale);
  return renderNoticePage({
    title: strings.missingTitle,
    heading: strings.missingTitle,
    message: strings.missingBody,
    locale,
  });
}

export function renderExpiredPage({ locale = 'en', expiresAt } = {}) {
  const strings = viewerStrings(locale);
  const lang = /^zh(?:-|$)/i.test(String(locale ?? '')) ? 'zh-CN' : 'en';
  const dateText = expiresAt === undefined || expiresAt === null ? '' : formatDate(expiresAt, lang);
  return renderNoticePage({
    title: strings.expiredTitle,
    heading: strings.expiredTitle,
    message: strings.expiredBody(dateText),
    locale,
  });
}

export function renderErrorPage({ locale = 'en' } = {}) {
  const strings = viewerStrings(locale);
  return renderNoticePage({
    title: strings.errorTitle,
    heading: strings.errorTitle,
    message: strings.errorBody,
    locale,
  });
}

export function renderMissingLocaleFromHeader(acceptLanguage) {
  return localeFromAcceptLanguage(acceptLanguage);
}
