import http from 'node:http';

/**
 * Tiny loopback-only HTTP server used as the origin of the public tunnel.
 * It exposes nothing except `/s` share pages and their files, so the DSH
 * application, its authenticated APIs, and the owner UI never reach the tunnel.
 */
export class PublicShareServer {
  constructor({ handler, logger }) {
    this.handler = handler;
    this.logger = logger;
    this.server = null;
    this.origin = null;
    this.starting = null;
  }

  async start() {
    if (this.origin !== null) return this.origin;
    if (this.starting !== null) return this.starting;
    this.starting = new Promise((resolve, reject) => {
      const server = http.createServer((request, response) => {
        void this.#handle(request, response);
      });
      server.on('clientError', (_error, socket) => { socket.destroy(); });
      server.once('error', reject);
      server.once('listening', () => {
        server.removeListener('error', reject);
        server.on('error', (error) => {
          this.logger?.warn?.(`dsh-share-studio: public share server error: ${error instanceof Error ? error.message : String(error)}`);
        });
        const address = server.address();
        if (address === null || typeof address === 'string') {
          reject(new Error('Public share server did not bind a TCP port'));
          return;
        }
        this.server = server;
        this.origin = `http://127.0.0.1:${address.port}`;
        resolve(this.origin);
      });
      server.listen(0, '127.0.0.1');
    }).finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  async stop() {
    if (this.starting !== null) {
      try { await this.starting; } catch { /* A failed start owns no listener. */ }
    }
    const server = this.server;
    this.server = null;
    this.origin = null;
    if (server === null) return;
    await new Promise((resolve) => {
      server.close(() => { resolve(); });
      server.closeAllConnections?.();
    });
  }

  async #handle(request, response) {
    const method = request.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      response.writeHead(405, { allow: 'GET, HEAD', 'cache-control': 'no-store' });
      response.end();
      return;
    }
    let target;
    try {
      target = new URL(request.url ?? '/', 'http://127.0.0.1');
    } catch {
      response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
      response.end('bad request');
      return;
    }
    if (target.pathname !== '/s' && !target.pathname.startsWith('/s/')) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
      response.end('not found');
      return;
    }
    const abort = new AbortController();
    const onClose = () => { abort.abort(); };
    response.once('close', onClose);
    try {
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const item of value) headers.append(name, item);
        } else {
          headers.append(name, value);
        }
      }
      const fetchRequest = new Request(target, { method, headers, signal: abort.signal });
      const upstream = await this.handler(fetchRequest);
      const responseHeaders = {};
      for (const [name, value] of upstream.headers) responseHeaders[name] = value;
      response.writeHead(upstream.status, responseHeaders);
      if (method === 'HEAD' || upstream.body === null) {
        if (upstream.body !== null) await upstream.body.cancel().catch(() => {});
        response.end();
        return;
      }
      const body = Buffer.from(await upstream.arrayBuffer());
      response.end(body);
    } catch (error) {
          this.logger?.warn?.(`dsh-share-studio: public share request failed: ${error instanceof Error ? error.message : String(error)}`);
      if (!response.headersSent) {
        response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
        response.end('temporarily unavailable');
      } else {
        response.destroy();
      }
    } finally {
      response.off('close', onClose);
    }
  }
}
