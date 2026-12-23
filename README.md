# Conversation share

[简体中文](README_CN.md) | English

Select multiple messages in any conversation and publish them using the method selected on the **Shares** management page. Four global sharing methods are currently supported:

| Method | Purpose | Requires an online service |
|---|---|---|
| Image | Export the text and images of the selected messages as a local PNG; other attachments and files are not included | No |
| Cloudflare tunnel | Create or reuse a named tunnel under your own Cloudflare account and publish a share page that does not require a DSH login | Yes (Cloudflare) |
| OSS storage | Upload an encrypted static share to S3-compatible storage and decrypt it locally in the browser | Yes (your bucket) |
| Official hosting | Use an API Key to upload an encrypted share to `share.fanquanr.com.cn`, which hosts the viewer page | Yes (official service) |

The sharing method is switched in one place on the **Shares** page in the left navigation; existing shares keep the method they were created with. **Only the currently selected method runs a hosting service at a time**: switching to Image, OSS, or Official hosting stops the Cloudflare tunnel. Existing Cloudflare or legacy links are unavailable until you switch back to Cloudflare (the number of affected shares is shown before saving and requires confirmation). Static shares already uploaded to OSS or the official hosting service are not affected by the current method. Quick Tunnel has been removed.

## Usage

1. Open **Shares** in the left navigation, select a sharing method, fill in the corresponding settings, and click **Save sharing method**.
2. In any conversation, select the button in the message action bar, or click **Share** in the conversation header bar. The dialog shows the current sharing method.
3. Select messages and enter a title. Link modes also let you choose attachments/workspace files and an expiration period.
   - With **Include files** checked, **Workspace files** lists only the files actually referenced or delivered by the **currently selected messages**; it does not list every file in the workspace. Sources include workspace files referenced by those messages through Markdown links or delivery blocks, deliverable files declared by those messages, and files under those deliverable directories. Files attached to user messages belong to **Conversation attachments** and travel with their corresponding messages.
   - When the selected messages change, the file candidate list updates immediately for the new message set; files that were previously checked but no longer belong to the current selection are removed. The list search box filters only this associated candidate list and will not surface files from other messages or elsewhere in the workspace. Search is case-insensitive and ignores spaces between Chinese and English text (for example, `GPT 用户` matches `GPT用户直充_…`). Candidate files can be unchecked; unchecked files will not be uploaded with this share. The server also re-validates workspace files against the selected messages and rejects paths outside the associated scope.
4. Image mode generates a PNG and saves it on this device; you can download or copy it from the dialog, and the image record appears on the Shares management page. Image attachments in the selected messages and workspace images referenced in Markdown are displayed together.
5. Link-mode shares appear on the management page, where you can copy or open them, change their expiration period, and delete them. Deleting an OSS share also deletes the encrypted objects from the bucket. Public share pages, OSS viewer pages, and official hosted viewer pages use the same warm off-white light interface as exported images and do not follow the viewer's system light or dark theme.

A single share can contain at most 200 messages. File sharing is limited to 25 MB per file, 100 MB in total, and at most 50 files. Image mode includes message text and images, but not other attachment files.

## Sharing method settings

### Image

No settings are required. Images are generated in the browser from the text and images of the selected messages and are stored only locally under **Shares → Exported images**. Generated images always use a soft, easy-on-the-eyes warm off-white background and dark text such as `#333`, regardless of the DSH light or dark theme.

- Image attachments in messages are included; Markdown images `![alt](path)` are also read and embedded as long as they point to a file inside the current conversation workspace (a relative path or an absolute path within the workspace). Files outside the workspace are not read, and remote image URLs are not downloaded.
- Attachments and files other than images are still excluded from images. If you need to include files, use link-sharing mode and select the files in the dialog.
- An exported image can embed at most 12 source images, each up to 8 MB, with up to 12 MB of source images in total. The final PNG is also subject to server limits: no more than 12 MB, no side longer than 30,000 pixels, and no more than 64 million pixels in total. If the content is too long, select fewer messages and try again.

### Cloudflare named tunnel

The following fields are required:

- **API Token**: use a scoped token with at least Account → Cloudflare Tunnel → Edit, plus Zone → DNS → Edit and Zone → Zone → Read for the corresponding domain.
- **Account ID**: your Cloudflare account ID (32-character hexadecimal).
- **Public hostname**: a full domain hosted under the same Cloudflare account, for example `share.example.com`.

After you save, the plugin automatically:

1. Finds the Zone for the domain and creates or reuses a named tunnel (remote configuration mode).
2. Configures the tunnel ingress to point only to the dedicated sharing service on the local loopback address and sets an `http_status:404` fallback.
3. Creates or updates the proxied DNS CNAME record pointing to `<tunnelId>.cfargotunnel.com`.
4. Runs `cloudflared tunnel --no-autoupdate run`; the tunnel Token is passed only through an environment variable and is never placed on the command line or in logs.

On first use, `cloudflared` is downloaded (about 55 MB), verified with SHA-256, and cached under `tools/cloudflared/` in the data directory. The public readiness probe requests `/s/` and expects a 404 response with a `nosniff` header. The status is shown in the Shares settings area; the connector reconnects automatically with backoff when disconnected. Public traffic reaches only the dedicated sharing service that responds to `/s` paths; the main DSH process, authenticated APIs, and owner UI are never exposed.

The plugin does not automatically delete named tunnels or DNS records from your Cloudflare account. Switching sharing methods or disabling the plugin only stops the local `cloudflared` and closes the dedicated sharing service. Once you are sure you no longer need them, you can delete tunnels whose names begin with `dsh-share-studio-` and the corresponding CNAME records in the Cloudflare dashboard.

### OSS / S3-compatible storage

The following fields are required: S3-compatible Endpoint, Region, Bucket, access credentials (Access Key ID / Secret Access Key), and object prefix, plus optional path-style and an optional Public Base URL. The bucket must be publicly readable (or exposed through a CDN) so the browser can read `index.html`, `manifest.bin`, and the encrypted files; uploads themselves use signed requests, and credentials are never uploaded. The AccessKey needs `oss:PutObject` and `oss:DeleteObject` permissions on the configured prefix: the former creates and updates shares and cleans up after failed uploads, while the latter deletes shares. Anonymous reads of the viewer page are granted separately by the bucket ACL or Bucket Policy, for example by allowing anonymous `oss:GetObject` on objects under that prefix.

- Share content, attachments, previews, and the manifest are encrypted locally with **AES-256-GCM** before upload; object storage contains only the generic viewer `index.html` and ciphertext.
- When using Alibaba Cloud OSS, accessing HTML through the default Bucket domain forces a download; bind a custom domain with HTTPS enabled and enter that domain as the Public Base URL. If the Bucket is in mainland China, the bound custom domain also needs ICP filing.
- The random decryption key appears in the `#k=...` fragment of the link and is never sent to the storage server. The browser decrypts locally using Web Crypto; HTTPS is required (except for `localhost`). The public page and objects accessed in the bucket must be served from the same origin.
- Configuration, Access Key, Secret Key, keys, and settings are never written into shared content or uploaded to object storage; the Secret Key is stored in DSH credential records.
- OSS is a static site with no server-side expiry check; after decryption, the viewer page displays "Link expired" according to the expiration time. This only limits what the normal viewer page displays and cannot prevent someone holding the full link and key from directly decrypting ciphertext already present in object storage; expiry does not automatically delete ciphertext from object storage, and shares must be deleted manually (or the bucket cleaned up yourself). Treat OSS sharing as an "access link with a client-side expiry notice," not as server-enforced access control that can be forcibly revoked.
- Deleting an OSS share causes the plugin to delete the ciphertext objects from the bucket according to the object list in the share record. If the current credentials have insufficient permissions or have been changed, deletion fails and the local share record is kept. If OSS returns `AccessDenied`, the UI explicitly reports the missing `oss:DeleteObject` permission instead of showing an unclear error.
- To change an OSS share's title or expiration period, the plugin regenerates and uploads the encrypted manifest.
- The OSS viewer page itself is a static `index.html` in the bucket. After the plugin is upgraded, the viewer pages of existing OSS shares are updated: on startup, the current viewer template overwrites `index.html` while preserving the original `manifest.bin`, ciphertext files, and share links. If the storage credentials are unavailable at that time, the old viewer page is kept and the update is retried the next time the plugin loads.

### Official hosting

After purchasing a plan at [share.fanquanr.com.cn](https://share.fanquanr.com.cn/), the order page displays the **Official hosted API Key**. Save this API Key under **Shares → Official hosting** in the plugin; no local tunnel or object storage credentials are required.

- The plugin generates the share body, files, and previews locally, encrypts the manifest and file chunks with AES-256-GCM, and uploads them to the official service; the service stores only ciphertext and hosts the generic viewer page. The decryption key is placed only in the `#k=...` fragment of the link and is never sent to the server.
- The official service provides the unified domain `https://share.fanquanr.com.cn`, with links in the form `https://share.fanquanr.com.cn/s/<id>/#k=...`. The server enforces expiration periods and plan quotas; if a requested expiration period exceeds what the API Key or plan allows, the server shortens it to the allowed value, and the plugin displays and uses the actual expiration period.
- Each API Key has an expiration period, a maximum number of concurrent active shares, a total storage quota, and a maximum expiration period for a single share; the exact terms depend on the plan purchased. Once an API Key expires or is revoked, related shares stop being accessible.
- When deleting an official hosted share, the plugin asks the server to delete the corresponding ciphertext objects; if server-side deletion fails, the local record is not deleted, to avoid misleadingly showing it as revoked. When changing the title or expiration period, the plugin updates the expiration period on the server and re-uploads the encrypted manifest.
- The Official hosted API Key is stored only in DSH's credential storage and is not written to `settings.json`. To avoid losing it, save the order page after purchase; the query parameters in the order page URL can be used to view the API Key again later.

## Shares page

- **Sharing method**: Choose Image / Cloudflare / OSS / Official hosting, fill in and save the settings, and view the current method, tunnel status, and error details.
- **Exported images**: List local PNG records, which can be downloaded or deleted (deletion requires confirmation).
- **Share links**: List existing shares, mode badges, status, source conversation, file summary, and expiration period; copy a link, open it, change its expiration period, or delete the share. Legacy shares that do not provide a public link under the current mode display "No public link available."

## Data and security

- The data directory defaults to `<DSH_HOME>/dsh-share-studio` and can be changed through the plugin row's `config.dataDir`. Existing installations that still have the original data folder continue to use it so their saved shares are preserved.
  - `settings.json`: non-secret settings, tunnel ID/name, and Zone/DNS cache.
  - `shares.json` and `shares/<id>/`: share records and file copies.
  - `images.json` and `images/<id>/image.png`: local image records.
  - `tools/cloudflared/`: the verified cloudflared cache.
- The Cloudflare API Token, OSS Secret Access Key, and Official hosted API Key are stored in DSH credentials records and are not written to the settings file, share data, or OSS. The browser receives only a boolean indicating whether each secret is set; leaving a secret input blank on the settings page keeps the existing value.
- Shares are immutable snapshots; changing the original conversation or original files does not change shared content. Public share pages and file responses carry `Cache-Control: no-store`; after deletion, the local share immediately becomes invalid. The legacy temporary `tunnel-status.json` / `tunnel-cooldown.json` files are no longer used.
- Image-mode PNGs are stored only on this device: the plugin reads image attachments from the selected messages and Markdown image references inside the workspace, does not read files outside the workspace, and does not download remote image URLs. Exported images always use the light reading palette.
- Local share pages render Markdown using a safe subset (raw HTML is escaped, and links other than `http(s)`/`mailto` are not activated); scripts in shared files are never executed.
- The OSS viewer page uses CSP to restrict scripts (only the SHA-256 hash of its own inline script is allowed), network, and embedded sources; message HTML in the manifest also comes from the safe Markdown renderer.
- When the plugin is disabled, it stops `cloudflared` and shuts down the dedicated sharing service; already-created share data is retained. Cloudflare/OSS credentials remain in DSH's credential storage.

## Development

The host logic lives in `index.js` and `lib/`, the browser-side UI lives in `client.js`, and the browser-side image/OSS logic lives in `client.js` and `lib/oss-viewer-client.js`, respectively. The project requires no third-party npm dependencies.

```powershell
node --test tests/
```

Tests cover settings and credential storage, Cloudflare API/process simulations, the S3 SigV4 client, encrypted publishing and cleanup, OSS viewer/CSP hashes, image storage, and service-mode branches. In-browser image rendering and OSS pages need to be verified in the actual DSH Web UI; without browser control, only syntax, manifest, and interface checks are performed.
