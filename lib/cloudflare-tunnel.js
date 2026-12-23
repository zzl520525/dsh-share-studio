import { spawn as spawnProcess } from 'node:child_process';
import { ensureCloudflaredBinary } from './cloudflared-binary.js';
import { TunnelError } from './tunnel-error.js';

const API_BASE = 'https://api.cloudflare.com/client/v4';

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

function wait(milliseconds) {
  return new Promise((resolve) => { setTimeout(resolve, milliseconds); });
}

function signalWithTimeout(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (signal === undefined) return timeout;
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : timeout;
}

function tailOutput(text, limit = 600) {
  const cleaned = String(text ?? '')
    .replace(/\u001b\[[0-9;?]*[a-zA-Z]/g, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')
    .slice(-5)
    .join(' | ');
  return cleaned.slice(-limit);
}

async function terminateChild(child) {
  if (child === null || child === undefined) return;
  if (child.exitCode !== null && child.exitCode !== undefined) return;
  await new Promise((resolve) => {
    let settled = false;
    let timer;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      resolve();
    };
    child.once('exit', finish);
    child.once('close', finish);
    try {
      child.kill();
    } catch {
      finish();
      return;
    }
    timer = setTimeout(() => {
      if (settled) return;
      try { child.kill('SIGKILL'); } catch { /* Already gone. */ }
      finish();
    }, 3_000);
    if (typeof timer.unref === 'function') timer.unref();
  });
}

function zoneCandidates(hostname) {
  const labels = hostname.split('.');
  const candidates = [];
  for (let index = 0; index <= labels.length - 2; index += 1) {
    candidates.push(labels.slice(index).join('.'));
  }
  return candidates;
}

class CloudflareApiFailure extends Error {
  constructor(message, { status = 0, code = 'cloudflare-api', retryable = false } = {}) {
    super(message);
    this.name = 'CloudflareApiFailure';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function isRetryable(error) {
  return error?.retryable === true;
}

/**
 * A named, remotely-managed Cloudflare Tunnel using a user-supplied API token
 * and hostname. The provider creates/reuses a tunnel, updates its ingress to
 * point only at the dedicated loopback share server, creates the DNS record
 * and runs cloudflared with the tunnel token in its environment. The token is
 * never placed on a command line, in a URL, or written to status output.
 */
export class CloudflareNamedTunnel {
  constructor({
    dataDir,
    logger,
    accountId,
    hostname,
    apiToken,
    instanceId,
    tunnelName,
    tunnelId,
    zoneId,
    zoneName,
    previousTunnelId,
    origin,
    onChange,
    onTunnelInfo,
    spawnImpl = spawnProcess,
    fetchImpl = (input, init) => fetch(input, init),
    downloader = ensureCloudflaredBinary,
    platform = process.platform,
    arch = process.arch,
    binaryPath,
    healthTimeoutMs = 45_000,
    healthIntervalMs = 1_000,
    probeTimeoutMs = 8_000,
    probeSettleMs = 1_000,
    apiTimeoutMs = 20_000,
    retryInitialMs = 3_000,
    retryMaxMs = 60_000,
  }) {
    this.dataDir = dataDir;
    this.logger = logger;
    this.accountId = accountId;
    this.hostname = hostname;
    this.apiToken = apiToken;
    this.instanceId = instanceId;
    this.tunnelName = tunnelName || `dsh-conversation-share-${instanceId.slice(0, 8)}`;
    this.tunnelId = tunnelId || null;
    this.previousTunnelId = previousTunnelId ?? tunnelId ?? null;
    this.zoneId = zoneId || null;
    this.zoneName = zoneName || null;
    this.origin = origin;
    this.onChange = onChange;
    this.onTunnelInfo = onTunnelInfo;
    this.spawnImpl = spawnImpl;
    this.fetchImpl = fetchImpl;
    this.downloader = downloader;
    this.platform = platform;
    this.arch = arch;
    this.binaryPath = binaryPath;
    this.healthTimeoutMs = healthTimeoutMs;
    this.healthIntervalMs = healthIntervalMs;
    this.probeTimeoutMs = probeTimeoutMs;
    this.probeSettleMs = probeSettleMs;
    this.apiTimeoutMs = apiTimeoutMs;
    this.retryInitialMs = retryInitialMs;
    this.retryMaxMs = retryMaxMs;
    this.baseUrl = `https://${hostname}`;
    this.state = {
      status: 'idle', baseUrl: this.baseUrl, error: null, errorCode: null,
    };
    this.disposed = false;
    this.started = false;
    this.retryTimer = null;
    this.retryDelay = retryInitialMs;
    this.pending = null;
    this.child = null;
    this.childReady = false;
    this.startFailure = null;
    this.abort = new AbortController();
    this.binary = null;
  }

  start() {
    if (this.disposed || this.started) return;
    this.started = true;
    this.#ensureAttempt();
  }

  getStatus() {
    return {
      mode: 'cloudflare',
      provider: 'cloudflare-named-tunnel',
      status: this.state.status,
      baseUrl: this.baseUrl,
      error: this.state.error,
      errorCode: this.state.errorCode,
    };
  }

  async stop() {
    if (this.disposed) return;
    this.disposed = true;
    this.started = false;
    this.abort.abort();
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const child = this.child;
    this.child = null;
    this.childReady = false;
    if (child !== null) await terminateChild(child);
    if (this.pending !== null) {
      try {
        await Promise.race([this.pending, wait(5_000)]);
      } catch {
        // The attempt observes disposal and will not start another child.
      }
    }
    this.state = { status: 'stopped', baseUrl: this.baseUrl, error: null, errorCode: null };
  }

  #emit(status, { error = null, errorCode = null } = {}) {
    this.state = { status, baseUrl: this.baseUrl, error, errorCode };
    if (this.disposed) return;
    try {
      this.onChange?.(this.getStatus());
    } catch (callbackError) {
      this.logger?.warn?.(`conversation-share: Cloudflare status listener failed: ${messageOf(callbackError)}`);
    }
  }

  async #remember(fields) {
    if (typeof this.onTunnelInfo !== 'function') return;
    try {
      await this.onTunnelInfo(fields);
    } catch (error) {
      this.logger?.warn?.(`conversation-share: could not save Cloudflare tunnel metadata: ${messageOf(error)}`);
    }
  }

  #ensureAttempt() {
    if (this.disposed || this.pending !== null || this.child !== null) return;
    this.pending = (async () => {
      try {
        await this.#attempt();
      } catch (error) {
        if (this.disposed) return;
        const child = this.child;
        this.child = null;
        this.childReady = false;
        if (child !== null) await terminateChild(child);
        const retryable = isRetryable(error);
        this.#emit('error', {
          error: messageOf(error),
          errorCode: error?.code ?? 'cloudflare-tunnel-failed',
        });
        this.logger?.warn?.(`conversation-share: Cloudflare tunnel is unavailable (${error?.code ?? 'tunnel-failed'}): ${messageOf(error)}${retryable ? '' : ' (will not retry until settings are saved again)'}`);
        if (retryable) this.#scheduleRetry();
      }
    })().finally(() => {
      this.pending = null;
    });
  }

  #scheduleRetry() {
    if (this.disposed || this.retryTimer !== null || this.child !== null) return;
    const delay = this.retryDelay;
    this.retryDelay = Math.min(this.retryDelay * 2, this.retryMaxMs);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.#ensureAttempt();
    }, delay);
    if (typeof this.retryTimer.unref === 'function') this.retryTimer.unref();
  }

  #signal() {
    return signalWithTimeout(this.abort.signal, this.apiTimeoutMs);
  }

  async #api(method, pathname, body) {
    const headers = {
      authorization: `Bearer ${this.apiToken}`,
      accept: 'application/json',
    };
    if (body !== undefined) headers['content-type'] = 'application/json';
    let response;
    try {
      response = await this.fetchImpl(`${API_BASE}${pathname}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: this.#signal(),
      });
    } catch (error) {
      if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
      throw new CloudflareApiFailure(`Could not reach the Cloudflare API: ${messageOf(error)}`, {
        code: 'network', retryable: true,
      });
    }
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new CloudflareApiFailure(`Cloudflare API returned an unreadable response (HTTP ${response.status})`, {
        status: response.status,
        code: `http-${response.status}`,
        retryable: response.status === 429 || response.status >= 500,
      });
    }
    if (!response.ok || payload?.success === false) {
      const errors = Array.isArray(payload?.errors) ? payload.errors : [];
      const summary = errors
        .map((entry) => `${entry?.code !== undefined ? `[${entry.code}] ` : ''}${entry?.message ?? 'Cloudflare API error'}`)
        .join('; ');
      throw new CloudflareApiFailure(`Cloudflare API rejected the request: ${summary || `HTTP ${response.status}`}`, {
        status: response.status,
        code: errors[0]?.code !== undefined ? String(errors[0].code) : `http-${response.status}`,
        retryable: response.status === 429 || response.status >= 500,
      });
    }
    return payload.result;
  }

  async #resolveZone() {
    const candidates = zoneCandidates(this.hostname);
    for (const candidate of candidates) {
      const result = await this.#api('GET', `/zones?name=${encodeURIComponent(candidate)}&per_page=50`);
      const zones = Array.isArray(result) ? result : [];
      const zone = zones.find((entry) => typeof entry?.name === 'string' && entry.name.toLowerCase() === candidate.toLowerCase());
      if (zone === undefined) continue;
      if (typeof zone.account?.id === 'string' && zone.account.id !== this.accountId) {
        throw new CloudflareApiFailure(`The zone ${zone.name} belongs to a different Cloudflare account than ${this.accountId}`, {
          code: 'zone-account-mismatch',
        });
      }
      this.zoneId = zone.id;
      this.zoneName = zone.name.toLowerCase();
      return zone;
    }
    throw new CloudflareApiFailure(`No accessible Cloudflare zone matches ${this.hostname}. Check the hostname and the API token's Zone Read permission.`, {
      code: 'zone-not-found',
    });
  }

  async #ensureTunnel() {
    if (this.tunnelId !== null) {
      let existing;
      try {
        existing = await this.#api('GET', `/accounts/${encodeURIComponent(this.accountId)}/cfd_tunnel/${encodeURIComponent(this.tunnelId)}`);
      } catch (error) {
        if (error instanceof CloudflareApiFailure && (error.status === 404 || error.code === '1003')) {
          existing = undefined;
        } else {
          throw error;
        }
      }
      if (existing !== undefined) {
        const source = existing.config_src ?? (existing.remote_config === true ? 'cloudflare' : 'local');
        if (source !== 'cloudflare') {
          throw new CloudflareApiFailure('The saved Cloudflare tunnel is locally configured. This plugin needs a remotely managed tunnel.', {
            code: 'tunnel-not-remote',
          });
        }
        if (typeof existing.name === 'string' && existing.name !== this.tunnelName) {
          throw new CloudflareApiFailure(`The saved tunnel ${existing.id} does not belong to this plugin installation (expected name ${this.tunnelName}).`, {
            code: 'tunnel-name-mismatch',
          });
        }
        return existing;
      }
    }
    const created = await this.#api('POST', `/accounts/${encodeURIComponent(this.accountId)}/cfd_tunnel`, {
      name: this.tunnelName,
      config_src: 'cloudflare',
    });
    if (typeof created?.id !== 'string' || created.id === '') {
      throw new CloudflareApiFailure('Cloudflare did not return a tunnel id', { code: 'invalid-response' });
    }
    this.tunnelId = created.id;
    await this.#remember({ tunnelId: created.id, tunnelName: this.tunnelName });
    return created;
  }

  async #ensureIngress() {
    const config = {
      ingress: [
        {
          hostname: this.hostname,
          service: this.origin,
        },
        {
          service: 'http_status:404',
        },
      ],
    };
    await this.#api('PUT', `/accounts/${encodeURIComponent(this.accountId)}/cfd_tunnel/${encodeURIComponent(this.tunnelId)}/configurations`, { config });
  }

  async #ensureDns() {
    const target = `${this.tunnelId}.cfargotunnel.com`;
    const records = await this.#api('GET', `/zones/${encodeURIComponent(this.zoneId)}/dns_records?type=CNAME&name=${encodeURIComponent(this.hostname)}&per_page=100`);
    const matches = (Array.isArray(records) ? records : []).filter((record) => typeof record?.name === 'string' && record.name.toLowerCase() === this.hostname.toLowerCase());
    if (matches.length > 1) {
      throw new CloudflareApiFailure(`Multiple DNS records already use ${this.hostname}; choose another hostname.`, {
        code: 'dns-conflict',
      });
    }
    if (matches.length === 1) {
      const record = matches[0];
      if (record.type !== 'CNAME') {
        throw new CloudflareApiFailure(`${this.hostname} already has a ${record.type} record. Choose another hostname or remove that record first.`, {
          code: 'dns-conflict',
        });
      }
      const content = String(record.content ?? '').toLowerCase();
      const previousTarget = this.previousTunnelId === null ? null : `${this.previousTunnelId}.cfargotunnel.com`.toLowerCase();
      if (content !== target.toLowerCase() && (previousTarget === null || content !== previousTarget)) {
        throw new CloudflareApiFailure(`${this.hostname} already has a CNAME record pointing somewhere else. Choose another hostname or remove that record first.`, {
          code: 'dns-conflict',
        });
      }
      if (content !== target.toLowerCase() || record.proxied !== true) {
        await this.#api('PUT', `/zones/${encodeURIComponent(this.zoneId)}/dns_records/${encodeURIComponent(record.id)}`, {
          type: 'CNAME',
          name: this.hostname,
          content: target,
          ttl: 1,
          proxied: true,
        });
      }
      this.dnsRecordId = record.id;
      await this.#remember({ dnsRecordId: record.id });
      return;
    }
    const created = await this.#api('POST', `/zones/${encodeURIComponent(this.zoneId)}/dns_records`, {
      type: 'CNAME',
      name: this.hostname,
      content: target,
      ttl: 1,
      proxied: true,
      comment: 'Managed by DSH conversation-share',
    });
    if (typeof created?.id !== 'string' || created.id === '') {
      throw new CloudflareApiFailure('Cloudflare did not return a DNS record id', { code: 'invalid-response' });
    }
    this.dnsRecordId = created.id;
    await this.#remember({ dnsRecordId: created.id });
  }

  async #tunnelToken() {
    const token = await this.#api('GET', `/accounts/${encodeURIComponent(this.accountId)}/cfd_tunnel/${encodeURIComponent(this.tunnelId)}/token`);
    if (typeof token !== 'string' || token === '') {
      throw new CloudflareApiFailure('Cloudflare did not return a tunnel token', { code: 'invalid-response' });
    }
    return token;
  }

  async #attempt() {
    if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
    this.#emit('starting');
    const zone = await this.#resolveZone();
    if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
    await this.#remember({ zoneId: zone.id, zoneName: zone.name });
    const tunnel = await this.#ensureTunnel();
    if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
    await this.#remember({ tunnelId: tunnel.id, tunnelName: this.tunnelName, zoneId: zone.id, zoneName: zone.name });
    await this.#ensureIngress();
    await this.#ensureDns();
    if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
    const token = await this.#tunnelToken();
    if (this.binary === null) {
      try {
        this.binary = await this.downloader({
          dataDir: this.dataDir,
          logger: this.logger,
          platform: this.platform,
          arch: this.arch,
          customPath: this.binaryPath,
          signal: this.abort.signal,
        });
      } catch (error) {
        if (!this.disposed && error?.code !== 'unsupported-platform' && error?.code !== 'binary-invalid') {
          error.retryable = true;
        }
        throw error;
      }
    }
    if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
    await this.#runConnector(token);
  }

  async #runConnector(token) {
    let child;
    try {
      child = this.spawnImpl(this.binary, ['tunnel', '--no-autoupdate', 'run'], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, TUNNEL_TOKEN: token },
      });
    } catch (error) {
      const failure = new Error(`cloudflared could not be started: ${messageOf(error)}`);
      failure.code = 'spawn-failed';
      failure.retryable = true;
      throw failure;
    }
    this.child = child;
    this.childReady = false;
    this.startFailure = null;
    let output = '';
    const redact = (value) => String(value).split(token).join('[redacted]');
    const onData = (chunk) => {
      output = `${output}${redact(chunk.toString())}`.slice(-16_000);
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.once('error', (error) => {
      this.startFailure = new TunnelError('spawn-failed', `cloudflared could not be started: ${messageOf(error)}`);
      this.startFailure.retryable = true;
    });
    child.once('exit', (code, exitSignal) => {
      if (this.child === child) this.child = null;
      if (this.disposed || this.childReady) {
        if (this.disposed) return;
        this.childReady = false;
        const detail = tailOutput(output);
        this.#emit('error', {
          error: `The Cloudflare tunnel connector stopped (${code ?? exitSignal ?? 'unknown'}).${detail ? ` ${detail}` : ''}`,
          errorCode: 'disconnected',
        });
        this.logger?.warn?.('conversation-share: Cloudflare tunnel connector disconnected; reconnecting');
        this.#scheduleRetry();
        return;
      }
      this.startFailure = new TunnelError(
        'exited',
        `cloudflared exited before the Cloudflare tunnel was ready (${code ?? exitSignal ?? 'unknown'}).${redact(tailOutput(output)) ? ` ${redact(tailOutput(output))}` : ''}`,
      );
      this.startFailure.retryable = true;
    });

    const deadline = Date.now() + this.healthTimeoutMs;
    let lastProblem = 'waiting for the connector';
    // Give Cloudflare a moment to publish the new DNS record before the first
    // public probe, so an early NXDOMAIN is not cached by the OS resolver.
    if (this.probeSettleMs > 0) await wait(this.probeSettleMs);
    while (Date.now() < deadline) {
      if (this.disposed) throw new TunnelError('cancelled', 'Cloudflare tunnel startup was cancelled');
      if (this.startFailure !== null) throw this.startFailure;
      try {
        const response = await this.fetchImpl(`${this.baseUrl}/s/`, {
          method: 'GET',
          redirect: 'manual',
          headers: { accept: 'text/html' },
          signal: signalWithTimeout(this.abort.signal, this.probeTimeoutMs),
        });
        await response.body?.cancel?.().catch(() => {});
        if (this.startFailure !== null) throw this.startFailure;
        if (this.child === null) {
          lastProblem = 'the connector exited';
          continue;
        }
        if (response.status === 404 && response.headers.get('x-content-type-options') === 'nosniff') {
          this.childReady = true;
          this.retryDelay = this.retryInitialMs;
          this.#emit('ready');
          return;
        }
        lastProblem = `HTTP ${response.status}`;
      } catch (error) {
        lastProblem = messageOf(error);
      }
      await wait(this.healthIntervalMs);
    }
    if (this.child !== null) {
      const childRef = this.child;
      this.child = null;
      await terminateChild(childRef);
    }
    const failure = new TunnelError('start-timeout', `The Cloudflare tunnel did not become publicly reachable (${lastProblem}).`);
    failure.retryable = true;
    throw failure;
  }
}
