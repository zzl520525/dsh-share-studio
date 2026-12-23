import { randomUUID } from 'node:crypto';
import os from 'node:os';
import {
  buildShareManifest, encryptBytes, generateShareKey,
} from './oss-publisher.js';
import { ShareError, throwIfAborted } from './util.js';

export const DEFAULT_HOSTED_SERVICE_BASE_URL = 'https://share.fanquanr.com.cn';
const REQUEST_TIMEOUT_MS = 300_000;
const DEVICE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;

function platformOf(value) {
  switch (value) {
    case 'win32': return 'windows';
    case 'darwin': return 'macos';
    case 'linux': return 'linux';
    case 'android': return 'android';
    case 'ios': return 'ios';
    default: return 'unknown';
  }
}

function encodedDeviceName(raw) {
  const name = String(raw || 'DSH').replace(/[\u0000-\u001f\u007f]/g, '').trim() || 'DSH';
  let encoded = '';
  for (const char of name.slice(0, 80)) {
    const next = encoded + encodeURIComponent(char);
    if (next.length > 480) break;
    encoded = next;
  }
  return encoded || encodeURIComponent('DSH');
}

/**
 * The hosted API binds each APIKEY to at most three client installations. A
 * profile's stable instanceId is the device identity; the host name and OS are
 * only friendly labels shown in the account's APIKEY page.
 */
export function hostedDeviceHeaders(settings) {
  let instanceId = '';
  try {
    instanceId = typeof settings?.get === 'function' ? String(settings.get()?.instanceId ?? '') : '';
  } catch {
    instanceId = '';
  }
  const deviceId = DEVICE_ID_PATTERN.test(instanceId) ? instanceId : randomUUID();
  let hostname = '';
  try {
    hostname = os.hostname();
  } catch {
    hostname = '';
  }
  return {
    'x-device-id': deviceId,
    'x-device-name': encodedDeviceName(hostname),
    'x-device-platform': platformOf(process.platform),
  };
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

function quotaErrorCode(code) {
  return ['share_quota_exceeded', 'storage_quota_exceeded', 'key_expired', 'share_ttl_invalid', 'object_too_large']
    .includes(String(code ?? ''));
}

/**
 * Upload encrypted share snapshots to the official hosted service. The service
 * owns the public viewer and only ever receives ciphertext; the AES key stays
 * in the link fragment and in the local share record.
 */
export class HostedPublisher {
  constructor({
    settings,
    store,
    logger,
    baseUrl = DEFAULT_HOSTED_SERVICE_BASE_URL,
    fetchImpl,
    requestTimeoutMs = REQUEST_TIMEOUT_MS,
  }) {
    this.settings = settings;
    this.store = store;
    this.logger = logger;
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.fetchImpl = fetchImpl ?? ((...args) => globalThis.fetch(...args));
    this.requestTimeoutMs = requestTimeoutMs;
    this.deviceHeaders = Object.freeze(hostedDeviceHeaders(settings));
  }

  async #apiKey() {
    const { apiKey } = await this.settings.frpSecrets();
    if (typeof apiKey !== 'string' || apiKey === '') {
      throw new ShareError('hosted_credentials_missing', 400, 'Enter the official hosted service API key');
    }
    return apiKey;
  }

  #providerFor(share) {
    const provider = share?.provider;
    if (!provider || provider.type !== 'hosted' || typeof provider.shareId !== 'string'
      || typeof provider.key !== 'string' || provider.key === '') {
      throw new ShareError('hosted_share_invalid', 500, 'The hosted share metadata is incomplete');
    }
    return provider;
  }

  async #request({
    method,
    baseUrl = this.baseUrl,
    path,
    apiKey,
    json,
    body,
    contentType,
    signal,
    failureCode,
    allowNotFound = false,
  }) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = this.requestTimeoutMs > 0
      ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.requestTimeoutMs)
      : null;
    if (timer && typeof timer.unref === 'function') timer.unref();
    const onAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }
    const headers = { accept: 'application/json', ...this.deviceHeaders };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    let requestBody;
    if (json !== undefined) {
      headers['content-type'] = 'application/json';
      requestBody = JSON.stringify(json);
    } else if (body !== undefined) {
      headers['content-type'] = contentType ?? 'application/octet-stream';
      requestBody = body;
    }
    let response;
    try {
      response = await this.fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: requestBody,
        signal: controller.signal,
        redirect: 'error',
      });
    } catch (error) {
      if (signal?.aborted) throwIfAborted(signal);
      if (timedOut) throw new ShareError('hosted_service_unavailable', 504, 'The official hosted service timed out');
      throw new ShareError('hosted_service_unavailable', 502, `Could not reach the official hosted service: ${messageOf(error)}`);
    } finally {
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
    let payload = null;
    let text = '';
    try {
      text = await response.text();
      if (text !== '') payload = JSON.parse(text);
    } catch {
      payload = null;
    }
    if (!response.ok) {
      if (allowNotFound && response.status === 404) return null;
      const serverCode = payload?.error?.code ?? '';
      const serverMessage = typeof payload?.error?.message === 'string' && payload.error.message !== ''
        ? payload.error.message
        : `Official hosted service returned HTTP ${response.status}`;
      if (response.status === 401) {
        throw new ShareError('hosted_credentials_invalid', 401, serverMessage);
      }
      if (response.status === 403 && serverCode === 'device_limit_exceeded') {
        throw new ShareError(
          'hosted_device_limit_exceeded',
          403,
          serverMessage
            || '此 APIKEY 最多允许 3 台设备同时使用。请登录订单中心，在 APIKEY 页面移除不再使用的设备后重试。',
        );
      }
      if (response.status === 403 && quotaErrorCode(serverCode)) {
        throw new ShareError('hosted_quota_exceeded', 403, serverMessage);
      }
      throw new ShareError(failureCode, 502, serverMessage);
    }
    if (text === '') return null;
    if (payload === null) throw new ShareError(failureCode, 502, 'The official hosted service returned invalid JSON');
    return payload;
  }

  async #putObject(apiKey, baseUrl, shareId, name, bytes, signal) {
    await this.#request({
      method: 'PUT',
      baseUrl,
      path: `/api/v1/shares/${encodeURIComponent(shareId)}/files/${encodeURIComponent(name)}`,
      apiKey,
      body: bytes,
      contentType: 'application/octet-stream',
      signal,
      failureCode: 'hosted_upload_failed',
    });
  }

  async #uploadManifest(share, provider, apiKey, expiresAt, { signal, failureCode }) {
    const manifest = await buildShareManifest(
      { ...share, expiresAt },
      { store: this.store, logger: this.logger },
    );
    const encrypted = encryptBytes(provider.key, Buffer.from(JSON.stringify(manifest), 'utf8'));
    await this.#request({
      method: 'PUT',
      baseUrl: provider.baseUrl || this.baseUrl,
      path: `/api/v1/shares/${encodeURIComponent(provider.shareId)}/manifest`,
      apiKey,
      body: encrypted,
      contentType: 'application/octet-stream',
      signal,
      failureCode,
    });
  }

  async publishShare(share, { signal } = {}) {
    const apiKey = await this.#apiKey();
    throwIfAborted(signal);
    const created = await this.#request({
      method: 'POST',
      path: '/api/v1/shares',
      apiKey,
      json: { expiresAt: share.expiresAt ?? null },
      signal,
      failureCode: 'hosted_upload_failed',
    });
    const remoteId = created?.share?.id;
    if (typeof remoteId !== 'string' || remoteId === '') {
      throw new ShareError('hosted_upload_failed', 502, 'The official hosted service did not return a share id');
    }
    let cleanedUp = false;
    try {
      const expiresAtMs = Number(created.share.expiresAtMs);
      if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
        throw new ShareError('hosted_upload_failed', 502, 'The official hosted service returned an invalid expiry');
      }
      const expiresAt = new Date(expiresAtMs).toISOString();
      const key = generateShareKey();
      const provider = { type: 'hosted', version: 1, baseUrl: this.baseUrl, shareId: remoteId, key };
      for (const file of share.files) {
        throwIfAborted(signal);
        const bytes = await this.store.readStoredFile(share.id, file.storedName);
        await this.#putObject(apiKey, this.baseUrl, remoteId, `${file.id}.bin`, encryptBytes(key, bytes), signal);
        if (file.kind === 'office' && file.preview?.storedName) {
          const preview = await this.store.readStoredFile(share.id, file.preview.storedName);
          await this.#putObject(apiKey, this.baseUrl, remoteId, `${file.id}.preview.pdf.bin`, encryptBytes(key, preview), signal);
        }
      }
      await this.#uploadManifest(share, provider, apiKey, expiresAt, {
        signal,
        failureCode: 'hosted_upload_failed',
      });
      throwIfAborted(signal);
      const finalized = await this.#request({
        method: 'POST',
        path: `/api/v1/shares/${encodeURIComponent(remoteId)}/finalize`,
        apiKey,
        signal,
        failureCode: 'hosted_upload_failed',
      });
      const publicUrl = finalized?.share?.publicUrl;
      if (typeof publicUrl !== 'string' || publicUrl === '') {
        throw new ShareError('hosted_upload_failed', 502, 'The official hosted service did not return a public URL');
      }
      cleanedUp = true;
      return {
        publicUrl: `${publicUrl}#k=${key}`,
        expiresAt,
        provider,
      };
    } catch (error) {
      if (!cleanedUp) {
        await this.#request({
          method: 'DELETE',
          path: `/api/v1/shares/${encodeURIComponent(remoteId)}`,
          apiKey,
          failureCode: 'hosted_upload_failed',
          allowNotFound: true,
        }).catch((cleanupError) => {
          this.logger?.warn?.(`conversation-share: could not clean up failed hosted share ${remoteId}: ${messageOf(cleanupError)}`);
        });
      }
      throw error;
    }
  }

  async updateShare(share, { signal } = {}) {
    const provider = this.#providerFor(share);
    const apiKey = await this.#apiKey();
    const baseUrl = provider.baseUrl || this.baseUrl;
    const patched = await this.#request({
      method: 'PATCH',
      baseUrl,
      path: `/api/v1/shares/${encodeURIComponent(provider.shareId)}`,
      apiKey,
      json: { expiresAt: share.expiresAt ?? null },
      signal,
      failureCode: 'hosted_update_failed',
    });
    const expiresAtMs = Number(patched?.share?.expiresAtMs);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
      throw new ShareError('hosted_update_failed', 502, 'The official hosted service returned an invalid expiry');
    }
    const expiresAt = new Date(expiresAtMs).toISOString();
    await this.#uploadManifest(share, provider, apiKey, expiresAt, {
      signal,
      failureCode: 'hosted_update_failed',
    });
    return { expiresAt };
  }

  async deleteShare(share) {
    const provider = this.#providerFor(share);
    const apiKey = await this.#apiKey();
    await this.#request({
      method: 'DELETE',
      baseUrl: provider.baseUrl || this.baseUrl,
      path: `/api/v1/shares/${encodeURIComponent(provider.shareId)}`,
      apiKey,
      failureCode: 'hosted_delete_failed',
      allowNotFound: true,
    });
  }
}
