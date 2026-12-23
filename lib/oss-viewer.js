import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { escapeHtml } from './util.js';
import { VIEWER_CSS } from './viewer-theme.js';

const CLIENT_SCRIPT = fs.readFileSync(new URL('./oss-viewer-client.js', import.meta.url), 'utf8');
const SCRIPT_HASH = createHash('sha256').update(CLIENT_SCRIPT, 'utf8').digest('base64');

function escapeAttribute(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * Build the generic static viewer uploaded beside the encrypted manifest.
 * The page contains no share data or S3 configuration. Its inline script is
 * authorized by a CSP hash and reads the key exclusively from `location.hash`,
 * which browsers do not send to object storage.
 */
export function renderOssViewerPage({ locale = 'en' } = {}) {
  const zh = /^zh(?:-|$)/i.test(String(locale));
  const lang = zh ? 'zh-CN' : 'en';
  const strings = {
    title: zh ? '共享对话' : 'Shared conversation',
    loading: zh ? '正在加载并解密分享内容…' : 'Loading and decrypting the share…',
    noscript: zh
      ? '此分享内容已加密，需要启用 JavaScript 才能在浏览器本地解密并查看。'
      : 'This share is encrypted and needs JavaScript to decrypt and display its content in your browser.',
  };
  if (/<\/script/i.test(CLIENT_SCRIPT)) {
    throw new Error('The encrypted share viewer script must not contain a closing script tag');
  }
  const csp = [
    "default-src 'none'",
    "img-src 'self' blob: data:",
    "style-src 'unsafe-inline'",
    `script-src 'sha256-${SCRIPT_HASH}'`,
    "connect-src 'self'",
    "frame-src blob:",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join('; ');
  return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="Content-Security-Policy" content="${escapeAttribute(csp)}">
<title>${escapeHtml(strings.title)}</title>
<style>${VIEWER_CSS}</style>
</head>
<body>
<main class="page" id="app">
  <section class="boot" role="status">
    <h1>${escapeHtml(strings.title)}</h1>
    <p>${escapeHtml(strings.loading)}</p>
  </section>
</main>
<noscript><p class="noscript">${escapeHtml(strings.noscript)}</p></noscript>
<script>${CLIENT_SCRIPT}</script>
</body>
</html>`;
}
