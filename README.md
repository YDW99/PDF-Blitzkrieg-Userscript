# PDF Blitzkrieg Extractor

PDF Blitzkrieg v0.1.2 油猴脚本的公开安装分发仓库。

## 在 X 浏览器中安装

1. 删除此前可能以“普通用户脚本”方式添加的旧版 PDF Blitzkrieg Extractor。
2. 在 X 浏览器地址栏打开下面的完整脚本 URL：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@main/Blitzkrieg-Extractor.user.js

3. 当浏览器提示“发现油猴脚本”时选择安装。
4. 进入“设置 → 用户脚本”，确认 PDF Blitzkrieg Extractor 已启用。
5. 打开 PDF Blitzkrieg App，再刷新目标网页并执行生成。

如果安装后仍提示“请启用油猴脚本及 GM 请求权限”，说明当前宿主没有向脚本提供 `GM_xmlhttpRequest` 或 `GM.xmlHttpRequest`，不是本地桥端口或 App 未打开导致的。

## 备用原始地址

https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/main/Blitzkrieg-Extractor.user.js

部分网络可能无法直接访问 GitHub Raw，优先使用上面的 CDN 地址。

## 文件校验

- 版本：0.1.2
- 文件大小：36,805 字节
- SHA-256：`54135c37f499d91c4e91ff0a45a55b9444974f67ba6af54f2c3bcf78f41bad44`
- CDN 匿名回读：HTTP 200，`Content-Type: application/javascript`，与本地交付版逐字节一致。

脚本包含 `@connect *`，用于获取跨域图片，授权范围较宽。只安装你信任来源的脚本。
