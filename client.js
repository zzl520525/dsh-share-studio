window.__ModuleLoader__.load({
  id: '@local/conversation-share',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const NS = 'conversationShare';
    const PANEL_ID = 'conversation-shares';
    const EMPTY = Object.freeze({});

    const EN = {
      panel: 'Shares',
      'header.action': 'Share',
      'action.select': 'Select message for sharing',
      'action.selected': 'Selected for sharing',
      'bar.label': 'Message selection',
      'bar.count': 'Selected: {count}',
      'bar.share': 'Share selected',
      'bar.clear': 'Clear',
      'role.user': 'User',
      'role.assistant': 'Assistant',
      'share.defaultTitle': 'Shared conversation',
      'page.title': 'Shares',
      'page.subtitle': 'Choose how to share, and manage links and exported images.',
      'page.refresh': 'Refresh',
      'page.refreshing': 'Refreshing shared links…',
      'page.loading': 'Loading shared links…',
      'page.loadError': 'Could not load shared links.',
      'page.retry': 'Retry',
      'page.emptyTitle': 'Nothing shared yet',
      'page.emptyBody': 'Select messages in a conversation and choose Share. Links and exported images will appear here.',
      'tunnel.connectedBadge': 'Cloudflare tunnel connected',
      'tunnel.startingBadge': 'Starting Cloudflare tunnel',
      'tunnel.errorBadge': 'Cloudflare tunnel unavailable',
      'share.active': 'Active',
      'share.expired': 'Expired',
      'share.created': 'Created {time}',
      'share.expires': 'Expires {time}',
      'share.neverExpires': 'Never expires',
      'share.ossExpiryNotice': 'Viewer-only expiry: encrypted objects remain in storage until the share is deleted.',
      'share.source': 'From {title}',
      'share.messages': 'Messages: {count}',
      'share.files': 'Files: {count}',
      'share.linkLabel': 'Share link',
      'share.editExpiry': 'Change expiry',
      'share.delete': 'Delete',
      'share.deleteConfirm': 'Delete this link? Anyone who has it will lose access immediately.',
      'share.deleteLink': 'Delete link',
      'share.updated': 'Link updated.',
      'share.deleted': 'Link deleted.',
      'share.moreFiles': '+{count} more',
      'dialog.title': 'Share conversation',
      'dialog.titleLabel': 'Share title',
      'dialog.titlePlaceholder': 'Add a title for this share',
      'dialog.loading': 'Loading conversation…',
      'dialog.loadError': 'Could not load this conversation.',
      'dialog.empty': 'This conversation has no shareable messages yet.',
      'dialog.messagesLabel': 'Select messages',
      'dialog.messagesHelp': 'Choose one or more messages to include (up to 200).',
      'dialog.selectedCount': '{count} selected',
      'dialog.selectAll': 'Select all',
      'dialog.selectFirst': 'Select first {count}',
      'dialog.clear': 'Clear',
      'dialog.reload': 'Reload conversation',
      'dialog.attachments': 'Conversation attachments',
      'dialog.attachmentsSelected': '{count} selected',
      'dialog.workspaceFiles': 'Workspace files',
      'dialog.workspaceCount': '{selected} of {total} selected',
      'dialog.workspaceSearch': 'Search workspace files',
      'dialog.workspaceEmpty': 'No workspace files are referenced by the selected messages.',
      'dialog.noAttachments': 'No attachments in the selected messages.',
      'dialog.noWorkspaceMatches': 'No files match your search.',
      'dialog.filesLabel': 'Include files',
      'dialog.filesHelp': 'Attach files from the selected messages, including workspace files those messages reference or deliver. Up to 50 files, 25 MB each.',
      'dialog.filesOffNote': 'Files will not be included.',
      'dialog.attachmentOnly': 'Attachment only',
      'dialog.expiryLabel': 'Link expiry',
      'dialog.includedSummary': 'Included: messages {messages}, files {files} ({size})',
      'dialog.create': 'Create share link',
      'dialog.creating': 'Creating link…',
      'dialog.successTitle': 'Share link ready',
      'dialog.successBody': 'Anyone with this link can open it without signing in to DeepSeek Harness. It is a read-only snapshot of the messages you selected.',
      'dialog.successMeta': 'Included messages: {messages}; files: {files}.',
      'dialog.linkLabel': 'Share link',
      'dialog.successExpiry': 'Link expiry: {value}',
      'dialog.openLink': 'Open link',
      'dialog.done': 'Done',
      'dialog.manage': 'Manage all shares',
      'expiry.never': 'Never expires',
      'expiry.1h': '1 hour',
      'expiry.1d': '1 day',
      'expiry.7d': '7 days',
      'expiry.30d': '30 days',
      'expiry.custom': 'Custom time…',
      'fileKind.image': 'Image',
      'fileKind.text': 'Text',
      'fileKind.pdf': 'PDF',
      'fileKind.office': 'Office',
      'fileKind.file': 'File',
      'common.cancel': 'Cancel',
      'common.save': 'Save',
      'common.saving': 'Saving…',
      'common.close': 'Close',
      'common.copy': 'Copy link',
      'common.copied': 'Copied',
      'common.open': 'Open',
      'error.generic': 'Something went wrong. Try again.',
      'error.bad_request': 'That request was not valid. Try again.',
      'error.session_not_found': 'This conversation could not be found.',
      'error.message_not_found': 'One of the selected messages is no longer available. Reload and try again.',
      'error.no_messages': 'Select at least one message to share.',
      'error.too_many_messages': 'Too many messages selected. Select fewer and try again.',
      'error.invalid_title': 'Choose a title that is not empty and is not too long.',
      'error.invalid_expiry': 'Choose a valid future expiry time.',
      'error.too_many_files': 'Too many files selected. Select fewer and try again.',
      'error.total_too_large': 'The selected files are too large together. Select fewer files.',
      'error.file_too_large': 'One of the files is larger than 25 MB and cannot be shared.',
      'error.unsupported_file': 'One of the files has a type that cannot be shared.',
      'error.file_outside_workspace': 'A file is outside this conversation’s workspace.',
      'error.workspace_unavailable': 'This conversation’s workspace is not available.',
      'error.file_not_found': 'A file is no longer available. Reload and try again.',
      'error.attachment_missing': 'An attachment is no longer available. Reload and try again.',
      'error.workspace_file_not_related': 'A workspace file is not referenced by the selected messages. Reload and try again.',
      'error.share_not_found': 'This share no longer exists. Refresh the list.',
      'error.internal_error': 'The host could not complete that request. Try again.',
      'error.host_unavailable': 'Could not reach DSH. Check that the service is running.',
      'error.copy_failed': 'Could not copy automatically. Select the link and copy it manually.',
      'error.unauthorized': 'Your DSH session is not authorized. Refresh the page and try again.',
      'error.cancelled': 'Sharing was cancelled.',
      'mode.image': 'Image',
      'mode.cloudflare': 'Cloudflare Tunnel',
      'mode.oss': 'OSS storage',
      'mode.frp': 'Official hosted',
      'mode.legacy': 'Legacy link',
      'mode.none': 'Not configured',
      'mode.imageDesc': 'Export selected message text and images as a local PNG. Other files are not included.',
      'mode.cloudflareDesc': 'Publish through a Cloudflare named tunnel using your account and domain.',
      'mode.ossDesc': 'Upload an encrypted static share to S3-compatible storage.',
      'mode.frpDesc': 'Upload encrypted shares to the official hosted service with an API key. No local tunnel is needed.',
      'page.imagesTitle': 'Exported images',
      'page.linksTitle': 'Shared links',
      'page.linksEmpty': 'No shared links yet. Use Share with a link method to create one.',
      'page.noPublicUrl': 'No public link is available for this share in the current sharing method.',
      'dialog.modeLine': 'Sharing method: {mode}',
      'dialog.modeUnconfigured': 'Choose a sharing method in Shares before creating a share.',
      'dialog.modeUnavailable': 'The official hosted service is not available. Choose another sharing method in Shares.',
      'dialog.openSettings': 'Open Shares settings',
      'dialog.cloudflareNotReady': 'The Cloudflare tunnel is not connected yet. This dialog checks again automatically; you can also open Shares settings.',
      'dialog.imageNotice': 'Image export includes selected message text and images. Other attachment files are not included.',
      'dialog.ossNotice': 'This uploads an encrypted static share to your configured bucket. The encryption key is placed only in the link fragment.',
      'dialog.hostedNotice': 'This uploads an encrypted static share to the official hosted service. The encryption key is placed only in the link fragment; the service enforces the plan expiry.',
      'dialog.expiryLabelOss': 'Viewer expiry',
      'dialog.ossExpiryNotice': 'Viewer expiry is a display check, not server-side revocation. The encrypted objects stay in your bucket until you delete the share, and anyone with the full link can still decrypt them while they exist.',
      'dialog.createImage': 'Generate image',
      'dialog.generatingImage': 'Generating image…',
      'dialog.imageSuccessTitle': 'Image ready',
      'dialog.imageSuccessBody': 'The image was generated and saved locally. Other attachment files were not included.',
      'dialog.downloadImage': 'Download PNG',
      'dialog.copyImage': 'Copy image',
      'dialog.imageCopyFailed': 'Could not copy the image. Use Download PNG instead.',
      'dialog.linkUnavailable': 'No public link is available for this share in the current sharing method.',
      'settings.title': 'Sharing method',
      'settings.subtitle': 'Choose how new shares are published. Existing shares keep their creation method, but only the current method’s hosting runs.',
      'settings.loading': 'Loading sharing settings…',
      'settings.loadError': 'Could not load sharing settings.',
      'settings.save': 'Save sharing method',
      'settings.saving': 'Saving…',
      'settings.saved': 'Sharing settings saved.',
      'settings.leaveCloudflareBody': 'Switching to {mode} disconnects {count} existing Cloudflare/legacy share link(s) until you switch back to Cloudflare. OSS and officially hosted shares already uploaded are not affected.',
      'settings.leaveCloudflareConfirm': 'Disconnect and save',
      'settings.secretSaved': 'Saved — leave blank to keep',
      'settings.secretPlaceholder': 'Enter a secret',
      'settings.activeBadge': 'Current',
      'settings.currentMode': 'Current: {mode}',
      'settings.selectedMode': 'Selected: {mode}',
      'settings.selectMode': 'Choose a sharing method above.',
      'settings.imageNote': 'Image mode exports selected message text and images as a local PNG, without creating a public link. Other attachment files are not included. Use Share on a conversation to generate one.',
      'settings.cloudflareHelp': 'The API token needs Account → Cloudflare Tunnel → Edit, Zone → DNS → Edit and Zone → Zone → Read permissions. The token is stored only in this machine’s credential store.',
      'settings.accountId': 'Cloudflare account ID',
      'settings.accountIdPlaceholder': '32-character account ID',
      'settings.hostname': 'Public hostname',
      'settings.hostnamePlaceholder': 'share.example.com',
      'settings.hostnameHelp': 'Use a full hostname whose domain is already active on the same Cloudflare account, for example share.example.com.',
      'settings.apiToken': 'Cloudflare API token',
      'settings.ossEndpoint': 'S3-compatible endpoint',
      'settings.ossEndpointPlaceholder': 'https://s3.example.com',
      'settings.ossRegion': 'Region',
      'settings.ossRegionPlaceholder': 'us-east-1',
      'settings.ossBucket': 'Bucket',
      'settings.ossBucketPlaceholder': 'my-bucket',
      'settings.ossBucketRequirements': 'Uploaded objects must be publicly readable or served by a CDN, and the viewer page and manifest/files must resolve under the same origin. The S3 write endpoint may stay private.',
      'settings.ossPrefix': 'Object prefix',
      'settings.ossPrefixPlaceholder': 'conversation-share',
      'settings.ossPublicBaseUrl': 'Public base URL',
      'settings.ossPublicBaseUrlPlaceholder': 'https://cdn.example.com',
      'settings.ossPublicBaseHelp': 'Public URL used for uploaded objects (bucket website or CDN base). Leave empty to derive it from the endpoint and bucket; providers such as R2 require an explicit public URL.',
      'settings.ossAccessKeyId': 'Access Key ID',
      'settings.ossAccessKeyIdPlaceholder': 'Access Key ID',
      'settings.ossSecretAccessKey': 'Secret Access Key',
      'settings.ossForcePathStyle': 'Use path-style addresses',
      'settings.ossHelp': 'Share content and files are encrypted locally with AES-256-GCM before upload. The decryption key appears only in the link fragment (#), and storage credentials never leave this machine.',
      'settings.ossPermissionsNote': 'The AccessKey needs oss:PutObject and oss:DeleteObject for the configured prefix so shares can be created, updated, and deleted. Public viewer access is separate: grant anonymous oss:GetObject through the bucket ACL or a bucket policy.',
      'settings.ossHttpsNote': 'Browser decryption requires the share page to be served over HTTPS (localhost is exempt).',
      'settings.frpKey': 'Official hosted API key',
      'settings.frpNote': 'Official hosted mode uploads encrypted snapshots to share.fanquanr.com.cn. No local tunnel is needed, and already-uploaded hosted links stay online when you switch modes.',
      'settings.frpKeyHelp': 'Purchase a plan on the official service with Alipay; the API key is shown on the order page after payment. It is stored only in this profile\'s secure credential store.',
      'settings.frpBuy': 'Open the official service',
      'settings.credentialsUnavailable': 'This DSH profile has no secure credential store, so secrets cannot be saved. Image mode is still available.',
      'settings.cloudflareReadyNote': 'Your Cloudflare named tunnel is connected. New links use this hostname.',
      'settings.cloudflareStartingNote': 'The Cloudflare tunnel is starting. The first run may download the cloudflared helper.',
      'settings.cloudflareErrorNote': 'The Cloudflare tunnel could not start. Check the settings and the error below.',
      'settings.publicAddress': 'Public address: {url}',
      'page.cloudflareLinksOffline': '{count} Cloudflare/legacy share link(s) are offline because Cloudflare Tunnel is not the current method. Switch back to Cloudflare to serve them again.',
      'image.badge': 'Local PNG',
      'image.created': 'Exported {time}',
      'image.meta': '{count} messages · {width}×{height} px',
      'image.exportMeta': '{count} messages · {time}',
      'image.successMeta': '{count} messages · {width}×{height} px',
      'image.summary': '{count} messages will be exported.',
      'image.emptyMessage': 'This message has no text.',
      'image.omitNote': 'Only message text and images are included. Other attachment files are not included.',
      'image.notUploaded': 'This image is stored only on this machine.',
      'image.download': 'Download PNG',
      'image.preparing': 'Loading image…',
      'image.delete': 'Delete',
      'image.deleteConfirm': 'Delete this exported image? This cannot be undone.',
      'image.deleteConfirmAction': 'Delete image',
      'image.deleted': 'Exported image deleted.',
      'error.mode_unconfigured': 'Choose a sharing method in Shares first.',
      'error.mode_unavailable': 'The official hosted service is not available. Choose another sharing method.',
      'error.mode_changed': 'The sharing method changed. Reopen the Share dialog.',
      'error.sharing_not_ready': 'The public tunnel is not ready yet. Wait for it to connect and try again.',
      'error.credentials_unavailable': 'This DSH profile has no secure credential store to save secrets.',
      'error.settings_invalid': 'Check the sharing settings and try again.',
      'error.image_invalid': 'The generated image is not a valid PNG.',
      'error.image_not_found': 'The exported image could not be found.',
      'error.image_too_large': 'The image is too large. Select fewer messages and try again.',
      'error.image_too_tall': 'Selected messages are too long for one image. Select fewer messages and try again.',
      'error.image_generation_failed': 'Could not generate the image. Try again.',
      'error.oss_config_missing': 'OSS storage is not configured.',
      'error.oss_credentials_missing': 'OSS credentials are not configured.',
      'error.oss_delete_failed': 'Could not delete the OSS objects for this share.',
      'error.oss_delete_denied': 'OSS refused the delete (AccessDenied). Grant oss:DeleteObject on the configured bucket/prefix to the AccessKey, then try again.',
      'error.oss_key_invalid': 'The share encryption key is invalid.',
      'error.oss_share_invalid': 'The OSS share metadata is invalid.',
      'error.oss_update_failed': 'Could not update the OSS share.',
      'error.oss_upload_failed': 'Could not upload the encrypted share.',
      'error.hosted_credentials_missing': 'Enter the official hosted service API key in Shares first.',
      'error.hosted_credentials_invalid': 'The official hosted service rejected the API key. Check that it is valid and not expired.',
      'error.hosted_quota_exceeded': 'This API key has reached its official hosted plan limit or the key/share has expired.',
      'error.hosted_device_limit_exceeded': 'This API key can be used on at most 3 devices. Sign in to the order center, open the APIKEY page, and remove a device you no longer use, then try again.',
      'error.hosted_service_unavailable': 'Could not reach the official hosted service. Check the network and try again.',
      'error.hosted_share_invalid': 'The official hosted share metadata is incomplete.',
      'error.hosted_upload_failed': 'Could not upload the encrypted share to the official hosted service.',
      'error.hosted_update_failed': 'Could not update the official hosted share.',
      'error.hosted_delete_failed': 'Could not delete the official hosted share from the service.',
    };

    const ZH = {
      panel: '分享',
      'header.action': '分享',
      'action.select': '选择此消息用于分享',
      'action.selected': '已选为分享内容',
      'bar.label': '消息选择',
      'bar.count': '已选择 {count} 条消息',
      'bar.share': '分享所选',
      'bar.clear': '清空',
      'role.user': '用户',
      'role.assistant': '助手',
      'share.defaultTitle': '共享的对话',
      'page.title': '分享',
      'page.subtitle': '设置分享方式，并管理分享链接和导出的图片。',
      'page.refresh': '刷新',
      'page.refreshing': '正在刷新分享列表…',
      'page.loading': '正在加载分享列表…',
      'page.loadError': '无法加载分享列表。',
      'page.retry': '重试',
      'page.emptyTitle': '还没有分享记录',
      'page.emptyBody': '在任意对话中选择消息并点击“分享”，创建的链接和导出的图片会显示在这里。',
      'tunnel.connectedBadge': 'Cloudflare 隧道已连接',
      'tunnel.startingBadge': '正在启动 Cloudflare 隧道',
      'tunnel.errorBadge': 'Cloudflare 隧道不可用',
      'share.active': '有效',
      'share.expired': '已过期',
      'share.created': '创建于 {time}',
      'share.expires': '{time} 过期',
      'share.neverExpires': '永不过期',
      'share.ossExpiryNotice': '查看页过期：在删除分享之前，密文对象会一直保留在存储中。',
      'share.source': '来自 {title}',
      'share.messages': '{count} 条消息',
      'share.files': '{count} 个文件',
      'share.linkLabel': '分享链接',
      'share.editExpiry': '修改有效期',
      'share.delete': '删除',
      'share.deleteConfirm': '删除这个分享链接？持有链接的人将立即无法访问。',
      'share.deleteLink': '删除链接',
      'share.updated': '链接已更新。',
      'share.deleted': '链接已删除。',
      'share.moreFiles': '另有 {count} 个',
      'dialog.title': '分享对话',
      'dialog.titleLabel': '分享标题',
      'dialog.titlePlaceholder': '为这个分享起个标题',
      'dialog.loading': '正在加载对话…',
      'dialog.loadError': '无法加载这个对话。',
      'dialog.empty': '这个对话还没有可分享的消息。',
      'dialog.messagesLabel': '选择消息',
      'dialog.messagesHelp': '选择一条或多条要分享的消息（最多 200 条）。',
      'dialog.selectedCount': '已选 {count} 条',
      'dialog.selectAll': '全选',
      'dialog.selectFirst': '选择前 {count} 条',
      'dialog.clear': '清空',
      'dialog.reload': '重新加载对话',
      'dialog.attachments': '对话中的附件',
      'dialog.attachmentsSelected': '已选 {count} 个',
      'dialog.workspaceFiles': '工作区文件',
      'dialog.workspaceCount': '已选 {selected} / {total} 个',
      'dialog.workspaceSearch': '搜索工作区文件',
      'dialog.workspaceEmpty': '所选消息没有引用或交付工作区文件。',
      'dialog.noAttachments': '所选消息中没有附件。',
      'dialog.noWorkspaceMatches': '没有匹配的文件。',
      'dialog.filesLabel': '包含文件',
      'dialog.filesHelp': '可附带所选消息中的文件，以及这些消息引用或交付的工作区文件（最多 50 个，单个不超过 25 MB）。',
      'dialog.filesOffNote': '将不包含任何文件。',
      'dialog.attachmentOnly': '仅附件',
      'dialog.expiryLabel': '链接有效期',
      'dialog.includedSummary': '将包含：{messages} 条消息、{files} 个文件（{size}）',
      'dialog.create': '创建分享链接',
      'dialog.creating': '正在创建链接…',
      'dialog.successTitle': '分享链接已创建',
      'dialog.successBody': '任何拿到链接的人都可以打开，无需登录 DeepSeek Harness。链接内容是所选消息的只读快照。',
      'dialog.successMeta': '已包含 {messages} 条消息、{files} 个文件。',
      'dialog.linkLabel': '分享链接',
      'dialog.successExpiry': '链接有效期：{value}',
      'dialog.openLink': '打开链接',
      'dialog.done': '完成',
      'dialog.manage': '管理全部分享',
      'expiry.never': '永不过期',
      'expiry.1h': '1 小时',
      'expiry.1d': '1 天',
      'expiry.7d': '7 天',
      'expiry.30d': '30 天',
      'expiry.custom': '自定义时间…',
      'fileKind.image': '图片',
      'fileKind.text': '文本',
      'fileKind.pdf': 'PDF',
      'fileKind.office': 'Office',
      'fileKind.file': '文件',
      'common.cancel': '取消',
      'common.save': '保存',
      'common.saving': '正在保存…',
      'common.close': '关闭',
      'common.copy': '复制链接',
      'common.copied': '已复制',
      'common.open': '打开',
      'error.generic': '出了点问题，请重试。',
      'error.bad_request': '请求无效，请重试。',
      'error.session_not_found': '找不到这个对话。',
      'error.message_not_found': '其中有选中的消息已不存在，请重新加载后重试。',
      'error.no_messages': '请至少选择一条消息。',
      'error.too_many_messages': '选择的消息过多，请减少后重试。',
      'error.invalid_title': '标题不能为空或过长，请修改后重试。',
      'error.invalid_expiry': '请选择有效的未来过期时间。',
      'error.too_many_files': '选择的文件过多，请减少后重试。',
      'error.total_too_large': '所选文件总量过大，请减少后重试。',
      'error.file_too_large': '有文件超过 25 MB，无法分享。',
      'error.unsupported_file': '有文件格式不支持分享。',
      'error.file_outside_workspace': '有文件不在当前对话的工作区内。',
      'error.workspace_unavailable': '当前对话的工作区不可用。',
      'error.file_not_found': '有文件已不存在，请重新加载后重试。',
      'error.attachment_missing': '有附件已不存在，请重新加载后重试。',
      'error.workspace_file_not_related': '有工作区文件不是所选消息引用或交付的文件，请重新加载后重试。',
      'error.share_not_found': '这个分享已不存在，请刷新列表。',
      'error.internal_error': '宿主处理失败，请重试。',
      'error.host_unavailable': '无法连接到 DSH，请确认服务正在运行。',
      'error.copy_failed': '无法自动复制，请选中链接后手动复制。',
      'error.unauthorized': '当前 DSH 会话未获授权，请刷新页面后重试。',
      'error.cancelled': '已取消分享。',
      'mode.image': '图片',
      'mode.cloudflare': 'Cloudflare 隧道',
      'mode.oss': 'OSS 存储',
      'mode.frp': '官方托管',
      'mode.legacy': '旧版链接',
      'mode.none': '未配置',
      'mode.imageDesc': '将所选消息的文字和图片导出为本地 PNG，不包含其他文件。',
      'mode.cloudflareDesc': '使用你的 Cloudflare 账户和域名，通过命名隧道发布分享。',
      'mode.ossDesc': '把加密后的静态分享上传到 S3 兼容存储。',
      'mode.frpDesc': '使用 API Key 把加密分享上传到官方托管服务，无需本地隧道。',
      'page.imagesTitle': '导出图片',
      'page.linksTitle': '分享链接',
      'page.linksEmpty': '还没有分享链接。使用链接方式分享后会显示在这里。',
      'page.noPublicUrl': '当前分享方式下，这个分享暂时没有公网链接。',
      'dialog.modeLine': '分享方式：{mode}',
      'dialog.modeUnconfigured': '请先在“分享”页选择分享方式，再创建分享。',
      'dialog.modeUnavailable': '官方托管服务暂时不可用，请先在“分享”页选择其他分享方式。',
      'dialog.openSettings': '打开分享设置',
      'dialog.cloudflareNotReady': 'Cloudflare 隧道尚未连接。此对话框会自动检查，也可以打开“分享”设置查看。',
      'dialog.imageNotice': '图片模式会包含所选消息的文字和图片，不包含其他附件文件。',
      'dialog.ossNotice': '分享会加密后上传到已配置的存储桶，解密密钥只放在链接的 # 片段中。',
      'dialog.hostedNotice': '分享会加密后上传到官方托管服务，解密密钥只放在链接的 # 片段中；链接有效期和额度以服务端套餐限制为准。',
      'dialog.expiryLabelOss': '查看页过期时间',
      'dialog.ossExpiryNotice': '查看页过期只是展示层面的检查，不是服务端撤销。密文对象会留在存储桶中直到删除分享；在对象存在期间，持有完整链接的人仍然可以解密。',
      'dialog.createImage': '生成图片',
      'dialog.generatingImage': '正在生成图片…',
      'dialog.imageSuccessTitle': '图片已就绪',
      'dialog.imageSuccessBody': '图片已在本地生成并保存，不包含其他附件文件。',
      'dialog.downloadImage': '下载 PNG',
      'dialog.copyImage': '复制图片',
      'dialog.imageCopyFailed': '无法复制图片，请改用“下载 PNG”。',
      'dialog.linkUnavailable': '当前分享方式下，这个分享暂时没有公网链接。',
      'settings.title': '分享方式',
      'settings.subtitle': '选择创建新分享时使用的方式。已有分享保留创建时的方式，但只有当前方式的托管服务会运行。',
      'settings.loading': '正在加载分享设置…',
      'settings.loadError': '无法加载分享设置。',
      'settings.save': '保存分享方式',
      'settings.saving': '正在保存…',
      'settings.saved': '分享设置已保存。',
      'settings.leaveCloudflareBody': '切换到{mode}会断开 {count} 个现有的 Cloudflare/旧版分享链接，直到切回 Cloudflare 才会恢复。已经上传到 OSS 和官方托管服务的分享不受影响。',
      'settings.leaveCloudflareConfirm': '断开并保存',
      'settings.secretSaved': '已保存，留空保持不变',
      'settings.secretPlaceholder': '请输入密钥',
      'settings.activeBadge': '当前',
      'settings.currentMode': '当前：{mode}',
      'settings.selectedMode': '已选：{mode}',
      'settings.selectMode': '请先在上方选择一种分享方式。',
      'settings.imageNote': '图片模式会把所选消息的文字和图片导出为本地 PNG，不创建公网链接；其他附件文件不会包含。在对话中点击“分享”即可生成。',
      'settings.cloudflareHelp': 'API Token 需要 Account → Cloudflare Tunnel → Edit、Zone → DNS → Edit 和 Zone → Zone → Read 权限。Token 只保存在本机凭据存储中。',
      'settings.accountId': 'Cloudflare 账户 ID',
      'settings.accountIdPlaceholder': '32 位账户 ID',
      'settings.hostname': '公网主机名',
      'settings.hostnamePlaceholder': 'share.example.com',
      'settings.hostnameHelp': '使用已托管在同一个 Cloudflare 账户下的完整域名，例如 share.example.com。',
      'settings.apiToken': 'Cloudflare API Token',
      'settings.ossEndpoint': 'S3 兼容 Endpoint',
      'settings.ossEndpointPlaceholder': 'https://s3.example.com',
      'settings.ossRegion': '区域',
      'settings.ossRegionPlaceholder': 'us-east-1',
      'settings.ossBucket': '存储桶',
      'settings.ossBucketPlaceholder': 'my-bucket',
      'settings.ossBucketRequirements': '上传的对象必须可公开读取或由 CDN 提供，并且查看页与 manifest/文件必须位于同一来源。写入用的 S3 Endpoint 可以是私有地址。',
      'settings.ossPrefix': '对象前缀',
      'settings.ossPrefixPlaceholder': 'conversation-share',
      'settings.ossPublicBaseUrl': '公开访问基础地址',
      'settings.ossPublicBaseUrlPlaceholder': 'https://cdn.example.com',
      'settings.ossPublicBaseHelp': '用于拼接上传对象的公开访问地址（存储桶静态网站或 CDN 基础地址）。留空时根据 Endpoint 和存储桶推导；R2 等服务需要显式填写。',
      'settings.ossAccessKeyId': 'Access Key ID',
      'settings.ossAccessKeyIdPlaceholder': 'Access Key ID',
      'settings.ossSecretAccessKey': 'Secret Access Key',
      'settings.ossForcePathStyle': '使用 path-style 地址',
      'settings.ossHelp': '分享内容和文件在本地用 AES-256-GCM 加密后再上传；解密密钥只出现在链接的 # 片段里，存储凭据不会离开本机。',
      'settings.ossPermissionsNote': 'AccessKey 需要对所配置的对象前缀拥有 oss:PutObject 和 oss:DeleteObject 权限，才能创建、更新和删除分享；查看页的匿名读取由存储桶 ACL 或授权策略单独授予 oss:GetObject。',
      'settings.ossHttpsNote': '浏览器端解密要求分享页面通过 HTTPS 访问（localhost 除外）。',
      'settings.frpKey': '官方托管 API Key',
      'settings.frpNote': '官方托管模式会把加密快照上传到 share.fanquanr.com.cn，不需要本地隧道；切换分享方式后，已上传的官方托管链接仍然在线。',
      'settings.frpKeyHelp': '在官方服务用支付宝购买套餐后，API Key 会显示在订单页面。它只保存在当前 DSH 配置的安全凭据存储中。',
      'settings.frpBuy': '打开官方服务',
      'settings.credentialsUnavailable': '当前 DSH 配置没有安全凭据存储，无法保存密钥。图片模式仍可使用。',
      'settings.cloudflareReadyNote': 'Cloudflare 命名隧道已连接，新分享会使用该主机名。',
      'settings.cloudflareStartingNote': 'Cloudflare 隧道正在启动，首次使用可能需要下载 cloudflared 组件。',
      'settings.cloudflareErrorNote': 'Cloudflare 隧道未能启动，请检查设置和下方错误信息。',
      'settings.publicAddress': '公网地址：{url}',
      'page.cloudflareLinksOffline': '{count} 个 Cloudflare/旧版分享链接当前离线，因为 Cloudflare 隧道不是当前方式。切回 Cloudflare 后会恢复。',
      'image.badge': '本地 PNG',
      'image.created': '导出于 {time}',
      'image.meta': '{count} 条消息 · {width}×{height} px',
      'image.exportMeta': '{count} 条消息 · {time}',
      'image.successMeta': '{count} 条消息 · {width}×{height} px',
      'image.summary': '将导出 {count} 条消息。',
      'image.emptyMessage': '这条消息没有文字内容。',
      'image.omitNote': '图片仅包含消息文字和图片，其他附件文件未包含。',
      'image.notUploaded': '图片只保存在本机。',
      'image.download': '下载 PNG',
      'image.preparing': '正在读取图片…',
      'image.delete': '删除',
      'image.deleteConfirm': '删除这张导出图片？此操作无法撤销。',
      'image.deleteConfirmAction': '删除图片',
      'image.deleted': '已删除导出图片。',
      'error.mode_unconfigured': '请先在“分享”页选择分享方式。',
      'error.mode_unavailable': '官方托管服务暂时不可用，请选择其他分享方式。',
      'error.mode_changed': '分享方式已变更，请重新打开分享对话框。',
      'error.sharing_not_ready': '公网隧道尚未就绪，请等待连接后再试。',
      'error.credentials_unavailable': '当前 DSH 配置没有安全凭据存储，无法保存密钥。',
      'error.settings_invalid': '请检查分享设置后重试。',
      'error.image_invalid': '生成的图片不是有效的 PNG。',
      'error.image_not_found': '找不到这张导出图片。',
      'error.image_too_large': '图片过大，请减少消息后重试。',
      'error.image_too_tall': '所选消息太长，无法放进一张图片，请减少消息后重试。',
      'error.image_generation_failed': '生成图片失败，请重试。',
      'error.oss_config_missing': '尚未配置 OSS 存储。',
      'error.oss_credentials_missing': '尚未配置 OSS 凭据。',
      'error.oss_delete_failed': '删除 OSS 对象失败。',
      'error.oss_delete_denied': 'OSS 拒绝删除（AccessDenied）。请给这个 AccessKey 授予所配置存储桶/前缀的 oss:DeleteObject 权限后重试。',
      'error.oss_key_invalid': '分享解密密钥无效。',
      'error.oss_share_invalid': 'OSS 分享元数据无效。',
      'error.oss_update_failed': '更新 OSS 分享失败。',
      'error.oss_upload_failed': '上传加密分享失败。',
      'error.hosted_credentials_missing': '请先在“分享”页填写官方托管 API Key。',
      'error.hosted_credentials_invalid': '官方托管服务拒绝了 API Key，请检查它是否有效或已到期。',
      'error.hosted_quota_exceeded': '这个 API Key 已达到官方托管套餐限制，或 API Key / 分享已过期。',
      'error.hosted_device_limit_exceeded': '此 APIKEY 最多允许 3 台设备同时使用。请登录订单中心，在 APIKEY 页面移除不再使用的设备后重试。',
      'error.hosted_service_unavailable': '无法连接官方托管服务，请检查网络后重试。',
      'error.hosted_share_invalid': '官方托管分享的元数据不完整。',
      'error.hosted_upload_failed': '上传加密分享到官方托管服务失败。',
      'error.hosted_update_failed': '更新官方托管分享失败。',
      'error.hosted_delete_failed': '从官方托管服务删除分享失败。',
    };

    const LOCALE_DICTS = { zh: ZH, en: EN, ja: EN, es: EN, fr: EN, de: EN, ru: EN, pt: EN };

    const EXPIRY_DURATIONS = {
      '1h': 60 * 60 * 1000,
      '1d': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
    };
    const EXPIRY_CHOICES = ['never', '1h', '1d', '7d', '30d', 'custom'];
    const MAX_SHARE_MESSAGES = 200;
    const MAX_SHARE_FILES = 50;
    const MAX_SHARE_FILE_BYTES = 25 * 1024 * 1024;
    const MAX_SHARE_TOTAL_BYTES = 100 * 1024 * 1024;
    const SHARE_MODES = ['image', 'cloudflare', 'oss', 'frp'];
    const ERROR_CODES = new Set([
      'generic', 'bad_request', 'session_not_found', 'message_not_found', 'no_messages',
      'too_many_messages', 'invalid_title', 'invalid_expiry', 'too_many_files', 'total_too_large',
      'file_too_large', 'unsupported_file', 'file_outside_workspace', 'workspace_unavailable',
      'file_not_found', 'attachment_missing', 'share_not_found', 'internal_error', 'host_unavailable',
      'copy_failed', 'unauthorized', 'cancelled', 'mode_unconfigured', 'mode_unavailable',
      'mode_changed', 'sharing_not_ready', 'credentials_unavailable', 'settings_invalid',
      'image_invalid', 'image_not_found', 'image_too_large', 'image_too_tall',
      'image_generation_failed', 'oss_config_missing', 'oss_credentials_missing',
      'oss_delete_failed', 'oss_delete_denied', 'oss_key_invalid', 'oss_share_invalid', 'oss_update_failed',
      'oss_upload_failed', 'hosted_credentials_missing', 'hosted_credentials_invalid', 'hosted_quota_exceeded',
      'hosted_device_limit_exceeded',
      'hosted_service_unavailable', 'hosted_share_invalid', 'hosted_upload_failed', 'hosted_update_failed',
      'hosted_delete_failed',
    ]);
    const KIND_KEYS = new Set(['image', 'text', 'pdf', 'office', 'file']);
    const STYLES = `
.dsh-share-action {
  display: inline-flex; align-items: center; justify-content: center;
  width: calc(28px + var(--dsh-content-font-delta, 0px));
  height: calc(28px + var(--dsh-content-font-delta, 0px));
  padding: 6px; border: none; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
  cursor: pointer;
}
.dsh-share-action svg {
  width: calc(15px + var(--dsh-content-font-delta, 0px));
  height: calc(15px + var(--dsh-content-font-delta, 0px));
}
.dsh-share-action[aria-pressed='true'] { color: var(--dsw-alias-brand-primary); }
@media (hover: hover) {
  .dsh-share-action:hover {
    background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent));
    color: var(--dsw-alias-label-secondary);
  }
  .dsh-share-action[aria-pressed='true']:hover { color: var(--dsw-alias-brand-primary); }
}
.dsh-share-header {
  display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 9px;
  border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; white-space: nowrap;
}
@media (hover: hover) { .dsh-share-header:hover { background: var(--dsw-alias-bg-layer-2); } }
.dsh-share-selection-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px;
  margin-top: 8px; padding: 6px 8px 6px 12px; box-sizing: border-box;
  border: 0.5px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font-size: 13px; line-height: 20px;
}
.dsh-share-selection-count { font-weight: 500; }
.dsh-share-selection-actions { display: flex; align-items: center; gap: 6px; }
.dsh-share-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  box-sizing: border-box; min-height: 36px; padding: 0 14px; border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-md, 10px); background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 14px; line-height: 22px; text-decoration: none; cursor: pointer; white-space: nowrap;
}
.dsh-share-btn:disabled { cursor: not-allowed; opacity: 0.45; }
.dsh-share-btn[aria-disabled='true'] { opacity: 0.55; cursor: default; }
.dsh-share-btn-sm { min-height: 30px; padding: 0 10px; font-size: 12px; line-height: 18px; border-radius: var(--dsw-radius-sm, 6px); }
.dsh-share-btn-primary {
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary));
  color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base));
}
@media (hover: hover) {
  .dsh-share-btn-primary:hover:not(:disabled) {
    background: var(--dsw-alias-button-primary-hover, color-mix(in srgb, var(--dsw-alias-brand-primary) 88%, var(--dsw-alias-label-primary)));
  }
}
.dsh-share-btn-secondary {
  border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
}
.dsh-share-btn-ghost { border-color: transparent; background: transparent; color: var(--dsw-alias-label-secondary); }
@media (hover: hover) {
  .dsh-share-btn-secondary:hover:not(:disabled),
  .dsh-share-btn-ghost:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent));
  }
  .dsh-share-btn-ghost:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
}
.dsh-share-btn-danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, var(--dsw-alias-border-l2));
  background: transparent; color: var(--dsw-alias-state-error-primary);
}
@media (hover: hover) {
  .dsh-share-btn-danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  }
}
.dsh-share-icon-btn {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border: none; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
}
.dsh-share-icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }
@media (hover: hover) {
  .dsh-share-icon-btn:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent));
  }
}
.dsh-share-btn:focus-visible, .dsh-share-icon-btn:focus-visible, .dsh-share-action:focus-visible,
.dsh-share-header:focus-visible, .dsh-share-input:focus-visible, .dsh-share-select:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px;
}
.dsh-share-input, .dsh-share-select {
  box-sizing: border-box; width: 100%; min-height: 36px; padding: 6px 10px;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 14px; line-height: 22px;
}
.dsh-share-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: 0.8; }
.dsh-share-input[readonly] { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.dsh-share-progress {
  position: relative; height: 3px; overflow: hidden; border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
}
.dsh-share-progress > span {
  position: absolute; inset-block: 0; left: 0; width: 38%; border-radius: inherit;
  background: var(--dsw-alias-brand-primary); animation: dsh-share-indeterminate 1.2s ease-in-out infinite;
}
.dsh-share-progress.is-measured > span { width: auto; animation: none; transition: width 300ms ease; }
@keyframes dsh-share-indeterminate {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(300%); }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-share-progress:not(.is-measured) > span { animation: none; width: 100%; transform: none; opacity: 0.55; }
  .dsh-share-modal, .dsh-share-icon-spin { animation: none; }
}
.dsh-share-modal-root {
  --dsh-share-overlay-top: max(16px, var(--dsh-frame-overlay-top, 16px));
  position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
  padding: var(--dsh-share-overlay-top) 16px 16px; box-sizing: border-box; pointer-events: auto;
}
.dsh-share-modal-mask {
  position: absolute; inset: 0;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-label-primary) 28%, transparent));
  backdrop-filter: var(--dsw-mask-blur, blur(6px));
  animation: dsh-share-fade 140ms ease-out;
}
.dsh-share-modal {
  position: relative; z-index: 1; display: flex; flex-direction: column;
  width: min(760px, 100%); max-height: calc(100dvh - var(--dsh-share-overlay-top) - 16px); box-sizing: border-box;
  overflow: hidden; border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-panel, 16px); background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-prominent, 0 16px 48px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent));
  animation: dsh-share-fade 160ms ease-out;
}
.dsh-share-modal:focus { outline: none; }
@keyframes dsh-share-fade { from { opacity: 0; } to { opacity: 1; } }
.dsh-share-modal-header {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 18px 20px 12px;
}
.dsh-share-modal-header-actions { display: flex; flex: none; align-items: center; gap: 4px; }
.dsh-share-modal-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.dsh-share-modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 20px 16px; }
.dsh-share-modal-footer {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px 12px;
  padding: 12px 20px 18px; border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.dsh-share-modal-footer-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-left: auto; }
.dsh-share-modal-error { margin: 0 auto 0 0; color: var(--dsw-alias-state-error-primary); font-size: 13px; line-height: 20px; }
.dsh-share-modal-form { display: flex; flex-direction: column; gap: 18px; }
.dsh-share-form-summary { display: flex; flex-direction: column; gap: 4px; }
.dsh-share-section { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.dsh-share-field-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 10px; }
.dsh-share-field-label { font-size: 13px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.dsh-share-help { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-inline-actions { display: flex; align-items: center; gap: 4px; }
.dsh-share-text-btn {
  padding: 2px 6px; border: none; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-brand-primary); font: inherit; font-size: 12px; cursor: pointer;
}
.dsh-share-text-btn:disabled { opacity: 0.45; cursor: not-allowed; }
@media (hover: hover) { .dsh-share-text-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)); } }
.dsh-share-text-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-share-count-pill {
  padding: 2px 8px; border-radius: 999px; background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; white-space: nowrap;
}
.dsh-share-scroll-list {
  display: flex; flex-direction: column; gap: 4px; max-height: 190px; overflow-y: auto;
  padding: 4px; box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px); background: var(--dsw-alias-bg-layer-1);
}
.dsh-share-message-row, .dsh-share-file-row {
  display: flex; align-items: flex-start; gap: 10px; padding: 7px 8px; box-sizing: border-box;
  border-radius: var(--dsw-radius-sm, 6px); cursor: pointer; min-width: 0;
}
.dsh-share-message-row.is-selected, .dsh-share-file-row.is-selected {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
}
.dsh-share-check { flex: none; width: 16px; height: 16px; margin: 2px 0 0; accent-color: var(--dsw-alias-brand-primary); }
.dsh-share-role-badge {
  flex: none; min-width: 30px; margin-top: 1px; padding: 1px 6px; border-radius: 5px;
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 17px; text-align: center;
}
.dsh-share-role-badge.user { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); color: var(--dsw-alias-brand-primary); }
.dsh-share-message-copy { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; }
.dsh-share-message-text {
  display: -webkit-box; overflow: hidden; color: var(--dsw-alias-label-primary);
  font-size: 13px; line-height: 19px; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
}
.dsh-share-message-meta { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.dsh-share-subsection { display: flex; flex-direction: column; gap: 6px; }
.dsh-share-subhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; font-weight: 500; }
.dsh-share-attachment-list { display: flex; flex-wrap: wrap; gap: 6px; }
.dsh-share-attachment-chip {
  display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 4px 8px 4px 7px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-bg-layer-1); cursor: pointer;
}
.dsh-share-attachment-chip.is-selected { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1)); }
.dsh-share-attachment-kind { flex: none; color: var(--dsw-alias-brand-primary); font-size: 11px; font-weight: 600; }
.dsh-share-attachment-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dsh-share-attachment-size { flex: none; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.dsh-share-search { min-height: 32px; font-size: 13px; }
.dsh-share-file-info { display: flex; flex: 1; flex-direction: column; gap: 1px; min-width: 0; }
.dsh-share-file-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; line-height: 19px; color: var(--dsw-alias-label-primary); }
.dsh-share-file-meta { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.dsh-share-note { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-note a { color: var(--dsw-alias-brand-primary); text-decoration: none; }
.dsh-share-note a:hover { text-decoration: underline; }
.dsh-share-check-row { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; width: fit-content; }
.dsh-share-check-row > span { font-size: 13px; font-weight: 500; line-height: 20px; }
.dsh-share-dialog-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 26px 12px 30px; text-align: center; }
.dsh-share-state-text { margin: 0; color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; }
.dsh-share-state-detail { margin: -4px 0 4px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dsh-share-empty-dialog { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 30px 8px 34px; text-align: center; }
.dsh-share-empty-dialog-icon {
  display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px;
  border-radius: 14px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary);
}
.dsh-share-success { display: flex; flex-direction: column; gap: 12px; padding-top: 4px; }
.dsh-share-success-text { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dsh-share-link-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-share-link-row .dsh-share-input { flex: 1 1 260px; min-width: 0; }
.dsh-share-success-meta { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-page {
  box-sizing: border-box; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: auto;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 1.6;
}
.dsh-share-page-inner {
  box-sizing: border-box; display: flex; flex-direction: column; gap: 18px;
  width: 100%; max-width: calc(960px + 2 * clamp(24px, 4vw, 48px)); min-height: 100%;
  margin: 0 auto; padding: 28px clamp(24px, 4vw, 48px) 48px;
}
[data-platform='darwin'] .dsh-share-page-inner { padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px)); }
.dsh-share-page-header { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px 16px; }
.dsh-share-page-header h1 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; }
.dsh-share-page-header h1:focus { outline: none; }
.dsh-share-page-subtitle { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dsh-share-page-loading { display: flex; flex-direction: column; gap: 12px; padding: 36px 0; align-items: center; }
.dsh-share-tunnel-detail { margin: -2px 0 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 17px; overflow-wrap: anywhere; }
.dsh-share-warning {
  display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 9px 10px;
  border-radius: var(--dsw-radius-sm, 6px); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
  color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px;
}
.dsh-share-warning svg { flex: none; margin-top: 2px; color: var(--dsw-alias-state-warn-primary); }
.dsh-share-banner {
  padding: 9px 12px; border-radius: var(--dsw-radius-sm, 6px); font-size: 13px; line-height: 20px;
  border: 1px solid var(--dsw-alias-border-l1);
}
.dsh-share-banner.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-share-banner.is-warning {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-share-banner.is-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 40%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-share-empty {
  display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 54px 24px 60px;
  border: 1px dashed var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-panel, 16px);
  background: var(--dsw-alias-bg-layer-1); text-align: center;
}
.dsh-share-empty-icon {
  display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px;
  margin-bottom: 4px; border-radius: 14px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary);
}
.dsh-share-empty h2 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
.dsh-share-empty p { max-width: 460px; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dsh-share-list { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; list-style: none; }
.dsh-share-card {
  display: flex; flex-direction: column; gap: 10px; padding: 16px 18px; box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-share-card-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.dsh-share-card-title { margin: 0; font-size: 15px; line-height: 22px; font-weight: 500; overflow-wrap: anywhere; }
.dsh-share-badge {
  flex: none; display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px;
  font-size: 11px; line-height: 18px; font-weight: 500; border: 1px solid transparent;
}
.dsh-share-badge.is-active {
  color: var(--dsw-alias-state-success-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 11%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent);
}
.dsh-share-badge.is-expired {
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 34%, transparent);
}
.dsh-share-card-meta { display: flex; flex-wrap: wrap; gap: 4px 14px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-card-snippet {
  display: -webkit-box; margin: 0; overflow: hidden; color: var(--dsw-alias-label-secondary);
  font-size: 13px; line-height: 20px; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
}
.dsh-share-card-counts { display: flex; flex-wrap: wrap; gap: 4px 14px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-file-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.dsh-share-file-chip {
  display: inline-flex; align-items: center; gap: 6px; max-width: 240px; padding: 3px 8px 3px 6px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-bg-base); min-width: 0;
}
.dsh-share-file-kind { flex: none; color: var(--dsw-alias-brand-primary); font-size: 10px; line-height: 16px; font-weight: 600; }
.dsh-share-file-chip-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dsh-share-card-link-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-share-card-link { flex: 1 1 260px; min-width: 0; min-height: 32px; padding: 4px 9px; font-size: 12px; line-height: 20px; }
.dsh-share-card-actions { display: flex; flex-wrap: wrap; gap: 4px; padding-top: 2px; margin-left: -6px; }
.dsh-share-card-actions .dsh-share-btn { min-height: 28px; padding: 0 8px; }
.dsh-share-danger-text { color: var(--dsw-alias-state-error-primary); }
@media (hover: hover) {
  .dsh-share-danger-text:hover:not(:disabled) {
    background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
    color: var(--dsw-alias-state-error-primary);
  }
}
.dsh-share-badge.is-soft {
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-2);
  border-color: var(--dsw-alias-border-l1);
}
.dsh-share-settings {
  display: flex; flex-direction: column; gap: 14px; padding: 16px 18px; box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-share-settings-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 12px; }
.dsh-share-settings-title { margin: 0; font-size: 16px; line-height: 22px; font-weight: 500; }
.dsh-share-settings-subtitle { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-settings-loading, .dsh-share-settings-state { display: flex; flex-direction: column; gap: 10px; }
.dsh-share-settings-error { margin: 0; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
.dsh-share-settings-error-detail { margin: 4px 0 0; font-size: 11px; line-height: 17px; overflow-wrap: anywhere; opacity: 0.8; }
.dsh-share-mode-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; }
.dsh-share-mode-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0;
  padding: 10px 12px; box-sizing: border-box; text-align: left; font: inherit;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); cursor: pointer;
}
.dsh-share-mode-card:disabled { cursor: not-allowed; opacity: 0.55; }
@media (hover: hover) {
  .dsh-share-mode-card:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l1));
    background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-base));
  }
}
.dsh-share-mode-card.is-selected {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-base));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent);
}
.dsh-share-mode-name { font-size: 13px; line-height: 19px; font-weight: 500; }
.dsh-share-mode-desc { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 17px; overflow-wrap: anywhere; }
.dsh-share-mode-active { margin-top: 2px; padding: 1px 7px; background: var(--dsw-alias-bg-layer-1); }
.dsh-share-mode-line { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-settings-form { display: flex; flex-direction: column; gap: 12px; }
.dsh-share-settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px 14px; align-items: start; }
.dsh-share-setting-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dsh-share-settings-check { margin-top: 2px; }
.dsh-share-settings-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; }
.dsh-share-settings-saved { color: var(--dsw-alias-state-success-primary); font-size: 12px; line-height: 18px; }
.dsh-share-settings .dsh-share-banner p { margin: 0; }
.dsh-share-hosting-status {
  display: flex; flex-direction: column; gap: 5px; padding: 10px 12px; box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-base);
}
.dsh-share-hosting-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-share-hosting-note { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-share-hosting-url { margin: 0; color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; line-height: 17px; overflow-wrap: anywhere; }
.dsh-share-image-preview {
  display: flex; align-items: center; justify-content: center; max-height: 360px; overflow: auto;
  padding: 8px; box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 10px); background: var(--dsw-alias-bg-base);
}
.dsh-share-image-preview img { display: block; max-width: 100%; max-height: 340px; height: auto; border-radius: var(--dsw-radius-sm, 6px); }
.dsh-share-image-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-share-list-section { display: flex; flex-direction: column; gap: 10px; }
.dsh-share-list-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.dsh-share-list-title { margin: 0; font-size: 15px; line-height: 22px; font-weight: 500; }
.dsh-share-links-empty { margin: 0; }
.dsh-share-mode-card:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dsh-share-editor, .dsh-share-confirm {
  display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-base);
}
.dsh-share-confirm {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 5%, var(--dsw-alias-bg-base));
}
.dsh-share-editor-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-share-editor-row .dsh-share-select { flex: 0 1 190px; width: auto; }
.dsh-share-editor-row .dsh-share-input { flex: 1 1 190px; width: auto; }
.dsh-share-confirm-text { margin: 0; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
.dsh-share-editor-actions { display: flex; justify-content: flex-end; gap: 6px; }
.dsh-share-inline-error { margin: 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsh-share-icon-spin { display: inline-flex; animation: dsh-share-spin 900ms linear infinite; }
@keyframes dsh-share-spin { to { transform: rotate(360deg); } }
@media (max-width: 767px) {
  .dsh-share-page-inner { padding: 20px 16px 36px; }
  .dsh-share-card { padding: 14px; }
  .dsh-share-card-actions { margin-left: 0; }
  .dsh-share-modal-header { padding: 16px 16px 10px; }
  .dsh-share-modal-body { padding: 0 16px 14px; }
  .dsh-share-modal-footer { padding: 12px 16px 16px; }
  .dsh-share-scroll-list { max-height: 160px; }
}
`;

    function cx(...parts) {
      return parts.filter(Boolean).join(' ');
    }

    function formatBytes(bytes) {
      const value = Number(bytes) || 0;
      if (value < 1024) return `${value} B`;
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10 * 1024 ? 1 : 0)} KB`;
      return `${(value / (1024 * 1024)).toFixed(value < 10 * 1024 * 1024 ? 1 : 0)} MB`;
    }

    function formatDateTime(value) {
      const date = new Date(value);
      if (!Number.isFinite(date.getTime())) return '';
      try {
        return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
      } catch {
        return date.toISOString();
      }
    }

    function localDateTimeValue(date) {
      const pad = (value) => String(value).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function errorText(t, error) {
      const code = error && typeof error.code === 'string' ? error.code : 'generic';
      return t(ERROR_CODES.has(code) ? `error.${code}` : 'error.generic');
    }

    function fileKindLabel(t, kind) {
      return t(`fileKind.${KIND_KEYS.has(kind) ? kind : 'file'}`);
    }

    function imageExportError(code, message) {
      const error = new Error(message || code);
      error.code = code;
      return error;
    }

    function resolveImagePalette() {
      // Exported share images are always a warm light reading surface so they
      // stay readable independently of the DSH application's current theme.
      return {
        bg: '#f7f3ea',
        surface: '#fffdf8',
        surface2: '#f0e9dc',
        text: '#333333',
        muted: '#6b6257',
        border: '#e2d8c8',
        brand: '#946036',
      };
    }

    function imageExportCss(palette) {
      return `
.dsh-export-root {
  box-sizing: border-box; width: 900px; margin: 0; padding: 40px 44px 42px;
  background: ${palette.bg}; color: ${palette.text};
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  font-size: 15px; line-height: 1.7; -webkit-font-smoothing: antialiased;
}
.dsh-export-root *, .dsh-export-root *::before, .dsh-export-root *::after { box-sizing: border-box; }
.dsh-export-header { margin: 0 0 8px; }
.dsh-export-title { margin: 0; font-size: 28px; line-height: 1.32; font-weight: 650; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.dsh-export-meta { margin: 10px 0 0; color: ${palette.muted}; font-size: 12px; line-height: 18px; }
.dsh-export-message {
  margin-top: 16px; padding: 16px 18px 17px; border: 1px solid ${palette.border}; border-radius: 14px;
  background: ${palette.surface}; overflow-wrap: anywhere;
}
.dsh-export-message.is-user { border-left: 3px solid ${palette.brand}; }
.dsh-export-role { margin: 0 0 6px; color: ${palette.muted}; font-size: 11px; line-height: 16px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.dsh-export-message.is-user .dsh-export-role { color: ${palette.brand}; }
.dsh-export-body { min-width: 0; overflow-wrap: anywhere; }
.dsh-export-body p { margin: 0.55em 0; }
.dsh-export-body > p:first-child, .dsh-export-body > :first-child { margin-top: 0; }
.dsh-export-body > p:last-child, .dsh-export-body > :last-child { margin-bottom: 0; }
.dsh-export-body img {
  display: block; max-width: 100%; height: auto; margin: 0.85em 0;
  border: 1px solid ${palette.border}; border-radius: 10px;
}
.dsh-export-body p > img:only-child { margin: 0.55em 0; }
.dsh-export-body .dsh-export-attachment-image { margin: 0.85em 0 0; }
.dsh-export-body .dsh-export-attachment-image img { margin: 0; }
.dsh-export-body h2, .dsh-export-body h3, .dsh-export-body h4 { margin: 0.9em 0 0.4em; line-height: 1.35; }
.dsh-export-body h2 { font-size: 1.25em; }
.dsh-export-body h3 { font-size: 1.12em; }
.dsh-export-body h4 { font-size: 1.03em; }
.dsh-export-body ul, .dsh-export-body ol { margin: 0.5em 0; padding-left: 1.45em; }
.dsh-export-body li { margin: 0.2em 0; }
.dsh-export-body blockquote { margin: 0.7em 0; padding: 2px 12px; border-left: 3px solid ${palette.brand}; color: ${palette.muted}; }
.dsh-export-body a { color: ${palette.brand}; text-decoration: none; }
.dsh-export-body code {
  padding: 1px 5px; border-radius: 5px; background: ${palette.surface2};
  font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace; font-size: 0.9em;
}
.dsh-export-body pre { margin: 0.8em 0; padding: 11px 13px; overflow-wrap: anywhere; white-space: pre-wrap; border: 1px solid ${palette.border}; border-radius: 10px; background: ${palette.surface2}; }
.dsh-export-body pre code { padding: 0; background: transparent; font-size: 0.88em; white-space: pre-wrap; }
.dsh-export-body hr { border: 0; border-top: 1px solid ${palette.border}; margin: 1em 0; }
.dsh-export-body .table-wrap { margin: 0.8em 0; overflow-wrap: anywhere; }
.dsh-export-body table { width: 100%; border-collapse: collapse; border-spacing: 0; font-size: 0.92em; line-height: 1.55; table-layout: auto; }
.dsh-export-body th, .dsh-export-body td { padding: 7px 9px; border: 1px solid ${palette.border}; vertical-align: top; text-align: left; overflow-wrap: anywhere; }
.dsh-export-body th { background: ${palette.surface2}; font-weight: 600; }
.dsh-export-body th.align-center, .dsh-export-body td.align-center { text-align: center; }
.dsh-export-body th.align-right, .dsh-export-body td.align-right { text-align: right; }
.dsh-export-empty { margin: 0; color: ${palette.muted}; font-style: italic; }
.dsh-export-note { margin: 22px 0 0; color: ${palette.muted}; font-size: 12px; line-height: 18px; }
`;
    }

    function loadImageFromSource(source) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(imageExportError('image_generation_failed'));
        image.src = source;
      });
    }

    function svgToDataUrl(svg) {
      const bytes = new TextEncoder().encode(svg);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      return `data:image/svg+xml;base64,${btoa(binary)}`;
    }

    function sanitizeXmlString(value) {
      const text = String(value ?? '');
      let cleaned = '';
      for (let index = 0; index < text.length; index += 1) {
        const code = text.charCodeAt(index);
        if (code >= 0xd800 && code <= 0xdbff) {
          const next = text.charCodeAt(index + 1);
          if (next >= 0xdc00 && next <= 0xdfff) {
            cleaned += text[index] + text[index + 1];
            index += 1;
          }
          continue;
        }
        if (code >= 0xdc00 && code <= 0xdfff) continue;
        if (code === 0x9 || code === 0xa || code === 0xd
          || (code >= 0x20 && code !== 0xfffe && code !== 0xffff)) {
          cleaned += text[index];
        }
      }
      return cleaned;
    }

    function sanitizeXmlTree(node) {
      if (!node) return;
      if (node.nodeType === 3) {
        node.nodeValue = sanitizeXmlString(node.nodeValue);
        return;
      }
      if (node.nodeType === 1 && node.attributes) {
        for (let index = node.attributes.length - 1; index >= 0; index -= 1) {
          const attribute = node.attributes[index];
          const cleaned = sanitizeXmlString(attribute.value);
          if (cleaned !== attribute.value) node.setAttribute(attribute.name, cleaned);
        }
      }
      for (const child of Array.from(node.childNodes || [])) sanitizeXmlTree(child);
    }

    function canvasToPngBlob(canvas) {
      return new Promise((resolve) => {
        try {
          canvas.toBlob((blob) => resolve(blob), 'image/png');
        } catch {
          resolve(null);
        }
      });
    }

    /**
     * Render selected message HTML into one long PNG in the browser. The DOM is
     * isolated in a shadow root so the captured CSS is exactly the CSS placed
     * inside the SVG foreignObject image. No file attachments are read here.
     */
    async function renderRichImageBlob({ title, meta, messages, labels }) {
      const width = 900;
      const maxHeight = 12000;
      const maxUploadBytes = 8 * 1024 * 1024;
      const palette = resolveImagePalette();
      const css = imageExportCss(palette);
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-100000px;top:0;width:900px;opacity:0;pointer-events:none;z-index:-2147483648;';
      document.body.appendChild(host);
      let shadow;
      try {
        shadow = host.attachShadow({ mode: 'open' });
      } catch {
        host.remove();
        throw imageExportError('image_generation_failed');
      }
      const style = document.createElement('style');
      style.textContent = css;
      shadow.appendChild(style);
      const root = document.createElement('div');
      root.className = 'dsh-export-root';
      const header = document.createElement('div');
      header.className = 'dsh-export-header';
      const titleNode = document.createElement('h1');
      titleNode.className = 'dsh-export-title';
      titleNode.textContent = title || labels.fallbackTitle;
      const metaNode = document.createElement('p');
      metaNode.className = 'dsh-export-meta';
      metaNode.textContent = meta || '';
      header.appendChild(titleNode);
      if (meta) header.appendChild(metaNode);
      root.appendChild(header);
      for (const message of messages) {
        const article = document.createElement('article');
        article.className = `dsh-export-message ${message.role === 'user' ? 'is-user' : 'is-assistant'}`;
        const roleNode = document.createElement('div');
        roleNode.className = 'dsh-export-role';
        roleNode.textContent = message.role === 'user' ? labels.user : labels.assistant;
        const body = document.createElement('div');
        body.className = 'dsh-export-body';
        if (typeof message.html === 'string' && message.html !== '') {
          body.innerHTML = message.html;
        } else {
          const empty = document.createElement('p');
          empty.className = 'dsh-export-empty';
          empty.textContent = labels.emptyMessage;
          body.appendChild(empty);
        }
        article.appendChild(roleNode);
        article.appendChild(body);
        root.appendChild(article);
      }
      if (messages.some((message) => message.hasOmittedFiles) && labels.omitNote) {
        const note = document.createElement('p');
        note.className = 'dsh-export-note';
        note.textContent = labels.omitNote;
        root.appendChild(note);
      }
      shadow.appendChild(root);
      try {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const measured = root.getBoundingClientRect();
        const height = Math.ceil(measured.height);
        if (!Number.isFinite(height) || height <= 0) {
          throw imageExportError('image_generation_failed', 'The image layout measured as empty');
        }
        if (height > maxHeight) throw imageExportError('image_too_tall');
        const serializer = new XMLSerializer();
        const styleClone = style.cloneNode(true);
        const rootClone = root.cloneNode(true);
        sanitizeXmlTree(styleClone);
        sanitizeXmlTree(rootClone);
        const styleXml = serializer.serializeToString(styleClone);
        const rootXml = serializer.serializeToString(rootClone);
        const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:900px;">${styleXml}${rootXml}</div>`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}">${xhtml}</foreignObject></svg>`;
        const image = await loadImageFromSource(svgToDataUrl(svg));
        const scales = height > 6500 ? [1] : [2, 1];
        let lastError = null;
        for (const scale of scales) {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(width * scale);
            canvas.height = Math.round(height * scale);
            const context = canvas.getContext('2d');
            if (context === null) throw imageExportError('image_generation_failed', 'The browser did not provide a 2D canvas');
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const png = await canvasToPngBlob(canvas);
            if (png === null) throw imageExportError('image_generation_failed', 'The browser returned no PNG data from the canvas');
            if (png.size > maxUploadBytes) throw imageExportError('image_too_large');
            return png;
          } catch (error) {
            lastError = error;
          }
        }
        throw lastError || imageExportError('image_generation_failed');
      } finally {
        host.remove();
      }
    }

    function markdownPlainText(value) {
      const lines = String(value ?? '').replace(/\r\n?/g, '\n').split('\n');
      const output = [];
      let inFence = false;
      for (const sourceLine of lines) {
        if (/^\s*(`{3,}|~{3,})/.test(sourceLine)) {
          inFence = !inFence;
          continue;
        }
        let line = sourceLine.replace(/\t/g, '  ');
        if (!inFence) {
          const trimmed = line.trim();
          if (trimmed.includes('|')) {
            const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
            if (cells.length >= 2 && cells.every((cell) => /^:?-{1,}:?$/.test(cell))) continue;
          }
          line = line.replace(/^\s{0,3}#{1,6}\s+/, '');
          line = line.replace(/^\s{0,3}>\s?/, '');
          line = line.replace(/^(\s*)[-*+]\s+/, '$1• ');
          line = line.replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1');
          line = line.replace(/`([^`]+)`/g, '$1');
          line = line.replace(/\*\*([^*\n]+)\*\*/g, '$1');
          line = line.replace(/__([^_\n]+)__/g, '$1');
          line = line.replace(/~~([^~\n]+)~~/g, '$1');
          line = line.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2');
          const tableRow = line.trim();
          if (tableRow.startsWith('|') || tableRow.endsWith('|')) {
            const cells = tableRow.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
            if (cells.length > 1) line = cells.join('  |  ');
          }
        }
        output.push(line.replace(/\s+$/, ''));
      }
      const collapsed = [];
      for (const line of output) {
        if (line === '' && collapsed.length > 0 && collapsed[collapsed.length - 1] === '') continue;
        collapsed.push(line);
      }
      while (collapsed.length > 0 && collapsed[collapsed.length - 1] === '') collapsed.pop();
      return collapsed.join('\n');
    }

    function wrapCanvasText(context, text, maxWidth) {
      const lines = [];
      for (const paragraph of String(text ?? '').split('\n')) {
        if (paragraph === '') {
          lines.push('');
          continue;
        }
        let current = '';
        for (const character of Array.from(paragraph)) {
          const candidate = current + character;
          if (current !== '' && context.measureText(candidate).width > maxWidth) {
            lines.push(current);
            current = character;
          } else {
            current = candidate;
          }
        }
        lines.push(current);
      }
      return lines;
    }

    function canvasRoundRectPath(context, x, y, width, height, radius) {
      context.beginPath();
      if (typeof context.roundRect === 'function') {
        context.roundRect(x, y, width, height, radius);
        return;
      }
      const r = Math.min(radius, width / 2, height / 2);
      context.moveTo(x + r, y);
      context.arcTo(x + width, y, x + width, y + height, r);
      context.arcTo(x + width, y + height, x, y + height, r);
      context.arcTo(x, y + height, x, y, r);
      context.arcTo(x, y, x + width, y, r);
      context.closePath();
    }

    /**
     * Text-only canvas fallback. Browser image decoding of an SVG
     * foreignObject can be unavailable for some content or security
     * configurations; this path uses only Canvas 2D text drawing. It keeps
     * the same title, roles, selected message text, and attachment note.
     */
    async function renderPlainImageBlob({ title, meta, messages, labels }) {
      const width = 900;
      const maxHeight = 12000;
      const maxUploadBytes = 8 * 1024 * 1024;
      const padding = 44;
      const contentWidth = width - padding * 2;
      const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      const titleFont = `600 28px ${fontStack}`;
      const metaFont = `400 12px ${fontStack}`;
      const roleFont = `700 11px ${fontStack}`;
      const bodyFont = `400 15px ${fontStack}`;
      const palette = resolveImagePalette();
      const measureCanvas = document.createElement('canvas');
      const measure = measureCanvas.getContext('2d');
      if (measure === null) throw imageExportError('image_generation_failed', 'The browser did not provide a 2D canvas');
      if (document.fonts && document.fonts.ready) await document.fonts.ready;

      const cleanTitle = sanitizeXmlString(title || labels.fallbackTitle);
      const cleanMeta = sanitizeXmlString(meta || '');
      measure.font = titleFont;
      const titleLines = wrapCanvasText(measure, cleanTitle, contentWidth);
      measure.font = metaFont;
      const metaLines = cleanMeta === '' ? [] : wrapCanvasText(measure, cleanMeta, contentWidth);

      const layouts = [];
      for (const message of messages) {
        const rawText = typeof message.text === 'string'
          ? message.text
          : String(message.html ?? '').replace(/<[^>]*>/g, ' ');
        const plain = markdownPlainText(sanitizeXmlString(rawText));
        const bodyText = plain === '' ? labels.emptyMessage : plain;
        measure.font = bodyFont;
        const bodyLines = wrapCanvasText(measure, bodyText, contentWidth - 36);
        const bodyHeight = bodyLines.reduce((total, line) => total + (line === '' ? 13 : 26), 0);
        layouts.push({
          role: message.role === 'user' ? labels.user : labels.assistant,
          isUser: message.role === 'user',
          bodyLines,
          height: 16 + 16 + 6 + bodyHeight + 17,
        });
      }

      measure.font = metaFont;
      const noteLines = messages.some((message) => message.hasOmittedFiles) && labels.omitNote
        ? wrapCanvasText(measure, labels.omitNote, contentWidth)
        : [];
      let totalHeight = padding + titleLines.length * 37;
      if (metaLines.length > 0) totalHeight += 10 + metaLines.length * 18;
      for (const layout of layouts) totalHeight += 16 + layout.height;
      if (noteLines.length > 0) totalHeight += 22 + noteLines.length * 18;
      totalHeight += 42;
      const height = Math.ceil(totalHeight);
      if (!Number.isFinite(height) || height <= 0) {
        throw imageExportError('image_generation_failed', 'The image layout measured as empty');
      }
      if (height > maxHeight) throw imageExportError('image_too_tall');

      const draw = (scale) => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const context = canvas.getContext('2d');
        if (context === null) throw imageExportError('image_generation_failed', 'The browser did not provide a 2D canvas');
        context.scale(scale, scale);
        context.textBaseline = 'top';
        context.fillStyle = palette.bg;
        context.fillRect(0, 0, width, height);
        let y = padding;
        context.font = titleFont;
        context.fillStyle = palette.text;
        for (const line of titleLines) {
          context.fillText(line, padding, y);
          y += 37;
        }
        if (metaLines.length > 0) {
          y += 10;
          context.font = metaFont;
          context.fillStyle = palette.muted;
          for (const line of metaLines) {
            context.fillText(line, padding, y);
            y += 18;
          }
        }
        for (const layout of layouts) {
          y += 16;
          const cardY = y;
          canvasRoundRectPath(context, padding, cardY, contentWidth, layout.height, 14);
          context.fillStyle = palette.surface;
          context.fill();
          context.strokeStyle = palette.border;
          context.lineWidth = 1;
          context.stroke();
          if (layout.isUser) {
            context.fillStyle = palette.brand;
            context.fillRect(padding + 0.5, cardY + 14, 3, Math.max(0, layout.height - 28));
          }
          const innerX = padding + 18 + (layout.isUser ? 4 : 0);
          let innerY = cardY + 16;
          context.font = roleFont;
          context.fillStyle = layout.isUser ? palette.brand : palette.muted;
          context.fillText(layout.role, innerX, innerY);
          innerY += 16 + 6;
          context.font = bodyFont;
          context.fillStyle = palette.text;
          for (const line of layout.bodyLines) {
            if (line !== '') context.fillText(line, innerX, innerY);
            innerY += line === '' ? 13 : 26;
          }
          y = cardY + layout.height;
        }
        if (noteLines.length > 0) {
          y += 22;
          context.font = metaFont;
          context.fillStyle = palette.muted;
          for (const line of noteLines) {
            context.fillText(line, padding, y);
            y += 18;
          }
        }
        return canvas;
      };

      const scales = height > 6500 ? [1] : [2, 1];
      let lastError = null;
      for (const scale of scales) {
        try {
          const blob = await canvasToPngBlob(draw(scale));
          if (blob === null) throw imageExportError('image_generation_failed', 'The browser returned no PNG data from the canvas');
          if (blob.size > maxUploadBytes) throw imageExportError('image_too_large');
          return blob;
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError || imageExportError('image_generation_failed');
    }

    async function renderConversationImageBlob(args) {
      try {
        return await renderRichImageBlob(args);
      } catch (richError) {
        console.warn('conversation-share: rich image rendering failed; using the text fallback', richError);
        try {
          return await renderPlainImageBlob(args);
        } catch (plainError) {
          console.error('conversation-share: image rendering failed', richError, plainError);
          if (richError && typeof richError.code === 'string') throw richError;
          if (plainError && typeof plainError.code === 'string') throw plainError;
          throw imageExportError('image_generation_failed');
        }
      }
    }

    function blobToBase64(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const separator = result.indexOf(',');
          resolve(separator >= 0 ? result.slice(separator + 1) : '');
        };
        reader.onerror = () => reject(imageExportError('image_generation_failed'));
        reader.readAsDataURL(blob);
      });
    }

    function triggerBlobDownload(blob, fileName) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => { URL.revokeObjectURL(url); }, 60_000);
    }

    function base64ToBlob(base64, mime) {
      const binary = atob(String(base64 ?? ''));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      return new Blob([bytes], { type: mime || 'application/octet-stream' });
    }

    function modeText(t, mode) {
      switch (mode) {
        case 'image': return t('mode.image');
        case 'cloudflare': return t('mode.cloudflare');
        case 'oss': return t('mode.oss');
        case 'frp': return t('mode.frp');
        case 'legacy': return t('mode.legacy');
        default: return t('mode.none');
      }
    }

    function modeDescription(t, mode) {
      switch (mode) {
        case 'image': return t('mode.imageDesc');
        case 'cloudflare': return t('mode.cloudflareDesc');
        case 'oss': return t('mode.ossDesc');
        case 'frp': return t('mode.frpDesc');
        default: return '';
      }
    }

    function settingsFormFrom(settings) {
      const cloudflare = settings && settings.cloudflare ? settings.cloudflare : {};
      const oss = settings && settings.oss ? settings.oss : {};
      return {
        mode: settings && settings.mode ? settings.mode : null,
        cloudflare: {
          accountId: cloudflare.accountId ?? '',
          hostname: cloudflare.hostname ?? '',
          apiToken: '',
        },
        oss: {
          endpoint: oss.endpoint ?? '',
          region: oss.region ?? 'us-east-1',
          bucket: oss.bucket ?? '',
          prefix: oss.prefix ?? 'conversation-share',
          publicBaseUrl: oss.publicBaseUrl ?? '',
          forcePathStyle: Boolean(oss.forcePathStyle),
          accessKeyId: oss.accessKeyId ?? '',
          secretAccessKey: '',
        },
        frp: { apiKey: '' },
      };
    }

    async function api(path, body, options) {
      const signal = options && options.signal ? options.signal : undefined;
      let response;
      try {
        response = await fetch(path, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(body ?? {}),
          signal,
        });
      } catch (error) {
        if (error && (error.name === 'AbortError' || (signal && signal.aborted))) {
          const cancelled = new Error('Cancelled');
          cancelled.code = 'cancelled';
          throw cancelled;
        }
        const unavailable = new Error('Host unavailable');
        unavailable.code = 'host_unavailable';
        throw unavailable;
      }
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      if (!response.ok || data === null || typeof data !== 'object') {
        let code = data && data.error && typeof data.error.code === 'string' ? data.error.code : '';
        if (code === '') {
          if (response.status === 401 || response.status === 403) code = 'unauthorized';
          else if (response.status >= 500) code = 'internal_error';
          else code = 'host_unavailable';
        }
        const failure = new Error(data && data.error && typeof data.error.message === 'string' ? data.error.message : `HTTP ${response.status}`);
        failure.code = code;
        throw failure;
      }
      return data;
    }

    async function copyText(text) {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch {
        // The caller shows a manual-copy hint.
      }
      return false;
    }

    function expiryForChoice(choice, customValue) {
      if (choice === 'never') return null;
      if (choice === 'custom') {
        const time = typeof customValue === 'string' && customValue !== '' ? new Date(customValue).getTime() : NaN;
        if (!Number.isFinite(time) || time <= Date.now() + 1000) {
          const error = new Error('Invalid expiry');
          error.code = 'invalid_expiry';
          throw error;
        }
        return new Date(time).toISOString();
      }
      const duration = EXPIRY_DURATIONS[choice];
      if (duration === undefined) {
        const error = new Error('Invalid expiry');
        error.code = 'invalid_expiry';
        throw error;
      }
      return new Date(Date.now() + duration).toISOString();
    }

    function expiryOptionList(t) {
      return EXPIRY_CHOICES.map((choice) => [choice, t(`expiry.${choice}`)]);
    }

    function useStoreState(store, selector) {
      return React.useSyncExternalStore(store.subscribe, () => selector(store.getSnapshot()));
    }

    function createUiStore() {
      let state = { selections: {}, dialogSessionId: null, dataVersion: 0 };
      const listeners = new Set();
      const emit = () => {
        for (const listener of Array.from(listeners)) {
          try { listener(); } catch { /* one listener must not stop the others */ }
        }
      };
      const update = (next) => {
        state = next;
        emit();
      };
      return {
        subscribe(listener) {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
        getSnapshot() { return state; },
        toggle(sessionId, messageId) {
          const current = state.selections[sessionId] || {};
          const next = { ...current };
          if (next[messageId]) delete next[messageId];
          else next[messageId] = true;
          const selections = { ...state.selections };
          if (Object.keys(next).length === 0) delete selections[sessionId];
          else selections[sessionId] = next;
          update({ ...state, selections });
        },
        setSelection(sessionId, messageIds) {
          const current = state.selections[sessionId] || {};
          const next = {};
          for (const id of messageIds) next[id] = true;
          const currentKeys = Object.keys(current);
          const nextKeys = Object.keys(next);
          if (currentKeys.length === nextKeys.length && nextKeys.every((id) => current[id])) return;
          const selections = { ...state.selections };
          if (nextKeys.length === 0) delete selections[sessionId];
          else selections[sessionId] = next;
          update({ ...state, selections });
        },
        clear(sessionId) {
          if (state.selections[sessionId] === undefined) return;
          const selections = { ...state.selections };
          delete selections[sessionId];
          update({ ...state, selections });
        },
        openDialog(sessionId) {
          if (state.dialogSessionId === sessionId) return;
          update({ ...state, dialogSessionId: sessionId });
        },
        closeDialog() {
          if (state.dialogSessionId === null) return;
          update({ ...state, dialogSessionId: null });
        },
        markChanged() {
          update({ ...state, dataVersion: state.dataVersion + 1 });
        },
      };
    }

    function Icon({ name, size = 16 }) {
      const common = {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false',
      };
      switch (name) {
        case 'share':
          return h('svg', common,
            h('circle', { key: 'a', cx: 6, cy: 12, r: 2.2 }),
            h('circle', { key: 'b', cx: 17.5, cy: 5.5, r: 2.2 }),
            h('circle', { key: 'c', cx: 17.5, cy: 18.5, r: 2.2 }),
            h('path', { key: 'd', d: 'M8 11l7.4-4.4M8 13l7.4 4.4' })
          );
        case 'select':
          return h('svg', common, h('rect', { x: 4, y: 4, width: 16, height: 16, rx: 3 }));
        case 'selected':
          return h('svg', common,
            h('rect', { x: 4, y: 4, width: 16, height: 16, rx: 3, fill: 'currentColor', stroke: 'none', opacity: 0.16 }),
            h('rect', { x: 4, y: 4, width: 16, height: 16, rx: 3 }),
            h('path', { d: 'M8 12.2l2.7 2.7L16.2 9' })
          );
        case 'close':
          return h('svg', common, h('path', { d: 'M6 6l12 12M18 6L6 18' }));
        case 'copy':
          return h('svg', common,
            h('rect', { x: 8.5, y: 8.5, width: 10.5, height: 11, rx: 2.2 }),
            h('path', { d: 'M15.5 8.5V6.7A2.2 2.2 0 0 0 13.3 4.5H6.7A2.2 2.2 0 0 0 4.5 6.7v7.1a2.2 2.2 0 0 0 2.2 2.2h1.8' })
          );
        case 'trash':
          return h('svg', common,
            h('path', { d: 'M5 7h14M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7M7.2 7l.8 11.2A1.8 1.8 0 0 0 9.8 20h4.4a1.8 1.8 0 0 0 1.8-1.8L16.8 7M10.2 11v5M13.8 11v5' })
          );
        case 'clock':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 8.2 }),
            h('path', { d: 'M12 7.5V12l3.2 2' })
          );
        case 'refresh':
          return h('svg', common,
            h('path', { d: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3' }),
            h('path', { d: 'M19.5 4.5v4.2h-4.2' })
          );
        case 'search':
          return h('svg', common,
            h('circle', { cx: 10.8, cy: 10.8, r: 6.2 }),
            h('path', { d: 'M15.4 15.4L20 20' })
          );
        case 'warning':
          return h('svg', common,
            h('path', { d: 'M12 4.2l8.2 14.2H3.8L12 4.2z' }),
            h('path', { d: 'M12 9.2v4.1M12 16.2v.1' })
          );
        case 'file':
          return h('svg', common,
            h('path', { d: 'M7 3.8h6.4L18 8.4v10.8a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.8a1 1 0 0 1 1-1z' }),
            h('path', { d: 'M13.4 3.8v4.6H18' })
          );
        case 'link':
          return h('svg', common,
            h('path', { d: 'M9.5 14.5l5-5' }),
            h('path', { d: 'M11.2 7.2l1.2-1.2a3.8 3.8 0 0 1 5.4 5.4l-1.2 1.2M12.8 16.8l-1.2 1.2a3.8 3.8 0 0 1-5.4-5.4l1.2-1.2' })
          );
        default:
          return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }));
      }
    }

    function MessageShareAction(props) {
      const { store, sessionId, messageId, t } = props;
      const selected = useStoreState(store, (state) => {
        const map = state.selections[sessionId];
        return Boolean(map && map[messageId]);
      });
      const label = selected ? t('action.selected') : t('action.select');
      return h('button', {
        type: 'button',
        className: cx('dsh-share-action', selected && 'is-selected'),
        'aria-label': label,
        'aria-pressed': selected ? 'true' : 'false',
        title: label,
        'data-action-ongoing': selected ? '' : undefined,
        onClick: () => { store.toggle(sessionId, messageId); },
      }, h(Icon, { name: selected ? 'selected' : 'select', size: 15 }));
    }

    function HeaderShareAction(props) {
      const { store, sessionId, t } = props;
      return h('button', {
        type: 'button',
        className: 'dsh-share-header',
        onClick: () => { store.openDialog(sessionId); },
      }, h(Icon, { name: 'share', size: 12 }), h('span', null, t('header.action')));
    }

    function trapTabKey(root, event) {
      const selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
      const items = Array.from(root.querySelectorAll(selector)).filter((element) => element.getClientRects().length > 0);
      if (items.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    function ShareDialog(props) {
      const { sessionId, store, t, useDocumentPortal, onClose, openManager, isMobile } = props;
      const DocumentPortal = useDocumentPortal();
      const selection = useStoreState(store, (state) => state.selections[sessionId] || EMPTY);
      const [load, setLoad] = React.useState({ status: 'loading', data: null, error: null });
      const [reload, setReload] = React.useState(0);
      const [title, setTitle] = React.useState('');
      const [expiryChoice, setExpiryChoice] = React.useState('7d');
      const [customExpiry, setCustomExpiry] = React.useState('');
      const [includeFiles, setIncludeFiles] = React.useState(true);
      const [excludedAttachments, setExcludedAttachments] = React.useState({});
      const [excludedWorkspaceFiles, setExcludedWorkspaceFiles] = React.useState({});
      const [workspaceQuery, setWorkspaceQuery] = React.useState('');
      const [submit, setSubmit] = React.useState({ status: 'idle', error: null });
      const [success, setSuccess] = React.useState(null);
      const [copyState, setCopyState] = React.useState('idle');
      const dialogRef = React.useRef(null);
      const titleInputRef = React.useRef(null);
      const copyTimer = React.useRef(null);
      const activeRequest = React.useRef(null);
      const headingId = React.useId();
      const titleFieldId = React.useId();
      const expiryFieldId = React.useId();
      const linkFieldId = React.useId();
      const formId = React.useId();
      const submitting = !success && submit.status === 'submitting';

      React.useEffect(() => {
        const previous = document.activeElement;
        const timer = window.setTimeout(() => {
          const root = dialogRef.current;
          if (root === null) return;
          const target = root.querySelector('[data-autofocus]') || root.querySelector('button, input, select, a');
          if (target && typeof target.focus === 'function') target.focus();
        }, 0);
        return () => {
          window.clearTimeout(timer);
          if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
          if (activeRequest.current !== null) {
            activeRequest.current.abort();
            activeRequest.current = null;
          }
          if (previous && typeof previous.focus === 'function') previous.focus();
        };
        // Mount-only: the dialog is created for one open and unmounted on close.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      React.useEffect(() => {
        let cancelled = false;
        setLoad({ status: 'loading', data: null, error: null });
        setExcludedAttachments({});
        setExcludedWorkspaceFiles({});
        setWorkspaceQuery('');
        api('/api/share.session', { sessionId }).then((data) => {
          if (cancelled) return;
          setLoad({ status: 'ready', data, error: null });
          setTitle(data.title || t('share.defaultTitle'));
          const valid = new Set(data.messages.map((message) => message.id));
          const current = store.getSnapshot().selections[sessionId] || EMPTY;
          store.setSelection(sessionId, Object.keys(current).filter((id) => valid.has(id)));
        }).catch((error) => {
          if (cancelled) return;
          setLoad({ status: 'error', data: null, error });
        });
        return () => { cancelled = true; };
        // The host read belongs to this session and this explicit retry only.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [sessionId, reload]);

      React.useEffect(() => {
        if (success || load.status !== 'ready') return;
        const root = dialogRef.current;
        const target = isMobile
          ? (root && (root.querySelector('[data-autofocus]') || root.querySelector('button')))
          : (titleInputRef.current || (root && root.querySelector('[data-autofocus]')));
        if (target && typeof target.focus === 'function') target.focus();
      }, [load.status, success, isMobile]);

      React.useEffect(() => {
        if (!success) return;
        const root = dialogRef.current;
        const target = root && root.querySelector('[data-autofocus]');
        if (target && typeof target.focus === 'function') target.focus();
      }, [success]);

      const data = load.data;
      const messages = data ? data.messages : [];
      const workspaceFiles = data ? data.workspaceFiles : [];
      const sharing = data && data.sharing ? data.sharing : null;
      const mode = sharing ? sharing.mode : null;
      const modeStatus = sharing ? sharing.status : null;
      const imageMode = mode === 'image';
      const modeBlocked = mode === null || mode === undefined;
      const cloudflareNotReady = mode === 'cloudflare' && (!modeStatus || modeStatus.status !== 'ready');
      const expiryLabel = mode === 'oss' ? t('dialog.expiryLabelOss') : t('dialog.expiryLabel');
      const effectiveIncludeFiles = includeFiles && !imageMode;
      const selectedMessages = messages.filter((message) => Boolean(selection[message.id]));
      const selectedCount = selectedMessages.length;
      const availableAttachments = [];
      const seenAttachmentKeys = new Set();
      for (const message of selectedMessages) {
        for (const attachment of message.attachments) {
          const key = `${message.id}\u0000${attachment.attachmentId}`;
          if (seenAttachmentKeys.has(key)) continue;
          seenAttachmentKeys.add(key);
          availableAttachments.push({
            key, messageId: message.id, attachmentId: attachment.attachmentId,
            name: attachment.name, kind: attachment.kind, bytes: attachment.bytes,
          });
        }
      }
      const chosenAttachments = availableAttachments.filter((attachment) => excludedAttachments[attachment.key] !== true);
      // Only files tied to the currently selected messages are candidates.
      // They are included by default, just like attachments, and can be
      // unchecked individually without ever exposing unrelated workspace files.
      const selectedMessageIds = new Set(selectedMessages.map((message) => message.id));
      const relatedWorkspaceFiles = effectiveIncludeFiles
        ? workspaceFiles.filter((file) => Array.isArray(file.messageIds) && file.messageIds.some((id) => selectedMessageIds.has(id)))
        : [];
      const chosenWorkspaceFiles = relatedWorkspaceFiles
        .filter((file) => excludedWorkspaceFiles[file.path] !== true)
        .map((file) => file.path);
      const selectedWorkspaceFiles = relatedWorkspaceFiles.filter((file) => excludedWorkspaceFiles[file.path] !== true);
      const selectedFileCount = effectiveIncludeFiles ? chosenAttachments.length + chosenWorkspaceFiles.length : 0;
      const selectedFileBytes = effectiveIncludeFiles
        ? chosenAttachments.reduce((total, attachment) => total + (Number(attachment.bytes) || 0), 0)
          + selectedWorkspaceFiles.reduce((total, file) => total + (Number(file.bytes) || 0), 0)
        : 0;
      let limitError = null;
      if (selectedCount > MAX_SHARE_MESSAGES) limitError = { code: 'too_many_messages' };
      else if (effectiveIncludeFiles && selectedFileCount > MAX_SHARE_FILES) limitError = { code: 'too_many_files' };
      else if (effectiveIncludeFiles && chosenAttachments.some((attachment) => Number(attachment.bytes) > MAX_SHARE_FILE_BYTES)) {
        limitError = { code: 'file_too_large' };
      } else if (effectiveIncludeFiles && selectedFileBytes > MAX_SHARE_TOTAL_BYTES) limitError = { code: 'total_too_large' };
      // File names produced by assistants often mix Chinese and English. Treat
      // whitespace as optional so a query such as "GPT 用户" still finds
      // "GPT用户直充_…", whether the space came from the IME or the user.
      const normalizeFileSearch = (value) => String(value).toLowerCase().replace(/\s+/g, '');
      const query = normalizeFileSearch(workspaceQuery);
      const filteredWorkspaceFiles = query === ''
        ? relatedWorkspaceFiles
        : relatedWorkspaceFiles.filter((file) => normalizeFileSearch(file.name).includes(query) || normalizeFileSearch(file.path).includes(query));
      const isEmpty = load.status === 'ready' && data !== null && messages.length === 0;
      const successLink = success && success.share && typeof success.share.url === 'string' ? success.share.url : '';
      const [imagePreviewUrl, setImagePreviewUrl] = React.useState(null);

      React.useEffect(() => {
        if (!success || success.kind !== 'image' || !(success.blob instanceof Blob)) {
          setImagePreviewUrl(null);
          return undefined;
        }
        const url = URL.createObjectURL(success.blob);
        setImagePreviewUrl(url);
        return () => { URL.revokeObjectURL(url); };
      }, [success]);

      React.useEffect(() => {
        if (success || load.status !== 'ready' || mode !== 'cloudflare'
          || (modeStatus && modeStatus.status === 'ready')) return undefined;
        let cancelled = false;
        const refresh = () => {
          api('/api/share.list', {}).then((next) => {
            if (cancelled) return;
            setLoad((current) => current.status === 'ready' && current.data
              ? { ...current, data: { ...current.data, sharing: { mode: next.mode, status: next.status } } }
              : current);
          }).catch(() => {});
        };
        const timer = window.setInterval(refresh, 2500);
        window.addEventListener('focus', refresh);
        return () => {
          cancelled = true;
          window.clearInterval(timer);
          window.removeEventListener('focus', refresh);
        };
      }, [sessionId, success, load.status, mode, modeStatus && modeStatus.status]);

      const maxSelectable = Math.min(messages.length, MAX_SHARE_MESSAGES);
      const allSelectableSelected = maxSelectable > 0 && messages.slice(0, maxSelectable).every((message) => Boolean(selection[message.id]));

      const showCopyMessage = (ok) => {
        setCopyState(ok ? 'copied' : 'failed');
        if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
        copyTimer.current = window.setTimeout(() => { setCopyState('idle'); copyTimer.current = null; }, 2400);
      };

      const abortActiveRequest = () => {
        const controller = activeRequest.current;
        if (controller !== null) {
          activeRequest.current = null;
          controller.abort();
        }
      };

      const handleClose = () => {
        abortActiveRequest();
        onClose();
      };

      const cancelSubmit = () => {
        abortActiveRequest();
        setSubmit({ status: 'idle', error: { code: 'cancelled' } });
      };

      const handleSubmit = (event) => {
        event.preventDefault();
        if (submitting) return;
        if (modeBlocked) {
          setSubmit({ status: 'idle', error: { code: 'mode_unconfigured' } });
          return;
        }
        if (selectedCount === 0) {
          setSubmit({ status: 'idle', error: { code: 'no_messages' } });
          return;
        }
        if (limitError !== null) {
          setSubmit({ status: 'idle', error: limitError });
          return;
        }
        if (cloudflareNotReady) {
          setSubmit({ status: 'idle', error: { code: 'sharing_not_ready' } });
          return;
        }
        let expiresAt = null;
        if (!imageMode) {
          try {
            expiresAt = expiryForChoice(expiryChoice, customExpiry);
          } catch (error) {
            setSubmit({ status: 'idle', error });
            return;
          }
        }
        setSubmit({ status: 'submitting', error: null });
        const titleValue = title.trim() || (data && data.title) || t('share.defaultTitle');
        const locale = navigator.language || 'en';
        const messageIds = selectedMessages.map((message) => message.id);
        const controller = new AbortController();
        activeRequest.current = controller;
        const fail = (error, requestController) => {
          if (activeRequest.current !== requestController) return;
          activeRequest.current = null;
          if (error && error.code === 'cancelled') {
            setSubmit({ status: 'idle', error: null });
            return;
          }
          setSubmit({ status: 'idle', error });
        };
        if (imageMode) {
          (async () => {
            try {
              const source = await api('/api/share.image.source', {
                sessionId,
                messageIds,
                title: titleValue,
                mode: 'image',
                locale,
              }, { signal: controller.signal });
              if (activeRequest.current !== controller) return;
              const blob = await renderConversationImageBlob({
                title: titleValue,
                meta: t('image.exportMeta', { count: source.messages.length, time: formatDateTime(new Date()) }),
                messages: source.messages,
                labels: {
                  user: t('role.user'),
                  assistant: t('role.assistant'),
                  emptyMessage: t('image.emptyMessage'),
                  omitNote: t('image.omitNote'),
                  fallbackTitle: t('share.defaultTitle'),
                },
              });
              if (activeRequest.current !== controller) return;
              const imageBase64 = await blobToBase64(blob);
              if (activeRequest.current !== controller) return;
              const response = await api('/api/share.image.create', {
                sessionId,
                messageIds,
                title: titleValue,
                mode: 'image',
                locale,
                imageBase64,
              }, { signal: controller.signal });
              if (activeRequest.current !== controller) return;
              activeRequest.current = null;
              setSubmit({ status: 'idle', error: null });
              setSuccess({ kind: 'image', image: response.image, blob });
              store.clear(sessionId);
              store.markChanged();
            } catch (error) {
              fail(error, controller);
            }
          })();
          return;
        }
        const request = {
          sessionId,
          messageIds,
          title: titleValue,
          expiresAt,
          locale,
          mode,
          includeFiles: effectiveIncludeFiles,
          attachments: effectiveIncludeFiles
            ? selectedMessages.flatMap((message) => message.attachments
              .filter((attachment) => excludedAttachments[`${message.id}\u0000${attachment.attachmentId}`] !== true)
              .map((attachment) => ({ messageId: message.id, attachmentId: attachment.attachmentId })))
            : [],
          workspaceFiles: effectiveIncludeFiles ? chosenWorkspaceFiles : [],
        };
        api('/api/share.create', request, { signal: controller.signal }).then((response) => {
          if (activeRequest.current !== controller) return;
          activeRequest.current = null;
          setSubmit({ status: 'idle', error: null });
          setSuccess({ kind: 'link', ...response });
          store.clear(sessionId);
          store.markChanged();
        }).catch((error) => {
          fail(error, controller);
        });
      };

      const handleKeyDown = (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          handleClose();
          return;
        }
        if (event.key === 'Tab' && dialogRef.current !== null) trapTabKey(dialogRef.current, event);
      };

      const expiryOptions = expiryOptionList(t);
      const expirySelect = (id, value, onChange, disabled) => h('select', {
        id, className: 'dsh-share-select', value, disabled, onChange: (event) => onChange(event.target.value),
      }, expiryOptions.map(([optionValue, label]) => h('option', { key: optionValue, value: optionValue }, label)));

      let content = null;
      let footer = null;

      if (success) {
        const copyFailure = success.kind === 'image' ? t('dialog.imageCopyFailed') : t('error.copy_failed');
        if (success.kind === 'image') {
          const safeName = String(success.image.title || 'conversation-share')
            .replace(/[\\/:*?"<>|]+/g, ' ')
            .trim()
            .slice(0, 80) || 'conversation-share';
          const downloadImage = () => { triggerBlobDownload(success.blob, `${safeName}.png`); };
          const copyImage = () => {
            if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
              showCopyMessage(false);
              return;
            }
            navigator.clipboard.write([new window.ClipboardItem({ 'image/png': success.blob })])
              .then(() => showCopyMessage(true), () => showCopyMessage(false));
          };
          content = h('div', { className: 'dsh-share-success' },
            h('p', { className: 'dsh-share-success-text' }, t('dialog.imageSuccessBody')),
            h('div', { className: 'dsh-share-image-preview' },
              imagePreviewUrl !== null
                ? h('img', { src: imagePreviewUrl, alt: success.image.title || t('share.defaultTitle') })
                : h('div', { className: 'dsh-share-progress', role: 'progressbar', 'aria-label': t('image.preparing') }, h('span'))
            ),
            h('div', { className: 'dsh-share-image-actions' },
              h('button', {
                type: 'button', className: 'dsh-share-btn dsh-share-btn-primary dsh-share-btn-sm', onClick: downloadImage,
              }, h(Icon, { name: 'file', size: 14 }), t('dialog.downloadImage')),
              h('button', {
                type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary dsh-share-btn-sm', onClick: copyImage,
              }, h(Icon, { name: copyState === 'copied' ? 'selected' : 'copy', size: 14 }), copyState === 'copied' ? t('common.copied') : t('dialog.copyImage'))
            ),
            copyState === 'failed' ? h('p', { className: 'dsh-share-inline-error', role: 'alert' }, copyFailure) : null,
            h('p', { className: 'dsh-share-success-meta' }, t('image.successMeta', {
              count: success.image.messageCount, width: success.image.width, height: success.image.height,
            })),
            h('p', { className: 'dsh-share-success-meta' }, t('image.notUploaded'))
          );
        } else {
          content = h('div', { className: 'dsh-share-success' },
            h('p', { className: 'dsh-share-success-text' }, t('dialog.successBody')),
            successLink === ''
              ? h('p', { className: 'dsh-share-warning', role: 'note' },
                h(Icon, { name: 'warning', size: 14 }), h('span', null, t('dialog.linkUnavailable')))
              : h(React.Fragment, null,
                h('label', { className: 'dsh-share-field-label', htmlFor: linkFieldId }, t('dialog.linkLabel')),
                h('div', { className: 'dsh-share-link-row' },
                  h('input', {
                    id: linkFieldId, className: 'dsh-share-input dsh-share-link-input', type: 'text', readOnly: true,
                    value: successLink, onFocus: (event) => { event.currentTarget.select(); },
                  }),
                  h('button', {
                    type: 'button', className: 'dsh-share-btn dsh-share-btn-primary dsh-share-btn-sm',
                    onClick: () => { copyText(successLink).then(showCopyMessage); },
                  }, h(Icon, { name: copyState === 'copied' ? 'selected' : 'copy', size: 14 }), copyState === 'copied' ? t('common.copied') : t('common.copy')),
                  h('a', {
                    className: 'dsh-share-btn dsh-share-btn-secondary dsh-share-btn-sm',
                    href: successLink, target: '_blank', rel: 'noopener noreferrer',
                  }, h(Icon, { name: 'link', size: 14 }), t('dialog.openLink'))
                )
              ),
            copyState === 'failed' ? h('p', { className: 'dsh-share-inline-error', role: 'alert' }, copyFailure) : null,
            h('p', { className: 'dsh-share-success-meta' }, t('dialog.successMeta', {
              messages: success.share.messageCount, files: success.share.fileCount,
            })),
            h('p', { className: 'dsh-share-success-meta' }, t('dialog.successExpiry', {
              value: success.share.expiresAt ? formatDateTime(success.share.expiresAt) : t('share.neverExpires'),
            })),
            success.share.mode === 'oss'
              ? h('p', { className: 'dsh-share-note' }, t('dialog.ossExpiryNotice'))
              : null
          );
        }
        footer = h(React.Fragment, null,
          h('button', {
            type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost',
            onClick: () => { handleClose(); if (openManager) openManager(); },
          }, t('dialog.manage')),
          h('button', {
            type: 'button', className: 'dsh-share-btn dsh-share-btn-primary', 'data-autofocus': '',
            onClick: handleClose,
          }, t('dialog.done'))
        );
      } else if (load.status === 'loading') {
        content = h('div', { className: 'dsh-share-dialog-state', 'aria-busy': 'true' },
          h('div', { className: 'dsh-share-progress', role: 'progressbar', 'aria-label': t('dialog.loading') }, h('span')),
          h('p', { className: 'dsh-share-state-text' }, t('dialog.loading'))
        );
        footer = h('button', { type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost', onClick: handleClose }, t('common.cancel'));
      } else if (load.status === 'error') {
        content = h('div', { className: 'dsh-share-dialog-state' },
          h('p', { className: 'dsh-share-state-text', role: 'alert' }, t('dialog.loadError')),
          h('p', { className: 'dsh-share-state-detail' }, errorText(t, load.error)),
          h('button', {
            type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary',
            onClick: () => { setReload((value) => value + 1); },
          }, t('page.retry'))
        );
        footer = h('button', { type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost', onClick: handleClose }, t('common.close'));
      } else if (isEmpty) {
        content = h('div', { className: 'dsh-share-empty-dialog' },
          h('span', { className: 'dsh-share-empty-dialog-icon' }, h(Icon, { name: 'file', size: 22 })),
          h('p', { className: 'dsh-share-state-text' }, t('dialog.empty'))
        );
        footer = h('button', { type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary', 'data-autofocus': '', onClick: handleClose }, t('common.close'));
      } else if (data && modeBlocked) {
        content = h('div', { className: 'dsh-share-dialog-state' },
          h('p', { className: 'dsh-share-state-text' }, t('dialog.modeUnconfigured'))
        );
        footer = h(React.Fragment, null,
          openManager
            ? h('button', {
              type: 'button', className: 'dsh-share-btn dsh-share-btn-primary', 'data-autofocus': '',
              onClick: () => { handleClose(); openManager(); },
            }, t('dialog.openSettings'))
            : null,
          h('button', {
            type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary',
            'data-autofocus': openManager ? undefined : '', onClick: handleClose,
          }, t('common.close'))
        );
      } else if (data) {
        content = h('form', { id: formId, className: 'dsh-share-modal-form', onSubmit: handleSubmit },
          h('p', { className: 'dsh-share-mode-line' }, t('dialog.modeLine', { mode: modeText(t, mode) })),
          imageMode ? h('p', { className: 'dsh-share-note' }, t('dialog.imageNotice')) : null,
          mode === 'oss' ? h('p', { className: 'dsh-share-note' }, t('dialog.ossNotice')) : null,
          mode === 'frp' ? h('p', { className: 'dsh-share-note' }, t('dialog.hostedNotice')) : null,
          cloudflareNotReady
            ? h('div', { className: 'dsh-share-warning', role: 'status' },
              h(Icon, { name: 'warning', size: 14 }),
              h('span', null, t('dialog.cloudflareNotReady')))
            : null,
          cloudflareNotReady && modeStatus && modeStatus.status === 'error' && modeStatus.error
            ? h('p', { className: 'dsh-share-tunnel-detail' }, modeStatus.error)
            : null,
          cloudflareNotReady && openManager
            ? h('button', {
              type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary dsh-share-btn-sm',
              onClick: () => { handleClose(); openManager(); },
            }, t('dialog.openSettings'))
            : null,
          h('div', { className: 'dsh-share-section' },
            h('label', { className: 'dsh-share-field-label', htmlFor: titleFieldId }, t('dialog.titleLabel')),
            h('input', {
              id: titleFieldId, ref: titleInputRef, className: 'dsh-share-input', type: 'text',
              value: title, maxLength: 120, placeholder: t('dialog.titlePlaceholder'), disabled: submitting,
              onChange: (event) => { setTitle(event.target.value); },
            })
          ),
          h('div', { className: 'dsh-share-section' },
            h('div', { className: 'dsh-share-field-head' },
              h('div', null,
                h('div', { className: 'dsh-share-field-label' }, t('dialog.messagesLabel')),
                h('p', { className: 'dsh-share-help' }, t('dialog.messagesHelp'))
              ),
              h('div', { className: 'dsh-share-inline-actions' },
                h('span', { className: 'dsh-share-count-pill' }, t('dialog.selectedCount', { count: selectedCount })),
                h('button', {
                  type: 'button', className: 'dsh-share-text-btn',
                  disabled: submitting || messages.length === 0 || allSelectableSelected,
                  onClick: () => {
                    store.setSelection(sessionId, messages.slice(0, MAX_SHARE_MESSAGES).map((message) => message.id));
                  },
                }, messages.length > MAX_SHARE_MESSAGES ? t('dialog.selectFirst', { count: MAX_SHARE_MESSAGES }) : t('dialog.selectAll')),
                h('button', {
                  type: 'button', className: 'dsh-share-text-btn', disabled: submitting || selectedCount === 0,
                  onClick: () => { store.clear(sessionId); },
                }, t('dialog.clear'))
              )
            ),
            h('div', { className: 'dsh-share-scroll-list', role: 'group', 'aria-label': t('dialog.messagesLabel') },
              messages.map((message) => h('label', {
                key: message.id,
                className: cx('dsh-share-message-row', selection[message.id] && 'is-selected'),
              },
                h('input', {
                  type: 'checkbox', className: 'dsh-share-check', checked: Boolean(selection[message.id]), disabled: submitting,
                  onChange: () => { store.toggle(sessionId, message.id); },
                }),
                h('span', { className: cx('dsh-share-role-badge', message.role) }, message.role === 'user' ? t('role.user') : t('role.assistant')),
                h('span', { className: 'dsh-share-message-copy' },
                  h('span', { className: 'dsh-share-message-text' }, message.preview || t('dialog.attachmentOnly')),
                  message.attachments.length > 0
                    ? h('span', { className: 'dsh-share-message-meta' }, t('share.files', { count: message.attachments.length }))
                    : null
                )
              ))
            )
          ),
          !imageMode ? h('div', { className: 'dsh-share-section' },
            h('label', { className: 'dsh-share-check-row' },
              h('input', {
                type: 'checkbox', className: 'dsh-share-check', checked: includeFiles, disabled: submitting,
                onChange: (event) => { setIncludeFiles(event.target.checked); },
              }),
              h('span', null, t('dialog.filesLabel'))
            ),
            h('p', { className: 'dsh-share-help' }, t('dialog.filesHelp')),
            !includeFiles ? h('p', { className: 'dsh-share-note' }, t('dialog.filesOffNote')) : h(React.Fragment, null,
              h('div', { className: 'dsh-share-subsection' },
                h('div', { className: 'dsh-share-subhead' },
                  h('span', null, t('dialog.attachments')),
                  availableAttachments.length > 0
                    ? h('span', { className: 'dsh-share-count-pill' }, t('dialog.attachmentsSelected', { count: chosenAttachments.length }))
                    : null
                ),
                availableAttachments.length === 0
                  ? h('p', { className: 'dsh-share-note' }, t('dialog.noAttachments'))
                  : h('div', { className: 'dsh-share-attachment-list' },
                    availableAttachments.map((attachment) => h('label', {
                      key: attachment.key, title: attachment.name,
                      className: cx('dsh-share-attachment-chip', excludedAttachments[attachment.key] !== true && 'is-selected'),
                    },
                      h('input', {
                        type: 'checkbox', className: 'dsh-share-check',
                        checked: excludedAttachments[attachment.key] !== true, disabled: submitting,
                        onChange: (event) => {
                          const checked = event.target.checked;
                          setExcludedAttachments((current) => ({ ...current, [attachment.key]: !checked }));
                        },
                      }),
                      h('span', { className: 'dsh-share-attachment-kind' }, fileKindLabel(t, attachment.kind)),
                      h('span', { className: 'dsh-share-attachment-name' }, attachment.name),
                      h('span', { className: 'dsh-share-attachment-size' }, formatBytes(attachment.bytes))
                    ))
                  )
              ),
              h('div', { className: 'dsh-share-subsection' },
                h('div', { className: 'dsh-share-subhead' },
                  h('span', null, t('dialog.workspaceFiles')),
                  relatedWorkspaceFiles.length > 0
                    ? h('span', {
                      className: 'dsh-share-count-pill',
                      title: t('dialog.workspaceCount', { selected: chosenWorkspaceFiles.length, total: relatedWorkspaceFiles.length }),
                    }, t('dialog.workspaceCount', { selected: chosenWorkspaceFiles.length, total: relatedWorkspaceFiles.length }))
                    : null
                ),
                relatedWorkspaceFiles.length === 0
                  ? h('p', { className: 'dsh-share-note' }, t('dialog.workspaceEmpty'))
                  : h(React.Fragment, null,
                    h('input', {
                      className: 'dsh-share-input dsh-share-search', type: 'search', value: workspaceQuery,
                      placeholder: t('dialog.workspaceSearch'), 'aria-label': t('dialog.workspaceSearch'), disabled: submitting,
                      onChange: (event) => { setWorkspaceQuery(event.target.value); },
                    }),
                    h('div', { className: 'dsh-share-scroll-list', role: 'group', 'aria-label': t('dialog.workspaceFiles') },
                      filteredWorkspaceFiles.length === 0
                        ? h('p', { className: 'dsh-share-note', style: { padding: '8px' } }, t('dialog.noWorkspaceMatches'))
                        : filteredWorkspaceFiles.map((file) => h('label', {
                          key: file.path, className: cx('dsh-share-file-row', excludedWorkspaceFiles[file.path] !== true && 'is-selected'),
                        },
                          h('input', {
                            type: 'checkbox', className: 'dsh-share-check', checked: excludedWorkspaceFiles[file.path] !== true, disabled: submitting,
                            onChange: (event) => {
                              const checked = event.target.checked;
                              setExcludedWorkspaceFiles((current) => ({ ...current, [file.path]: !checked }));
                            },
                          }),
                          h('span', { className: 'dsh-share-file-info' },
                            h('span', { className: 'dsh-share-file-path', title: file.path }, file.path),
                            h('span', { className: 'dsh-share-file-meta' }, `${fileKindLabel(t, file.kind)} · ${formatBytes(file.bytes)}`)
                          )
                        ))
                    )
                  )
              )
            )
          ) : null,
          !imageMode ? h('div', { className: 'dsh-share-section' },
            h('label', { className: 'dsh-share-field-label', htmlFor: expiryFieldId }, expiryLabel),
            expirySelect(expiryFieldId, expiryChoice, setExpiryChoice, submitting),
            expiryChoice === 'custom'
              ? h('input', {
                type: 'datetime-local', className: 'dsh-share-input', value: customExpiry,
                min: localDateTimeValue(new Date(Date.now() + 60_000)), step: 60, disabled: submitting,
                'aria-label': expiryLabel,
                onChange: (event) => { setCustomExpiry(event.target.value); },
              })
              : null,
            mode === 'oss' ? h('p', { className: 'dsh-share-note' }, t('dialog.ossExpiryNotice')) : null
          ) : null,
          h('div', { className: 'dsh-share-form-summary', 'aria-live': 'polite' },
            h('p', { className: 'dsh-share-note' }, imageMode
              ? t('image.summary', { count: selectedCount })
              : t('dialog.includedSummary', {
                messages: selectedCount, files: selectedFileCount, size: formatBytes(selectedFileBytes),
              })),
            limitError !== null
              ? h('p', { className: 'dsh-share-inline-error', role: 'alert' }, errorText(t, limitError))
              : null
          )
        );
        footer = h(React.Fragment, null,
          submit.error ? h('p', { className: 'dsh-share-modal-error', role: 'alert' }, errorText(t, submit.error)) : null,
          h('div', { className: 'dsh-share-modal-footer-actions' },
            submitting
              ? h('button', { type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost', onClick: cancelSubmit }, t('common.cancel'))
              : h('button', { type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost', onClick: handleClose }, t('common.cancel')),
            h('button', {
              type: 'submit', form: formId, className: 'dsh-share-btn dsh-share-btn-primary',
              disabled: submitting || cloudflareNotReady || selectedCount === 0 || messages.length === 0 || limitError !== null,
            }, submitting ? (imageMode ? t('dialog.generatingImage') : t('dialog.creating')) : (imageMode ? t('dialog.createImage') : t('dialog.create')))
          )
        );
      }

      const closeDataFocus = !success && (load.status === 'loading' || load.status === 'error') ? { 'data-autofocus': '' } : {};
      const modal = h('div', { className: 'dsh-share-modal-root' },
        h('div', {
          className: 'dsh-share-modal-mask', 'aria-hidden': 'true',
          onClick: handleClose,
        }),
        h('div', {
          ref: dialogRef, className: 'dsh-share-modal', role: 'dialog', 'aria-modal': 'true',
          'aria-labelledby': headingId, tabIndex: -1,
        },
          h('div', { className: 'dsh-share-modal-header' },
            h('h2', { id: headingId, className: 'dsh-share-modal-title' },
              success ? (success.kind === 'image' ? t('dialog.imageSuccessTitle') : t('dialog.successTitle')) : t('dialog.title')),
            h('div', { className: 'dsh-share-modal-header-actions' },
              !success && load.status === 'ready' && !submitting
                ? h('button', {
                  type: 'button', className: 'dsh-share-icon-btn', 'aria-label': t('dialog.reload'), title: t('dialog.reload'),
                  onClick: () => { setReload((value) => value + 1); },
                }, h(Icon, { name: 'refresh', size: 15 }))
                : null,
              h('button', {
                type: 'button', className: 'dsh-share-icon-btn', 'aria-label': t('common.close'),
                onClick: handleClose, ...closeDataFocus,
              }, h(Icon, { name: 'close', size: 16 }))
            )
          ),
          h('div', { className: 'dsh-share-modal-body', 'aria-busy': submitting || load.status === 'loading' ? 'true' : undefined },
            submitting ? h('div', { className: 'dsh-share-progress', role: 'progressbar', 'aria-label': imageMode ? t('dialog.generatingImage') : t('dialog.creating') }, h('span')) : null,
            content
          ),
          h('div', { className: 'dsh-share-modal-footer' }, footer)
        )
      );
      return DocumentPortal ? h(DocumentPortal, { onKeyDown: handleKeyDown }, modal) : modal;
    }

    function ComposerShareDock(props) {
      const { sessionId, store, t, useDocumentPortal, openManager, useMobile } = props;
      const selection = useStoreState(store, (state) => state.selections[sessionId] || EMPTY);
      const dialogOpen = useStoreState(store, (state) => state.dialogSessionId === sessionId);
      const isMobile = typeof useMobile === 'function' ? useMobile() : false;
      const count = Object.keys(selection).length;
      return h(React.Fragment, null,
        count > 0
          ? h('div', { className: 'dsh-share-selection-bar', role: 'group', 'aria-label': t('bar.label') },
            h('span', { className: 'dsh-share-selection-count', 'aria-live': 'polite' }, t('bar.count', { count })),
            h('div', { className: 'dsh-share-selection-actions' },
              h('button', {
                type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm',
                onClick: () => { store.clear(sessionId); },
              }, t('bar.clear')),
              h('button', {
                type: 'button', className: 'dsh-share-btn dsh-share-btn-primary dsh-share-btn-sm',
                onClick: () => { store.openDialog(sessionId); },
              }, h(Icon, { name: 'share', size: 13 }), t('bar.share'))
            )
          )
          : null,
        dialogOpen
          ? h(ShareDialog, {
            sessionId, store, t, useDocumentPortal, isMobile,
            onClose: () => { store.closeDialog(); },
            openManager: () => { if (openManager) openManager(); },
          })
          : null
      );
    }

    function SharesPanelIcon(props) {
      return h(Icon, { name: 'share', size: props.size || 18 });
    }

    function HostingStatusView({ t, status }) {
      if (!status || !status.mode) return null;
      if (status.mode === 'cloudflare') {
        const ready = status.status === 'ready';
        const starting = status.status === 'starting';
        const badge = ready ? t('tunnel.connectedBadge') : starting ? t('tunnel.startingBadge') : t('tunnel.errorBadge');
        return h('div', { className: 'dsh-share-hosting-status', role: 'status' },
          h('div', { className: 'dsh-share-hosting-head' },
            h('span', { className: cx('dsh-share-badge', ready ? 'is-active' : 'is-expired') }, badge)
          ),
          h('p', { className: 'dsh-share-hosting-note' },
            ready ? t('settings.cloudflareReadyNote')
              : starting ? t('settings.cloudflareStartingNote')
                : t('settings.cloudflareErrorNote')),
          ready && status.baseUrl
            ? h('p', { className: 'dsh-share-hosting-url' }, t('settings.publicAddress', { url: status.baseUrl }))
            : null,
          !ready && typeof status.error === 'string' && status.error !== ''
            ? h('p', { className: 'dsh-share-tunnel-detail' }, status.error)
            : null
        );
      }
      return null;
    }

    function SharingSettingsPanel(props) {
      const { t, status, onSaved, cloudflareShareCount = 0 } = props;
      const [view, setView] = React.useState(null);
      const [selectedMode, setSelectedMode] = React.useState(null);
      const [form, setForm] = React.useState(null);
      const [loading, setLoading] = React.useState(true);
      const [loadError, setLoadError] = React.useState(null);
      const [reload, setReload] = React.useState(0);
      const [saving, setSaving] = React.useState(false);
      const [saveError, setSaveError] = React.useState(null);
      const [savedNotice, setSavedNotice] = React.useState(false);
      const [leaveConfirm, setLeaveConfirm] = React.useState(false);
      const noticeTimer = React.useRef(null);
      const saveButtonRef = React.useRef(null);
      const leaveConfirmRef = React.useRef(null);
      const restoreSaveFocus = React.useRef(false);
      const idPrefix = React.useId();

      React.useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setLoadError(null);
        api('/api/share.settings.get', {}).then((result) => {
          if (cancelled) return;
          setView(result.settings);
          setSelectedMode(result.settings.mode);
          setForm(settingsFormFrom(result.settings));
        }).catch((error) => {
          if (!cancelled) setLoadError(error);
        }).finally(() => {
          if (!cancelled) setLoading(false);
        });
        return () => { cancelled = true; };
      }, [reload]);

      React.useEffect(() => () => {
        if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
      }, []);

      React.useEffect(() => {
        if (!leaveConfirm) return;
        const button = leaveConfirmRef.current;
        if (button && typeof button.focus === 'function') button.focus();
      }, [leaveConfirm]);

      React.useEffect(() => {
        if (leaveConfirm || saving || !restoreSaveFocus.current) return;
        restoreSaveFocus.current = false;
        const button = saveButtonRef.current;
        if (button && typeof button.focus === 'function') button.focus();
      }, [leaveConfirm, saving]);

      const flashSaved = () => {
        setSavedNotice(true);
        if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
        noticeTimer.current = window.setTimeout(() => { setSavedNotice(false); noticeTimer.current = null; }, 3200);
      };

      const setField = (group, key, value) => {
        setSaveError(null);
        setForm((current) => current === null ? current : {
          ...current,
          [group]: { ...current[group], [key]: value },
        });
      };

      const doSave = () => {
        if (saving || selectedMode === null || form === null) return;
        const request = { mode: selectedMode };
        if (selectedMode === 'cloudflare') {
          const cloudflare = form.cloudflare;
          request.cloudflare = {
            accountId: cloudflare.accountId.trim(),
            hostname: cloudflare.hostname.trim(),
          };
          if (cloudflare.apiToken.trim() !== '') request.cloudflare.apiToken = cloudflare.apiToken.trim();
        } else if (selectedMode === 'oss') {
          const oss = form.oss;
          request.oss = {
            endpoint: oss.endpoint.trim(),
            region: oss.region.trim(),
            bucket: oss.bucket.trim(),
            prefix: oss.prefix.trim(),
            publicBaseUrl: oss.publicBaseUrl.trim(),
            forcePathStyle: Boolean(oss.forcePathStyle),
            accessKeyId: oss.accessKeyId.trim(),
          };
          if (oss.secretAccessKey.trim() !== '') request.oss.secretAccessKey = oss.secretAccessKey.trim();
        } else if (selectedMode === 'frp') {
          if (form.frp.apiKey.trim() !== '') request.frp = { apiKey: form.frp.apiKey.trim() };
        }
        setSaving(true);
        setSaveError(null);
        setSavedNotice(false);
        api('/api/share.settings.save', request).then((result) => {
          setView(result.settings);
          setSelectedMode(result.settings.mode);
          setForm(settingsFormFrom(result.settings));
          flashSaved();
          if (onSaved) onSaved(result);
        }).catch((error) => {
          setSaveError(error);
        }).finally(() => {
          setSaving(false);
        });
      };

      const save = (force = false) => {
        if (saving || selectedMode === null || form === null) return;
        if (!force && view.mode === 'cloudflare' && selectedMode !== 'cloudflare' && cloudflareShareCount > 0) {
          setLeaveConfirm(true);
          return;
        }
        setLeaveConfirm(false);
        doSave();
      };

      const field = (key, label, value, onChange, options = {}) => {
        const inputId = `${idPrefix}-${key}`;
        const type = options.type || 'text';
        const placeholder = options.placeholder || '';
        const help = options.help || '';
        const helpId = help ? `${inputId}-help` : undefined;
        return h('div', { key, className: 'dsh-share-setting-field' },
          h('label', { className: 'dsh-share-field-label', htmlFor: inputId }, label),
          h('input', {
            id: inputId, className: 'dsh-share-input', type, value,
            placeholder, disabled: saving, spellCheck: false, autoComplete: 'off',
            'aria-describedby': helpId,
            onChange: (event) => { onChange(event.target.value); },
          }),
          help ? h('p', { id: helpId, className: 'dsh-share-help' }, help) : null
        );
      };

      if (view === null) {
        if (loadError !== null) {
          return h('section', { className: 'dsh-share-settings', 'aria-label': t('settings.title') },
            h('h2', { className: 'dsh-share-settings-title' }, t('settings.title')),
            h('p', { className: 'dsh-share-settings-error', role: 'alert' }, t('settings.loadError')),
            h('p', { className: 'dsh-share-inline-error' }, errorText(t, loadError)),
            h('button', {
              type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary dsh-share-btn-sm',
              onClick: () => { setView(null); setLoadError(null); setLoading(true); setReload((value) => value + 1); },
            }, t('page.retry'))
          );
        }
        return h('section', { className: 'dsh-share-settings', 'aria-label': t('settings.title') },
          h('div', { className: 'dsh-share-settings-loading', 'aria-busy': loading ? 'true' : undefined },
            h('div', { className: 'dsh-share-progress', role: 'progressbar', 'aria-label': t('settings.loading') }, h('span')),
            h('p', { className: 'dsh-share-state-text' }, t('settings.loading'))
          )
        );
      }

      const activeMode = view.mode || null;
      const secrets = view.secrets || {};
      const secretPlaceholder = (saved) => saved ? t('settings.secretSaved') : t('settings.secretPlaceholder');
      const modeCards = SHARE_MODES.map((mode) => h('button', {
        key: mode, type: 'button',
        className: cx('dsh-share-mode-card', selectedMode === mode && 'is-selected'),
        'aria-pressed': selectedMode === mode ? 'true' : 'false', disabled: saving,
        onClick: () => { setSaveError(null); setLeaveConfirm(false); setSelectedMode(mode); },
      },
        h('span', { className: 'dsh-share-mode-name' }, modeText(t, mode)),
        h('span', { className: 'dsh-share-mode-desc' }, modeDescription(t, mode)),
        activeMode === mode
          ? h('span', { className: 'dsh-share-count-pill dsh-share-mode-active' }, t('settings.activeBadge'))
          : null
      ));

      let fields;
      if (selectedMode === null) {
        fields = null;
      } else if (selectedMode === 'image') {
        fields = h('p', { className: 'dsh-share-note' }, t('settings.imageNote'));
      } else if (selectedMode === 'cloudflare') {
        fields = h(React.Fragment, null,
          h('div', { className: 'dsh-share-settings-grid' },
            field('cf-account', t('settings.accountId'), form.cloudflare.accountId,
              (value) => setField('cloudflare', 'accountId', value),
              { placeholder: t('settings.accountIdPlaceholder') }),
            field('cf-hostname', t('settings.hostname'), form.cloudflare.hostname,
              (value) => setField('cloudflare', 'hostname', value),
              { placeholder: t('settings.hostnamePlaceholder'), help: t('settings.hostnameHelp') }),
            field('cf-token', t('settings.apiToken'), form.cloudflare.apiToken,
              (value) => setField('cloudflare', 'apiToken', value),
              {
                type: 'password',
                placeholder: secretPlaceholder(secrets.cloudflareApiToken),
                help: t('settings.cloudflareHelp'),
              })
          )
        );
      } else if (selectedMode === 'oss') {
        fields = h(React.Fragment, null,
          h('div', { className: 'dsh-share-settings-grid' },
            field('oss-endpoint', t('settings.ossEndpoint'), form.oss.endpoint,
              (value) => setField('oss', 'endpoint', value),
              { placeholder: t('settings.ossEndpointPlaceholder') }),
            field('oss-region', t('settings.ossRegion'), form.oss.region,
              (value) => setField('oss', 'region', value),
              { placeholder: t('settings.ossRegionPlaceholder') }),
            field('oss-bucket', t('settings.ossBucket'), form.oss.bucket,
              (value) => setField('oss', 'bucket', value),
              { placeholder: t('settings.ossBucketPlaceholder'), help: t('settings.ossBucketRequirements') }),
            field('oss-prefix', t('settings.ossPrefix'), form.oss.prefix,
              (value) => setField('oss', 'prefix', value),
              { placeholder: t('settings.ossPrefixPlaceholder') }),
            field('oss-public-base', t('settings.ossPublicBaseUrl'), form.oss.publicBaseUrl,
              (value) => setField('oss', 'publicBaseUrl', value),
              { placeholder: t('settings.ossPublicBaseUrlPlaceholder'), help: t('settings.ossPublicBaseHelp') }),
            field('oss-access-key', t('settings.ossAccessKeyId'), form.oss.accessKeyId,
              (value) => setField('oss', 'accessKeyId', value),
              { placeholder: t('settings.ossAccessKeyIdPlaceholder') }),
            field('oss-secret', t('settings.ossSecretAccessKey'), form.oss.secretAccessKey,
              (value) => setField('oss', 'secretAccessKey', value),
              {
                type: 'password',
                placeholder: secretPlaceholder(secrets.ossSecretAccessKey),
                help: t('settings.ossHelp'),
              })
          ),
          h('label', { className: 'dsh-share-check-row dsh-share-settings-check' },
            h('input', {
              type: 'checkbox', className: 'dsh-share-check', checked: Boolean(form.oss.forcePathStyle),
              disabled: saving, onChange: (event) => { setField('oss', 'forcePathStyle', event.target.checked); },
            }),
            h('span', null, t('settings.ossForcePathStyle'))
          ),
          h('p', { className: 'dsh-share-help' }, t('settings.ossPermissionsNote')),
          h('p', { className: 'dsh-share-help' }, t('settings.ossHttpsNote'))
        );
      } else {
        fields = h(React.Fragment, null,
          field('frp-key', t('settings.frpKey'), form.frp.apiKey,
            (value) => setField('frp', 'apiKey', value),
            {
              type: 'password',
              placeholder: secretPlaceholder(secrets.frpApiKey),
              help: t('settings.frpKeyHelp'),
            }),
          h('p', { className: 'dsh-share-note' }, t('settings.frpNote'), ' ',
            h('a', {
              href: 'https://share.fanquanr.com.cn/',
              target: '_blank',
              rel: 'noopener noreferrer',
            }, t('settings.frpBuy')))
        );
      }

      return h('section', { className: 'dsh-share-settings', 'aria-label': t('settings.title') },
        h('div', { className: 'dsh-share-settings-head' },
          h('div', null,
            h('h2', { className: 'dsh-share-settings-title' }, t('settings.title')),
            h('p', { className: 'dsh-share-settings-subtitle' }, t('settings.subtitle'))
          ),
          activeMode !== null
            ? h('span', { className: 'dsh-share-count-pill' }, t('settings.currentMode', { mode: modeText(t, activeMode) }))
            : null
        ),
        h('div', { className: 'dsh-share-mode-grid', role: 'group', 'aria-label': t('settings.title') }, modeCards),
        h('p', { className: 'dsh-share-mode-line' },
          selectedMode === null ? t('settings.selectMode') : t('settings.selectedMode', { mode: modeText(t, selectedMode) })),
        selectedMode === null ? null : h('div', { className: 'dsh-share-settings-form' }, fields),
        view.credentialsAvailable === false
          ? h('p', { className: 'dsh-share-warning' },
            h(Icon, { name: 'warning', size: 14 }),
            h('span', null, t('settings.credentialsUnavailable')))
          : null,
        saveError !== null
          ? h('div', { className: 'dsh-share-banner is-error', role: 'alert' },
            h('p', null, errorText(t, saveError)),
            saveError.message ? h('p', { className: 'dsh-share-settings-error-detail' }, saveError.message) : null)
          : null,
        leaveConfirm
          ? h('div', { className: 'dsh-share-confirm' },
            h('p', { className: 'dsh-share-confirm-text', role: 'alert' }, t('settings.leaveCloudflareBody', {
              mode: modeText(t, selectedMode), count: cloudflareShareCount,
            })),
            h('div', { className: 'dsh-share-editor-actions' },
              h('button', {
                type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm',
                onClick: () => { restoreSaveFocus.current = true; setLeaveConfirm(false); },
              }, t('common.cancel')),
              h('button', {
                ref: leaveConfirmRef,
                type: 'button', className: 'dsh-share-btn dsh-share-btn-danger dsh-share-btn-sm',
                onClick: () => { restoreSaveFocus.current = true; save(true); },
              }, t('settings.leaveCloudflareConfirm'))
            )
          )
          : h('div', { className: 'dsh-share-settings-actions' },
            savedNotice ? h('span', { className: 'dsh-share-settings-saved', role: 'status' }, t('settings.saved')) : null,
            h('button', {
              ref: saveButtonRef,
              type: 'button', className: 'dsh-share-btn dsh-share-btn-primary',
              disabled: saving || selectedMode === null, onClick: () => { save(); },
            }, saving ? t('settings.saving') : t('settings.save'))
          ),
        h(HostingStatusView, { t, status })
      );
    }

    function SharesPage(props) {
      const { store, t } = props;
      const dataVersion = useStoreState(store, (state) => state.dataVersion);
      const [listData, setListData] = React.useState(null);
      const [loadError, setLoadError] = React.useState(null);
      const [refreshing, setRefreshing] = React.useState(false);
      const [refreshToken, setRefreshToken] = React.useState(0);
      const [notice, setNotice] = React.useState(null);
      const [editingId, setEditingId] = React.useState(null);
      const [editChoice, setEditChoice] = React.useState('never');
      const [editCustom, setEditCustom] = React.useState('');
      const [editError, setEditError] = React.useState(null);
      const [savingEdit, setSavingEdit] = React.useState(false);
      const [confirmDeleteId, setConfirmDeleteId] = React.useState(null);
      const [deletingId, setDeletingId] = React.useState(null);
      const [imageConfirmId, setImageConfirmId] = React.useState(null);
      const [deletingImageId, setDeletingImageId] = React.useState(null);
      const [downloadingImageId, setDownloadingImageId] = React.useState(null);
      const [copyState, setCopyState] = React.useState({ id: null, status: 'idle' });
      const [clockTick, setClockTick] = React.useState(0);
      const copyTimer = React.useRef(null);
      const noticeTimer = React.useRef(null);
      const headingRef = React.useRef(null);
      const pendingFocus = React.useRef(null);
      const status = listData !== null ? listData.status : null;
      const pollMode = status !== null && status.mode === 'cloudflare'
        ? status.status === 'starting'
          ? 'fast'
          : status.status === 'ready'
            ? 'slow'
            : 'retry'
        : null;
      const cloudflareShareCount = listData === null
        ? 0
        : listData.shares.filter((share) => (share.mode === 'cloudflare' || share.mode === 'legacy') && share.expired !== true).length;

      React.useEffect(() => {
        const heading = headingRef.current;
        if (heading && typeof heading.focus === 'function') heading.focus({ preventScroll: true });
      }, []);

      React.useEffect(() => {
        let cancelled = false;
        setRefreshing(true);
        setLoadError(null);
        api('/api/share.list', {}).then((result) => {
          if (cancelled) return;
          setListData(result);
        }).catch((error) => {
          if (!cancelled) setLoadError(error);
        }).finally(() => {
          if (!cancelled) setRefreshing(false);
        });
        return () => { cancelled = true; };
      }, [refreshToken, dataVersion]);

      React.useEffect(() => () => {
        if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
        if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
      }, []);

      React.useEffect(() => {
        if (pollMode === null) return undefined;
        let cancelled = false;
        const refresh = () => {
          api('/api/share.list', {}).then((result) => {
            if (cancelled) return;
            setListData(result);
            setLoadError(null);
          }).catch((error) => {
            if (!cancelled) setLoadError(error);
          });
        };
        const interval = pollMode === 'fast' ? 2000 : pollMode === 'slow' ? 20000 : 5000;
        const timer = window.setInterval(refresh, interval);
        window.addEventListener('focus', refresh);
        const onVisibility = () => {
          if (document.visibilityState === 'visible') refresh();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
          cancelled = true;
          window.clearInterval(timer);
          window.removeEventListener('focus', refresh);
          document.removeEventListener('visibilitychange', onVisibility);
        };
      }, [pollMode]);

      React.useEffect(() => {
        if (editingId !== null) {
          const select = document.getElementById(`share-expiry-${editingId}`);
          if (select) {
            select.focus();
            return;
          }
        }
        if (confirmDeleteId !== null) {
          const button = document.getElementById(`share-delete-confirm-${confirmDeleteId}`);
          if (button) {
            button.focus();
            return;
          }
        }
        if (imageConfirmId !== null) {
          const button = document.getElementById(`share-image-delete-confirm-${imageConfirmId}`);
          if (button) {
            button.focus();
            return;
          }
        }
        const target = pendingFocus.current;
        if (target !== null) {
          pendingFocus.current = null;
          const element = document.getElementById(target);
          if (element) element.focus();
        }
      }, [editingId, confirmDeleteId, imageConfirmId]);

      React.useEffect(() => {
        if (listData === null) return;
        const now = Date.now();
        let nearest = Infinity;
        for (const share of listData.shares) {
          if (!share.expiresAt) continue;
          const at = Date.parse(share.expiresAt);
          if (Number.isFinite(at) && at > now && at < nearest) nearest = at;
        }
        if (!Number.isFinite(nearest)) return;
        const delay = Math.max(500, Math.min(nearest - now + 500, 2_147_483_647));
        const timer = window.setTimeout(() => { setClockTick((value) => value + 1); }, delay);
        return () => window.clearTimeout(timer);
      }, [listData, clockTick]);

      const showNotice = (tone, text) => {
        setNotice({ tone, text });
        if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
        noticeTimer.current = window.setTimeout(() => { setNotice(null); noticeTimer.current = null; }, 4500);
      };

      const refresh = () => {
        if (refreshing) return;
        pendingFocus.current = null;
        setEditingId(null);
        setConfirmDeleteId(null);
        setImageConfirmId(null);
        setEditError(null);
        setNotice(null);
        setRefreshToken((value) => value + 1);
      };

      const handleSettingsSaved = (result) => {
        if (result && result.status) {
          setListData((current) => current === null ? current : {
            ...current,
            mode: result.status.mode ?? current.mode,
            status: result.status,
          });
        }
        setRefreshToken((value) => value + 1);
      };

      const handleCopy = (share) => {
        const link = typeof share.url === 'string' ? share.url : '';
        if (link === '') return;
        copyText(link).then((ok) => {
          if (ok) {
            setCopyState({ id: share.id, status: 'copied' });
          } else {
            setCopyState({ id: null, status: 'idle' });
            showNotice('error', t('error.copy_failed'));
          }
          if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
          copyTimer.current = window.setTimeout(() => { setCopyState({ id: null, status: 'idle' }); copyTimer.current = null; }, 2200);
        });
      };

      const startEdit = (share) => {
        pendingFocus.current = null;
        setConfirmDeleteId(null);
        setImageConfirmId(null);
        setNotice(null);
        setEditError(null);
        setEditingId(share.id);
        if (share.expiresAt) {
          setEditChoice('custom');
          setEditCustom(localDateTimeValue(new Date(share.expiresAt)));
        } else {
          setEditChoice('never');
          setEditCustom('');
        }
      };

      const cancelEdit = () => {
        if (editingId !== null) pendingFocus.current = `share-edit-${editingId}`;
        setEditingId(null);
        setEditError(null);
      };

      const saveEdit = (share) => {
        let expiresAt;
        try {
          expiresAt = expiryForChoice(editChoice, editCustom);
        } catch {
          setEditError(t('error.invalid_expiry'));
          return;
        }
        setSavingEdit(true);
        setEditError(null);
        api('/api/share.update', { id: share.id, expiresAt }).then((result) => {
          setListData((current) => current ? {
            ...current,
            publicBaseUrl: typeof result.publicBaseUrl === 'string' ? result.publicBaseUrl : current.publicBaseUrl,
            shares: current.shares.map((candidate) => candidate.id === share.id ? result.share : candidate),
          } : current);
          pendingFocus.current = `share-edit-${share.id}`;
          setEditingId(null);
          showNotice('success', t('share.updated'));
        }).catch((error) => {
          setEditError(errorText(t, error));
          window.setTimeout(() => {
            const button = document.getElementById(`share-edit-save-${share.id}`);
            if (button) button.focus();
          }, 0);
        }).finally(() => {
          setSavingEdit(false);
        });
      };

      const startDelete = (share) => {
        pendingFocus.current = null;
        setEditingId(null);
        setImageConfirmId(null);
        setEditError(null);
        setNotice(null);
        setConfirmDeleteId(share.id);
      };

      const confirmDelete = (share) => {
        setDeletingId(share.id);
        api('/api/share.delete', { id: share.id }).then(() => {
          setListData((current) => current ? {
            ...current,
            shares: current.shares.filter((candidate) => candidate.id !== share.id),
          } : current);
          pendingFocus.current = 'share-page-heading';
          setConfirmDeleteId(null);
          showNotice('success', t('share.deleted'));
        }).catch((error) => {
          showNotice('error', errorText(t, error));
        }).finally(() => {
          setDeletingId(null);
        });
      };

      const startImageDelete = (image) => {
        pendingFocus.current = null;
        setEditingId(null);
        setConfirmDeleteId(null);
        setEditError(null);
        setNotice(null);
        setImageConfirmId(image.id);
      };

      const cancelImageDelete = (image) => {
        pendingFocus.current = `share-image-${image.id}`;
        setImageConfirmId(null);
      };

      const confirmImageDelete = (image) => {
        setDeletingImageId(image.id);
        api('/api/share.image.delete', { id: image.id }).then(() => {
          setListData((current) => current ? {
            ...current,
            images: current.images.filter((candidate) => candidate.id !== image.id),
          } : current);
          pendingFocus.current = 'share-page-heading';
          setImageConfirmId(null);
          showNotice('success', t('image.deleted'));
        }).catch((error) => {
          showNotice('error', errorText(t, error));
        }).finally(() => {
          setDeletingImageId(null);
        });
      };

      const downloadImage = (image) => {
        setDownloadingImageId(image.id);
        api('/api/share.image.read', { id: image.id }).then((result) => {
          const blob = base64ToBlob(result.dataBase64, 'image/png');
          const safeName = String(image.title || 'conversation-image')
            .replace(/[\\/:*?"<>|]+/g, ' ')
            .trim()
            .slice(0, 80) || 'conversation-image';
          triggerBlobDownload(blob, `${safeName}.png`);
        }).catch((error) => {
          showNotice('error', errorText(t, error));
        }).finally(() => {
          setDownloadingImageId(null);
        });
      };

      const expiryOptions = expiryOptionList(t);
      const minCustomExpiry = localDateTimeValue(new Date(Date.now() + 60_000));

      const header = h('header', { className: 'dsh-share-page-header' },
        h('div', null,
          h('h1', { ref: headingRef, id: 'share-page-heading', tabIndex: -1 }, t('page.title')),
          h('p', { className: 'dsh-share-page-subtitle' }, t('page.subtitle'))
        ),
        h('button', {
          id: 'share-refresh', type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary',
          onClick: refresh, 'aria-disabled': refreshing ? 'true' : undefined,
        }, h('span', { className: cx('dsh-share-icon-spin-wrap', refreshing && 'dsh-share-icon-spin') }, h(Icon, { name: 'refresh', size: 14 })), t('page.refresh'))
      );

      let body = null;
      if (listData === null) {
        if (loadError !== null) {
          body = h('div', { className: 'dsh-share-empty', role: 'alert' },
            h('span', { className: 'dsh-share-empty-icon' }, h(Icon, { name: 'warning', size: 22 })),
            h('h2', null, t('page.loadError')),
            h('p', null, errorText(t, loadError)),
            h('button', {
              type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary', onClick: refresh, disabled: refreshing,
            }, t('page.retry'))
          );
        } else {
          body = h('div', { className: 'dsh-share-page-loading', 'aria-busy': 'true' },
            h('div', { className: 'dsh-share-progress', role: 'progressbar', 'aria-label': t('page.loading') }, h('span')),
            h('p', { className: 'dsh-share-state-text' }, t('page.loading'))
          );
        }
      } else {
        const shares = listData.shares;
        const images = Array.isArray(listData.images) ? listData.images : [];
        const banners = [];
        if (loadError !== null) {
          banners.push(h('div', { key: 'load-error', className: 'dsh-share-banner is-error', role: 'alert' }, errorText(t, loadError)));
        }
        if (listData.mode !== 'cloudflare' && cloudflareShareCount > 0) {
          banners.push(h('div', {
            key: 'cloudflare-offline', className: 'dsh-share-banner is-warning', role: 'status',
          }, t('page.cloudflareLinksOffline', { count: cloudflareShareCount })));
        }
        if (notice) {
          banners.push(h('div', {
            key: 'notice', className: cx('dsh-share-banner', notice.tone === 'error' ? 'is-error' : 'is-success'),
            role: notice.tone === 'error' ? 'alert' : 'status',
          }, notice.text));
        }
        const cards = shares.map((share) => {
          const link = typeof share.url === 'string' ? share.url : '';
          const expired = typeof share.expiresAt === 'string' && Date.parse(share.expiresAt) <= Date.now();
          const isEditing = editingId === share.id;
          const isConfirming = confirmDeleteId === share.id;
          const isDeleting = deletingId === share.id;
          const copyStatus = copyState.id === share.id ? copyState.status : 'idle';
          const shownFiles = share.files.slice(0, 6);
          const moreFiles = share.files.length - shownFiles.length;
          return h('li', { key: share.id, className: 'dsh-share-card' },
            h('div', { className: 'dsh-share-card-title-row' },
              h('h2', { className: 'dsh-share-card-title' }, share.title),
              h('span', { className: 'dsh-share-badge is-soft' }, modeText(t, share.mode)),
              h('span', { className: cx('dsh-share-badge', expired ? 'is-expired' : 'is-active') }, expired ? t('share.expired') : t('share.active'))
            ),
            h('div', { className: 'dsh-share-card-meta' },
              share.sessionTitle ? h('span', null, t('share.source', { title: share.sessionTitle })) : null,
              h('span', null, t('share.created', { time: formatDateTime(share.createdAt) })),
              h('span', null, share.expiresAt ? t('share.expires', { time: formatDateTime(share.expiresAt) }) : t('share.neverExpires'))
            ),
            share.mode === 'oss' && share.expiresAt
              ? h('p', { className: 'dsh-share-note' }, t('share.ossExpiryNotice'))
              : null,
            share.snippet ? h('p', { className: 'dsh-share-card-snippet' }, share.snippet) : null,
            h('div', { className: 'dsh-share-card-counts' },
              h('span', null, t('share.messages', { count: share.messageCount })),
              h('span', null, t('share.files', { count: share.fileCount }))
            ),
            share.files.length > 0
              ? h('div', { className: 'dsh-share-file-chips' },
                shownFiles.map((file) => h('span', { key: file.id, className: 'dsh-share-file-chip', title: file.name },
                  h('span', { className: 'dsh-share-file-kind' }, fileKindLabel(t, file.kind)),
                  h('span', { className: 'dsh-share-file-chip-name' }, file.name)
                )),
                moreFiles > 0 ? h('span', { className: 'dsh-share-file-chip' },
                  h('span', { className: 'dsh-share-file-chip-name' }, t('share.moreFiles', { count: moreFiles }))
                ) : null
              )
              : null,
            link === ''
              ? h('p', { className: 'dsh-share-note' }, t('page.noPublicUrl'))
              : h('div', { className: 'dsh-share-card-link-row' },
                h('input', {
                  type: 'text', className: 'dsh-share-input dsh-share-card-link', readOnly: true, value: link,
                  'aria-label': t('share.linkLabel'), onFocus: (event) => { event.currentTarget.select(); },
                }),
                h('button', {
                  type: 'button', className: 'dsh-share-btn dsh-share-btn-secondary dsh-share-btn-sm',
                  onClick: () => { handleCopy(share); },
                }, h(Icon, { name: copyStatus === 'copied' ? 'selected' : 'copy', size: 13 }), copyStatus === 'copied' ? t('common.copied') : t('common.copy')),
                h('a', {
                  className: 'dsh-share-btn dsh-share-btn-secondary dsh-share-btn-sm',
                  href: link, target: '_blank', rel: 'noopener noreferrer',
                }, h(Icon, { name: 'link', size: 13 }), t('common.open'))
              ),
            isEditing
              ? h('div', { className: 'dsh-share-editor' },
                h('div', { className: 'dsh-share-editor-row' },
                  h('label', { className: 'dsh-share-field-label', htmlFor: `share-expiry-${share.id}` },
                    share.mode === 'oss' ? t('dialog.expiryLabelOss') : t('dialog.expiryLabel')),
                  h('select', {
                    id: `share-expiry-${share.id}`, className: 'dsh-share-select', value: editChoice, disabled: savingEdit,
                    onChange: (event) => { setEditChoice(event.target.value); },
                  }, expiryOptions.map(([value, label]) => h('option', { key: value, value }, label))),
                  editChoice === 'custom'
                    ? h('input', {
                      type: 'datetime-local', className: 'dsh-share-input', value: editCustom, min: minCustomExpiry, step: 60,
                      disabled: savingEdit, 'aria-label': share.mode === 'oss' ? t('dialog.expiryLabelOss') : t('dialog.expiryLabel'),
                      onChange: (event) => { setEditCustom(event.target.value); },
                    })
                    : null
                ),
                editError ? h('p', { className: 'dsh-share-inline-error', role: 'alert' }, editError) : null,
                h('div', { className: 'dsh-share-editor-actions' },
                  h('button', { type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm', onClick: cancelEdit, disabled: savingEdit }, t('common.cancel')),
                  h('button', {
                    id: `share-edit-save-${share.id}`, type: 'button', className: 'dsh-share-btn dsh-share-btn-primary dsh-share-btn-sm',
                    onClick: () => { saveEdit(share); }, disabled: savingEdit,
                  }, savingEdit ? t('common.saving') : t('common.save'))
                )
              )
              : isConfirming
                ? h('div', { className: 'dsh-share-confirm' },
                  h('p', { className: 'dsh-share-confirm-text' }, t('share.deleteConfirm')),
                  h('div', { className: 'dsh-share-editor-actions' },
                    h('button', {
                      type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm',
                      onClick: () => {
                        pendingFocus.current = `share-delete-${share.id}`;
                        setConfirmDeleteId(null);
                      }, disabled: isDeleting,
                    }, t('common.cancel')),
                    h('button', {
                      id: `share-delete-confirm-${share.id}`, type: 'button', className: 'dsh-share-btn dsh-share-btn-danger dsh-share-btn-sm',
                      onClick: () => { confirmDelete(share); }, disabled: isDeleting,
                    }, t('share.deleteLink'))
                  )
                )
                : h('div', { className: 'dsh-share-card-actions' },
                  h('button', {
                    id: `share-edit-${share.id}`, type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm',
                    onClick: () => { startEdit(share); },
                  }, h(Icon, { name: 'clock', size: 14 }), t('share.editExpiry')),
                  h('button', {
                    id: `share-delete-${share.id}`, type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm dsh-share-danger-text',
                    onClick: () => { startDelete(share); },
                  }, h(Icon, { name: 'trash', size: 14 }), t('share.delete'))
                )
          );
        });
        const imageCards = images.map((image) => {
          const isConfirming = imageConfirmId === image.id;
          const isDeleting = deletingImageId === image.id;
          const isDownloading = downloadingImageId === image.id;
          return h('li', { key: image.id, className: 'dsh-share-card' },
            h('div', { className: 'dsh-share-card-title-row' },
              h('h2', { className: 'dsh-share-card-title' }, image.title),
              h('span', { className: 'dsh-share-badge is-soft' }, t('image.badge'))
            ),
            image.sessionTitle
              ? h('div', { className: 'dsh-share-card-meta' },
                h('span', null, t('share.source', { title: image.sessionTitle })))
              : null,
            h('div', { className: 'dsh-share-card-meta' },
              h('span', null, t('image.created', { time: formatDateTime(image.createdAt) })),
              h('span', null, t('image.meta', {
                count: image.messageCount, width: image.width, height: image.height,
              })),
              h('span', null, formatBytes(image.bytes))
            ),
            isConfirming
              ? h('div', { className: 'dsh-share-confirm' },
                h('p', { className: 'dsh-share-confirm-text' }, t('image.deleteConfirm')),
                h('div', { className: 'dsh-share-editor-actions' },
                  h('button', {
                    type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm',
                    onClick: () => { cancelImageDelete(image); }, disabled: isDeleting,
                  }, t('common.cancel')),
                  h('button', {
                    id: `share-image-delete-confirm-${image.id}`, type: 'button',
                    className: 'dsh-share-btn dsh-share-btn-danger dsh-share-btn-sm',
                    onClick: () => { confirmImageDelete(image); }, disabled: isDeleting,
                  }, isDeleting ? t('common.saving') : t('image.deleteConfirmAction'))
                )
              )
              : h('div', { className: 'dsh-share-card-actions' },
                h('button', {
                  type: 'button', className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm',
                  onClick: () => { downloadImage(image); }, disabled: isDownloading || isDeleting,
                }, h(Icon, { name: 'file', size: 14 }), isDownloading ? t('image.preparing') : t('image.download')),
                h('button', {
                  id: `share-image-${image.id}`, type: 'button',
                  className: 'dsh-share-btn dsh-share-btn-ghost dsh-share-btn-sm dsh-share-danger-text',
                  onClick: () => { startImageDelete(image); },
                }, h(Icon, { name: 'trash', size: 14 }), t('image.delete'))
              )
          );
        });
        const listHead = (title) => h('div', { className: 'dsh-share-list-head' },
          h('h2', { className: 'dsh-share-list-title' }, title)
        );
        const imageSection = images.length > 0
          ? h('section', { className: 'dsh-share-list-section' },
            listHead(t('page.imagesTitle')),
            h('ul', { className: 'dsh-share-list' }, imageCards)
          )
          : null;
        const shareSection = shares.length > 0
          ? h('section', { className: 'dsh-share-list-section' },
            listHead(t('page.linksTitle')),
            h('ul', { className: 'dsh-share-list' }, cards)
          )
          : images.length === 0
            ? h('div', { className: 'dsh-share-empty' },
              h('span', { className: 'dsh-share-empty-icon' }, h(Icon, { name: 'share', size: 22 })),
              h('h2', null, t('page.emptyTitle')),
              h('p', null, t('page.emptyBody'))
            )
            : h('p', { className: 'dsh-share-note dsh-share-links-empty' }, t('page.linksEmpty'));
        body = h(React.Fragment, null, banners, imageSection, shareSection);
      }

      return h('div', { className: 'dsh-share-page' },
        h('div', { className: 'dsh-share-page-inner' },
          header,
          h(SharingSettingsPanel, { t, status, onSaved: handleSettingsSaved, cloudflareShareCount }),
          listData !== null && refreshing
            ? h('div', { className: 'dsh-share-progress', role: 'progressbar', 'aria-label': t('page.refreshing') }, h('span'))
            : null,
          body
        )
      );
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        const store = createUiStore();
        ctx.effect(() => ctx.locale.register(NS, LOCALE_DICTS), 'conversation-share: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.effect(() => {
          const style = document.createElement('style');
          style.setAttribute('data-dsh-plugin', '@local/conversation-share');
          style.textContent = STYLES;
          document.head.appendChild(style);
          return () => { style.remove(); };
        }, 'conversation-share: styles');

        ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
          name: 'conversation.chat.user-actions',
          id: 'conversation-share-select',
          order: 20,
          locale: NS,
          inject: () => ({ store }),
        }, MessageShareAction));
        ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
          name: 'conversation.chat.assistant-actions',
          id: 'conversation-share-select',
          order: 20,
          locale: NS,
          inject: () => ({ store }),
        }, MessageShareAction));
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'conversation-share',
          order: -6,
          locale: NS,
          inject: () => ({ store }),
        }, HeaderShareAction));
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'conversation-share-bar',
          order: 10,
          locale: NS,
          inject: () => ({ store, openManager: () => { ctx.layout.selectPanel(PANEL_ID); } }),
        }, ComposerShareDock));
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ store }),
        }, SharesPage));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          label: () => t('panel'),
          locale: NS,
        }, SharesPanelIcon));
      },
    };
  },
});
