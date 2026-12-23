import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { TunnelError } from './tunnel-error.js';
import { throwIfAborted } from './util.js';

const execFileAsync = promisify(execFile);

/** Pinned Cloudflare cloudflared release. Assets are verified against these SHA-256 values. */
export const CLOUDFLARED_VERSION = '2026.12.0';

const ASSETS = Object.freeze({
  'win32-x64': Object.freeze({
    name: 'cloudflared-windows-amd64.exe',
    sha256: 'd0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba',
    archive: null,
    executable: 'cloudflared.exe',
  }),
  'linux-x64': Object.freeze({
    name: 'cloudflared-linux-amd64',
    sha256: '55a73f40dfac9bee4a3bde83d8e8ff9364ba35816c4921adca949dc4fb9ba3ef',
    archive: null,
    executable: 'cloudflared',
  }),
  'linux-arm64': Object.freeze({
    name: 'cloudflared-linux-arm64',
    sha256: '113022beb797eb4bb1fa4a32f451aac7ea013dbfad1a55ee22b59c424bf2d373',
    archive: null,
    executable: 'cloudflared',
  }),
  'darwin-x64': Object.freeze({
    name: 'cloudflared-darwin-amd64.tgz',
    sha256: '0a36e20797f48bf8db09baa95a99a5f1293ebdc027b46ad9bc82b3166e0d791b',
    archive: 'tgz',
    executable: 'cloudflared',
  }),
  'darwin-arm64': Object.freeze({
    name: 'cloudflared-darwin-arm64.tgz',
    sha256: '95b34a85e06aa1d11e3b62fc305fa41078f33db0774f9c6ef5a298f52b1ba9dc',
    archive: 'tgz',
    executable: 'cloudflared',
  }),
});

const DOWNLOAD_TIMEOUT_MS = 4 * 60 * 1000;

export function resolveCloudflaredAsset(platform = process.platform, arch = process.arch) {
  return ASSETS[`${platform}-${arch}`] ?? null;
}

export function cloudflaredDownloadUrls(asset) {
  const official = `https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_VERSION}/${asset.name}`;
  // The mirrors are only transport. Every download is verified against the
  // pinned official SHA-256 before it is used, so a mirror cannot alter bytes.
  return [
    `https://gh-proxy.com/${official}`,
    `https://ghproxy.net/${official}`,
    official,
  ];
}

export function cloudflaredToolPath(dataDir, platform = process.platform, arch = process.arch) {
  const asset = resolveCloudflaredAsset(platform, arch);
  const fileName = asset?.executable ?? (platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
  return path.join(dataDir, 'tools', 'cloudflared', CLOUDFLARED_VERSION, fileName);
}

async function sha256File(file) {
  const hash = createHash('sha256');
  const stream = fs.createReadStream(file);
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest('hex');
}

async function makeExecutable(file, platform, logger) {
  if (platform === 'win32') return;
  try {
    await fsp.chmod(file, 0o755);
  } catch (error) {
    logger?.warn?.(`conversation-share: could not mark cloudflared executable: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function replaceFile(source, target) {
  try {
    await fsp.rename(source, target);
  } catch (error) {
    if (error?.code === 'EEXIST' || error?.code === 'EPERM' || error?.code === 'EACCES') {
      await fsp.rm(target, { force: true });
      await fsp.rename(source, target);
    } else {
      throw error;
    }
  }
}

async function downloadToFile(url, directory, signal, onProgress) {
  const timeout = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  const combined = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
  let response;
  try {
    response = await fetch(url, {
      redirect: 'follow',
      signal: combined,
      headers: { 'user-agent': 'dsh-conversation-share' },
    });
  } catch (error) {
    throwIfAborted(signal);
    throw error;
  }
  if (!response.ok || response.body === null) {
    await response.body?.cancel?.().catch(() => {});
    throw new TunnelError('download-failed', `HTTP ${response.status} while downloading cloudflared`);
  }
  const temporary = path.join(directory, `.cloudflared-download-${process.pid}-${randomBytes(6).toString('hex')}.tmp`);
  const contentLength = Number(response.headers.get('content-length'));
  const totalBytes = Number.isFinite(contentLength) && contentLength > 0 ? contentLength : null;
  let handle;
  try {
    handle = await fsp.open(temporary, 'wx');
    const reader = response.body.getReader();
    let downloadedBytes = 0;
    let lastReport = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      await handle.write(chunk);
      downloadedBytes += chunk.byteLength;
      const now = Date.now();
      if (now - lastReport >= 500) {
        lastReport = now;
        onProgress?.({ downloadedBytes, totalBytes });
      }
    }
    await handle.close();
    handle = null;
    onProgress?.({ downloadedBytes, totalBytes });
    return temporary;
  } catch (error) {
    if (handle !== undefined && handle !== null) await handle.close().catch(() => {});
    await fsp.rm(temporary, { force: true }).catch(() => {});
    throwIfAborted(signal);
    throw error;
  }
}

async function findCloudflaredBinary(directory, depth = 2) {
  const entries = await fsp.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isFile() && (entry.name === 'cloudflared' || entry.name === 'cloudflared.exe')) return full;
    if (entry.isDirectory() && depth > 0) {
      const nested = await findCloudflaredBinary(full, depth - 1);
      if (nested !== undefined) return nested;
    }
  }
  return undefined;
}

async function extractTgzAndInstall(archivePath, target, platform, logger) {
  const directory = path.dirname(target);
  const extractDir = await fsp.mkdtemp(path.join(directory, 'extract-'));
  try {
    try {
      await execFileAsync('tar', ['-xzf', archivePath, '-C', extractDir], { windowsHide: true });
    } catch (error) {
      throw new TunnelError('download-failed', `Could not extract the cloudflared archive: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
    const binary = await findCloudflaredBinary(extractDir);
    if (binary === undefined) throw new TunnelError('download-failed', 'The cloudflared archive did not contain the executable');
    const staged = path.join(directory, `.cloudflared-install-${process.pid}-${randomBytes(6).toString('hex')}`);
    await fsp.copyFile(binary, staged);
    await replaceFile(staged, target);
    await makeExecutable(target, platform, logger);
  } finally {
    await fsp.rm(extractDir, { recursive: true, force: true }).catch(() => {});
    await fsp.rm(archivePath, { force: true }).catch(() => {});
  }
}

/**
 * Return the path of a verified cloudflared binary, downloading and checking
 * the pinned release on first use. A custom path bypasses the downloader.
 */
export async function ensureCloudflaredBinary({
  dataDir,
  logger,
  platform = process.platform,
  arch = process.arch,
  customPath,
  signal,
  onPhase,
  onProgress,
}) {
  throwIfAborted(signal);
  if (typeof customPath === 'string' && customPath.trim() !== '') {
    const resolved = path.resolve(customPath.trim());
    let stat;
    try {
      stat = await fsp.stat(resolved);
    } catch {
      throw new TunnelError('binary-invalid', `The configured cloudflared executable was not found at ${resolved}`);
    }
    if (!stat.isFile()) throw new TunnelError('binary-invalid', `The configured cloudflared path is not a file: ${resolved}`);
    return resolved;
  }

  const asset = resolveCloudflaredAsset(platform, arch);
  if (asset === null) {
    throw new TunnelError('unsupported-platform', `Automatic public tunneling is not supported on ${platform}-${arch}`);
  }
  const target = cloudflaredToolPath(dataDir, platform, arch);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  try {
    if (await sha256File(target) === asset.sha256) {
      await makeExecutable(target, platform, logger);
      return target;
    }
  } catch {
    // A missing or unreadable cached binary is downloaded again below.
  }

  const failures = [];
  for (const url of cloudflaredDownloadUrls(asset)) {
    throwIfAborted(signal);
    let temporary;
    try {
      const sourceHost = new URL(url).hostname;
      logger?.info?.(`conversation-share: obtaining cloudflared from ${sourceHost}`);
      onPhase?.('downloading', { sourceHost });
      temporary = await downloadToFile(url, path.dirname(target), signal, onProgress);
      onPhase?.('verifying', { sourceHost });
      const digest = await sha256File(temporary);
      if (digest !== asset.sha256) {
        throw new TunnelError('checksum-mismatch', `cloudflared download from ${new URL(url).hostname} failed SHA-256 verification`);
      }
      if (asset.archive === 'tgz') {
        const archive = temporary;
        temporary = undefined;
        await extractTgzAndInstall(archive, target, platform, logger);
        return target;
      }
      await replaceFile(temporary, target);
      temporary = undefined;
      await makeExecutable(target, platform, logger);
      return target;
    } catch (error) {
      if (temporary !== undefined) await fsp.rm(temporary, { force: true }).catch(() => {});
      throwIfAborted(signal);
      failures.push(`${new URL(url).hostname}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new TunnelError('download-failed', `Could not download cloudflared. ${failures.join('; ')}`);
}
