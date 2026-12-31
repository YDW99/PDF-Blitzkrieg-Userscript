# PDF Blitzkrieg Extractor

PDF Blitzkrieg Extractor（内部灰度 **预发布候选**）油猴脚本的公开安装分发仓库。当前推荐的固定脚本提交为 **`eb29ab36065996fd8fadfafdc51e1979024ada40`**（对应主仓 GitHub 预发布 **`v0.4.0-rc.9`**，修复语义模式下嵌套 SPA 应用外壳裁切祖先导致只采集到 623px 窄条/右侧列缺失的问题，并包含透明模块防跨页、纯线性/多层线性渐变矢量色带、分页候选池保边、酒店推荐 3 卡忠实采集说明、SonarQube Cloud 实采修复（全矩形 clip-path / 关闭 details / 2px 细线），以及真实版本号 `0.4.0-rc.9` 同步）。本仓只发布油猴脚本和安装说明，不含主仓库源码、APK、验收记录、构建缓存或任何令牌。

> **版本字段说明（`v0.4.0-rc.9`）**：四处版本字段同步一致：**脚本 `@version` 为 `0.4.0-rc.9`**（`package.json` 与 `SCRIPT_VERSION` 同步），配套 debug APK 的 **`versionName` 也是 `0.4.0-rc.9`（`versionCode=49`）**。安装后在安卓「应用信息」、App 页脚和油猴脚本管理器里都会直接看到 **`0.4.0-rc.9`**。Contract 整数契约版本仍是 **v4**。

> ## ⚠️ 准出与兼容性硬提示（必读）
> - **当前准出结论：证据不足，暂不能准出/关单。** 本脚本仅作内部灰度与证据收集预发布使用，不是已准出的正式版。
> - **必须同时升级 App 和油猴脚本到 `v0.4.0-rc.9`**：桥 `EXPECTED_SCRIPT_VERSION` 已改为 `0.4.0-rc.9`，会拒收旧的 `0.4.0-rc.8`/`0.4.0-rc.7`/`0.4.0-rc.6`/`0.4.0-rc.5`/`0.4.0-rc.1` 脚本；旧 `rc.1`–`rc.8` App 也会拒收本 `0.4.0-rc.9` 脚本。App 与脚本之间版本字段必须一致。
> - **Contract 仅 v4（`supportedVersions=[4]`）**：App 收到整数 v1/v2/v3 返回 HTTP 415；旧版 App（如 v0.3.34）无法接收本脚本契约。
> - 未执行项（`NOT_RUN`）：G1（v0.3.34 目标真机 PDF 基线）、G2（原始 17 线上样本重跑）、G5（跨阅读器真机矩阵）、Android 真机 `instrumentation`、真实 EME DRM 与手机端真实阅读器验收均未在真机上执行，本地基准为重建样本（**非原始证据包重跑**）。详见主仓预发布说明：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.9 。

## 在 X 浏览器中安装（当前推荐：`v0.4.0-rc.9` 组合）

**请同时更新 App APK 和本页固定提交脚本**（脚本与 APK 内嵌 `res/raw` 逐字节一致，均为干净构建 `419-v040` 产物）。

1. **签名证书与覆盖安装（本版证书已变更）**：本次 `v0.4.0-rc.9` 预发布 debug APK 的签名证书 SHA-256 为 `86ad86e4fbd571a22c9834a39f8d62c114464a6a337798ddf6974aaa9227412b`，**与 `rc.1`–`rc.8` 任一旧包的证书均不同**——**从任何旧 debug 包升级都必须先卸载旧包再安装**（卸载会清除 App 内保存的桥令牌与设置，请先备份）。
2. 从主仓预发布页下载 debug APK（本分发仓不分发 APK）并安装：
   - Release：`https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.9`
   - 资产名：`PDF-Blitzkrieg-v0.4.0-rc.9-debug.apk`（大小 `20,577,598` 字节，SHA-256 `4497deef47daa7518bab74973b5f562bd1e60a94ee9b9be6b69c8e366e80922b`，附同名 `.sha256` 文件）。
   - 包内 `versionName` 为 **`0.4.0-rc.9`**（`versionCode=49`）。
3. 在 X 浏览器中确认已启用油猴脚本扩展；如果此前添加过旧版 PDF Blitzkrieg Extractor，请移除旧版或在脚本管理器中替换为下面的固定版本。
4. 在 X 浏览器地址栏打开下面的 **jsDelivr 固定提交安装地址（优先）**：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@eb29ab36065996fd8fadfafdc51e1979024ada40/Blitzkrieg-Extractor.user.js

5. 选择安装或更新；随后在脚本管理器里确认 **PDF Blitzkrieg Extractor** 已启用，版本号应直接显示为 **`@version 0.4.0-rc.9`**（可与下方 SHA-256 核对）。
6. 如果 jsDelivr 不可用，改用 **GitHub Raw 固定提交备用地址**：

   https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/eb29ab36065996fd8fadfafdc51e1979024ada40/Blitzkrieg-Extractor.user.js

   两个地址都固定到同一个脚本提交 `eb29ab36065996fd8fadfafdc51e1979024ada40`（`scriptCommit`），不使用 `@main` 浮动地址。
7. 打开 PDF Blitzkrieg App，手动点「启动本地桥」。旧包卸载后令牌会清除，请在油猴菜单「设置本地桥令牌」重新粘贴 App 内令牌。
8. **本版导出与分页提示**：
   - 手机纯油猴没有系统截图权限，日常请用**语义模式**；风险页模式问卷带**「下次不再弹出」复选框**（菜单「模式问卷：开关“下次不再弹出”」可恢复）。
   - 语义模式新增嵌套 SPA 应用外壳展开：页面滚动壳与大型 overflow 裁切祖先壳一并钉宽到完整 scroll extent，并复位横向/纵向滚动偏移，修复 SonarCloud Issues 等固定高度应用只采集到 623px 窄条、右侧元数据列缺失的问题。
   - 本版修复了「企业商旅」这类透明模块在标题与正文之间被跨页切开的问题，并保护独立图片不被拦腰切断；横幅类纯线性渐变背景改用矢量色带绘制（不再依赖局部位图回退）。
   - 「酒店推荐」当前只显示 3 张卡是因为源站轮播当前帧本身仅 3 张可见（第 4–6 张源站为 `visibility: hidden`），属忠实采集；如需更多卡片请在源站轮播切换后再导出。
   - 桌面宽网页（如携程 `sourceWidth=1193`）在 A4 纵向缩放时字号偏小，若觉得字小可在油猴菜单「打印选项」将方向设为**横向**。

### 历史预发布快照（`v0.4.0-rc.1`–`v0.4.0-rc.8` 全部原样保留未改动）

以下旧 Release 与旧 `scriptCommit` 提交仍然存在、未被覆盖或重写（仅本仓 `main` 最新 README 改为推荐 `v0.4.0-rc.9`）：

- **`v0.4.0-rc.8` 预发布快照（SonarQube Cloud 实采保真修复：全矩形 clip-path / 关闭 details / 2px 细线）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.8 （APK 20,577,198 B，SHA-256 `c6e1bfe16ef5ed301454574e86d8c10dd96d0e1d2c6804efbb5170371ee1598d`，证书 `9036804b427723d06c4958d74c36ac56da0b38e91adb25212fabe3e2c586ac3c`；包内 `versionName` 显示 `0.4.0-rc.8`，`versionCode=48`）
  - 该轮 `scriptCommit`：`169b8131fb07c66ba4e06183a2fd31c01af12d30`（README 提交 `be08330977f12f7cec167b5759ce07e8d8ffb90a`）
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@169b8131fb07c66ba4e06183a2fd31c01af12d30/Blitzkrieg-Extractor.user.js`
    - `https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/169b8131fb07c66ba4e06183a2fd31c01af12d30/Blitzkrieg-Extractor.user.js`
  - 脚本 529,616 字节，SHA-256 `006dfbcbd80f8b7e1daae4c24a3e96cccc577ba11970177f84a28405465c4311`。
- **`v0.4.0-rc.7` 预发布快照（多层纯线性渐变矢量色带 + 分页候选池保边）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.7 （APK 20,576,554 B，SHA-256 `a89be19785380d6c8601a66e0f1ec4cfe7413dbead2cc4ff207199179656bf03`，证书 `f50f4b917c59cc516e641cd3e6c9c495d7df2d0e65996bde8caac4f654967aa7`；包内 `versionName` 显示 `0.4.0-rc.7`，`versionCode=47`）
  - 该轮 `scriptCommit`：`eb4780bcc345766d8a98026f9f8903c5ca152eda`（README 提交 `5670014bfcc940bb7ac8219d1d327ef39b3cb5da`）
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@eb4780bcc345766d8a98026f9f8903c5ca152eda/Blitzkrieg-Extractor.user.js`
    - `https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/eb4780bcc345766d8a98026f9f8903c5ca152eda/Blitzkrieg-Extractor.user.js`
  - 脚本 527,038 字节，SHA-256 `f8b8ca6155f89fd23e09fbb34ec29fa2bac62d6494e48a4127bd61da4bc4c077`。
- **`v0.4.0-rc.6` 预发布快照（透明模块防跨页 + 纯线性渐变矢量色带 + 酒店推荐 3 卡说明）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.6 （APK 20,575,522 B，SHA-256 `8d176332290b92f0ff73b9e4d1a7f895617a0053348a51e2d4a1103d11e76c47`，证书 `327dd143ad3afab3a8fa52ebdc399afedffab40f68763dd9084781f9b7173c7a`；包内 `versionName` 显示 `0.4.0-rc.6`，`versionCode=46`）
  - 该轮 `scriptCommit`：`6b0b9c3fc83557dbcf9eda8131b3f10412d9c8ee`（README 提交 `3153eca53363a25f3a27e28c9e2ec6878281db2d`）
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@6b0b9c3fc83557dbcf9eda8131b3f10412d9c8ee/Blitzkrieg-Extractor.user.js`
    - `https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/6b0b9c3fc83557dbcf9eda8131b3f10412d9c8ee/Blitzkrieg-Extractor.user.js`
  - 脚本 522,429 字节，SHA-256 `a279bdc04ed1aef9bf972e610a79e66475ec288993ba6c03b891e541b8d129f7`。
- **`v0.4.0-rc.5` 预发布快照（携程横向截断修复 + 四处版本号同步）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.5 （APK 20,571,486 B，SHA-256 `3ff3a6f49c79583bfde4a2041a729405a0253e5fb4e9c8ff78058a291afd959e`，证书 `ad0db4b0ff4418e86a53208297d499529cada5c61aa70656338f8f7d0173c18f`；包内 `versionName` 显示 `0.4.0-rc.5`，`versionCode=45`）
  - 该轮 `scriptCommit`：`695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62`（README 提交 `76d1c1400d9b38b655fb37f355ad73be2e267124`）
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62/Blitzkrieg-Extractor.user.js`
    - `https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/695b0bd23ccd0da7b8534cc1f6bb4dbafda52b62/Blitzkrieg-Extractor.user.js`
  - 脚本 502,412 字节，SHA-256 `f8661497b578a3dfbb1456ac213df7afa1d63c8d73d8417acffc0ce22ec20179`。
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

- **Contract 仅 v4（Q6）**：契约版本固定为整数 `4`；本地桥 `/v1/health` 返回 `contractVersions:[4]`。App `versionName`/`versionCode` 与脚本 `@version`/`scriptVersion` 在 `v0.4.0-rc.9` 同步为 `0.4.0-rc.9`（桥 `EXPECTED_SCRIPT_VERSION="0.4.0-rc.9"` 强制校验 `meta.scriptVersion` 一致）。
- **模块防切、图片保护与渐变（`rc.6` 新增）**：透明模块（无填充/边框/阴影/圆角的标题+正文区块，如携程「企业商旅」）整体不跨页；独立 `img/video/canvas`（≥24px）受原子保护不被切片拦腰切开；纯 `linear-gradient(...)` 背景（单层及最多 8 层纯线性叠加，逐层 `background-clip`/边框内缩、纯色层单 rect、alpha 叠绘、CSS 底→顶顺序）改用 `getComputedStyle` stops 精确插值的矢量色带 rect 绘制，不再走 SVG 克隆位图 fallback（`url()`/radial/repeating/显式 background-size 仍保留位图回退）；分页候选池保留 keep-span 边界避免密集文本行底边挤出模块/卡片边界；动画遗留的全矩形 `clip-path`（`polygon` 四角 / `inset(0)`）按无裁剪处理（恢复深色按钮背景），关闭 `<details>` 内容不再导出（FAQ 答案不再重叠），2px 细线/汉堡图标保留。
- **模式选择与「下次不再弹出」（`rc.5` 含）**：默认**语义模式（`structured` / `U_sem`）**，另有**视觉完备模式（`visual-complete`）**与**正文重排（`article`）**。风险页默认弹 DOM 选择框（单选模式 + 内嵌语义限制说明 + 「下次不再弹出」复选框）；勾选后持久化 `modePromptOptOut=true`，后续不弹问卷与 alert（`choiceSource="saved-preference"`、`promptShown=false` 如实记录），语义限制用非模态横幅展示；菜单「模式问卷：开关“下次不再弹出”」可恢复。语义失败默认 fail-closed 不自动降级 article；视觉完备在纯油猴没有受信任栅格面时报 `TRUSTED_SURFACE_UNAVAILABLE`，不拿 SVG 冒充 `U_ref`。
- **弹性超页与分页（含 ④ 优化）**：分层有界宽度 DP 规划（普通弹性 `+40%`、完成大卡片底边 `+45%`、硬顶 `1.45×`），目标最低填充率 0.78、拒绝填充率 <45% 的内部碎页，末页弹性合并，原生 `minOf` 整片均匀缩放不变形不裁底。文本行硬保护，段落防孤行软保护。内部页面滚动壳展开时钉宽包含横向 `scrollWidth` 且 `capturePageWidth` 同时识别已钉壳，修复桌面携程等定宽内容右侧截断；rc.9 进一步将嵌套 SPA 页面滚动壳与大型 overflow 裁切祖先壳一并钉宽到完整宽度、复位 scrollLeft/scrollTop 并在采集后恢复，修复 SonarCloud Issues 等固定高度应用只采到 623px 窄条、右侧元数据列缺失的问题。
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

- 脚本 `@version`：`0.4.0-rc.9`（`SCRIPT_VERSION` 同为 `0.4.0-rc.9`；对应主仓预发布 tag `v0.4.0-rc.9`，tag 提交 `bd558866d2f62ddbee974fd2ea79a31007eb5be1`）
- 配套 App：`versionName` 为 `0.4.0-rc.9`（`versionCode=49`，`EXPECTED_SCRIPT_VERSION="0.4.0-rc.9"`，仅 Contract v4）
- 文件大小：`531,954` 字节
- SHA-256：`04bd86860c630c544c5e902e1048ae427f83162fd3e071a06751a98617ed1f73`
- Git blob：`1fc9a23ed4a96c19e21bc3094f3efa36dab30a39`
- 固定脚本提交 `scriptCommit`：`eb29ab36065996fd8fadfafdc51e1979024ada40`

以上脚本值已通过 **GitHub 认证 REST API 在固定提交 `eb29ab36065996fd8fadfafdc51e1979024ada40` 回读**以及 **jsDelivr 与 GitHub Raw 固定提交地址实测下载**（HTTP 200、大小与 SHA-256 与上表逐字节一致）核验。本 README 由后续独立提交更新（该提交只改 `README.md`），**脚本文件本身仍固定在 `eb29ab36065996fd8fadfafdc51e1979024ada40` 未被后续提交改动**。

## 验证边界

- 本版脚本已通过 TypeScript 类型检查与 **365/365** 单元测试（0 fail、0 skip，含新增嵌套 SPA 壳展开/偏移复位 jsdom 回归）；桌面 Chrome 160 CDP 重建集（凭证 `417-v040-run-benchmark-v2`，**非原始证据包重跑**）本地通过（9/9 样本、4/4 负面集、4/4 模式面，`version="0.4.0-rc.9"`，`A6 visualCoverageRatio=0.5657708628005658`，A7 `mad255=0.0`、`deltaGt8Ratio=0.0`）；JVM 单测 Core 134（skip 1 ADR-001）/ Bridge 43 / App 6 全过。真实 SonarCloud Issues 源站 623×900 复采验证：`sourceWidth=1280`、1 页高 1258，5 条 issue 标题与右侧 `es2015`/`L6696`/`5min effort`/`11 hours ago` 元数据全部进入契约。
- 官方 `clean_build.py` 干净构建 `419-v040` `localOk=true`（113 输入双向一致；`rc.9` Release APK 与油猴脚本均为该次干净构建同字节产物，已从公开链接下载核对）；官方 `verify_release.py` **未改一行**，报告 `420-v040-release-verification-result.json` 为 **8/9 检查 PASS**（工具自测 48/48，含 `versionCode=49`/`versionName=0.4.0-rc.9` badging 与 `@version` 一致校验；唯一 `protected_117` 报 `changed=0, missing=52`），`result="FAIL"`，`deviceInstrumentation="NOT_RUN"`。安装树门禁 `421` exit 0。
- **安全扫描如实披露**：因版本号同步导致 `package-lock.json` 哈希变化，按流程重扫 OSV：`cleanRuntime=true`、`runtimeFindingCount=0`；2026-12-31 OSV 新增 4 条 `ws@8.23.1` 公告（来自 `benchmark/package-lock.json` 的 puppeteer-core 开发依赖，scope `build-or-test`），使 `cleanExecutableScopes=false`、`executableFindingCount=4`，`security_audit.py` STR 22 条为 **15 pass + 5 na + 2 fail**（SD-10 / A06）；本轮未升级 benchmark 开发依赖（超出本定向保真修复范围）。
- **未执行 / 未验证（`NOT_RUN`）**：G1、G2（原始 17 线上样本重跑）、G5、Android 真机 `connectedDebugAndroidTest`、真实 EME DRM、真实 Android 油猴宿主端到端安装认证、真实 PDF 阅读器交互矩阵、与系统打印同条件性能对比均**未在真机执行**。**不声称性能超越系统打印。** 准出结论恒为：**证据不足，暂不能准出/关单**。
