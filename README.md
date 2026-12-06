# PDF Blitzkrieg Extractor

PDF Blitzkrieg v0.2.0 油猴脚本的公开安装分发仓库。本仓库只发布脚本与安装说明，不包含私有项目源码、APK、验收记录、构建缓存或任何令牌。

## 在 X 浏览器中安装或更新

1. 备份需要保留的数据，删除此前以“普通用户脚本”方式添加的旧版 PDF Blitzkrieg Extractor，或在脚本管理器中确认可以更新现有脚本。
2. 在 X 浏览器地址栏打开下面的完整脚本 URL：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@da8498f3c1dca07648495c11c2ca62c93896c093/Blitzkrieg-Extractor.user.js

   这是已逐字节核验的固定提交地址；`@main` CDN 可能因缓存继续返回旧版，不作为本次安装入口。
3. 当浏览器提示“发现油猴脚本”时选择安装或更新。
4. 进入“设置 → 用户脚本”，确认 PDF Blitzkrieg Extractor 已启用，且版本为 0.2.0。
5. 同时安装 PDF Blitzkrieg App v0.2.0（versionCode 8）。打开 App，再刷新目标网页并点击“生成 PDF”。APK 不在本公开仓库中分发。

**App 与脚本必须同时更新到 v0.2.0。** 当前 debug APK 的调试证书 SHA-256 为 `c0fcb58d59f1f0fef2364309fb2796857afed59e0c2a9a1aa65e7fe74675d5f3`，与 v0.1.6、v0.1.5 的 debug 签名均不同。安装前必须备份并卸载旧 debug 版，不能覆盖安装。

脚本兼容直接提供的 `GM_xmlhttpRequest`、`GM_getValue`、`GM_setValue` 词法绑定，也兼容现代 `GM.xmlHttpRequest`；没有 GM 网络 API 时会尝试标准 `fetch`，没有 GM 存储时使用会话内存，令牌不会写入页面可见的 `localStorage`。

## 三种布局模式

- **元素保真布局（默认）**：按浏览器 DOM 顺序保留独立文本、普通图片、图标、卡片背景、边框和相对坐标。文本由 Android 输出为真实 PDF 文本对象，可选择、搜索和复制；普通图片保持独立资源；可安全拆分的背景与边框由原生绘制。只有 SVG、canvas、复杂背景等不能安全拆分的局部内容才会按单个元素栅格化，不会默认把整页变成截图。
- **整页快照（兼容模式）**：仅在用户显式选择时启用旧视觉路径，页面主体是位图并带文本层，适合确实无法拆分的复杂页面，不应与默认元素保真模式混淆。
- **正文重排（文章模式）**：主动选择可读正文排版，不保留网页原版布局。

结构化路径失败时会显示明确警告并降级为正文重排，不会静默退回整页快照。隐藏文本不会进入结构化工单；跨页文本按行中心只归属一页，跨页图片保留完整源几何并由 Android 页面裁剪。复杂嵌入内容、字体、跨域资源、登录墙、无限列表和浏览器安全策略仍可能造成局部差异或连接失败。

## 连接、权限与安全边界

本地桥仅绑定并连接 `127.0.0.1`。App 不会根据 `sourceUrl` 重抓网页；DOM、CSS、字体、图片和会话状态由浏览器侧提供。桥令牌在 App 侧使用常量时间比较；请求正文上限 50 MiB，单图上限 5 MiB，不记录请求正文，零遥测。

`fetch` 回退仍受浏览器 CORS、HTTPS 混合内容和私有网络访问策略限制，不能保证所有 X 浏览器版本都可用。如果仍提示“请启用油猴脚本及 GM 请求权限”或无法连接本地桥，请确认脚本已启用、App 已打开且二者版本配套；该提示本身不再被当作宿主完全没有 GM API 的证明。

脚本包含 `@connect *`，用于读取当前网页引用的跨域图片，授权范围较宽。只安装你信任来源的脚本。

## 备用原始地址

https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/da8498f3c1dca07648495c11c2ca62c93896c093/Blitzkrieg-Extractor.user.js

部分网络可能无法直接访问 GitHub Raw，优先使用上面的固定提交 CDN 地址。

## 文件校验

- 版本：0.2.0
- 配套 App：v0.2.0／versionCode 8
- 文件大小：94,195 字节
- SHA-256：`b10d6cf9aaad1154699bf5049f5a6544b6cda853b4cce869c803357796cc8ec0`
- Git blob：`669ecbb4eec70d0ad9962bb76f1cc03797823dd4`
- 固定脚本提交：`da8498f3c1dca07648495c11c2ca62c93896c093`

以上大小和哈希已通过 GitHub 独立回读，以及固定提交 Raw 与 jsDelivr CDN 下载逐字节核验。后续 README 提交不会改变脚本固定提交及其内容寻址。

## 验证边界

v0.2.0 已通过 38 项脚本回归、真实桌面 Chromium 结构化元素验收，以及默认元素保真／显式整页快照／主动正文／警告降级工作流。结构化验收确认独立文本、普通图片、SVG 图标、canvas 与复杂背景局部回退、隐藏文本排除、DOM 顺序和跨页图片几何；工作流中的桥为 mock HTTP 桥，不是 Android 设备证明。

Android debug APK、Core 测试 APK 和 App 测试 APK 已完成真实干净构建。新增的真实 Android `PdfDocument` v2 instrumentation 仅完成编译，尚未在设备或模拟器执行；`structured-elements.pdf` 尚未生成。Robolectric `ShadowCanvas` 只验证 Canvas 操作历史，不等于真实像素光栅化或 PDF 阅读器选择验证。

真实 X 浏览器、真实 Tampermonkey、真实 Android v2 PDF 内容流、独立图片 XObject、文本提取和真实 PDF 阅读器选择验证均未执行。不得把上述本地 Chromium、JVM、构建或静态 APK 检查当作这些未执行项目的通过证明。
