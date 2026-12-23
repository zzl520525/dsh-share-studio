import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { ShareStore } from '../lib/share-store.js';
import { ShareService } from '../lib/service.js';

const FAKE_PDF = Buffer.from('%PDF-1.4 fake');
const MAX_FILE_BYTES = 25 * 1024 * 1024;

/**
 * Build an isolated temp data/workspace pair plus a fake DSH Host context.
 * The fixture deliberately includes hidden directories, unsupported types, an
 * oversized file, injected context messages, and marker HTML in message text.
 */
export function prepareShareFixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'dsh-share-test-'));
  const dataDir = path.join(root, 'data');
  const cwd = path.join(root, 'workspace');
  mkdirSync(cwd, { recursive: true });
  const outsidePath = path.join(root, 'outside.txt');
  writeFileSync(outsidePath, 'outside', 'utf8');

  const imageBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const attachmentBuffers = {
    'sha256:img': imageBytes,
    'sha256:doc': Buffer.from('hello attachment'),
    'sha256:html': Buffer.from('<script>alert(1)</script>'),
  };
  const events = [
    {
      type: 'user/message', seq: 1, time: 1_700_000_000_000,
      data: {
        id: 'u1', role: 'user', source: { kind: 'user' },
        content: [{ type: 'text', text: 'Hello **world**' }],
      },
    },
    {
      type: 'user/message', seq: 2, time: 1_700_000_000_001,
      data: {
        id: 'hidden', role: 'user', source: { kind: 'runtime-context' },
        content: [{ type: 'text', text: 'injected context' }],
      },
    },
    {
      type: 'user/message', seq: 3, time: 1_700_000_000_002,
      data: {
        id: 'u2', role: 'user', source: { kind: 'user' },
        content: [
          { type: 'text', text: 'Look at these.' },
          {
            type: 'image',
            attachment: {
              attachmentId: 'sha256:img', mediaType: 'image/png', bytes: imageBytes.length,
              width: 1, height: 1, name: 'shot.png',
            },
          },
          { type: 'file', attachment: { attachmentId: 'sha256:doc', name: 'notes.txt', bytes: 16 } },
          { type: 'file', attachment: { attachmentId: 'sha256:html', name: 'evil.html', bytes: 25 } },
        ],
      },
    },
    {
      type: 'assistant/message', seq: 4, time: 1_700_000_000_003,
      data: {
        turn: 1,
        message: {
          id: 'a1', role: 'assistant',
          content: [{ type: 'text', text: 'Hi <script>alert(1)</script> and **done**.\n\nFiles: [notes](notes.md), [report](report.docx), and [big](big.txt).' }],
        },
        stream: [],
      },
    },
    {
      type: 'deliverables/presented', seq: 5, time: 1_700_000_000_004,
      data: {
        turn: 1,
        callId: 'call-present',
        files: [
          { path: path.join(cwd, 'report.docx'), description: 'Fixture report' },
          { path: path.join(cwd, 'notes.md'), description: 'Fixture notes' },
        ],
      },
    },
    {
      type: 'assistant/message', seq: 6, time: 1_700_000_000_004,
      data: {
        turn: 1,
        message: {
          id: 'a2', role: 'assistant',
          content: [{ type: 'tool-call', id: 'call1', name: 'read', arguments: '{}' }],
        },
        stream: [],
      },
    },
  ];

  const logger = {
    warnings: [],
    warn(message) { this.warnings.push(String(message)); },
  };

  const attachments = {
    async readImage(ref) {
      return { ref: { ...ref, mediaType: ref.mediaType ?? 'image/png' }, data: new Uint8Array(attachmentBuffers[ref.attachmentId]) };
    },
    readFileStream(ref) {
      const bytes = attachmentBuffers[ref.attachmentId];
      return (async function* chunks() {
        if (bytes === undefined) throw new Error('missing attachment');
        yield new Uint8Array(bytes);
      })();
    },
  };

  const fixture = {
    root,
    dataDir,
    cwd,
    outsidePath,
    imageBytes,
    events,
    logger,
    async writeWorkspace() {
      await fs.mkdir(path.join(cwd, 'sub'), { recursive: true });
      await fs.mkdir(path.join(cwd, 'node_modules'), { recursive: true });
      await fs.mkdir(path.join(cwd, 'data'), { recursive: true });
      await fs.mkdir(path.join(cwd, '.hidden'), { recursive: true });
      await fs.writeFile(path.join(cwd, 'notes.md'), '# Notes\n\nSome **markdown** notes.\n', 'utf8');
      await fs.writeFile(path.join(cwd, 'plain.txt'), 'plain text\n', 'utf8');
      await fs.writeFile(path.join(cwd, 'photo.png'), imageBytes);
      await fs.writeFile(path.join(cwd, 'report.docx'), Buffer.from('fake office bytes'));
      await fs.writeFile(path.join(cwd, 'sub', 'code.js'), 'console.log("hi")\n', 'utf8');
      await fs.writeFile(path.join(cwd, '.env'), 'SECRET=1\n', 'utf8');
      await fs.writeFile(path.join(cwd, 'node_modules', 'x.txt'), 'ignored\n', 'utf8');
      await fs.writeFile(path.join(cwd, 'data', 'bin.zip'), Buffer.from('zip'));
      await fs.writeFile(path.join(cwd, '.hidden', 'inside.txt'), 'hidden\n', 'utf8');
      await fs.writeFile(path.join(cwd, 'big.txt'), Buffer.alloc(MAX_FILE_BYTES + 1, 0x61));
    },
    async cleanup() {
      await fs.rm(root, { recursive: true, force: true });
    },
    createService(options = {}) {
      const officeKit = {
        calls: [],
        async convert(request) {
          this.calls.push(request.extension);
          return { pdf: new Uint8Array(FAKE_PDF), missingFonts: [], key: 'fake', generation: 'fake' };
        },
      };
      const services = {
        attachments,
        officeKit,
        sessions: { get: () => undefined },
        workingDirectory: undefined,
        webApp: { getAdvertisedUrl: () => options.webAppUrl ?? 'https://share.example.com/' },
        webServer: { getOrigin: () => 'http://127.0.0.1:1234' },
      };
      const ctx = {
        logger,
        sessionQuery: {
          async readSession(sessionId) {
            if (sessionId !== 'session-test') throw new Error('Session not found');
            return {
              session: { id: 'session-test', cwd, createdAt: 1_700_000_000_000 },
              inheritedEventCount: 0,
              events,
            };
          },
          async readTitle() { return { title: 'Test session' }; },
        },
        get(name) { return services[name]; },
      };
      const store = options.store ?? new ShareStore({ dataDir, logger });
      const mode = options.mode ?? 'cloudflare';
      const status = options.status ?? {
        mode,
        provider: mode === 'cloudflare' ? 'cloudflare-named-tunnel' : null,
        status: 'ready',
        baseUrl: mode === 'cloudflare' ? 'https://share.example.com' : null,
        error: null,
        errorCode: null,
      };
      const settings = options.settings ?? {
        get: () => ({
          mode,
          instanceId: 'fixture-instance',
          cloudflare: {
            accountId: '0123456789abcdef0123456789abcdef',
            hostname: 'share.example.com',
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
            prefix: 'conversation-share',
            publicBaseUrl: '',
            forcePathStyle: false,
            accessKeyId: '',
          },
          frp: {},
        }),
        publicView: async () => ({ mode, cloudflare: {}, oss: {}, frp: {}, credentialsAvailable: true, secrets: {} }),
      };
      const hosting = options.hosting ?? { getStatus: () => status };
      const service = new ShareService({
        ctx,
        store,
        settings,
        hosting,
        imageStore: options.imageStore,
        ossPublisher: options.ossPublisher,
        hostedPublisher: options.hostedPublisher,
        logger,
      });
      return { ctx, store, service, officeKit, settings, hosting };
    },
  };
  return fixture;
}
