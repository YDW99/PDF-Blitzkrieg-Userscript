# PDF Blitzkrieg Extractor

PDF Blitzkrieg v0.1.3 油猴脚本的公开安装分发仓库。

## 在 X 浏览器中安装或更新

1. 删除此前可能以“普通用户脚本”方式添加的旧版 PDF Blitzkrieg Extractor，或在脚本管理器中确认已更新到 0.1.3。
2. 在 X 浏览器地址栏打开下面的完整脚本 URL：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@main/Blitzkrieg-Extractor.user.js

3. 当浏览器提示“发现油猴脚本”时选择安装或更新。
4. 进入“设置 → 用户脚本”，确认 PDF Blitzkrieg Extractor 已启用，且版本为 0.1.3。
5. 同时安装 PDF Blitzkrieg App v0.1.3。打开 App，再刷新目标网页并执行生成。

**App 与脚本必须同时更新到 v0.1.3。** 本版修复了部分宿主直接提供 `GM_xmlhttpRequest`、`GM_getValue`、`GM_setValue` 全局词法绑定时无法识别的问题；没有 GM 网络 API 时会尝试标准 `fetch`，没有 GM 存储时使用页面会话内存。

`fetch` 回退仍受浏览器 CORS、HTTPS 混合内容和私有网络访问策略限制，不能保证所有 X 浏览器版本都可用。如果仍提示“请启用油猴脚本及 GM 请求权限”或无法连接本地桥，请确认脚本确实已启用、App 已打开并与之配套；该提示不再被单独视为宿主完全没有 GM API 的证明。

## 备用原始地址

https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/main/Blitzkrieg-Extractor.user.js

部分网络可能无法直接访问 GitHub Raw，优先使用上面的 CDN 地址。

## 文件校验

- 版本：0.1.3
- 文件大小：38,498 字节
- SHA-256：`0d978406c70fc4cf87d684ffc18def1fb3c952169ded0e92b6e9e06f705c08cb`
- Git blob：`a5feabe394b3821141acc303aa3b750f7c31ce13`

脚本包含 `@connect *`，用于获取跨域图片，授权范围较宽。只安装你信任来源的脚本。

## 验证边界

已通过脚本回归测试与桌面 Chromium 的无 GM `fetch` 回退流程测试；真实 X 浏览器及 Android 设备上的 Tampermonkey／Via／Firefox 宿主验证尚未执行。动态站点、登录墙、无限列表、图片权限和浏览器网络安全策略仍可能造成内容缺漏或连接失败。
