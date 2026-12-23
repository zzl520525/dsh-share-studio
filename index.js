import os from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { ShareStore } from './lib/share-store.js';
import { PUBLIC_PREFIX, ShareService, renderPublicError } from './lib/service.js';
import { ShareSettings } from './lib/settings.js';
import { ShareHosting } from './lib/hosting.js';
import { ImageStore } from './lib/image-store.js';
import { OssPublisher } from './lib/oss-publisher.js';
import { HostedPublisher } from './lib/hosted-publisher.js';
import { ShareError } from './lib/util.js';

export const inject = ['webServer', 'connection', 'sessionQuery'];

function resolveDataDir(config) {
  if (typeof config?.dataDir === 'string' && config.dataDir.trim() !== '') {
    return path.resolve(config.dataDir.trim());
  }
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const current = path.join(home, 'dsh-share-studio');
  // Existing installations keep using their original data folder after the rename.
  const legacy = path.join(home, 'conversation-shares');
  return !existsSync(current) && existsSync(legacy) ? legacy : current;
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new ShareError('bad_request', 400, 'Request body must be valid JSON');
  }
}

function failureResponse(logger, error) {
  if (error && (error.name === 'AbortError' || error.code === 'cancelled')) {
    return Response.json({ error: { code: 'cancelled', message: 'The request was cancelled' } }, { status: 499 });
  }
  if (error instanceof ShareError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  }
  logger?.warn?.(error instanceof Error ? error : new Error(String(error)));
  return Response.json({
    error: { code: 'internal_error', message: 'The host could not complete this request' },
  }, { status: 500 });
}

/**
 * Share Studio Host plugin: owns durable link storage, owner-only fetch
 * routes under `/api/share.*`, and anonymous share pages under `/s`.
 */
export async function apply(ctx, config) {
  const logger = ctx.logger;
  const dataDir = resolveDataDir(config);
  const store = new ShareStore({ dataDir, logger });
  await store.init();
  const imageStore = new ImageStore({ dataDir, logger });
  await imageStore.init();
  const credentials = ctx.get('credentials') ?? null;
  const settings = new ShareSettings({ dataDir, credentials, logger });
  await settings.init();
  let service;
  const hosting = new ShareHosting({
    dataDir,
    shareHandler: (request) => service.publicResource(request),
    settings,
    logger,
  });
  const ossPublisher = new OssPublisher({ settings, store, logger });
  const hostedPublisher = new HostedPublisher({ settings, store, logger });
  service = new ShareService({ ctx, store, settings, hosting, imageStore, ossPublisher, hostedPublisher, logger });
  ctx.effect(() => () => hosting.stop(), 'dsh-share-studio: hosting');
  try {
    await hosting.apply();
  } catch (error) {
    logger?.warn?.(error instanceof Error ? error : new Error(String(error)));
  }
  // OSS viewer pages are static objects. Refresh older ones after a plugin
  // upgrade without blocking startup or failing the whole plugin if storage
  // credentials are temporarily unavailable.
  void ossPublisher.migrateViewerPages().catch((error) => {
    logger?.warn?.(`dsh-share-studio: could not refresh OSS viewer pages: ${error instanceof Error ? error.message : String(error)}`);
  });

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: PUBLIC_PREFIX,
    auth: 'anonymous',
    resource: async (request) => {
      try {
        return await service.publicResource(request);
      } catch (error) {
        logger?.warn?.(error instanceof Error ? error : new Error(String(error)));
        const language = (request.headers.get('accept-language') ?? '').toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
        return renderPublicError(language);
      }
    },
  }), 'dsh-share-studio: public share pages');

  const routes = [
    ['/api/share.session', async (body) => service.sessionContext(body)],
    ['/api/share.create', async (body, request) => service.create(body, { signal: request.signal })],
    ['/api/share.list', async () => service.list()],
    ['/api/share.update', async (body) => service.update(body)],
    ['/api/share.delete', async (body) => service.delete(body)],
    ['/api/share.settings.get', async () => service.settingsView()],
    ['/api/share.settings.save', async (body) => service.saveSettings(body)],
    ['/api/share.image.source', async (body, request) => service.imageSource(body, { signal: request.signal })],
    ['/api/share.image.create', async (body, request) => service.createImage(body, { signal: request.signal })],
    ['/api/share.image.read', async (body) => service.readImage(body)],
    ['/api/share.image.delete', async (body) => service.deleteImage(body)],
  ];
  for (const [routePath, handler] of routes) {
    ctx.effect(() => ctx.connection.fetch.register({
      path: routePath,
      methods: ['POST'],
      // Large generated PNGs travel as base64 JSON; keep that route streaming
      // so image uploads never depend on the size limit of buffered routes.
      requestBody: routePath === '/api/share.image.create' ? 'streaming' : 'buffered',
      fetch: async (request) => {
        try {
          const body = await readJsonBody(request);
          return Response.json(await handler(body, request));
        } catch (error) {
          return failureResponse(logger, error);
        }
      },
    }), `dsh-share-studio: ${routePath}`);
  }
}
