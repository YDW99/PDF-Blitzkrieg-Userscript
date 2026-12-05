# PDF Blitzkrieg Extractor

PDF Blitzkrieg v0.1.4 油猴脚本的公开安装分发仓库。本仓库只发布脚本与安装说明，不包含私有项目源码、APK、验收记录或任何令牌。

## 在 X 浏览器中安装或更新

1. 删除此前以“普通用户脚本”方式添加的旧版 PDF Blitzkrieg Extractor，或在脚本管理器中确认可以更新现有脚本。
2. 在 X 浏览器地址栏打开下面的完整脚本 URL：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@69b9fe0532e2d7b1b27191d39670082d4b8a4b6f/Blitzkrieg-Extractor.user.js

   这是已逐字节核验的固定提交地址；`@main` CDN 可能因缓存继续返回旧版，不作为本次安装入口。
3. 当浏览器提示“发现油猴脚本”时选择安装或更新。
4. 进入“设置 → 用户脚本”，确认 PDF Blitzkrieg Extractor 已启用，且版本为 0.1.4。
5. 同时安装 PDF Blitzkrieg App v0.1.4。打开 App，再刷新目标网页并点击“生成 PDF”。

**App 与脚本必须同时更新到 v0.1.4。** 脚本兼容直接提供的 `GM_xmlhttpRequest`、`GM_getValue`、`GM_setValue` 词法绑定；没有 GM 网络 API 时会尝试标准 `fetch`，没有 GM 存储时使用会话内存，令牌不会写入页面可见的 `localStorage`。

## 两种布局模式

- 默认“使用原版网页布局（默认）”：保留浏览器已排版的栏目、卡片、图片、文字样式和相对位置，按 A4 内容区比例切片生成 PDF。
- “使用正文重排（文章模式）”：主动选择可读正文排版，不保留网页原版布局。
- 如果视觉路径失败并降级为正文重排，成功状态会明确显示警告；该 PDF 不能视为原版布局。

## 连接与权限边界

`fetch` 回退仍受浏览器 CORS、HTTPS 混合内容和私有网络访问策略限制，不能保证所有 X 浏览器版本都可用。如果仍提示“请启用油猴脚本及 GM 请求权限”或无法连接本地桥，请确认脚本已启用、App 已打开且二者版本配套；该提示本身不再被当作宿主完全没有 GM API 的证明。

脚本包含 `@connect *`，用于读取当前网页引用的跨域图片，授权范围较宽。只安装你信任来源的脚本。

## 备用原始地址

https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/69b9fe0532e2d7b1b27191d39670082d4b8a4b6f/Blitzkrieg-Extractor.user.js

部分网络可能无法直接访问 GitHub Raw，优先使用上面的固定提交 CDN 地址。

## 文件校验

- 版本：0.1.4
- 文件大小：60,053 字节
- SHA-256：`319c5634889861e6a4b9ec5ddb03df154c9d7654557057989fd07a31c02259b2`
- Git blob：`f10df4dbe778e670f36fe994e439528738b8bcc8`
- 固定提交：`69b9fe0532e2d7b1b27191d39670082d4b8a4b6f`

## 验证边界

v0.1.4 已通过 24 项脚本回归、桌面 Chromium 本地门户视觉切片和默认视觉／主动正文／警告降级工作流。工作流中的桥为 mock，不是 Android 设备证明；真实搜狐、真实 X 浏览器及 Android 设备上的 Tampermonkey／Via／Firefox 宿主验证尚未执行。复杂嵌入内容、字体、跨域资源、登录墙、无限列表和浏览器安全策略仍可能造成局部差异或连接失败。
