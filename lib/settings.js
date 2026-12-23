import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { domainToASCII } from 'node:url';
import { ShareError } from './util.js';

export const SHARE_MODES = Object.freeze(['image', 'cloudflare', 'oss', 'frp']);
const MODE_SET = new Set(SHARE_MODES);
const SETTINGS_FORMAT = 1;
// Stable DSH credential namespace; keep it across renames so stored provider secrets remain readable.
const CREDENTIAL_OWNER = 'conversation-share';
const SECRET_FIELDS = Object.freeze({
  cloudflare: 'apiToken',
  oss: 'secretAccessKey',
  frp: 'apiKey',
});

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function defaultSettings() {
  return {
    format: SETTINGS_FORMAT,
    instanceId: randomUUID(),
    mode: null,
    cloudflare: {
      accountId: '',
      hostname: '',
      tunnelId: null,
      tunnelName: null,
      zoneId: null,
      zoneName: null,
      dnsRecordId: null,
    },
    oss: {
      endpoint: '',
      region: 'us-east-1',
      bucket: '',
      prefix: 'dsh-share-studio',
      publicBaseUrl: '',
      forcePathStyle: false,
      accessKeyId: '',
    },
    frp: {},
  };
}

function normalizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeHostname(value) {
  let text = normalizeString(value).toLowerCase();
  if (text === '') return '';
  if (text.includes('://')) {
    try {
      const parsed = new URL(text);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      text = parsed.hostname;
    } catch {
      return '';
    }
  }
  text = text.replace(/\.$/, '');
  const ascii = domainToASCII(text);
  if (ascii === '' || ascii.length > 253) return '';
  const labels = ascii.split('.');
  if (labels.length < 2) return '';
  if (!labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return '';
  return ascii;
}

function normalizeEndpoint(value) {
  const text = normalizeString(value);
  if (text === '') return '';
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.search !== '' || parsed.hash !== '') return '';
    if (parsed.username !== '' || parsed.password !== '') return '';
    return parsed.href.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function normalizePublicBase(value) {
  const text = normalizeString(value);
  if (text === '') return '';
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.search !== '' || parsed.hash !== '') return '';
    if (parsed.username !== '' || parsed.password !== '') return '';
    return parsed.href.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function normalizePrefix(value) {
  const parts = normalizeString(value).replace(/\\/g, '/').split('/').filter((part) => part !== '');
  if (parts.length === 0) return 'dsh-share-studio';
  if (!parts.every((part) => /^[A-Za-z0-9._-]+$/.test(part) && part !== '.' && part !== '..')) return null;
  return parts.join('/');
}

function cleanSecret(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed === '' || /[\r\n\u0000]/.test(trimmed)) return '';
  return trimmed;
}

function copySettings(settings) {
  return JSON.parse(JSON.stringify(settings));
}

function invalid(message, code = 'settings_invalid') {
  return new ShareError(code, 400, message);
}

function credentialKey(provider) {
  return `${CREDENTIAL_OWNER}/${provider}`;
}

/**
 * Local, owner-scoped settings for the sharing mode. Non-secret fields live in
 * `<dataDir>/settings.json`; provider secrets live in DSH's credential records
 * and are never returned to the browser. This class never writes credentials or
 * settings into share content or an OSS bucket.
 */
export class ShareSettings {
  constructor({ dataDir, credentials, logger }) {
    this.dataDir = path.resolve(dataDir);
    this.settingsFile = path.join(this.dataDir, 'settings.json');
    this.credentials = credentials ?? null;
    this.logger = logger;
    this.settings = defaultSettings();
    this.loaded = false;
    this.writeQueue = Promise.resolve();
  }

  async init() {
    if (this.loaded) return;
    await fs.mkdir(this.dataDir, { recursive: true });
    let raw;
    try {
      raw = await fs.readFile(this.settingsFile, 'utf8');
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
      await this.#writeFile();
      this.loaded = true;
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
      if (!isObject(parsed) || parsed.format !== SETTINGS_FORMAT) throw new Error('Unsupported settings format');
    } catch (error) {
      this.logger?.warn?.(`dsh-share-studio: settings file is unreadable (${error instanceof Error ? error.message : String(error)}); using defaults and keeping a backup`);
      this.settings = defaultSettings();
      try {
        await fs.rename(this.settingsFile, `${this.settingsFile}.corrupt-${Date.now()}`);
      } catch {
        // Keeping the damaged file is safer than deleting it.
      }
      await this.#writeFile();
      this.loaded = true;
      return;
    }
    const merged = defaultSettings();
    merged.instanceId = typeof parsed.instanceId === 'string' && parsed.instanceId !== '' ? parsed.instanceId : merged.instanceId;
    merged.mode = MODE_SET.has(parsed.mode) ? parsed.mode : null;
    const cloudflare = isObject(parsed.cloudflare) ? parsed.cloudflare : {};
    merged.cloudflare.accountId = normalizeString(cloudflare.accountId);
    merged.cloudflare.hostname = normalizeHostname(cloudflare.hostname) || normalizeString(cloudflare.hostname).toLowerCase();
    merged.cloudflare.tunnelId = typeof cloudflare.tunnelId === 'string' ? cloudflare.tunnelId : null;
    merged.cloudflare.tunnelName = typeof cloudflare.tunnelName === 'string' ? cloudflare.tunnelName : null;
    merged.cloudflare.zoneId = typeof cloudflare.zoneId === 'string' ? cloudflare.zoneId : null;
    merged.cloudflare.zoneName = typeof cloudflare.zoneName === 'string' ? cloudflare.zoneName : null;
    merged.cloudflare.dnsRecordId = typeof cloudflare.dnsRecordId === 'string' ? cloudflare.dnsRecordId : null;
    const oss = isObject(parsed.oss) ? parsed.oss : {};
    merged.oss.endpoint = normalizeString(oss.endpoint);
    merged.oss.region = normalizeString(oss.region) || 'us-east-1';
    merged.oss.bucket = normalizeString(oss.bucket);
    merged.oss.prefix = normalizePrefix(oss.prefix) ?? 'dsh-share-studio';
    merged.oss.publicBaseUrl = normalizeString(oss.publicBaseUrl);
    merged.oss.forcePathStyle = oss.forcePathStyle === true;
    merged.oss.accessKeyId = normalizeString(oss.accessKeyId);
    this.settings = merged;
    this.loaded = true;
  }

  get() {
    return copySettings(this.settings);
  }

  /** Return the configuration that is safe to send to the owner UI. */
  async publicView() {
    const [cloudflarePayload, ossPayload, frpPayload] = await Promise.all([
      this.#readPayload('cloudflare'),
      this.#readPayload('oss'),
      this.#readPayload('frp'),
    ]);
    return {
      mode: this.settings.mode,
      cloudflare: {
        accountId: this.settings.cloudflare.accountId,
        hostname: this.settings.cloudflare.hostname,
      },
      oss: {
        endpoint: this.settings.oss.endpoint,
        region: this.settings.oss.region,
        bucket: this.settings.oss.bucket,
        prefix: this.settings.oss.prefix,
        publicBaseUrl: this.settings.oss.publicBaseUrl,
        forcePathStyle: this.settings.oss.forcePathStyle,
        accessKeyId: this.settings.oss.accessKeyId,
      },
      frp: {},
      credentialsAvailable: this.credentials !== null,
      secrets: {
        cloudflareApiToken: cleanSecret(cloudflarePayload.apiToken) !== '',
        ossSecretAccessKey: cleanSecret(ossPayload.secretAccessKey) !== '',
        frpApiKey: cleanSecret(frpPayload.apiKey) !== '',
      },
    };
  }

  async cloudflareSecrets() {
    const payload = await this.#readPayload('cloudflare');
    return { apiToken: cleanSecret(payload.apiToken) };
  }

  async ossSecrets() {
    const payload = await this.#readPayload('oss');
    return { secretAccessKey: cleanSecret(payload.secretAccessKey) };
  }

  async frpSecrets() {
    const payload = await this.#readPayload('frp');
    return { apiKey: cleanSecret(payload.apiKey) };
  }

  /**
   * Save non-secret fields and any newly entered secrets. Missing secret fields
   * retain the stored value. Validation happens before any file or credential is
   * written; ownership of secrets stays in DSH's credential store.
   */
  async save(input) {
    if (!isObject(input)) throw new ShareError('bad_request', 400, 'Settings body must be an object');
    if (typeof input.mode !== 'string' || !MODE_SET.has(input.mode)) {
      throw new ShareError('settings_invalid', 400, 'Choose a valid sharing method');
    }
    const previous = this.settings;
    const next = copySettings(previous);
    next.mode = input.mode;

    if (input.cloudflare !== undefined) {
      if (!isObject(input.cloudflare)) throw new ShareError('bad_request', 400, 'Cloudflare settings must be an object');
      const cloudflare = input.cloudflare;
      if (cloudflare.accountId !== undefined) next.cloudflare.accountId = normalizeString(cloudflare.accountId);
      if (cloudflare.hostname !== undefined) {
        const hostname = normalizeHostname(cloudflare.hostname);
        if (hostname === '' && normalizeString(cloudflare.hostname) !== '') {
          throw invalid('Enter a valid public hostname, for example share.example.com');
        }
        next.cloudflare.hostname = hostname;
      }
      if (cloudflare.accountId !== undefined && next.cloudflare.accountId !== previous.cloudflare.accountId) {
        next.cloudflare.tunnelId = null;
        next.cloudflare.tunnelName = null;
        next.cloudflare.zoneId = null;
        next.cloudflare.zoneName = null;
        next.cloudflare.dnsRecordId = null;
      }
      if (next.cloudflare.hostname !== previous.cloudflare.hostname) {
        next.cloudflare.zoneId = null;
        next.cloudflare.zoneName = null;
        next.cloudflare.dnsRecordId = null;
      }
    }

    if (input.oss !== undefined) {
      if (!isObject(input.oss)) throw new ShareError('bad_request', 400, 'OSS settings must be an object');
      const oss = input.oss;
      if (oss.endpoint !== undefined) {
        const endpoint = normalizeEndpoint(oss.endpoint);
        if (endpoint === '' && normalizeString(oss.endpoint) !== '') throw invalid('Enter a valid S3 endpoint URL');
        next.oss.endpoint = endpoint;
      }
      if (oss.region !== undefined) next.oss.region = normalizeString(oss.region);
      if (oss.bucket !== undefined) next.oss.bucket = normalizeString(oss.bucket);
      if (oss.prefix !== undefined) {
        const prefix = normalizePrefix(oss.prefix);
        if (prefix === null) throw invalid('The storage prefix contains invalid path segments');
        next.oss.prefix = prefix;
      }
      if (oss.publicBaseUrl !== undefined) {
        const publicBaseUrl = normalizePublicBase(oss.publicBaseUrl);
        if (publicBaseUrl === '' && normalizeString(oss.publicBaseUrl) !== '') throw invalid('Enter a valid public base URL');
        next.oss.publicBaseUrl = publicBaseUrl;
      }
      if (oss.forcePathStyle !== undefined) next.oss.forcePathStyle = oss.forcePathStyle === true;
      if (oss.accessKeyId !== undefined) next.oss.accessKeyId = normalizeString(oss.accessKeyId);
    }

    const clearSecrets = Array.isArray(input.clearSecrets)
      ? [...new Set(input.clearSecrets.filter((value) => typeof value === 'string'))]
      : [];
    const newSecrets = {
      cloudflare: cleanSecret(input.cloudflare?.apiToken),
      oss: cleanSecret(input.oss?.secretAccessKey),
      frp: cleanSecret(input.frp?.apiKey),
    };
    if (!isObject(input.frp) && input.frp !== undefined) throw new ShareError('bad_request', 400, 'frp settings must be an object');
    if (input.cloudflare?.apiToken !== undefined && cleanSecret(input.cloudflare.apiToken) === '' && normalizeString(input.cloudflare.apiToken) !== '') {
      throw invalid('The Cloudflare API token contains invalid characters');
    }
    if (input.oss?.secretAccessKey !== undefined && cleanSecret(input.oss.secretAccessKey) === '' && normalizeString(input.oss.secretAccessKey) !== '') {
      throw invalid('The S3 secret access key contains invalid characters');
    }
    if (input.frp?.apiKey !== undefined && cleanSecret(input.frp.apiKey) === '' && normalizeString(input.frp.apiKey) !== '') {
      throw invalid('The API key contains invalid characters');
    }

    const existingSecrets = {};
    for (const [provider, field] of Object.entries(SECRET_FIELDS)) {
      const payload = await this.#readPayload(provider);
      existingSecrets[provider] = cleanSecret(payload[field]);
    }
    const effectiveSecrets = {};
    const cleared = new Set(clearSecrets);
    for (const [provider, field] of Object.entries(SECRET_FIELDS)) {
      const key = `${provider}.${field}`;
      effectiveSecrets[provider] = cleared.has(key) ? '' : (newSecrets[provider] || existingSecrets[provider]);
    }

    if (next.mode === 'cloudflare') {
      if (next.cloudflare.accountId === '' || !/^[a-f0-9]{32}$/i.test(next.cloudflare.accountId)) {
        throw invalid('Enter your 32-character Cloudflare account ID');
      }
      if (next.cloudflare.hostname === '') throw invalid('Enter the public hostname you want to use, for example share.example.com');
      if (effectiveSecrets.cloudflare === '') {
        throw new ShareError('credentials_unavailable', 400, this.credentials === null
          ? 'This profile has no secure credential store; Cloudflare credentials cannot be saved'
          : 'Enter a Cloudflare API token');
      }
    }
    if (next.mode === 'oss') {
      if (next.oss.endpoint === '') throw invalid('Enter the S3-compatible endpoint URL');
      if (next.oss.region === '' || /[\s/]/.test(next.oss.region)) throw invalid('Enter a valid S3 region');
      if (next.oss.bucket === '' || !/^[A-Za-z0-9._-]+$/.test(next.oss.bucket)) throw invalid('Enter a valid bucket name');
      if (next.oss.accessKeyId === '' || /[\s,/\u0000-\u001f\u007f]/.test(next.oss.accessKeyId)) {
        throw invalid('Enter a valid access key ID');
      }
      if (effectiveSecrets.oss === '') {
        throw new ShareError('credentials_unavailable', 400, this.credentials === null
          ? 'This profile has no secure credential store; S3 credentials cannot be saved'
          : 'Enter the secret access key');
      }
    }
    if (next.mode === 'frp' && effectiveSecrets.frp === '') {
      throw invalid('Enter the official hosted service API key');
    }

    const secretWrites = [];
    for (const [provider, field] of Object.entries(SECRET_FIELDS)) {
      const clearIt = cleared.has(`${provider}.${field}`);
      const newValue = newSecrets[provider];
      if (clearIt || newValue !== '') secretWrites.push({ provider, field, clearIt, value: newValue });
    }
    if (secretWrites.length > 0 && this.credentials === null) {
      throw new ShareError('credentials_unavailable', 400, 'This profile has no secure credential store');
    }
    for (const write of secretWrites) {
      await this.#writeSecret(write.provider, write.field, write.clearIt ? undefined : write.value);
    }
    this.settings = next;
    await this.#writeFile();
    return { settings: await this.publicView() };
  }

  /** Persist tunnel metadata discovered by the Cloudflare provider. */
  async updateCloudflareRuntime(fields) {
    const next = copySettings(this.settings);
    for (const key of ['tunnelId', 'tunnelName', 'zoneId', 'zoneName', 'dnsRecordId']) {
      if (fields[key] !== undefined) next.cloudflare[key] = fields[key];
    }
    this.settings = next;
    await this.#writeFile();
    return copySettings(this.settings.cloudflare);
  }

  async #readPayload(provider) {
    if (this.credentials === null) return {};
    try {
      const record = await this.credentials.readRecord(credentialKey(provider));
      if (record?.kind === 'grant' && isObject(record.payload)) return record.payload;
      return {};
    } catch (error) {
      this.logger?.warn?.(`dsh-share-studio: could not read ${provider} credentials: ${error instanceof Error ? error.message : String(error)}`);
      return {};
    }
  }

  async #writeSecret(provider, field, value) {
    if (this.credentials === null) throw new ShareError('credentials_unavailable', 400, 'This profile has no secure credential store');
    await this.credentials.modifyRecord(credentialKey(provider), async (current) => {
      const existing = current?.kind === 'grant' && isObject(current.payload) ? { ...current.payload } : {};
      if (value === undefined) delete existing[field];
      else existing[field] = value;
      return { kind: 'grant', payload: existing };
    });
  }

  #writeFile() {
    const body = JSON.stringify(this.settings, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      await fs.mkdir(this.dataDir, { recursive: true });
      const temporary = `${this.settingsFile}.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`;
      try {
        await fs.writeFile(temporary, body, 'utf8');
        await fs.rename(temporary, this.settingsFile);
      } catch (error) {
        await fs.rm(temporary, { force: true }).catch(() => {});
        throw error;
      }
    });
    return this.writeQueue;
  }
}
