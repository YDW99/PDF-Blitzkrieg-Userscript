# PDF Blitzkrieg Extractor

PDF Blitzkrieg Extractor（内部灰度 **预发布候选**）油猴脚本的公开安装分发仓库。当前推荐的固定脚本提交为 **`695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62`**（对应主仓 GitHub 预发布 **`v0.4.0-rc.5`**，包含携程首页横向截断修复及真实版本号 `0.4.0-rc.5` 同步）。本仓只发布油猴脚本和安装说明，不含主仓库源码、APK、验收记录、构建缓存或任何令牌。

> **版本字段说明（`v0.4.0-rc.5` 起已同步真实版本号）**：本版起四处版本字段同步一致：**脚本 `@version` 为 `0.4.0-rc.5`**（`package.json` 与 `SCRIPT_VERSION` 同步），配套 debug APK 的 **`versionName` 也是 `0.4.0-rc.5`（`versionCode=45`）**。安装后在安卓「应用信息」、App 页脚和油猴脚本管理器里都会直接看到 **`0.4.0-rc.5`**（不再像 `rc.1`–`rc.4` 那样显示 `0.4.0-rc.1`）。Contract 整数契约版本仍是 **v4**。

> ## ⚠️ 准出与兼容性硬提示（必读）
> - **当前准出结论：证据不足，暂不能准出/关单。** 本脚本仅作内部灰度与证据收集预发布使用，不是已准出的正式版。
> - **必须同时升级 App 和油猴脚本到 `v0.4.0-rc.5`**：桥 `EXPECTED_SCRIPT_VERSION` 已改为 `0.4.0-rc.5`，会拒收旧的 `@version 0.4.0-rc.1` 脚本；旧 `rc.1`–`rc.4` App（期望 `0.4.0-rc.1`）也会拒收本 `0.4.0-rc.5` 脚本。App 与脚本之间版本字段必须一致。
> - **Contract 仅 v4（`supportedVersions=[4]`）**：App 收到整数 v1/v2/v3 返回 HTTP 415；旧版 App（如 v0.3.34）无法接收本脚本契约。
> - 未执行项（`NOT_RUN`）：G1（v0.3.34 目标真机 PDF 基线）、G5（跨阅读器真机矩阵）、Android 真机 `instrumentation`、真实 EME DRM 与手机端真实阅读器验收均未在真机上执行，本地基准为重建样本（**非原始证据包重跑**）。详见主仓预发布说明：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.5 。

## 在 X 浏览器中安装（当前推荐：`v0.4.0-rc.5` 组合）

**请同时更新 App APK 和本页固定提交脚本**（脚本与 APK 内嵌 `res/raw` 逐字节一致，均为干净构建 `400-v040` 产物）。

1. **签名证书与覆盖安装**：本次 `v0.4.0-rc.5` 预发布 debug APK 的签名证书 SHA-256 为 `ad0db4b0ff4418e86a53208297d499529cada5c61aa70656338f8f7d0173c18f`，**与 `v0.4.0-rc.3`、`v0.4.0-rc.4` 的证书完全相同，且 `versionCode=45 > 44`**——**从 `rc.3` 或 `rc.4` 升级可直接覆盖安装（无需卸载）**；但从 `v0.4.0-rc.2`（证书 `f695d0ba…`）、`v0.4.0-rc.1`（`b75d14c0…`）或 v0.3.34（`f4454d9c…`）等不同证书 debug 包升级**必须先卸载旧包**（卸载会清除 App 内保存的桥令牌与设置，请先备份）。
2. 从主仓预发布页下载 debug APK（本分发仓不分发 APK）并安装：
   - Release：`https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.5`
   - 资产名：`PDF-Blitzkrieg-v0.4.0-rc.5-debug.apk`（大小 `20,571,486` 字节，SHA-256 `3ff3a6f49c79583bfde4a2041a729405a0253e5fb4e9c8ff78058a291afd959e`，附同名 `.sha256` 文件）。
   - 包内 `versionName` 为 **`0.4.0-rc.5`**（`versionCode=45`）。
3. 在 X 浏览器中确认已启用油猴脚本扩展；如果此前添加过旧版 PDF Blitzkrieg Extractor，请移除旧版或在脚本管理器中替换为下面的固定版本。
4. 在 X 浏览器地址栏打开下面的 **jsDelivr 固定提交安装地址（优先）**：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62/Blitzkrieg-Extractor.user.js

5. 选择安装或更新；随后在脚本管理器里确认 **PDF Blitzkrieg Extractor** 已启用，版本号应直接显示为 **`@version 0.4.0-rc.5`**（可与下方 SHA-256 核对）。
6. 如果 jsDelivr 不可用，改用 **GitHub Raw 固定提交备用地址**：

   https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62/Blitzkrieg-Extractor.user.js

   两个地址都固定到同一个脚本提交 `695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62`（`scriptCommit`），不使用 `@main` 浮动地址。
7. 打开 PDF Blitzkrieg App，手动点「启动本地桥」。如果之前 App 存过旧 token，可继续使用原 token（同证书覆盖安装不丢配置），或在油猴菜单「设置本地桥令牌」重新粘贴 App 内令牌。
8. **模式与携程导出提示**：
   - 手机纯油猴没有系统截图权限，日常请用**语义模式**；风险页模式问卷现在带**「下次不再弹出」复选框**（菜单「模式问卷：开关“下次不再弹出”」可恢复）。
   - 本版修复了桌面版携程首页右侧列被横向裁断的问题（画布宽度从错误的 1070 恢复为完整约 1193）。桌面宽网页在 A4 纵向缩放时字号偏小，若觉得字小可在油猴菜单「打印选项」将方向设为**横向**。

### 历史预发布快照（`v0.4.0-rc.1`–`v0.4.0-rc.4` 全部原样保留未改动）

以下旧 Release 与旧 `scriptCommit` 提交仍然存在、未被覆盖或重写（仅本仓 `main` 最新 README 改为推荐 `v0.4.0-rc.5`）：

- **`v0.4.0-rc.4` 预发布快照（表单外观与 ④⑤ 修复）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.4 （APK 20,571,406 B，SHA-256 `5a555b7c2b1bf5110022ba9da8ea897a5513b18b87b903b17a40779a7e3c6bab`，证书 `ad0db4b0ff4418e86a53208297d499529cada5c61aa70656338f8f7d0173c18f`；包内 `versionName` 显示 `0.4.0-rc.1`）
  - 该轮 `scriptCommit`：`7d5bd62f91cf083818301ad9a5f3c128795d403c`（README 提交 `dd963c2bc6b9d2cf41095283a4d061a7467cf39e`）
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@7d5bd62f91cf083818301ad9a5f3c128795d403c/Blitzkrieg-Extractor.user.js`
    - `https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/7d5bd62f91cf083818301ad9a5f3c128795d403c/Blitzkrieg-Extractor.user.js`
  - 脚本 501,973 字节，SHA-256 `e6369e822e09e6ccfaf5808d5b99ed25b230a4fc601c3a4c91f7a5d9f3b08d04`。
- **`v0.4.0-rc.3` 预发布快照（PR #7 第八轮审查修复）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.3 （APK 20,562,642 B，SHA-256 `f9dff3261e8e23f6259e318c7008b5ceaa5136b2a79b28640c996b670a3331cf`，证书 `ad0db4b0ff4418e86a53208297d499529cada5c61aa70656338f8f7d0173c18f`）
  - 该轮 `scriptCommit`：`26857cb49683f5fa5e463a42a46e85a7119f3840`
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@26857cb49683f5fa5e463a42a46e85a7119f3840/Blitzkrieg-Extractor.user.js`
  - 脚本 489,564 字节，SHA-256 `00bf62a2e5276290bfb43c10a035b59db9084efd13d2f8692ac92491c3f09325`。
- **`v0.4.0-rc.2` 预发布快照（PR #7 早期审查修复）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.2 （APK 20,548,014 B，SHA-256 `27a8fadacb06ea0b3e8d925b778764b70da3cd7108595c6b5b40822a605a6755`，证书 `f695d0baebb85fdafdc31d54d171539775ef8bfdc7a0022130f4dc513d5d9372`）
  - 该轮 `scriptCommit`：`999df0a485b657fb9648845c627c6236718c2087`
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@999df0a485b657fb9648845c627c6236718c2087/Blitzkrieg-Extractor.user.js`
  - 脚本 439,195 字节，SHA-256 `99b7e19917b84bfc64c0fab49941bb9b8923da73ad68a2f52eb8b14817b69063`。
- **`v0.4.0-rc.1` 首轮发布快照（不含 PR #7 审查修复）**：
  - 首轮 Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.1 （APK 20,540,078 B，SHA-256 `0d417159ae56de0df03651a15f92148380a321ffdf21853355619514d11387ee`，证书 `b75d14c0a8e774f032f3449f5ccf9c588eb2224ac58ce1f98a6b2e65e00921d7`）
  - 首轮 `scriptCommit`：`64a5a67dfe4d3b0694df6940833560c70a0ef2d2`
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@64a5a67dfe4d3b0694df6940833560c70a0ef2d2/Blitzkrieg-Extractor.user.js`
  - 脚本 417,077 字节，SHA-256 `d0167b91aee9e911a4048e001525ba0c907396175941af0bbee4e910dc2ba10d`。

## 当前脚本模式与行为要点（Contract v4）

- **Contract 仅 v4（Q6）**：契约版本固定为整数 `4`；本地桥 `/v1/health` 返回 `contractVersions:[4]`。App `versionName`/`versionCode` 与脚本 `@version`/`scriptVersion` 在 `v0.4.0-rc.5` 同步为 `0.4.0-rc.5`（桥 `EXPECTED_SCRIPT_VERSION="0.4.0-rc.5"` 强制校验 `meta.scriptVersion` 一致）。
- **模式选择与「下次不再弹出」（`rc.5` 含）**：默认**语义模式（`structured` / `U_sem`）**，另有**视觉完备模式（`visual-complete`）**与**正文重排（`article`）**。风险页默认弹 DOM 选择框（单选模式 + 内嵌语义限制说明 + 「下次不再弹出」复选框）；勾选后持久化 `modePromptOptOut=true`，后续不弹问卷与 alert（`choiceSource="saved-preference"`、`promptShown=false` 如实记录），语义限制用非模态横幅展示；菜单「模式问卷：开关“下次不再弹出”」可恢复。语义失败默认 fail-closed 不自动降级 article；视觉完备在纯油猴没有受信任栅格面时报 `TRUSTED_SURFACE_UNAVAILABLE`，不拿 SVG 冒充 `U_ref`。
- **弹性超页与分页（含 ④ 优化）**：分层有界宽度 DP 规划（普通弹性 `+40%`、完成大卡片底边 `+45%`、硬顶 `1.45×`），目标最低填充率 0.78、拒绝填充率 <45% 的内部碎页，末页弹性合并，原生 `minOf` 整片均匀缩放不变形不裁底。文本行硬保护，段落防孤行软保护。内部页面滚动壳展开时钉宽包含横向 `scrollWidth` 且 `capturePageWidth` 同时识别已钉壳，修复桌面携程等定宽内容右侧截断。
- **表单与 ⑤ 修复**：AcroForm 写出 `NeedAppearances=false`、去 `/MK`、widget 边框宽 0；初始 `text`/`dropdown` 用内嵌 OTF 以 3 倍分辨率绘制到透明底位图（SMask 保留 alpha）写入 `/AP`（原字号、原色、原对齐，保留 DOM 原边框/底色），后续手动编辑由阅读器重绘。表单控件矩形原子软保护不被切片切穿，字段按垂直中心归属切片，新增可选 `fontSize`/`color`/`align` 契约字段；祖先 `overflow` 全裁不导出（`#160`）、部分可见只导出交集。
- **包络、预算与失败边界**：默认 `document` 包络（`hCap=20000px`/`pCap=200` 截断如实记 `CONTENT_TRUNCATED`、动画冻结、fixed/sticky 转流内并 `finally` 恢复、截图期间隐藏自身按钮）；`viewport-sequence` 仅视觉完备真实逐视口执行；`article` `expand-all` 真实展开并恢复；默认 `visible` 可见态。单图 ≤5 MiB 超限重编码/记 `BUDGET_IMAGE_BYTES`；滚动卡死报 `TRUSTED_FRAME_STALLED`。密码值不导出，不支持静态表达的媒体记 `OPAQUE_REGION`。
- **色彩（Q7）**：默认 sRGB，广色域记 `WIDE_GAMUT_L2`（M9 L2 账本）。
- 复杂 BiDi、closed shadow、跨域 iframe 内文、Canvas/WebGL 内文字与跨阅读器渲染差异仍属固有边界，均有包络字段与 `losses[]` 或显式拒绝。

### 打印选项

在油猴菜单“打印选项（纸张／方向／边距／页范围）”中可设置：纸张（A4 默认 / Letter）、方向（纵向默认 / 横向——桌面宽网页推荐横向以放大字号）、边距（默认四边 48 pt / 无 / 自定义 `top,right,bottom,left` 各 0–144 pt）、最终物理页范围（默认 `all`，或如 `1-3,5`）。

## 许可证与贡献

- 本脚本源码与发布产物以 **Mozilla Public License 2.0（MPL-2.0）** 发布，完整文本见仓库根目录 [`LICENSE`](LICENSE)。
- 主仓库（源码、文档、验收与合规文件）：https://github.com/YDW99/PDF-Blitzkrieg 。文档采用 **CC-BY-4.0**，依赖清单见主仓库 `NOTICE`。
- 漏洞与隐私问题请私下联系维护者，不要在公开 issue 中附带个人数据或浏览数据。

## 连接、权限与隐私边界

- **本地桥默认关闭（W17）**：App 冷启动不会自动开桥，无 token 或非法 token 深链也不会自动启动桥（且该次前台会话内不会触发 `onCreate`/`onResume` 自动恢复此前被系统回收的桥）；需用户显式启动或配对确认。桥只绑定 `127.0.0.1`（47500–47510 端口），令牌由 App 用常量时间比较校验，脚本不把令牌写入 `localStorage`。
- **Origin 分级安全策略（v0.4.0 变更）**：本地桥不再对普通网页返回 `Access-Control-Allow-Origin: *`（普通网页 Origin 无 ACAO、预检 403；扩展 Origin 精确回显并有限允许 PNA，预检 `Allow-Headers` 与请求头白名单同源包含 `X-Blitzkrieg-Client`）。因此请使用油猴的 `GM_xmlhttpRequest` / `GM.xmlHttpRequest` 发送桥请求；无 GM 的页面内普通 `fetch` 回退在普通网页 Origin 下会被浏览器 CORS 阻止，这是有意的安全收敛而非故障。
- App **不会根据 `sourceUrl` 重新抓取网页**；错误响应为固定 code 与安全文案（不回显内部异常/路径），本地保留脱敏轮转审计（审计失败不影响任务完成与清理，UUID `jobId` 可关联）。请求正文上限 **50 MiB**，单张图片上限 **5 MiB**。
- 脚本声明 `@connect *`，用于读取当前网页引用的**跨域图片**，授权范围较宽。请只安装来自你信任来源的脚本。

## 文件校验（固定提交内容寻址）

- 脚本 `@version`：`0.4.0-rc.5`（`SCRIPT_VERSION` 同为 `0.4.0-rc.5`；对应主仓预发布 tag `v0.4.0-rc.5`，tag 提交 `6135e676e3fbc15defa7af7c74160976c84ad2f9`）
- 配套 App：`versionName` 为 `0.4.0-rc.5`（`versionCode=45`，`EXPECTED_SCRIPT_VERSION="0.4.0-rc.5"`，仅 Contract v4）
- 文件大小：`502,412` 字节
- SHA-256：`f8661497b578a3dfbb1456ac213df7afa1d63c8d73d8417acffc0ce22ec20179`
- Git blob：`3abf25a96f6286e1c7dfa3c1c50f158597afe95d`
- 固定脚本提交 `scriptCommit`：`695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62`

以上脚本值已通过 **GitHub 认证 REST API 在固定提交 `695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62` 回读**以及 **jsDelivr 与 GitHub Raw 固定提交地址实测下载**（HTTP 200、大小与 SHA-256 与上表逐字节一致）核验。本 README 由后续独立提交更新（该提交只改 `README.md`），**脚本文件本身仍固定在 `695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62` 未被后续提交改动**。

## 验证边界

- 本版脚本已通过 TypeScript 类型检查与 **354/354** 单元测试（0 fail、0 skip）；桌面 Chrome 160 CDP 重建集（凭证 `399-v040-run-benchmark-v2`，**非原始证据包重跑**）本地通过（9/9 样本、4/4 负面集、4/4 模式面，`version="0.4.0-rc.5"`，A7 `mad255=0.0`、`deltaGt8Ratio=0.0`）；JVM 单测 Core 134（skip 1 ADR-001）/ Bridge 43 / App 6 全过；STR **17 pass + 5 na + 0 fail**。
- 官方 `clean_build.py` 干净构建 `400-v040` `localOk=true`（113 输入双向一致；`rc.5` Release APK 与油猴脚本均为该次干净构建同字节产物，已从公开链接下载核对）；官方 `verify_release.py` **未改一行**，报告 `401-v040-release-verification-result.json` 为 **8/9 检查 PASS**（工具自测 48/48，含新 `versionCode=45`/`versionName=0.4.0-rc.5` badging 与 `@version` 一致校验；唯一 `protected_117` 报 `changed=0, missing=52`），`result="FAIL"`，`deviceInstrumentation="NOT_RUN"`。安装树门禁 `402` exit 0。
- **未执行 / 未验证（`NOT_RUN`）**：G1、G2（原始 17 线上样本重跑）、G5、Android 真机 `connectedDebugAndroidTest`、真实 EME DRM、真实 Android 油猴宿主端到端安装认证、真实 PDF 阅读器交互矩阵、与系统打印同条件性能对比均**未在真机执行**。**不声称性能超越系统打印。** 准出结论恒为：**证据不足，暂不能准出/关单**。
