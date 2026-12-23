import { CloudflareNamedTunnel } from './cloudflare-tunnel.js';
import { PublicShareServer } from './public-server.js';

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

const IDLE_STATUS = Object.freeze({
  mode: null,
  provider: null,
  status: 'unconfigured',
  baseUrl: null,
  error: null,
  errorCode: null,
});

/**
 * Owns the current exposure mode and its optional local tunnel. Only the
 * Cloudflare named-tunnel mode needs a running connector; image, OSS and the
 * official hosted share service have no background host process. Every mode
 * transition stops the previous connector and share server.
 */
export class ShareHosting {
  constructor({
    dataDir,
    shareHandler,
    settings,
    logger,
    cloudflareProviderFactory,
    spawnImpl,
    fetchImpl,
    downloader,
    platform,
    arch,
    binaryPath,
  }) {
    this.dataDir = dataDir;
    this.shareHandler = shareHandler;
    this.settings = settings;
    this.logger = logger;
    this.cloudflareProviderFactory = cloudflareProviderFactory;
    this.spawnImpl = spawnImpl;
    this.fetchImpl = fetchImpl;
    this.downloader = downloader;
    this.platform = platform;
    this.arch = arch;
    this.binaryPath = binaryPath;
    this.provider = null;
    this.server = null;
    this.status = { ...IDLE_STATUS };
    this.disposed = false;
    this.applyQueue = Promise.resolve();
  }

  getStatus() {
    if (this.status.mode === 'cloudflare' && this.provider !== null) {
      return this.provider.getStatus();
    }
    return { ...this.status };
  }

  /** Apply the currently saved mode. Calls are serialized. */
  apply() {
    if (this.disposed) return Promise.resolve(this.getStatus());
    const run = this.applyQueue.then(() => this.#applyNow());
    this.applyQueue = run.then(() => undefined, () => undefined);
    return run;
  }

  async stop() {
    this.disposed = true;
    await this.applyQueue.catch(() => {});
    await this.#stopCurrent();
    return this.getStatus();
  }

  async #stopCurrent() {
    const provider = this.provider;
    this.provider = null;
    if (provider !== null) {
      try {
        await provider.stop();
      } catch (error) {
        this.logger?.warn?.(`conversation-share: could not stop Cloudflare tunnel: ${messageOf(error)}`);
      }
    }
    const server = this.server;
    this.server = null;
    if (server !== null) {
      try {
        await server.stop();
      } catch (error) {
        this.logger?.warn?.(`conversation-share: could not stop the public share server: ${messageOf(error)}`);
      }
    }
  }

  async #applyNow() {
    if (this.disposed) return this.getStatus();
    await this.#stopCurrent();
    if (this.disposed) return this.getStatus();
    const settings = this.settings.get();
    const mode = settings.mode;
    if (mode === null) {
      this.status = { ...IDLE_STATUS };
      return this.getStatus();
    }
    if (mode === 'image') {
      this.status = { mode, provider: null, status: 'ready', baseUrl: null, error: null, errorCode: null };
      return this.getStatus();
    }
    if (mode === 'oss' || mode === 'frp') {
      this.status = { mode, provider: null, status: 'ready', baseUrl: null, error: null, errorCode: null };
      return this.getStatus();
    }
    if (mode !== 'cloudflare') {
      this.status = { ...IDLE_STATUS };
      return this.getStatus();
    }

    const cloudflare = settings.cloudflare;
    const secrets = await this.settings.cloudflareSecrets();
    if (this.disposed) return this.getStatus();
    if (cloudflare.accountId === '' || cloudflare.hostname === '' || secrets.apiToken === '') {
      this.status = {
        mode,
        provider: 'cloudflare-named-tunnel',
        status: 'error',
        baseUrl: cloudflare.hostname ? `https://${cloudflare.hostname}` : null,
        error: 'Cloudflare account, hostname and API token are required.',
        errorCode: 'cloudflare-settings-incomplete',
      };
      return this.getStatus();
    }

    const server = new PublicShareServer({ handler: this.shareHandler, logger: this.logger });
    let origin;
    try {
      origin = await server.start();
    } catch (error) {
      await server.stop().catch(() => {});
      this.status = {
        mode,
        provider: 'cloudflare-named-tunnel',
        status: 'error',
        baseUrl: `https://${cloudflare.hostname}`,
        error: `The dedicated share server could not start: ${messageOf(error)}`,
        errorCode: 'share-server-failed',
      };
      return this.getStatus();
    }
    if (this.disposed) {
      await server.stop().catch(() => {});
      return this.getStatus();
    }
    this.server = server;

    const provider = this.cloudflareProviderFactory !== undefined
      ? this.cloudflareProviderFactory({
        dataDir: this.dataDir,
        logger: this.logger,
        accountId: cloudflare.accountId,
        hostname: cloudflare.hostname,
        apiToken: secrets.apiToken,
        instanceId: settings.instanceId,
        tunnelName: cloudflare.tunnelName,
        tunnelId: cloudflare.tunnelId,
        zoneId: cloudflare.zoneId,
        zoneName: cloudflare.zoneName,
        previousTunnelId: cloudflare.tunnelId,
        origin,
        onChange: (next) => {
          if (this.provider !== provider || this.disposed) return;
          this.status = { ...next, mode: 'cloudflare' };
        },
        onTunnelInfo: (fields) => {
          if (this.provider !== provider || this.disposed) return;
          return this.settings.updateCloudflareRuntime(fields);
        },
      })
      : new CloudflareNamedTunnel({
        dataDir: this.dataDir,
        logger: this.logger,
        accountId: cloudflare.accountId,
        hostname: cloudflare.hostname,
        apiToken: secrets.apiToken,
        instanceId: settings.instanceId,
        tunnelName: cloudflare.tunnelName,
        tunnelId: cloudflare.tunnelId,
        zoneId: cloudflare.zoneId,
        zoneName: cloudflare.zoneName,
        previousTunnelId: cloudflare.tunnelId,
        origin,
        onChange: (next) => {
          if (this.provider !== provider || this.disposed) return;
          this.status = { ...next, mode: 'cloudflare' };
        },
        onTunnelInfo: (fields) => {
          if (this.provider !== provider || this.disposed) return;
          return this.settings.updateCloudflareRuntime(fields);
        },
        spawnImpl: this.spawnImpl,
        fetchImpl: this.fetchImpl,
        downloader: this.downloader,
        platform: this.platform,
        arch: this.arch,
        binaryPath: this.binaryPath,
      });
    this.provider = provider;
    this.status = {
      mode,
      provider: 'cloudflare-named-tunnel',
      status: 'starting',
      baseUrl: `https://${cloudflare.hostname}`,
      error: null,
      errorCode: null,
    };
    try {
      provider.start();
    } catch (error) {
      if (this.provider === provider) {
        this.provider = null;
        this.status = {
          mode,
          provider: 'cloudflare-named-tunnel',
          status: 'error',
          baseUrl: `https://${cloudflare.hostname}`,
          error: messageOf(error),
          errorCode: 'cloudflare-start-failed',
        };
      }
      await this.#stopCurrent();
    }
    return this.getStatus();
  }
}
