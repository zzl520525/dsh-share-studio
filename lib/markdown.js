import { escapeHtml } from './util.js';

function decodeEscapedTarget(value) {
  return String(value)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** Render inline Markdown to safe HTML. Raw HTML in the source is always escaped. */
function renderInline(input, options = {}) {
  const text = String(input ?? '').replace(/\u0000/g, '');
  const stash = [];
  const keep = (html) => {
    stash.push(html);
    return `\u0000${stash.length - 1}\u0000`;
  };
  let value = escapeHtml(text);
  value = value.replace(/`([^`\n]+)`/g, (_, code) => keep(`<code>${code}</code>`));
  if (typeof options.imageResolver === 'function') {
    value = value.replace(/!\[([^\]]*)\]\(([^)\n]+)\)/g, (match, label, target) => {
      let rawTarget = target.trim();
      if (rawTarget.startsWith('<')) rawTarget = rawTarget.slice(1);
      if (rawTarget.endsWith('>')) rawTarget = rawTarget.slice(0, -1);
      rawTarget = decodeEscapedTarget(rawTarget.trim());
      const dataUrl = options.imageResolver(rawTarget);
      if (typeof dataUrl !== 'string'
        || !/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
        return match;
      }
      return keep(`<img src="${dataUrl}" alt="${label}">`);
    });
  }
  value = value.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (match, label, href) => {
    const raw = href.replace(/&amp;/g, '&');
    if (!/^(https?:\/\/|mailto:)/i.test(raw)) {
      // Keep unsupported or local targets visible without turning them into
      // clickable links or leaving raw Markdown syntax in the rendered page.
      return keep(`<span>${label}</span> <code>${href}</code>`);
    }
    return keep(`<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  });
  value = value.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  value = value.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  value = value.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  return value.replace(/\u0000(\d+)\u0000/g, (_, index) => stash[Number(index)] ?? '');
}

function hasUnescapedPipe(line) {
  let backslashes = 0;
  for (const char of String(line)) {
    if (char === '\\') {
      backslashes += 1;
      continue;
    }
    if (char === '|' && backslashes % 2 === 0) return true;
    backslashes = 0;
  }
  return false;
}

function splitTableRow(line) {
  let text = String(line).trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);
  const cells = [];
  let cell = '';
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '\\' && text[index + 1] === '|') {
      cell += '|';
      index += 1;
    } else if (char === '|') {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function isTableDelimiter(cell) {
  return /^:?-{1,}:?$/.test(cell);
}

function alignClass(alignment) {
  return alignment === null ? '' : ` class="align-${alignment}"`;
}

function renderTableRow(cells, tag, alignments, options) {
  return `<tr>${cells.map((cell, index) => `<${tag}${alignClass(alignments[index])}>${renderInline(cell, options)}</${tag}>`).join('')}</tr>`;
}

/**
 * Render a small, safe subset of Markdown for shared conversation messages.
 * Supports fenced code, headings, lists, blockquotes, tables, links, emphasis,
 * and rules.
 * Every source character is escaped first, so HTML in a message can never become markup.
 */
export function renderMarkdown(input, options = {}) {
  const source = String(input ?? '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
  const lines = source.split('\n');
  const out = [];
  let paragraph = [];
  let list = null;
  let i = 0;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    out.push(`<p>${paragraph.map((line) => renderInline(line, options)).join('<br>')}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list === null) return;
    const items = list.items.map((item) => `<li>${renderInline(item, options)}</li>`).join('');
    out.push(`<${list.type}>${items}</${list.type}>`);
    list = null;
  };
  const closeBlocks = () => {
    flushParagraph();
    flushList();
  };

  while (i < lines.length) {
    const line = lines[i];

    const fence = line.match(/^\s*(`{3,}|~{3,})\s*[\w.+-]*\s*$/);
    if (fence) {
      closeBlocks();
      const marker = fence[1][0];
      const length = fence[1].length;
      const buffer = [];
      i += 1;
      while (i < lines.length) {
        const closing = lines[i].match(/^\s*(`{3,}|~{3,})\s*$/);
        if (closing && closing[1][0] === marker && closing[1].length >= length) {
          i += 1;
          break;
        }
        buffer.push(lines[i]);
        i += 1;
      }
      out.push(`<pre><code>${escapeHtml(buffer.join('\n'))}</code></pre>`);
      continue;
    }

    if (line.trim() === '') {
      closeBlocks();
      i += 1;
      continue;
    }

    if (hasUnescapedPipe(line) && i + 1 < lines.length && hasUnescapedPipe(lines[i + 1])) {
      const header = splitTableRow(line);
      const delimiter = splitTableRow(lines[i + 1]);
      if (header.length >= 2 && delimiter.length === header.length && delimiter.every(isTableDelimiter)) {
        closeBlocks();
        const alignments = delimiter.map((cell) => {
          const left = cell.startsWith(':');
          const right = cell.endsWith(':');
          if (left && right) return 'center';
          if (right) return 'right';
          if (left) return 'left';
          return null;
        });
        const rows = [];
        let rowIndex = i + 2;
        while (rowIndex < lines.length) {
          const rowLine = lines[rowIndex];
          if (rowLine.trim() === '' || !hasUnescapedPipe(rowLine)) break;
          const row = splitTableRow(rowLine);
          rows.push(header.map((_cell, index) => row[index] ?? ''));
          rowIndex += 1;
        }
        const head = renderTableRow(header, 'th', alignments, options);
        const body = rows.length === 0 ? '' : `<tbody>${rows.map((row) => renderTableRow(row, 'td', alignments, options)).join('')}</tbody>`;
        out.push(`<div class="table-wrap"><table><thead>${head}</thead>${body}</table></div>`);
        i = rowIndex;
        continue;
      }
    }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      closeBlocks();
      const level = Math.min(4, heading[1].length + 1);
      out.push(`<h${level}>${renderInline(heading[2], options)}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      closeBlocks();
      out.push('<hr>');
      i += 1;
      continue;
    }

    if (/^\s{0,3}>\s?/.test(line)) {
      closeBlocks();
      const quote = [];
      while (i < lines.length) {
        const match = lines[i].match(/^\s{0,3}>\s?(.*)$/);
        if (!match) break;
        quote.push(match[1]);
        i += 1;
      }
      out.push(`<blockquote>${renderMarkdown(quote.join('\n'), options)}</blockquote>`);
      continue;
    }

    const unordered = line.match(/^\s{0,6}[-*+]\s+(.*)$/);
    const ordered = line.match(/^\s{0,6}\d+[.)]\s+(.*)$/);
    if (unordered || ordered) {
      flushParagraph();
      const type = unordered ? 'ul' : 'ol';
      if (list !== null && list.type !== type) flushList();
      if (list === null) list = { type, items: [] };
      list.items.push((unordered ?? ordered)[1]);
      i += 1;
      continue;
    }

    if (list !== null) flushList();
    paragraph.push(line);
    i += 1;
  }

  closeBlocks();
  return out.join('\n');
}
