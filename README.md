# PDF Blitzkrieg Extractor

PDF Blitzkrieg Extractor（内部灰度 **预发布候选**）油猴脚本的公开安装分发仓库。当前推荐的固定脚本提交为 **`26857cb49683f5fa5e463a42a46e85a7119f3840`**（包含主仓 PR #7 第八轮审查修复的构建，对应主仓 GitHub 预发布 **`v0.4.0-rc.3`**）。本仓只发布油猴脚本和安装说明，不含主仓库源码、APK、验收记录、构建缓存或任何令牌。

> **版本字段说明（重要）**：为保持本地桥 `EXPECTED_SCRIPT_VERSION` 与脚本 `@version` 常量严格一致，本审查修复构建的 **脚本 `@version` 仍为 `0.4.0-rc.1`**，配套 debug APK 的包内 `versionName` 也仍为 **`0.4.0-rc.1`（`versionCode=44`）**。它与 `v0.4.0-rc.2`、`v0.4.0-rc.1` 发布包通过 **SHA-256 / Git 提交 / 签名证书** 区分（见下文与主仓 `v0.4.0-rc.3` Release 页）。

> ## ⚠️ 准出与兼容性硬提示（必读）
> - **当前准出结论：证据不足，暂不能准出/关单。** 本脚本仅作内部灰度与证据收集预发布使用，不是已准出的正式版。
> - **本脚本只输出 Contract v4，必须搭配 App `>= 0.4.0-rc.1`（`versionCode >= 44`）**：App 侧 `SUPPORTED_VERSIONS=[4]`，收到整数 v1/v2/v3 返回 HTTP 415 提示升级；旧版 App（如 v0.3.34）无法接收本脚本契约，混用会失败或提示升级。脚本侧也只把 `contractVersions` 含 `4` 的本地桥视为健康。
> - 未执行项（`NOT_RUN`）：G1（v0.3.34 目标真机 PDF 基线）、G5（跨阅读器真机矩阵）、Android 真机 `instrumentation`、真实 EME DRM 与手机端真实阅读器验收均未在真机上执行（`NOT_RUN`），本地基准为按文字描述重建的样本（**非原始证据包重跑**）。详见主仓预发布说明：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.3 。

## 在 X 浏览器中安装（当前推荐：`v0.4.0-rc.3` 审查修复配套组合）

**请安装本页下方固定提交脚本，并搭配主仓预发布 `v0.4.0-rc.3` 的 debug APK**（脚本与 APK 内嵌 `res/raw` 逐字节一致，同一审查修复源码构建）。

1. 先备份 App 中需要保留的数据与设置。本次 `v0.4.0-rc.3` 预发布 debug APK 的签名证书 SHA-256 为 `bf634af8860f102b9ab9b5fe6c2ab0c89a8a5b44715f567e6b938ef55c3b9247`，与上一轮 `v0.4.0-rc.2` 预发布证书（`f695d0ba…`）、首轮 `v0.4.0-rc.1` 预发布证书（`b75d14c0…00921d7`）及 v0.3.34（`f4454d9c…`）等历史 debug 证书**均不同**：**已安装任何旧证书 debug 包的用户必须先卸载旧 debug App 再安装本包**（不能直接覆盖安装）。卸载会清除 App 本地保存的桥令牌与设置，请先确认备份完成。
2. 从主仓预发布页下载 debug APK（本分发仓不分发 APK）并安装：
   - Release：`https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.3`
   - 资产名：`PDF-Blitzkrieg-v0.4.0-rc.3-debug.apk`（大小 `20,562,642` 字节，SHA-256 `f9dff3261e8e23f6259e318c7008b5ceaa5136b2a79b28640c996b670a3331cf`，附同名 `.sha256` 文件）。
   - 包内 `versionName` 显示为 `0.4.0-rc.1`（`versionCode=44`）属预期（见上方版本字段说明）。
3. 在 X 浏览器中确认已启用油猴脚本扩展；如果此前以“普通用户脚本”方式添加过旧版 PDF Blitzkrieg Extractor，请先移除旧版或在脚本管理器中替换为下面的固定版本。
4. 在 X 浏览器地址栏打开下面的 **jsDelivr 固定提交安装地址（优先）**：

   https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@26857cb49683f5fa5e463a42a46e85a7119f3840/Blitzkrieg-Extractor.user.js

5. 当浏览器提示“发现油猴脚本”时选择安装或更新；随后进入脚本管理器，确认 **PDF Blitzkrieg Extractor** 已启用（`@version` 为 **`0.4.0-rc.1`**，可通过下方 SHA-256 核对确认为本轮审查修复版）。
6. 如果 jsDelivr 在当前网络不可用，可改用下面的 **GitHub Raw 固定提交备用地址**：

   https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/26857cb49683f5fa5e463a42a46e85a7119f3840/Blitzkrieg-Extractor.user.js

   两个地址都固定到同一个脚本提交 `26857cb49683f5fa5e463a42a46e85a7119f3840`（`scriptCommit`），不使用 `@main` 等浮动分支地址，以免 CDN 缓存返回旧版。
7. 打开 PDF Blitzkrieg App（本地桥默认关闭，需在 App 界面手动点“启动本地桥”；深链只有明确携带与当前一致的合法 token 才会直接拉起桥，无 token 或无效 token 深链仅提示手动启动，且本次前台会话内不会触发此前被系统回收桥的自动恢复）。在浏览器中刷新目标网页并点击“生成 PDF”。首次连接如提示令牌不匹配，可在油猴菜单“设置本地桥令牌”输入 App 内显示的令牌（或在深链配对确认对话框确认）。

### 历史预发布快照（`v0.4.0-rc.2` 与 `v0.4.0-rc.1`，tag/资产/旧提交全部原样保留未改动）

如需回溯历史构建，以下旧 Release 与旧 `scriptCommit` 提交仍然存在、未被覆盖或重写（仅本仓 `main` 最新 README 改为推荐 `v0.4.0-rc.3`）：

- **`v0.4.0-rc.2` 预发布快照（PR #7 早期审查修复）**：
  - Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.2 （APK 20,548,014 B，SHA-256 `27a8fadacb06ea0b3e8d925b778764b70da3cd7108595c6b5b40822a605a6755`，证书 `f695d0baebb85fdafdc31d54d171539775ef8bfdc7a0022130f4dc513d5d9372`）
  - 该轮脚本固定提交 `scriptCommit`：`999df0a485b657fb9648845c627c6236718c2087`（当时 README 提交 `7036791c1cb1cad3769269f9df1186de6cdcd0f0`）
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@999df0a485b657fb9648845c627c6236718c2087/Blitzkrieg-Extractor.user.js`
    - `https://raw.githubusercontent.com/YDW99/PDF-Blitzkrieg-Userscript/999df0a485b657fb9648845c627c6236718c2087/Blitzkrieg-Extractor.user.js`
  - 该旧脚本为 439,195 字节，SHA-256 `99b7e19917b84bfc64c0fab49941bb9b8923da73ad68a2f52eb8b14817b69063`。
- **`v0.4.0-rc.1` 首轮发布快照（不含 PR #7 审查修复）**：
  - 首轮 Release：https://github.com/YDW99/PDF-Blitzkrieg/releases/tag/v0.4.0-rc.1 （APK 20,540,078 B，SHA-256 `0d417159ae56de0df03651a15f92148380a321ffdf21853355619514d11387ee`，证书 `b75d14c0a8e774f032f3449f5ccf9c588eb2224ac58ce1f98a6b2e65e00921d7`）
  - 首轮脚本固定提交 `S1`：`64a5a67dfe4d3b0694df6940833560c70a0ef2d2`
    - `https://cdn.jsdelivr.net/gh/YDW99/PDF-Blitzkrieg-Userscript@64a5a67dfe4d3b0694df6940833560c70a0ef2d2/Blitzkrieg-Extractor.user.js`
  - 该旧脚本为 417,077 字节，SHA-256 `d0167b91aee9e911a4048e001525ba0c907396175941af0bbee4e910dc2ba10d`（**不含 PR #7 审查修复**）。

## 当前脚本模式与行为要点（Contract v4，Q1–Q8 与审查修复更新）

- **Contract 仅 v4（Q6）**：契约版本固定为整数 `4`；不再解析兼容 v1/v2/v3 契约。本地桥 `/v1/health` 返回 `contractVersions:[4]`。
- **模式选择与风险提示（Q1/Q2/Q8）**：默认**语义模式（`structured` / `U_sem`）**，另设**视觉完备模式（`visual-complete`）**与**正文重排（`article`）**菜单入口。脚本只读检测风险特征（iframe/canvas/广色域/blend 等，不调用 `getContext`）并主动弹窗说明代价由用户自选；选择语义模式时会展示语义限制说明并写入 `meta.risk` 与账本，**不静默切模式**。语义失败默认 fail-closed，不自动降级 article。视觉完备只走受信任栅格面（`TrustedRasterProvider`），纯油猴环境没有受信任栅格面时会明确报错（`TRUSTED_SURFACE_UNAVAILABLE`），不会拿 SVG 克隆冒充 `U_ref`。
- **包络与可见态（Q3/Q4，审查修复后名实一致）**：默认 `document` 包络（滚动懒加载后回顶、`H_cap=20000px` 或 `pCap=200` 截断并记 `CONTENT_TRUNCATED` 与覆盖率、动画冻结、fixed 与 sticky 均转流内并在 `finally` 恢复、`fixedMode="once-ledger"`、截图期间隐藏脚本自身按钮）；`viewport-sequence` 仅由视觉完备模式真实逐视口执行（每页只画对应帧、页数上限报 `p-cap`），语义模式如实返回 `strategy="document"` 并附 `ENVELOPE_POLICY_APPLIED` 说明；`article` 的 `expand-all` 在提取前真实展开 `<details>` 并在 `finally` 恢复，脚本不事后篡改生产者 envelope。默认 `visible` 自然可见态（不自动展开/不模拟 hover、click）。
- **单图 5 MiB 防拒与视觉完整性（审查修复新增）**：可信栅格切片入库前预检单图解码大小 ≤5 MiB，超限自动降 JPEG 质量/缩位图重编码并记 `LOSSY_ENCODING`，仍超限则跳过该图并写 `BUDGET_IMAGE_BYTES` 账本（attestation 为 `PARTIAL`），避免 App 413 整单拒绝；滚动卡死 fail-closed（`TRUSTED_FRAME_STALLED`），帧截断/上限只按实际覆盖高度切页并如实报覆盖率。
- **PDF 交互与显示列表 v2（Q5/W14/W15）**：文本可选可搜（含视觉栅格下 `underlayText`）、安全 http/https 链接与内部锚点 GoTo、标题 PDF 书签；组透明度 `opacity`（Shadow DOM 沿 composed tree 组合）、字距等进入契约。AcroForm 表单实现 `text`/`checkbox`/`dropdown` 子集（字段名安全清洗映射 `.` 等非法层级分隔符，`dropdown` 空选项禁非空值）；密码值绝不导出，无封面 `<video>` 等不可静态表达的媒体显式记 `OPAQUE_REGION`（不冒报 PASS）。
- **色彩（Q7）**：默认统一 **sRGB** 输出；语义与视觉完备检测到广色域均记 `WIDE_GAMUT_L2`（M9 L2 账本）。ICC/广色域捕获入口在目标真机与阅读器矩阵验证前不开放。
- **第八轮表单与栅格细节修复**：表单字段导出与祖先 `overflow` 裁剪框求交（完全被裁掉的控件不导出交互热区，部分可见只导出交集，避免覆盖页面其他内容的“幽灵字段”）；视觉完备栅格截图遮蔽旧字段字形时只改 `-webkit-text-fill-color`/`caret-color`，保留 `color` 与 `currentColor` 边框/轮廓/背景外观。
- **失败与提示**：复杂 BiDi、closed shadow 内文、跨域 iframe 内文、Canvas/WebGL 内文字、无限增长内容与跨阅读器字体/光栅化差异仍属固有边界，均有包络字段与 `losses[]` 账本或显式拒绝。

### v0.3.21–v0.3.34（历史版本记录，仅供参考）

- **v0.3.34**：保留小型定位轮播项内被裁切的可见 `aria-hidden` 文本；跳过与正文完全重复的顶部 fixed 悬浮克隆栏。
- **v0.3.33**：清洗链接 `description` 中的控制字符，与 Android 端校验对齐。
- **v0.3.21–v0.3.32**：卡片防拆、水合门禁、图标字体重试、`aria-hidden` 陷阱、`d:` 图标与纯几何伪元素、横向截断与分页前瞻等历史修复（属 Contract v3 时代记录）。

### 打印选项

在油猴菜单“打印选项（纸张／方向／边距／页范围）”中可设置：纸张（A4 默认 / Letter）、方向（纵向默认 / 横向）、边距（默认四边 48 pt / 无 / 自定义 `top,right,bottom,left` 各 0–144 pt）、最终物理页范围（默认 `all`，或如 `1-3,5`）。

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

- 脚本 `@version`：`0.4.0-rc.1`（PR #7 审查修复构建；对应主仓预发布 tag `v0.4.0-rc.3`，主仓审查修复代码提交 `a6e5516e05519dad950a9a85822987d7ef8311f6`）
- 配套 App：`v0.4.0-rc.1` 及以上（`versionCode >= 44`，仅 Contract v4；推荐搭配 `v0.4.0-rc.3` 预发布 APK）
- 文件大小：`489,564` 字节
- SHA-256：`00bf62a2e5276290bfb43c10a035b59db9084efd13d2f8692ac92491c3f09325`
- Git blob：`e717c98e8eea86322ada7594db6ce63bb5dabb54`
- 固定脚本提交 `scriptCommit`：`26857cb49683f5fa5e463a42a46e85a7119f3840`

以上脚本值已通过 **GitHub 认证 REST API 在固定提交 `26857cb49683f5fa5e463a42a46e85a7119f3840` 回读脚本 blob**（字节数与 SHA-256 完全一致），以及 **jsDelivr 与 GitHub Raw 固定提交地址实测下载**（HTTP 200、大小与 SHA-256 与上表逐字节一致）核验。本 README 由后续独立提交更新（本提交只改 `README.md`），**脚本文件本身仍固定在 `26857cb49683f5fa5e463a42a46e85a7119f3840` 且未被后续提交改动**，因此固定内容寻址不受 README 提交影响。

## 验证边界

- 本版脚本已通过 TypeScript 类型检查与 **341/341** 单元测试（0 fail、0 skip）；桌面 Chrome 160 CDP 重建集（凭证 `387-v040-run-benchmark-v2`，**非原始证据包重跑**）上 `probe-color` sRGB 探针 **6/6**、A1–A7 本地契约/页盒验证在桌面层通过（9/9 样本、4/4 负面集、4/4 模式面；A7 拼接回渲染在阈值内通过，本轮精确 `mad255=0.0010421777777777778`、`deltaGt8Ratio=0.0`）；JVM 单测 Core 131（skip 1 ADR-001 白名单）/ Bridge 43 / App 6 全过；本地安全 STR 22 条 **17 pass + 5 na + 0 fail**。（`run_fixture.py` 27/27 与 4 个 `verify-*.js` 4/4 为历史源码 `28317d6` 的既有凭证，本轮未重跑，如实标注。）
- 官方 `clean_build.py` 干净构建 `388-v040` `localOk=true`（112 输入 manifest 双向一致）；官方 `verify_release.py` **未改一行**，报告 `389-v040-release-verification-result.json` 为 **8/9 检查 PASS**（工具自测 48/48 PASS；因历史基线清单含 52 个从未进 git 的作者机本地未跟踪文件缺失而如实报 `changed=0, missing=52`，603 个 git 内基线文件哈希零改动），`result="FAIL"`，真机 `instrumentation` 为 `NOT_RUN`。
- **未执行 / 未验证（`NOT_RUN`）**：G1 目标真机 PDF 基线、G2 原始 17 线上样本重跑（本地为非原始证据包重跑）、G5 跨阅读器真机矩阵、Android 真机 `connectedDebugAndroidTest`、真实 EME DRM、真实 Android 油猴宿主端到端安装认证、真实 PDF 阅读器选择/点击/表单交互、与 Android Edge 或系统打印同条件性能对比均**未在真机执行**。**不声称性能超越系统打印。** 准出结论恒为：**证据不足，暂不能准出/关单**。
