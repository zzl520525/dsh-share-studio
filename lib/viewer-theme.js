/**
 * Shared visual language for every public share page. It mirrors the warm
 * light surface used by the exported PNG: warm off-white paper, pale cards,
 * charcoal text, and a muted brown accent. The palette is fixed on purpose so
 * a shared link does not change appearance with the viewer's OS theme.
 */
export const VIEWER_CSS = `
:root {
  color-scheme: light;
  --bg: #f7f3ea;
  --surface: #fffdf8;
  --surface-2: #f0e9dc;
  --text: #333333;
  --muted: #6b6257;
  --line: #e2d8c8;
  --accent: #946036;
  --accent-soft: #f0e9dc;
  --code: #f0e9dc;
  --danger: #b42318;
  --radius: 14px;
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  font-size: 15px;
  line-height: 1.7;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
button { font: inherit; }
.page { width: min(900px, 100%); margin: 0 auto; padding: 40px 44px 42px; }
.page-header { margin: 0 0 8px; }
h1 { margin: 0; font-size: 28px; line-height: 1.32; font-weight: 650; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.header-meta { margin: 10px 0 0; color: var(--muted); font-size: 12px; line-height: 18px; }
.section-title { display: flex; align-items: center; gap: 10px; margin: 28px 0 12px; font-size: 14px; font-weight: 600; color: var(--muted); }
.section-title::after { content: ""; flex: 1; height: 1px; background: var(--line); }
.messages { display: flex; flex-direction: column; }
.message {
  min-width: 0; margin-top: 16px; padding: 16px 18px 17px;
  border: 1px solid var(--line); border-radius: var(--radius);
  background: var(--surface); overflow-wrap: anywhere;
}
.message.user { border-left: 3px solid var(--accent); }
.message-role {
  margin: 0 0 6px; color: var(--muted); font-size: 11px; line-height: 16px;
  font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
}
.message.user .message-role { color: var(--accent); }
.message-empty { margin: 0; color: var(--muted); font-size: 13px; font-style: italic; }
.markdown > :first-child { margin-top: 0; }
.markdown > :last-child { margin-bottom: 0; }
.markdown p { margin: 0.55em 0; }
.markdown img {
  display: block; max-width: 100%; height: auto; margin: 0.85em 0;
  border: 1px solid var(--line); border-radius: 10px;
}
.markdown h2, .markdown h3, .markdown h4 { margin: 0.9em 0 0.4em; line-height: 1.35; }
.markdown h2 { font-size: 1.25em; }
.markdown h3 { font-size: 1.12em; }
.markdown h4 { font-size: 1.03em; }
.markdown ul, .markdown ol { margin: 0.5em 0; padding-left: 1.45em; }
.markdown li { margin: 0.2em 0; }
.markdown blockquote { margin: 0.7em 0; padding: 2px 12px; border-left: 3px solid var(--accent); color: var(--muted); }
.markdown code {
  padding: 1px 5px; border-radius: 5px; background: var(--code);
  font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace; font-size: 0.9em;
}
.markdown pre {
  margin: 0.8em 0; padding: 11px 13px; overflow-x: auto; overflow-wrap: anywhere;
  white-space: pre-wrap; border: 1px solid var(--line); border-radius: 10px; background: var(--code);
}
.markdown pre code { padding: 0; background: transparent; font-size: 0.88em; white-space: pre-wrap; }
.markdown hr { border: 0; border-top: 1px solid var(--line); margin: 1em 0; }
.markdown .table-wrap { margin: 0.8em 0; overflow-x: auto; }
.markdown table { width: 100%; border-collapse: collapse; border-spacing: 0; font-size: 0.92em; line-height: 1.55; }
.markdown th, .markdown td { padding: 7px 9px; border: 1px solid var(--line); vertical-align: top; text-align: left; overflow-wrap: anywhere; }
.markdown th { background: var(--surface-2); font-weight: 600; }
.markdown th.align-center, .markdown td.align-center { text-align: center; }
.markdown th.align-right, .markdown td.align-right { text-align: right; }
.message-files { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.inline-image { display: block; max-width: min(100%, 680px); overflow: hidden; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-2); }
.inline-image img { display: block; width: auto; max-width: 100%; height: auto; }
.inline-file {
  display: inline-flex; align-items: center; gap: 8px; max-width: 100%;
  padding: 6px 10px; border: 1px solid var(--line); border-radius: 9px;
  background: var(--surface); color: var(--text); text-decoration: none;
}
.inline-file:hover { border-color: var(--accent); text-decoration: none; }
.inline-file-kind, .file-kind { flex: none; padding: 2px 6px; border-radius: 5px; background: var(--accent-soft); color: var(--accent); font-size: 11px; font-weight: 600; }
.inline-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.files { display: grid; gap: 12px; }
.file-card { padding: 16px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); min-width: 0; }
.file-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 10px 16px; }
.file-heading { min-width: 0; }
.file-kind { display: inline-block; }
.file-name { margin: 6px 0 0; font-size: 16px; line-height: 1.4; overflow-wrap: anywhere; }
.file-meta { margin: 4px 0 0; color: var(--muted); font-size: 12px; }
.file-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.file-download, .file-open {
  display: inline-flex; align-items: center; min-height: 30px; padding: 0 12px;
  border: 1px solid var(--line); border-radius: 8px; background: var(--surface);
  color: var(--text); font-size: 13px; text-decoration: none; cursor: pointer;
}
.file-download:hover, .file-open:hover { border-color: var(--accent); color: var(--accent); text-decoration: none; }
.file-download:disabled { opacity: 0.6; cursor: default; }
.file-preview { margin-top: 12px; border-top: 1px solid var(--line); padding-top: 10px; }
.file-preview > summary { cursor: pointer; color: var(--accent); font-size: 13px; font-weight: 500; }
.file-preview-body { margin-top: 10px; }
.pdf-wrap { margin-top: 10px; }
.text-preview {
  margin: 10px 0 0; padding: 12px 14px; overflow: auto; max-height: 460px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--code);
  font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere;
}
.file-note { margin: 10px 0 0; color: var(--muted); font-size: 13px; }
.file-error { color: var(--danger); }
.image-frame { display: block; margin-top: 12px; overflow: hidden; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-2); }
.image-frame img { display: block; width: auto; max-width: 100%; height: auto; }
.pdf-frame { display: block; width: 100%; height: min(78vh, 860px); border: 1px solid var(--line); border-radius: 10px; background: var(--surface-2); }
.empty-state, .notice { margin: 24px 0; padding: 24px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); text-align: center; }
.empty-state p, .notice p { max-width: 620px; margin: 12px auto 0; color: var(--muted); }
.boot { margin: 12vh auto 0; padding: 28px; max-width: 640px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); text-align: center; }
.boot p { margin: 12px 0 0; color: var(--muted); }
.page-footer { margin-top: 36px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; text-align: center; }
.noscript { margin: 24px auto; max-width: 680px; padding: 20px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); text-align: center; }
@media (max-width: 560px) {
  .page { padding: 24px 16px 40px; }
  h1 { font-size: 24px; }
  .message { padding: 14px 15px 16px; }
  .file-card { padding: 14px; }
  .file-actions { width: 100%; }
}
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }
`;
