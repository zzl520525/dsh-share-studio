import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const clientSource = await fs.readFile(path.join(root, 'client.js'), 'utf8');
const packageJson = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));

function loadClient() {
  let loaded;
  const created = [];
  const sandbox = {
    window: {
      __ModuleLoader__: { load(definition) { loaded = definition; } },
      location: { origin: 'http://127.0.0.1:14998', protocol: 'http:', hostname: '127.0.0.1' },
    },
    document: {
      createElement(tag) {
        const element = {
          tag,
          attrs: {},
          textContent: '',
          removed: false,
          setAttribute(name, value) { this.attrs[name] = value; },
          remove() { this.removed = true; },
        };
        created.push(element);
        return element;
      },
      head: { appendChild(element) { element.appended = true; } },
      activeElement: null,
    },
    navigator: { language: 'zh-CN' },
    URL,
    Intl,
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(clientSource, sandbox, { filename: 'client.js' });
  assert.ok(loaded, 'client module registers through window.__ModuleLoader__.load');
  const React = {
    createElement(type, props, ...children) { return { type, props, children }; },
    useSyncExternalStore() { return undefined; },
    useId() { return 'id'; },
    useState(value) { return [value, () => {}]; },
    useEffect() {},
    useRef(value) { return { current: value }; },
  };
  const plugin = loaded.factory((name) => {
    assert.equal(name, 'react');
    return React;
  });
  return { loaded, plugin, created, sandbox };
}

function applyPlugin(plugin) {
  const slots = [];
  const localeRegistrations = [];
  const cleanups = [];
  const ctx = {
    effect(callback) {
      const dispose = callback();
      if (typeof dispose === 'function') cleanups.push(dispose);
    },
    locale: {
      register(namespace, dicts) {
        localeRegistrations.push({ namespace, dicts });
        return () => {};
      },
      bind(namespace) {
        const dicts = localeRegistrations.find((entry) => entry.namespace === namespace).dicts;
        return (key) => dicts.en[key] ?? key;
      },
    },
    slots: {
      inject(name, callback) { callback(); },
      register(options, component) {
        slots.push({ options, component });
        return () => {};
      },
    },
    layout: { selectPanel() {} },
  };
  plugin.apply(ctx);
  return { slots, localeRegistrations, cleanups };
}

test('client module registers the header, message actions, composer dock, sidebar panel, and manager page', () => {
  const { loaded, plugin, created } = loadClient();
  assert.equal(loaded.id, packageJson.name);
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'layout']);

  const { slots, localeRegistrations, cleanups } = applyPlugin(plugin);
  const byName = (name) => slots.filter((entry) => entry.options.name === name);

  assert.equal(byName('conversation.chat.user-actions').length, 1);
  assert.equal(byName('conversation.chat.assistant-actions').length, 1);
  assert.equal(byName('conversation.chat.user-actions')[0].options.id, 'share-studio-select');
  assert.equal(byName('conversation.chat.assistant-actions')[0].options.id, 'share-studio-select');

  const header = byName('conversation.session.header.utilities')[0];
  assert.equal(header.options.id, 'share-studio');
  assert.equal(typeof header.component, 'function');

  const dock = byName('conversation.composer.dock')[0];
  assert.equal(dock.options.id, 'share-studio-bar');
  assert.equal(typeof dock.component, 'function');

  const main = byName('main')[0];
  assert.equal(main.options.key, 'share-studio');
  assert.equal(typeof main.component, 'function');

  const panel = byName('sidebar.panellist')[0];
  assert.equal(panel.options.id, 'share-studio');
  assert.equal(panel.options.order, 20);
  assert.equal(panel.options.label(), 'Shares');
  assert.equal(typeof panel.component, 'function');

  assert.equal(localeRegistrations.length, 1);
  assert.equal(localeRegistrations[0].namespace, 'shareStudio');
  const { en, zh } = localeRegistrations[0].dicts;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  assert.deepEqual(Object.keys(localeRegistrations[0].dicts).sort(), ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh']);
  assert.equal(en.panel, 'Shares');
  assert.equal(zh.panel, '分享');

  assert.equal(created.length, 1);
  const style = created[0];
  assert.equal(style.tag, 'style');
  assert.equal(style.appended, true);
  assert.equal(style.attrs['data-dsh-plugin'], packageJson.name);
  assert.match(style.textContent, /--dsw-alias-bg-base/);
  assert.match(style.textContent, /--dsw-alias-label-primary/);
  assert.doesNotMatch(style.textContent, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(style.textContent, /\brgb\(|\bhsl\(/);
  assert.equal(cleanups.length, 2);
  for (const cleanup of cleanups) cleanup();
  assert.equal(style.removed, true);
});

test('all visible client strings and host error codes are localized in English and Chinese', async () => {
  const { plugin } = loadClient();
  const { localeRegistrations } = applyPlugin(plugin);
  const { en, zh } = localeRegistrations[0].dicts;

  for (const [key, value] of Object.entries(en)) {
    assert.equal(typeof value, 'string', `English value for ${key}`);
    assert.ok(value.trim() !== '', `English value for ${key} is not empty`);
    const placeholders = [...value.matchAll(/\{([a-zA-Z]+)\}/g)].map((match) => match[1]).sort();
    const chinesePlaceholders = [...String(zh[key]).matchAll(/\{([a-zA-Z]+)\}/g)].map((match) => match[1]).sort();
    assert.deepEqual(chinesePlaceholders, placeholders, `placeholder mismatch for ${key}`);
  }

  const staticKeys = new Set();
  for (const match of clientSource.matchAll(/\bt\('([A-Za-z0-9_.]+)'/g)) staticKeys.add(match[1]);
  for (const key of staticKeys) assert.ok(key in en, `missing client dictionary key: ${key}`);

  const errorCodes = new Set();
  for (const match of clientSource.matchAll(/new ShareError\('([^']+)'/g)) errorCodes.add(match[1]);
  const hostSources = await Promise.all([
    fs.readFile(path.join(root, 'index.js'), 'utf8'),
    ...(await fs.readdir(path.join(root, 'lib')))
      .filter((name) => name.endsWith('.js'))
      .map((name) => fs.readFile(path.join(root, 'lib', name), 'utf8')),
  ]);
  for (const source of hostSources) {
    for (const match of source.matchAll(/new ShareError\('([^']+)'/g)) errorCodes.add(match[1]);
  }
  for (const code of errorCodes) {
    assert.ok(`error.${code}` in en, `missing English error message for ${code}`);
    assert.ok(`error.${code}` in zh, `missing Chinese error message for ${code}`);
  }
  for (const code of ['bad_request', 'host_unavailable', 'internal_error', 'copy_failed', 'unauthorized', 'cancelled']) {
    assert.ok(`error.${code}` in en);
  }
  for (const choice of ['never', '1h', '1d', '7d', '30d', 'custom']) {
    assert.ok(`expiry.${choice}` in en);
    assert.ok(`expiry.${choice}` in zh);
  }
  for (const kind of ['image', 'text', 'pdf', 'office', 'file']) {
    assert.ok(`fileKind.${kind}` in en);
    assert.ok(`fileKind.${kind}` in zh);
  }
  assert.doesNotMatch(clientSource, /@deepseek-ai\//, 'client must not import Harness Client packages');
  assert.doesNotMatch(clientSource, /require\(['"](?!react['"])/, 'client only requires the React baseline');
});

test('manifest, locales, icon, and patch form a complete bundle', async () => {
  assert.equal(packageJson.name, 'dsh-share-studio');
  assert.equal(packageJson.type, 'module');
  assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(packageJson.dsh.client.platform, 'web');
  assert.equal(packageJson.dsh.client.immediately, true);
  assert.equal(packageJson.exports['./client'], './client.js');
  assert.equal(packageJson.exports['./icon'], './icon.svg');
  assert.equal(packageJson.engines.dsh, '^0.3.0-rc.2');
  assert.notEqual(packageJson.private, true);
  assert.equal(packageJson.license, 'SEE LICENSE IN LICENSE');
  assert.equal(packageJson.repository.type, 'git');
  assert.match(packageJson.repository.url, /^git\+https:\/\/github\.com\/[^/]+\/dsh-share-studio\.git$/);
  for (const required of ['index.js', 'client.js', 'lib', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'README.md', 'README_CN.md', 'LICENSE']) {
    assert.ok(packageJson.files.includes(required), `package files includes ${required}`);
  }
  const patch = await fs.readFile(path.join(root, 'cordis.patch.yml'), 'utf8');
  assert.ok(patch.includes(`name: '${packageJson.name}'`));
  assert.match(patch, /id: share-studio/);

  for (const locale of ['en', 'zh']) {
    const json = JSON.parse(await fs.readFile(path.join(root, 'locale', `${locale}.json`), 'utf8'));
    assert.equal(typeof json.meta.title, 'string');
    assert.ok(json.meta.title.length > 0);
    assert.ok(json.meta.description.length > 40);
  }
  const icon = await fs.readFile(path.join(root, 'icon.svg'), 'utf8');
  assert.match(icon, /width="36" height="36" viewBox="0 0 36 36"/);
  assert.ok(Buffer.byteLength(icon) < 256 * 1024);
  assert.doesNotMatch(icon, /<script|<style|<text|<image|foreignObject|onload=/);
  assert.equal(Buffer.byteLength(icon) > 100, true);
});

test('host entry exports the Cordis plugin surface', async () => {
  const mod = await import('../index.js');
  assert.equal(typeof mod.apply, 'function');
  assert.deepEqual([...mod.inject], ['webServer', 'connection', 'sessionQuery']);
});
