(function () {
  'use strict';

  var html = document.documentElement;
  var locale = String(html.getAttribute('lang') || (navigator.language || 'en')).toLowerCase();
  var zh = locale.indexOf('zh') === 0;
  var STR = zh ? {
    title: '共享对话',
    readOnly: '只读快照',
    created: '分享于',
    expires: '链接过期时间',
    neverExpires: '长期有效',
    messages: function (n) { return n + ' 条消息'; },
    files: function (n) { return n + ' 个文件'; },
    user: '用户',
    assistant: '助手',
    filesTitle: '文件',
    download: '下载',
    previewPdf: '预览 PDF',
    previewText: '预览文本',
    imageLabel: '图片',
    decrypting: '正在解密…',
    noPreview: '此文件可下载，但无法在浏览器中预览。',
    truncated: '仅显示文件开头部分。',
    empty: '此分享中没有包含消息。',
    emptyMessage: '这条消息没有文本内容。',
    footer: '本页是只读快照，内容已加密存储，只有持有完整分享链接的人才能在浏览器本地解密查看。',
    loading: '正在加载并解密分享内容…',
    missingKeyTitle: '缺少解密密钥',
    missingKeyBody: '分享链接不完整，缺少解密参数。请向分享者索取完整链接。',
    invalidKeyTitle: '链接无效',
    invalidKeyBody: '分享链接中的解密密钥格式不正确。',
    decryptTitle: '无法解密',
    decryptBody: '无法解密这份分享内容。链接中的密钥可能不正确，或者存储的内容被修改过。',
    networkTitle: '内容无法加载',
    networkBody: '无法从存储服务读取分享内容。请稍后重试，或向分享者索取新的链接。',
    expiredTitle: '链接已过期',
    expiredBody: function (date) { return '这个分享链接已于 ' + (date || '指定时间') + ' 过期。'; },
    invalidTitle: '分享内容无效',
    invalidBody: '存储的分享内容格式不正确，无法显示。',
    unsupportedTitle: '浏览器不支持',
    unsupportedBody: '当前浏览器无法在本地解密分享内容（需要 Web Crypto）。请使用较新的浏览器打开此链接。',
    copy: '复制链接',
    copied: '已复制',
    downloadError: '下载失败，请稍后重试。',
    previewError: '预览失败，请稍后重试。',
    noMessages: '没有可显示的消息。',
    noFiles: '没有包含文件。'
  } : {
    title: 'Shared conversation',
    readOnly: 'Read-only snapshot',
    created: 'Shared',
    expires: 'Link expires',
    neverExpires: 'Never expires',
    messages: function (n) { return n + (n === 1 ? ' message' : ' messages'); },
    files: function (n) { return n + (n === 1 ? ' file' : ' files'); },
    user: 'User',
    assistant: 'Assistant',
    filesTitle: 'Files',
    download: 'Download',
    previewPdf: 'Preview PDF',
    previewText: 'Preview text',
    imageLabel: 'Image',
    decrypting: 'Decrypting…',
    noPreview: 'This file can be downloaded, but a browser preview is not available.',
    truncated: 'Showing the beginning of this file.',
    empty: 'No messages were included in this share.',
    emptyMessage: 'This message has no text.',
    footer: 'This is a read-only snapshot. Its content is stored encrypted and can only be decrypted in your browser with the complete share link.',
    loading: 'Loading and decrypting the share…',
    missingKeyTitle: 'Decryption key missing',
    missingKeyBody: 'This share link is incomplete: the decryption parameter is missing. Ask the owner for the complete link.',
    invalidKeyTitle: 'Invalid link',
    invalidKeyBody: 'The decryption key in this share link has an invalid format.',
    decryptTitle: 'Unable to decrypt',
    decryptBody: 'The shared content could not be decrypted. The key in the link may be wrong, or the stored content was modified.',
    networkTitle: 'Content could not load',
    networkBody: 'The share content could not be read from storage. Try again later, or ask the owner for a fresh link.',
    expiredTitle: 'This link has expired',
    expiredBody: function (date) { return 'This share link expired on ' + (date || 'the configured expiry') + '.'; },
    invalidTitle: 'Invalid share content',
    invalidBody: 'The stored share content has an unexpected format and cannot be displayed.',
    unsupportedTitle: 'Browser not supported',
    unsupportedBody: 'This browser cannot decrypt the share locally (Web Crypto is required). Open this link in a newer browser.',
    copy: 'Copy link',
    copied: 'Copied',
    downloadError: 'Download failed. Try again later.',
    previewError: 'Preview failed. Try again later.',
    noMessages: 'There are no messages to display.',
    noFiles: 'No files are included.'
  };

  var app = document.getElementById('app');

  function clearApp() {
    while (app.firstChild) app.removeChild(app.firstChild);
  }

  function make(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function viewerError(key, title, body) {
    var error = new Error(key);
    error.viewerKey = key;
    error.viewerTitle = title;
    error.viewerBody = body;
    return error;
  }

  function showProblem(title, body) {
    clearApp();
    var notice = make('section', 'notice');
    notice.setAttribute('role', 'alert');
    notice.appendChild(make('h1', '', title));
    notice.appendChild(make('p', '', body));
    app.appendChild(notice);
    document.title = title;
  }

  function formatBytes(bytes) {
    var value = Number(bytes) || 0;
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10 * 1024 ? 1 : 0) + ' KB';
    return (value / (1024 * 1024)).toFixed(value < 10 * 1024 * 1024 ? 1 : 0) + ' MB';
  }

  function formatDate(value) {
    if (!value) return '';
    var date = new Date(value);
    if (!isFinite(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
    } catch (ignore) {
      return date.toISOString();
    }
  }

  function kindLabel(kind) {
    if (kind === 'image') return STR.imageLabel;
    if (kind === 'text') return zh ? '文本' : 'Text';
    if (kind === 'pdf') return 'PDF';
    if (kind === 'office') return 'Office';
    return zh ? '文件' : 'File';
  }

  function base64urlToBytes(value) {
    var text = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (text.length % 4 !== 0) text += '=';
    var binary;
    try {
      binary = atob(text);
    } catch (error) {
      throw viewerError('invalidKey', STR.invalidKeyTitle, STR.invalidKeyBody);
    }
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function readKey() {
    var keyText;
    try {
      keyText = new URLSearchParams(location.hash.slice(1)).get('k');
    } catch (error) {
      keyText = null;
    }
    if (!keyText) throw viewerError('missingKey', STR.missingKeyTitle, STR.missingKeyBody);
    var bytes = base64urlToBytes(keyText);
    if (bytes.length !== 32) throw viewerError('invalidKey', STR.invalidKeyTitle, STR.invalidKeyBody);
    return bytes;
  }

  function decryptBytes(key, buffer) {
    if (buffer.byteLength < 28) return Promise.reject(viewerError('decrypt', STR.decryptTitle, STR.decryptBody));
    var iv = new Uint8Array(buffer, 0, 12);
    var ciphertext = new Uint8Array(buffer, 12);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ciphertext).then(function (plain) {
      return new Uint8Array(plain);
    }, function () {
      throw viewerError('decrypt', STR.decryptTitle, STR.decryptBody);
    });
  }

  function sameOriginUrl(path) {
    var base = new URL('./', location.href);
    var resolved;
    try {
      resolved = new URL(path, base);
    } catch (error) {
      throw viewerError('invalid', STR.invalidTitle, STR.invalidBody);
    }
    if (resolved.origin !== location.origin) throw viewerError('invalid', STR.invalidTitle, STR.invalidBody);
    return resolved.href;
  }

  function fetchBytes(path) {
    return fetch(sameOriginUrl(path), { cache: 'no-store', credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw viewerError('network', STR.networkTitle, STR.networkBody);
      return response.arrayBuffer();
    }, function () {
      throw viewerError('network', STR.networkTitle, STR.networkBody);
    });
  }

  function fetchDecrypted(key, path) {
    return fetchBytes(path).then(function (buffer) {
      return decryptBytes(key, buffer);
    });
  }

  function triggerDownload(bytes, name, mime) {
    var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = name || 'download';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60_000);
  }

  function buildHeader(manifest) {
    var header = make('header', 'page-header');
    header.appendChild(make('h1', '', manifest.title || STR.title));
    var parts = [];
    parts.push(STR.created + ' ' + formatDate(manifest.createdAt));
    parts.push(STR.messages((manifest.messages || []).length));
    if ((manifest.files || []).length > 0) parts.push(STR.files((manifest.files || []).length));
    parts.push(manifest.expiresAt ? STR.expires + ' ' + formatDate(manifest.expiresAt) : STR.neverExpires);
    header.appendChild(make('p', 'header-meta', parts.join(' · ')));
    return header;
  }

  function buildMessage(message) {
    var article = make('article', 'message ' + (message.role === 'user' ? 'user' : 'assistant'));
    article.appendChild(make('div', 'message-role', message.role === 'user' ? STR.user : STR.assistant));
    var body = make('div', 'message-text markdown');
    if (typeof message.html === 'string' && message.html !== '') {
      body.innerHTML = message.html;
    } else {
      body.appendChild(make('p', 'message-empty', STR.emptyMessage));
    }
    article.appendChild(body);
    return article;
  }

  function buildFileCard(key, file) {
    var article = make('article', 'file-card');
    article.id = 'file-' + (file.id || '');
    var head = make('div', 'file-head');
    var heading = make('div', 'file-heading');
    heading.appendChild(make('span', 'file-kind', kindLabel(file.kind)));
    heading.appendChild(make('h3', 'file-name', file.name || 'file'));
    heading.appendChild(make('p', 'file-meta', formatBytes(file.bytes)));
    head.appendChild(heading);
    var actions = make('div', 'file-actions');
    var button = make('button', 'file-download', STR.download);
    button.type = 'button';
    var error = make('p', 'file-note file-error');
    error.hidden = true;
    actions.appendChild(button);
    head.appendChild(actions);
    article.appendChild(head);
    article.appendChild(error);

    var downloading = false;
    button.addEventListener('click', function () {
      if (downloading) return;
      downloading = true;
      button.disabled = true;
      var previous = button.textContent;
      button.textContent = STR.decrypting;
      error.hidden = true;
      fetchDecrypted(key, file.blob).then(function (bytes) {
        triggerDownload(bytes, file.name, file.mime);
      }, function () {
        error.textContent = STR.downloadError;
        error.hidden = false;
      }).then(function () {
        downloading = false;
        button.disabled = false;
        button.textContent = previous;
      });
    });

    if (file.kind === 'image') {
      var imageWrap = make('div', 'image-frame');
      var image = document.createElement('img');
      image.alt = file.name || '';
      image.loading = 'lazy';
      imageWrap.appendChild(image);
      article.appendChild(imageWrap);
      fetchDecrypted(key, file.blob).then(function (bytes) {
        var blob = new Blob([bytes], { type: file.mime || 'application/octet-stream' });
        image.src = URL.createObjectURL(blob);
      }, function () {
        imageWrap.textContent = STR.previewError;
        imageWrap.className = 'file-note';
      });
    } else if (file.kind === 'text' && typeof file.previewHtml === 'string') {
      var details = document.createElement('details');
      details.className = 'file-preview';
      var summary = document.createElement('summary');
      summary.textContent = STR.previewText;
      details.appendChild(summary);
      var preview = make('div', 'file-preview-body markdown');
      preview.innerHTML = file.previewHtml;
      details.appendChild(preview);
      if (file.truncated) details.appendChild(make('p', 'file-note', STR.truncated));
      article.appendChild(details);
    } else if (file.kind === 'pdf' || (file.kind === 'office' && typeof file.previewBlob === 'string')) {
      var pdfDetails = document.createElement('details');
      pdfDetails.className = 'file-preview';
      var pdfSummary = document.createElement('summary');
      pdfSummary.textContent = STR.previewPdf;
      pdfDetails.appendChild(pdfSummary);
      var pdfWrap = make('div', 'pdf-wrap');
      var pdfError = make('p', 'file-note file-error');
      pdfError.hidden = true;
      pdfDetails.appendChild(pdfWrap);
      pdfDetails.appendChild(pdfError);
      article.appendChild(pdfDetails);
      var loaded = false;
      pdfDetails.addEventListener('toggle', function () {
        if (!pdfDetails.open || loaded) return;
        loaded = true;
        pdfWrap.textContent = STR.loading;
        var path = file.kind === 'pdf' ? file.blob : file.previewBlob;
        fetchDecrypted(key, path).then(function (bytes) {
          var blob = new Blob([bytes], { type: 'application/pdf' });
          var frame = document.createElement('iframe');
          frame.className = 'pdf-frame';
          frame.title = file.name || 'PDF';
          frame.src = URL.createObjectURL(blob);
          pdfWrap.textContent = '';
          pdfWrap.appendChild(frame);
        }, function () {
          loaded = false;
          pdfWrap.textContent = '';
          pdfError.textContent = STR.previewError;
          pdfError.hidden = false;
        });
      });
    } else if (file.kind === 'office') {
      article.appendChild(make('p', 'file-note', STR.noPreview));
    } else if (file.kind === 'text') {
      article.appendChild(make('p', 'file-note', STR.noPreview));
    }
    return article;
  }

  function render(manifest, key) {
    document.title = manifest.title || STR.title;
    clearApp();
    app.appendChild(buildHeader(manifest));
    var messages = Array.isArray(manifest.messages) ? manifest.messages : [];
    var files = Array.isArray(manifest.files) ? manifest.files : [];
    var messagesSection = make('section', 'messages');
    messagesSection.setAttribute('aria-label', STR.title);
    if (messages.length === 0) {
      messagesSection.appendChild(make('p', 'message-empty', STR.empty));
    } else {
      messages.forEach(function (message) { messagesSection.appendChild(buildMessage(message)); });
    }
    app.appendChild(messagesSection);
    if (files.length > 0) {
      app.appendChild(make('h2', 'section-title', STR.filesTitle + ' · ' + files.length));
      var filesSection = make('section', 'files');
      files.forEach(function (file) {
        filesSection.appendChild(buildFileCard(key, file));
      });
      app.appendChild(filesSection);
    }
    app.appendChild(make('p', 'page-footer', STR.footer));
  }

  function boot() {
    if (!(window.crypto && window.crypto.subtle)) {
      throw viewerError('unsupported', STR.unsupportedTitle, STR.unsupportedBody);
    }
    var keyBytes = readKey();
    return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['decrypt']).then(function (key) {
      return fetchDecrypted(key, 'manifest.bin').then(function (bytes) {
        var manifest;
        try {
          manifest = JSON.parse(new TextDecoder().decode(bytes));
        } catch (error) {
          throw viewerError('invalid', STR.invalidTitle, STR.invalidBody);
        }
        if (!manifest || manifest.format !== 1) throw viewerError('invalid', STR.invalidTitle, STR.invalidBody);
        if (manifest.expiresAt && !isNaN(Date.parse(manifest.expiresAt)) && Date.parse(manifest.expiresAt) <= Date.now()) {
          document.title = STR.expiredTitle;
          throw viewerError('expired', STR.expiredTitle, STR.expiredBody(formatDate(manifest.expiresAt)));
        }
        render(manifest, key);
      });
    });
  }

  function onFailure(error) {
    if (error && error.viewerKey) {
      showProblem(error.viewerTitle, error.viewerBody);
      return;
    }
    showProblem(STR.networkTitle, STR.networkBody);
  }

  boot().catch(onFailure);
})();
