# P16 实现规范：核心计算器修复——hero 恒挂载 · 真实视口矩阵 · 零滚动无例外 · 气泡与碰撞治理 · 功能门禁

| 项 | 值 |
| --- | --- |
| 文档性质 | 实施规范（施工蓝图；本文档轮次零施工，不写实现代码） |
| 输入物（起草会话全读） | `docs/p16-audit.md`（全文，硬基线不得弱化）、`src/components/BasicCalculator.tsx`、`src/components/hooks.ts`（useAnimatedNumber）、`src/App.tsx`（迁移气泡 + useZeroScrollFallback）、`src/styles/global.css`（.wf-main / .atlas-page / 回退态块 / 透镜刻度）、`scripts/zero-scroll-check.mjs`、`scripts/check-zero-scroll.mjs`；佐证补读 `src/i18n/locales/zh-CN.ts`、`src/components/TaskSwitcher.tsx`、`src/components/fields.tsx`、`src/components/FormulaAnatomyRow.tsx`、`src/components/lens/LifeLensTrack.tsx`、`src/components/advanced/ReversePanel.tsx`、`src/data/defaults.ts`、`package.json`、`src/wasm/Cargo.toml`（存在性确认） |
| 本会话实测 | §0：`npm run build` 成功后，headless Chromium（playwright-core 经仓库外驱动目录 `F:/ZCodeData/tmp-sweepdrv` 引入，零新依赖）在 1536×758 复现核心 bug，探针脚本 `F:/ZCodeData/p16-probe/probe-p16-spec.mjs`（仓库外），读数全录 §0 |
| 评审修订（2026-11-30 第二轮） | 独立评审意见 F1–F7 经本会话逐条复核**全部成立**并采纳修订（hero bug 独立复现 13/13 由评审会话完成，其余运行时数据由本修订会话以同款协议重测）；修订轮探针 `F:/ZCodeData/p16-revrev/probe-revision.mjs` + 读数留档 `F:/ZCodeData/p16-revrev/revision-findings.json`（均仓库外）；复核方式与处置逐条见文末「评审意见处置表」 |
| 范围红线 | §8（铁律十条）；本文条款与审计 §7 A–G 一一对应：§1=A、§2=B、§3=C、§4=D、§5=核心页去术语、§6=E+F、§7=G |

---

## §0 事实基线（本会话本地复现实测，2026-11-30）

### §0.1 复现命令链（全部本会话执行）

1. `npm run build`（= `tsc --noEmit && node scripts/optimize-wasm.mjs && vite build`）→ 成功，产物 `dist/`。
2. `node F:/ZCodeData/tmp-sweepdrv/serve-dist.mjs F:/ZCodeData/wealth/dist 4199` → `http://127.0.0.1:4199/wealth-freedom-planner/`（HTTP 200 实测）。
3. Chromium 可执行：`%LOCALAPPDATA%/ms-playwright/chromium-1243/chrome-win64/chrome.exe`；`chromium.launch({ executablePath, args:["--no-proxy-server"] })`，`newContext({ viewport:{width:1536,height:758} })`。
4. 流程：`?task=freedom` → zh-CN/light → 落地（结果叶，`mode:"leaf"` 实测）→ 点「基础参数」叶 → 月开销 `2990.00`→`5000` + Enter → 等 300ms → 点「财富自由参考线（480 法则基线）」切回结果叶 → 轮询 hero 每 500ms ×13 次（0–6000ms）。

### §0.2 读数（探针 JSON 全文留档 `F:/ZCodeData/p16-probe/p16-repro.json`）

- 落地 hero：`¥1,635,200`（字号 40px）；明细表：`¥2,990 × 480` / 精确乘数 `489.6` / 健康预留 `¥200,000` / 合计（参考线）`¥1,635,200` / 精确口径参考线 `¥1,663,904`。
- 改 5000 回车切回后，**hero 时间线 13/13 恒为 `¥1,635,200`**（0ms→6000ms 无一帧更新）。
- 同刻明细表已是：`¥5,000 × 480` / 合计 `¥2,600,000` / 精确口径 `¥2,648,000`——hero 与明细**永分歧**，6 秒不收敛。
- 与审计 §4b 线上复现完全一致（1536×758、1366×635 同病；1920×947 双栏 500ms 内正确）。
- 探针口径登记：说明句（`basic.summaryPrefix` 复合句）探针单叶正则未命中（句子由多 span 组成），非缺失——check-functional 读 `.wf-output-line` 容器全文（§6.2）。
- 根因链（代码实读）：hero/说明句读数来自 `animatedCritical`（BasicCalculator.tsx:673 → 渲染 :1113、:1142-1160），明细表直读 `data`（:535-543）；`useAnimatedNumber` 的 IntersectionObserver effect 依赖 `[hostRef]`（稳定对象，hooks.ts:274）**只绑一次**（hooks.ts:265-274），叶切换卸载/重挂输出卡（BasicCalculator.tsx:1369 条件渲染）后 observer 仍观察已丢弃旧节点 → `hostVisible` 永久 false → `finish()` 提前返回（hooks.ts:303）且 rAF 不再调度（hooks.ts:327）。BasicCalculator.tsx:671 注释「原根 ref 同位保留」与 :18 文件头 S18 注记「原根 ref 重挂，语义保留」**均不成立**（评审轮勘误：原引文措辞落点为 :18 文件头，:671 实文为「同位保留」，双落点随修勘误；结论不变——重挂后 observer 不重绑，注释声称的语义保持不成立）。

### §0.3 评审轮独立复核实测（2026-11-30 第二会话；探针 `F:/ZCodeData/p16-revrev/probe-revision.mjs`，读数留档 `revision-findings.json`，协议同 §0.1，chromium-1228，dist = 干净源码 5653005 构建）

- **hero bug 独立复现**：评审会话以同款协议复现 §0.2 全部读数（13/13 轮询恒 `¥1,635,200`、明细/说明句同刻已更新，逐字吻合）；本修订会话据此采信 §0.2 为硬基线。
- **11 视口 chrome 常数实测**（§1.3/§1.4 重算依据）：≥768 档 = `.wf-header` 29 + `.atlas-switch-anchor` 44 + `.wf-main` padding 16×2 + `.atlas-page` margin-top 8 → **H − 113**；<768 档 = header 折行 73 + 44 + 8×2 + 8 → **H − 141**；320×568 档切换条 5 项在 288px 内容宽实测**折行 58.3** → **H − 155.3**。十一组逐视口读数：947→834 / 1046→933 / 854→741 / 758→645 / 767→654 / 635→522 / 631→518 / 508→395 / 667→526 / 640→499 / 568→413。现 CSS 注释与渲染实况脱节：`--wf-topbar-h:56px`（global.css:107）vs 实测 29/73；「高度预算 48/56 锁定」（global.css:474、:569）vs 实测 44（320 档 58.3）——注释勘误随实现轮登记（注释级，不改样式行为）。
- **`.wf-sr-only` 矩形机制实测**（判定⑧⑨修订依据）：freedom 落地叶在册实例（BasicCalculator.tsx:1091 aria-live span）盒 1×1、文本 rect（`Range.getClientRects`）**170.4×18**；其自身即 `overflow:hidden` + `clip-path:inset(50%)` 祖先、客户区 1×1——现判定⑨口径（文本 rect 超 hidden 祖先 >2px）对该实例必挂，判定⑧同受绝对定位浮动矩形拖累。grep 全仓在册 `.wf-sr-only` 渲染点 **9 处**（BasicCalculator.tsx:908/:1091、advanced/LoanPanel.tsx:133、AccumulationPanel.tsx:747、ReversePanel.tsx:458、PensionPanel.tsx:180、MonteCarloPanel.tsx:895/:1312、PortfolioPanel.tsx:216）。`.wf-sr-only` 定义实读 global.css:1602-1610（position:absolute + width/height:1px + margin:-1px + overflow:hidden + clip-path:inset(50%) + white-space:nowrap）。
- **瞬态气泡几何实测**（判定⑩修订依据）：① wrapper classList 实为 `arco-message-wrapper arco-message-wrapper-top|-bottom`（裸类 `.arco-message-wrapper` 在位，§3-2 选择器可命中）；② pointer-events 基线 = wrapper `none`、`.arco-message` item `auto`（§3-2 选择器集含 `.arco-message` 本体，生效后经继承全链 none）；③ top 挂点（点预设 chip → `presets.appliedHint`）气泡带 @1536×758 与 @320×568 均实测 y 40–105、与 **9 个交互元素相交**（切换条 tab×5 + 顶栏/卡内 select×2 + switch + 按钮）——arco 仅 top/bottom 两挂点，任何视口气泡带内恒有交互元素，「气泡 rect ∩ 交互元素 = 0」几何口径不可达；④ 气泡显示期 `document.elementsFromPoint` 顶层命中 = 气泡本体（pe 全链 none 落地前的现状基线）——穿透采样断言可执行；⑤ bottom 挂点（fresh context 迁移气泡）@1536×758 结果叶实测带 y 653–718、相交 0——相交与否随页面状态而定（评审会话在输入叶实测 bottom 带与核心参数折叠钮 + anatomy token 钮相交 6 处，材料在案）。

---

## §1 计算器结构（落实审计 A）：hero 恒挂载 + 真实视口预算

### §1.1 形态判据改造（有意变更）

| # | 条款 | 落点 |
| --- | --- | --- |
| 1-1 | `WORKBENCH_MEDIA_QUERY` 改 `(min-width: 1200px)`——**撤高度维**（880 门槛退役）；8 个真实视口自 2 个进双栏恢复为 7 个（§1.4 表） | hooks.ts:126；注释同勘误（hooks.ts:124-127、BasicCalculator.tsx:10-12、hooks.ts:145-150 useShortViewport 注记） |
| 1-2 | `<1200` 撤互斥双叶：F0 叶切换条与 `leaf === "output" ? outputCard : inputCardTree` 条件渲染（:1344-1372、:1369）退役，改**上下堆叠**：输出卡在上（hero 常驻顶部）、输入卡在下，首屏默认态两卡同页恒挂载；**明细/敏感性槽页态**经 hero 带入口行进入、输入区让位卸载（状态在 store 零丢失，槽页预算列见 §1.4；hero 输出卡恒挂载不受影响——1-4 红线对象是输出卡，非输入卡）；`leaf` state（:581）退役 | BasicCalculator.tsx:1344-1372 |
| 1-3 | `≥1200` 保持左右同屏（左输入 / 右输出+反向卡，:1375-1383 骨架不变），但**不再有高度降级** | BasicCalculator.tsx:1374-1383 |
| 1-4 | hero 恒挂载 = `animatedCritical` 宿主（`wf-big-number`/输出卡容器）在任何形态、任何切换下**不卸载**；S1/S2/S6/S16 宿主链随卡常驻（S18 迁移注记勘误并入本次登记，落点 BasicCalculator.tsx:671「同位保留」与 :18 文件头「重挂，语义保留」双处） | BasicCalculator.tsx:672-673 |
| 1-5 | 首屏同屏参数 ≥3：输入区首屏必须可见「每月开销」（`basic.monthlyExpense`）、「已有资产（选填）」（`progress.assetsLabel`，字段既有 ：1049-1059）、「名义回报率」（`basic.nominalReturn`）；通胀率/孩子/健康/重大投入入其下清晰分组（矮档入槽页，§2.3） | BasicCalculator.tsx:1049-1059 |

### §1.2 useAnimatedNumber 重绑 + 不可见即落值（有意变更，冲突裁决见 §8-C2）

| # | 条款 | 落点 |
| --- | --- | --- |
| 1-6 | 宿主绑定改**回调 ref**：组件侧 `const bindHost = (el: HTMLElement \| null) => { hostElRef.current = el; setHostEpoch(e => e + 1); }`，输出卡容器 `ref={bindHost}`；hook 侧 observer effect 依赖改 `[hostEpoch]`（元素实例变化即 disconnect 旧 observer、observe 新节点，≤1 帧）；`el === null` 即 disconnect 且视为「不在位」 | hooks.ts:265-274；BasicCalculator.tsx:672 |
| 1-7 | 可见性闸**语义反转**：`!hostEl \|\| !hostEl.isConnected \|\| !entry.isIntersecting` → `finish()` **立即落值**（`display = target`），不再挂起等待；恢复可见不重播。理由：陈旧读数是功能正确性问题（§8-红线 5），动画省帧让位 | hooks.ts:303（`if (completed \|\| !hostVisible) return` 改落值）、hooks.ts:327（`hostVisible ? rAF : null` 改无条件调度） |
| 1-8 | 首值不滚动 / 减动效直接落值 / 结束帧精确等于目标 / 墙钟兜底 / rAF 中间帧不进 store 等**既有纪律全部保留**（hooks.ts:283-339） | hooks.ts:254-343 |

### §1.3 预算口径（真实有效视口；评审轮按 §0.3 十一视口实测重写）

- 有效视口 = 物理分辨率 ÷ DPI 缩放 − 浏览器 UI ≈85px − 任务栏 ≈48px（审计 §1 口径，直接沿用）。
- 页内容区高 = `H − chrome 实测常数`（§0.3 实测，**不再引用 CSS 注释定值**）：≥768 档 = `29（.wf-header 实测）+ 44（.atlas-switch-anchor 实测）+ 8（.atlas-page margin-top，global.css:621）+ 32（.wf-main padding 16×2，global.css:594/:598-601）` = **H − 113**；<768 档 = `73（顶栏折行实测）+ 44 + 8 + 16` = **H − 141**；320×568 档切换条折行实测 58.3 → 实测 **H − 155.3**（§2.2-6 切换条紧凑条款落地后按 H − 141 ≈ 427；预算表取折行未治理的保守值 413）。
- 登记脱节（评审轮实测 §0.3）：`--wf-topbar-h:56px`（global.css:107）与 `.wf-header` 实测 29/73 脱节；切换条「高度预算 48/56 锁定」注释（global.css:474、:569）与实测 44（320 档 58.3）脱节——两处 CSS 注释勘误随实现轮登记（注释级）；**预算与验收一律以本条实测常数为基准**。
- 页内容区宽 = `min(W, 1112) − 32`（max-width global.css:592、padding :594）；≥1920 放宽至 `1440 − 32`（§4-4-5）。

### §1.4 目标几何预算表（11 视口逐一；验收 = §6 门禁实测落区间 + 零溢出；页高列按 §1.3 实测常数全表重算，评审轮）

**双栏同屏档（≥1200 宽）：输出列 = 卡体 32 + hero 带 ≤128 + 关键读数两行 ≤52 + 槽 ≥200（F4 下限既有）≥412；输入列 = 卡体 32 + 预设行 44 + 两列栅格 4 行×48=192 + 核心参数折叠头 40 + 解构行 36 + 分享行 32 = 376；两列均 ≤ 页高。**

| 视口 | 形态 | 页高（H−113） | 内容宽 | 输出槽 | 输入列（首屏参数 ≥3） | 明细值列宽预算 |
| --- | --- | --- | --- | --- | --- | --- |
| 1920×947 | 双栏 | 834 | 1408 | ≥200 | 全量两列栅格，376 预算 | ≥120（2 参/行） |
| 2048×1046 | 双栏 | 933 | 1408 | ≥200 | 同上 | ≥120 |
| 1536×854 | 双栏 | 741 | 1080 | ≥200 | 同上 | ≥96 |
| 1536×758 | 双栏 | 645 | 1080 | ≥200 | 同上（紧凑档：hint→sr-only） | ≥96 |
| 1600×767 | 双栏 | 654 | 1080 | ≥200 | 同上 | ≥96 |
| 1366×635 | 双栏 | 522 | 1080 | ≥200 | 376 ≤ 522 ✓（紧凑档） | ≥96 |
| 1280×631 | 双栏 | 518 | 1080 | ≥200 | 同上（紧凑档） | ≥96 |

**堆叠档（<1200 宽）：输出带在上 = hero 带 + 关键读数两行 + 明细入口行；输入区在下首屏 ≥3 参数行；明细/敏感性 = 经入口行进入的页级槽，与输入区互斥让位（§1-1-2 槽页态；SlotPager 等高互换既有机制分页承载，BasicCalculator.tsx:552-556 同构），页内零滚动。槽页预算 = 页高 − hero 带总高。**

| 视口 | 形态 | 页高 | 内容宽 | hero 带总高 | 输入区 | 槽页预算 | 槽页承载 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1093×508 | 堆叠·紧凑 | 395（H−113） | 1061 | ≤152（数字 28px 档 ≤72 + 两行 ≤44 + 入口行 36） | ≥3 行×44=132 | **243** | 明细 2 行×44 + SlotPager ≤44 = 132 ≤ 243 ✓、敏感性第 2 页同口径 |
| 375×667 | 堆叠 | 526（H−141） | 343 | ≤96 | ≥3 行×52=156 | **430** | 单列明细 2 行/页 ≤ 430 ✓（既有 isNarrow 机制） |
| 360×640 | 堆叠 | 499（H−141） | 328 | ≤96 | 同上 | **403** | 同上 |
| 320×568 | 堆叠·紧凑 | 413（实测 412.7 取整登记；切换条紧凑条款 §2.2-6 落地后 ≈427） | 288 | ≤168（数字 28px ≤88 + 两行 44 + 入口行 36） | ≥3 行×44=132（hint→sr-only） | **245** | 明细 2 行×44 + SlotPager ≤44 = 132 ≤ 245 ✓ + 紧凑内距档（§2.3） |

- 表中「页高」为静态预算底稿（先例：p10-spec §1.0a 同口径；实测常数来源 §0.3），**实测裁决以 §6 门禁为准**；任何视口实测溢出即 finding，禁止以「预算写对了」答辩。
- 页高列逐行算术自查（评审轮）：795→834 / 894→933 / 702→741 / 606→645 / 615→654 / 483→522 / 479→518（桌面 H−113，全部较旧值 +39，方向保守无害）；356→395 / 539→526 / 512→499 / 440→413（移动 H−141 / 320 档 H−155.3；旧值曾 +13~+27 高估可用高度，恰是「以预算写对了答辩」要防的方向，本轮纠正）。
- 双栏 8 门槛撤销后 1536×758 / 1600×767 / 1366×635 / 1280×631 四档从互斥双叶（落地 0 输入框、卡片 ~55% 空白，审计 §4a）恢复同屏；1093×508 / 320×568 为堆叠紧凑档。

---

## §2 零滚动无例外（落实审计 B）

### §2.1 例外档撤销（有意变更；回退通道收窄保留为 H<508 清单外档专用，裁决 §8-C4）

| # | 条款 | 落点 |
| --- | --- | --- |
| 2-1 | 「580 阈值」语义退役：`useState(() => window.innerHeight < 580)` 首帧例外阈值改 `<508`（App.tsx:124-126 改写）；`belowFloorViewport / belowFloorNow` 阈值同步 580→508（App.tsx:133、:156-158）——580 阈值偏高正是 320×568（H=568）被误划入例外档的根源；508 阈值下在册矩阵最低档 1093×508 **数学不可能触发**回退态（508 不 < 508） | App.tsx:121-204 |
| 2-2 | 守卫改双模语义：≥508（在册矩阵全域）= **泄漏哨兵**（可更名 `useScrollLeakGuard`）——检出任一溢出（页根、槽、`documentElement`）→ `console.error` + 门禁判定挂起；**回退横幅 + `.wf-fallback-scroll` 放行通道对在册矩阵（最低 508）恒不触发**，矩阵内命中即 finding，矩阵内不存在「放行 + 明示」合法形态；H<508 清单外档（IME 深收缩、env>0 机型，App.tsx:116-119 注释既有登记用途）= 通道承接「放行滚动 + 明示横幅、禁静默裁切」原语义（§8-C4） | App.tsx:141-186 |
| 2-3 | 回退态样式块与横幅渲染分支**保留**、作用域收窄登记：`.atlas-page.wf-fallback-scroll`（global.css:637-640）、放行块（:649-655、:657-670）、`.wf-fallback-banner` 外距（:681-683）与横幅渲染分支（App 层）全部保留为 **H<508 专用通道**（§2-1 阈值收窄后矩阵内不可能激活）；退役的仅是「<580 阈值」语义与 320×568 例外档口径（§2.3）；横幅文案「视口高度有限，已切换紧凑视图。」保留；App.tsx:116-119/:124-126 注释随实现轮改写登记（注释级有意变更） | global.css:634-693；App.tsx:121-204 |
| 2-4 | `html, body { overflow: hidden; }` 根锁（现 global.css:163-166 仅 margin/padding）；根锁后 `documentElement.scrollHeight` 仍上报溢出内容尺寸，哨兵判定不受影响 | global.css:163-166 |
| 2-5 | 守卫增 `documentElement` 维度：`documentElement.scrollHeight > clientHeight + 1 \|\| documentElement.scrollWidth > innerWidth + 2` 计入检出集（与判定⑥ doc 级口径对齐） | App.tsx:141-186 |

### §2.2 矮视口紧凑档具体手段（1093×508 与 320×568 亦零滚动；按实测溢出逐级收紧，非固定断点）

1. **折叠副行**：字段 hint / tooltip 可见文案转 `wf-sr-only`（既有先例 BasicCalculator.tsx:918 `isCompact ? "wf-sr-only"`；读屏可达性由判定⑧⑨的视觉隐藏载体豁免保障，§6.1）。
2. **收紧内距**：卡体 padding 16→8、参数行高 52→44、hero 字号 `--wf-text-display`(40)→28px 档、槽行距收紧。
3. **加页**：明细/敏感性入页级槽（与输入区互斥让位，§1-1-2 槽页态；SlotPager 等高互换既有机制，BasicCalculator.tsx:552-556 同构）；明细 2 行/页分页条件从 `isNarrow`（<768，hooks.ts:85）扩为「堆叠态 ∪ <768」（堆叠态驱动而非仅宽度驱动）。
4. **词量收缩**：320×568 档进度环/空态尺缩档或隐藏（装饰性元素 aria-hidden 可藏，信息路径经引导句保留）。
5. **禁手**：紧凑档不得隐藏首屏三参数（§1-1-5）、不得用 `overflow:hidden` 裁切内容、不得引入页内滚动。
6. **切换条紧凑档**（评审轮新增，§0.3 实测依据）：320×568 档切换条 5 项在 288px 内容宽实测折行 58.3px（§0.3）——紧凑档对切换条收窄（短标/仅图标档或内距收缩），目标高度 ≤48px（回 §1.3 H−141 扣除口径 ≈427；预算表仍取折行未治理保守值 413）。

### §2.3 320×568 口径

- `BELOW_FLOOR_VIEWPORTS`（zero-scroll-check.mjs:81）与 belowFloor 断言收窄模式（zero-scroll-check.mjs:59-62 注释口径）**撤销**；320×568 移入正式 `VIEWPORTS`，与其它视口同口径：`scrollHeight ≤ clientHeight ∧ scrollWidth ≤ clientWidth ∧ 无横幅 ∧ 无裁切`，进 PASS 计数。

---

## §3 瞬态气泡治理（落实审计 C）

| # | 条款 | 落点 |
| --- | --- | --- |
| 3-1 | **迁移气泡删除**：App.tsx:356-360 `Message.info` effect 整块删除；`atlas.migrate.notice` 键三语（zh-CN / zh-Hant / en）退役；P10 §2.1 迁移登记注记随修勘误（C2 页签副行已自解释，审计 §7-C） | App.tsx:356-360；src/i18n/locales/*.ts |
| 3-2 | 全站瞬态气泡（Message / Toast / Notification）**一律 `pointer-events: none`**：global.css 新增 `.arco-message-wrapper, .arco-message, .arco-notification-wrapper, .arco-notification { pointer-events: none; }`——样式层显式声明，不依赖组件库默认值 | global.css（新增块，随实现轮登记行号） |
| 3-3 | 在册瞬态调用点清单（评审轮补全：grep 全仓实测 **16 处调用行**，迁移气泡删后 **15 处**；此前 8 处清单漏登记 8 处）：App.tsx:242 `share.restored`、:246 `share.restoreIgnored`（App 全局挂载）；BasicCalculator.tsx:784 `share.copied`、:786 `share.copyFailed`、:825 `presets.cancelled`、:828 `presets.appliedHint`（freedom 核心页）；ReversePanel.tsx:243 `reverse.exampleApplied`（算例按钮主路径）、**:478 `reverse.exampleApplied`（算例按钮第二条渲染路径，漏登记）**（pro 反向估算卡）；ScenarioPanel.tsx **:292 `scenario.saved`、:296 `scenario.saveFailedFull`、:298 `scenario.saveFailedStorage`、:304 `scenario.loaded`、:310 `scenario.deleted`、:336 `scenario.exportDone`、:337 `scenario.exportFailed`（7 处全漏登记）**（双活跃挂载：pro scenario 页签 AdvancedPanel.tsx:72、risk scenario 叶 RiskPage.tsx:56）。逐点受 §3-2/判定⑩/§8-7 约束。**清单权威口径 = `grep -rnE "Message\\.|Notification\\.|Toast\\." src/` 调用行**（注释行不计：BasicCalculator.tsx:637/:776、services/exportScenarios.ts:168 共 3 处；实现轮以 grep 重跑为准，防清单漂移） | 实读清单 + grep 全仓 |
| 3-4 | 「不得覆盖交互元素」落地（评审轮按 §0.3 实测改口径）：交互元素选择器集 = `button, input, select, a[href], [role=tab], [role=slider], [role=switch]`；**几何相交降为观测项**——显示期内气泡 rect 与该选择器集可见元素相交计数照记汇总 JSON、**不判挂**（arco 仅 top/bottom 两挂点，任何视口气泡带内恒有交互元素，几何零相交不可达，§0.3 实测 top 带 9 交）；**判定⑩ = 穿透采样断言**（§6.1-6-4：带内交互元素中心点顶层命中不得为气泡链节点 = 拦截不可能证明）；判定⑩挂（拦截成立）的调用点才改**按钮内联轻确认**（`copyLabel`「已复制 ✓」先例，BasicCalculator.tsx:776-786 既有双链路），禁止保留覆盖态 | §6.1-⑩ |

---

## §4 文字碰撞修复清单（落实审计 D）

| # | 病灶（审计 §5 实测） | 修复条款 | 落点 |
| --- | --- | --- | --- |
| 4-1 | 明细表 3 列挤 640px 卡：值单元格 70px，`¥1,663,904` 溢出 23px 被卡缘裁切 | **明细表重排**：BreakdownTable 弃 Descriptions 多列，改自绘栅格——行 = 标签（定宽 ≤9em、`nowrap`）+ 值（flex-1 右对齐、`min-width:96px`）；内容宽 ≥640 两参一行（`repeat(2, minmax(0,1fr))`），窄档单列；分页机制保留（§2.2-3） | BasicCalculator.tsx:526-558 |
| 4-2 | 输入叶「元/月」后缀折两行 | **后缀单行**：字段后缀容器 `white-space: nowrap` + 字号 caption 档 + `flex-shrink:0`；输入框本体让宽（`min-width:0`） | fields.tsx:36-37、:155 |
| 4-3 | 预设 chip 行「自定义」与「月开销 ⓘ」粘连 | **chip 行分行**：预设 chip 行独立成行渲染，FieldTip 信息钮不与 chip 同基线同行；行间 gap ≥8px | BasicCalculator.tsx presetTagsRow（渲染点随实现轮定位，病灶审计 §5 实测） |
| 4-4 | 「通胀率（年 / 化）」词中折断 | **标签 nowrap**：字段标签 `white-space: nowrap`，超宽在**字段间**换行（容器 flex-wrap）而非词内；不得省略字号以下的可读性 | fields.tsx FieldRow/label 渲染点 |
| 4-5 | `.wf-main { max-width: 1112px }` 1920 屏两侧各空 ~420px 而卡内挤爆 | **≥1920 放宽**：`@media (min-width:1920px) { .wf-main { max-width: 1440px; } }`（有意变更登记：P10 §2 定值退役） | global.css:592（max-width 实位；:594 为 padding） |
| 4-6 | life 页滑块左端「1」被卡左缘切半 | **刻度端点钳位**：`.wf-lens-tick` 首端改 `translateX(0)`、末端 `translateX(-100%)`（或轨容器水平内距 ≥12px）；根因 = 通用 `translateX(-50%)`（global.css:2777）使首刻度半幅悬出卡外 | global.css:2774-2779；LifeLensTrack.tsx:187 |

- 新增门禁兜底：判定⑧（文本矩形两两相交）、判定⑨（溢出 hidden 祖先）覆盖本节全部病灶类别（§6.1）；修复后全矩阵判定⑧⑨命中 = 0。

---

## §5 核心页去术语清单（键级；核心页 = freedom 基础计算器；principles 页术语保留为归宿）

处置列：**改** = 键保留、文案去术语改写；**移** = 渲染点移出核心页；**旋** = 词条内改名。zh-CN 为基准文案（en / zh-Hant 同步改写，三语纪律；净键数变化 = 0，check-i18n 预算不受扰动）。

| 键 | 位置 | 现文案（zh-CN 实读） | 处置 | 新文案基准 |
| --- | --- | --- | --- | --- |
| `basic.coreParams` | zh-CN.ts:79 | 核心参数（回报率与通胀；默认 名义 4.5% / 通胀 2%） | 改 | 回报与通胀假设（默认 4.5% / 2%） |
| `basic.nominalReturn` | :80 | 名义回报率（年化） | 改 | 年投资回报率（未扣物价上涨） |
| `basic.inflation` | :82 | 通胀率（年化） | 改 | 通胀率（每年） |
| `basic.realReturn` | :84 | 实际回报率（名义 − 通胀）： | 改 | 扣除通胀后的回报率： |
| `basic.multiplierLine` | :85 | 480 乘数 = 12 ÷ 实际回报率： | 改 | 乘数（月开销的倍数）： |
| `basic.ruleOrigin` | :86-88（渲染 :909） | 「……名义回报率…实际回报率为…对应乘数…」 | 改 | 按默认假设（回报 4.5%、通胀 2%），每 480 元本金支撑 1 元月开销——「480 法则」由此得名。 |
| `basic.multiplierExactLabel` | :88 | 精确乘数（费雪口径） | 改 | 更精确的乘数（费雪术语入 tooltip / 原理页） |
| `basic.criticalExactLabel` | :89 | 精确口径参考线 | 改 | 按精确公式的参考线 |
| `basic.fisherNote` | :93-94（渲染 :1214/:1218） | 「实际回报率按精确费雪式…」 | 移 | 渲染点出核心页，内容并入 principles 既有公式叙事（zh-CN.ts:197-213 区段）；键随迁 principles 区（净 0） |
| `basic.formulaRow` | :95（渲染 FormulaAnatomyRow.tsx:96-97） | 480 法则公式解构 | 改 | 公式怎么算 |
| `anatomy.escHint` | :99（渲染 FormulaAnatomyRow.tsx:106） | 点击或 Enter 锁定变量，Esc 解除 | 改 | 点击词条，看每一项怎么影响结果 |
| `anatomy.varNote` | :98 | {{sym}}＝{{name}}：该项贡献 {{term}} | 旋 | 词条主文本用中文名（`def.nameKey`），字母代号只留 aria/tooltip（FormulaAnatomyRow.tsx:75） |
| `basic.invalidRealReturn` | :45 | 「实际回报率为 {{pct}}（≤ 0）：名义回报率需高于通胀率…」 | 改 | 回报不高于通胀时无法算出参考线：请调高年回报率或调低通胀率。 |

- **不动登记**：`basic.outputTitle`（任务名信息路径，与导航副行零改动同源纪律）；units 数字后缀；明细数值本身（两种口径两行并存 = 计算路径零改动，只改标签词）。
- 公式与「费雪/名义/实际回报率」完整口径归 principles 页既有公式叙事（zh-CN.ts:197-213 在册）；核心页如需指路，新增入口指引句 ≤1 键（净 +1 须在 check-i18n 预算内对冲）。

---

## §6 门禁升级（落实审计 E+F）

### §6.1 zero-scroll-check.mjs 扩维（判定⑧⑨⑩；既有 ①–⑦ 全保留）

| # | 条款 | 落点 |
| --- | --- | --- |
| 6-1 | `VIEWPORTS` 替换为 11 项真实有效视口：1920×947 / 2048×1046 / 1536×854 / 1536×758 / 1600×767 / 1366×635 / 1280×631 / 1093×508 / 375×667 / 360×640 / 320×568（zero-scroll-check.mjs:67-78 整表替换）；`BELOW_FLOOR_VIEWPORTS` 与 belowFloor 收窄模式删（:59-62、:81、:427-431、:492） | zero-scroll-check.mjs:67-81 |
| 6-2 | **判定⑧ 文本矩形两两相交**：同页内可见叶级文本 rect（`Range.getClientRects` 采样，归属元素 = rect 所在文本的元素）两两测交；豁免——祖先-后代包含关系、≤1px 贴邻容差、`aria-hidden` 装饰、既有 ellipsis 载体豁免链（判定⑦步 3 同款：豁免遍历沿**文本归属元素的祖先链**上溯，zero-scroll-check.mjs:144-149 `inEllipsisCarrier` 同构）、**视觉隐藏载体豁免（评审轮新增，构造性豁免/零计数口径，与 aria-hidden 豁免并列）**：归属元素祖先链上任一祖先满足 computed `clip-path` 全裁（`inset(50%)` 等全隐口径）或「client 面积 ≤2px 且 overflow 含 hidden」→ 该 rect 跳过（`.wf-sr-only` 在册 9 处，§0.3 实测文本 rect 170.4×18 漂浮于布局流、无此豁免则判定⑧被排布随机误杀）；命中即挂 | 新增分支，骑乘既有后代枚举体内 |
| 6-3 | **判定⑨ 文本矩形溢出任一 overflow:hidden 祖先**：文本 rect 超出任一 `overflow/overflow-x/overflow-y ∈ hidden` 祖先客户区 >2px 即挂；豁免链复用判定⑦步 3（ellipsis 祖先）与步 4（②已挂容器）+ **判定⑧同款视觉隐藏载体豁免（评审轮新增）**——`.wf-sr-only` 恰以自身 `overflow:hidden`（客户区 1×1）为载体且刻意不带 aria-hidden，无此豁免则每实例必挂（§0.3 实测 170.4×18 vs 1×1）；hidden 祖先判定先过视觉隐藏载体豁免再遍历——判定的对象从「视口右缘」扩到「任意 hidden 盒」，覆盖审计盲区 3（明细值被卡缘裁切类） | 骑乘判定⑦同一遍历体 |
| 6-4 | **判定⑩ 气泡期穿透采样（评审轮按 §0.3 实测改口径）**：遍历中触发一次瞬态气泡（点击预设 chip → `presets.appliedHint`，迁移气泡删除后仍由它承载判定）；气泡在位期内断言：① 气泡全链（wrapper、`.arco-message` 及其后代）computed `pointer-events === "none"`（§3-2 生效后经继承全链 none；§0.3 实测基线 wrapper none / item auto，断言可执行）；② **穿透采样**：对气泡 rect 带内每个可见交互元素（§3-4 选择器集）取中心点 `document.elementsFromPoint`，**顶层命中为气泡链节点即挂**（= 气泡拦得住指针 = 覆盖交互成立），顶层命中为该元素自身或其祖先 → 交互仍可达 → 通过；几何相交计数降为观测项照记（§3-4） | 新增，贪心遍历一步 |
| 6-5 | PASS 口径：11 视口 × 3 语 × 2 主题 × 5 任务 = **330 组全绿**；`phantomWhitelisted / hclipWhitelisted / srOnlyCarrierExempt`（判定⑧⑨视觉隐藏载体豁免命中数，评审轮新增）计数机制保留 | runSweep 汇总 |
| 6-6 | `--quick` 子集 = 1536×758 + 375×667 + 320×568（双栏 / 堆叠 / 紧凑堆叠三形态覆盖）× 90 组；`--full` = 330 组 | check-zero-scroll.mjs 两档定义处 |

### §6.2 新增 scripts/check-functional.mjs（功能正确性门禁，审计 F；零新依赖）

- **组装同款** `check-zero-scroll.mjs`：仓库外驱动目录 `WF_SWEEP_DRV` createRequire 引 playwright-core、ms-playwright 缓存探测 chrome.exe、`spawn serve-dist.mjs <cwd>/dist <port>` 自起静态服务、驱动缺失 → `SKIPPED（环境缺驱动：<缺失项>）` exit 0（不虚报 PASS）。
- **视口三形态**：1536×758（双栏）/ 1093×508（堆叠）/ 320×568（紧凑堆叠）。
- **流程**：逐视口打开 freedom → 逐核心参数改值并 Enter：月开销 2990→5000、名义回报率 4.5→6、通胀率 2→3、计划要孩子开启 + 单孩成本改值、健康预留 200000→300000、重大投入 0→100000、已有资产 0→50000 → **每次改值后 1.5s 窗内**断言三读数一致（窗语义 = **窗内达到一致即通过，非每拍一致**——评审轮实测口径：DEBOUNCE_MS=300（BasicCalculator.tsx:61）+ 动效 slow=360ms（defaults.ts:250）→ 改值后 ~900ms 内三读数稳定；改值窗轮询 ≥5 次，断言出现读数 == 推导值即通过）：
  1. hero（`.wf-big-number`）== 独立推导值；
  2. 说明句（`.wf-output-line` 容器全文）数值 == 独立推导值；
  3. 明细「合计（参考线）」== 独立推导值；另断言「精确口径参考线」行 == 费雪推导值。
- **独立推导（从表单实读值算，不硬编码默认值；已按本会话两组实测数值验证）**：
  `realPct = nomPct − infPct`；`mult = 1200 / realPct`；`critical = expense × mult + (planChildren ? childCount × childCost : 0) + health + major`。
  实测对账：2990/4.5/2/200000 → 2990×480+200000 = **1,635,200** ✓；费雪 `fisherPct = ((1+nom/100)/(1+inf/100)−1)×100`，`exact = expense×1200/fisherPct + 同上预留` → 2990×489.6+200000 = **1,663,904** ✓；5000 → **2,600,000 / 2,648,000** ✓（与 §0.2 明细表读数逐一吻合）。
- **已有资产轮为回归步骤（评审轮注记）**：已有资产 0→50000 改写 `progressInputs.currentAssets`（BasicCalculator.tsx:1054-1055），不进 `calcBaseline(baseline)` 输入（:563 `baselineInputs`、:618 调用）——hero / 明细合计 / 说明句**预期读数不变**；该轮断言口径 = 三读数与改值前一致（推导值 = 改值前基线值），防未来误把资产接进基线推导的回归步骤，非恒真断言空转。
- **叶切换复测**：堆叠档与双栏档各自完成一轮改值后，执行形态切换（缩放视口跨 1200 边界）再复测一轮改值一致性（覆盖 §1 重绑链路）。
- **失败语义**：任一断言 >1.5s 未一致 → exit 1，逐条列 参数 / 视口 / 读数 / 推导值；运行命令 `node scripts/check-functional.mjs`（不新增 npm scripts 条目，§8-C1）。

---

## §7 验收协议（落实审计 G）

1. **视觉读图（人工，不可脚本替代）**：视口 4 档 = 1920×947 / 1536×758 / 1093×508 / 320×568，× 5 任务 × zh-CN（en 抽 1536×758 全任务）逐图读图，**每图复述**：hero 读数、明细合计、任意两明细值、可见输入框数、首屏可见参数名——复述与 DOM 实测不符即 finding（证明真读图，审计盲区 6）。
2. **空白率**：定义 = `1 − (∪ 可见内容元素 rect 面积) / 页内容区面积`（内容元素 = 文本/控件/图形节点 rect 并集，页内容区 = §1.3 口径）；**>40% 即 finding**（互斥双叶式「半页空白」典型命中；审计 §4a 实测 ~55%）。
   **主会话裁决 2026-12-02（判据细化——取代裸 40% 定罪，40% 仅为探测器）**：目标是用户明确要求——零滚动、能一眼看到、至多做页面切换、核心计算器好用；P10/P14 的登记为内部决策，从属于用户要求，可按下列两律覆盖。验收按同一口径收敛：
   - **R1 分页律**：凡被分页（N>1）的槽/页，**非末页**空白 >40% 即缺陷（分页预算错了）。N 必须是「按该视口实际可用高度」的最小页数——下一页内容放得进本页剩余空白就必须合并。末页空白属自然余量不计；但末页内容不足槽高 1/3 时在页间均衡重分配。
   - **R2 隐藏律**：单页态空白 >40%，**当且仅当**同视口存在被点击/页签/翻页/展开所遮蔽、且放得进这块空白的内容或功能时，才是缺陷。确实放不进（互斥内容装不下）或根本没有隐藏内容 → 属「有意负空间」，不计 finding，但须在验收报告逐条列证（可见什么、隐藏什么、为何放不进）。
   - 验收报告把残余分两张表：「有意负空间（无隐藏内容）」逐条列证；「未解决 finding」应为空。
   - 不变的红线：零滚动（≥508 无例外）、四任务导航零改动、零新依赖、零禁词；不得拉伸卡片凑高、不得缩字号、不得加装饰性填充内容。
3. **用户旅程**：「打开 → 改月开销 5000 → 看到头条更新」在 §6.2 三视口各走一遍（脚本承载）+ 至少一次人工走查并截图留档。
4. **全矩阵**：`node scripts/check-zero-scroll.mjs --full`（330 组全绿）+ `node scripts/check-functional.mjs`（全绿）+ 既有 `npm run check:*` 八门禁全绿 + `npm run build` 零错误。
5. **双验收纪律**：视觉与功能分通道独立出证（证据目录先例 p12/p14）；任一 finding 未闭环不得宣称 PASS；期望值只许按 §8-红线 3 登记变更。

---

## §8 铁律（红线十条）与约束冲突登记

1. **不装新依赖**：`package.json`（dependencies/devDependencies）与 `src/wasm/Cargo.toml` 零新条目；playwright-core 经仓库外驱动目录引入（既有先例）；**不新增 npm scripts 条目**（保守口径，命令以 `node scripts/…` 直跑登记）。
2. **文档零禁词**：本文及实现轮全部文档/注释/文案不得出现 `apple|bytedance|tencent|cupertino|毛玻璃|液态玻璃|玻璃|阻尼|弹簧|spring|damp|glass|liquid`（实现轮收口前以 grep 全仓扫描，命中即返工）。
3. **测试期望纪律**：只许「语义有意变更 + 独立推导登记」两类期望改动；禁止为过测试改期望。本轮登记的有意变更全集：§1-1-1/1-2（880 门槛与双叶退役）、§1-1-2-7（可见性闸反转）、§2.1（例外档与回退态退役）、§3-1（迁移气泡删除）、§4-4-5（max-width 放宽）、§5（去术语改写）。
4. **零滚动无例外**：任何视口高 ≥508px（含 1093×508）零滚动条 / 零回退横幅 / 零裁切；「<580 放行滚动」例外档撤销；320×568 走紧凑档亦须零滚动。
5. **功能正确性高于一切**：改任一核心参数后 1.5s 内 hero / 说明句 / 明细合计一致，任何视口形态皆然（§6.2 门禁承载）。
6. **四任务导航 + 副行描述设计零改动**（用户点名保留）：TaskSwitcher.tsx:20-25 `TASK_NAV_KEYS` 与 `atlas.nav.*Desc` 键值、样式、交互零触碰。
7. **全站瞬态气泡**一律 `pointer-events:none` 且不得覆盖交互元素；迁移气泡删除（§3）。
8. **核心页只说人话**：§5 键级清单逐条落实；术语与公式归 principles 原理档案页。
9. **工作流不执行 git commit / push / deploy**——由主会话收口。
10. **审计事实不得弱化**：§0 复现读数与审计 §1–§6 全部实测数据为硬基线；任何条款与审计冲突时以审计为准并登记（下栏）。

**冲突登记与裁决建议**：

- **C1** 红线 1「package.json 零新条目」 vs check-zero-scroll.mjs:31 用法注释「npm run check:zeroscroll」——`package.json` scripts 区现无该条目（本会话实读）。裁决建议：不补 npm scripts，统一 `node scripts/…` 直跑；check-zero-scroll.mjs 头注释用法行随实现轮勘误（登记为注释级有意变更）。
- **C2** p6-spec §6 红线 2「宿主不可见暂停 rAF」（hooks.ts:248-252 注释在册） vs 本规范 §1-2-7「不可见即落值」。裁决建议：**反转并登记有意变更**——陈旧读数属功能正确性红线（优先级更高，§8-5），动效省帧让位；hooks.ts 注释与 p6-spec 登记处随实现轮补注记。
- **C3** 「气泡不得覆盖交互元素」 vs 组件库 Message 仅 top/bottom 两挂点（App.tsx:352 注释实读 interface.d.ts），顶栏/切换条/页内容三带之外无恒空带。裁决建议（评审轮按 §0.3 实测改写）：**「拦截不可能」双口径落地 = §3-2 静态样式硬底（wrapper/item 选择器实测可命中、生效后经继承全链 none，§0.3-②）+ 判定⑩穿透采样（带内交互元素中心点顶层命中不得为气泡链节点，§6.1-6-4）**；几何零相交降为观测项不判挂（实测任何视口气泡带内恒有交互元素，几何口径不可达，§0.3-③）——原「拦截不可能 + ⑩几何计数 = 0」双口径自相矛盾（几何口径会把全部气泡调用点逼进内联改造、令 `presets.appliedHint` 气泡消失，判定⑩失去触发载体），随本轮废除；穿透采样挂的调用点改按钮内联轻确认（§3-4 先例），禁止保留覆盖态。
- **C4** 红线 4「≥508 零回退横幅」 vs 既有回退通道对「清单外极端档（H<508、env>0 机型）」的登记用途（App.tsx:116-119 注释）。裁决建议（评审轮按 §2-1/§2-3 同步收窄）：通道**保留但触发阈值收窄 580→508**（§2-1）——矩阵内数学不可能触发（矩阵最低档 1093×508，508 不 < 508），红线 4 不受扰动；矩阵内任何命中即 finding（§2-2）；H<508 清单外档「放行滚动 + 明示横幅」为登记合法形态（禁静默裁切原则延续）——§2-3 退役范围已同步收窄（样式块与横幅分支保留为 H<508 专用），C4 与 §2 不再互相拆台。
- **C5（主会话裁决 2026-12-02）** P14 IC-2 ADR-001「MC 结果空态三点共轴单列 + EmptyRulerArt size 56 不缩放 + A2 定宽 464」 vs §7-2 空白率（risk 空态 53–80%）。裁决：**保留三点共轴空态与现有 IA**（不做自动运行、不并排参数面板），仅在空态列内加一行只读参数摘要（取自当前 inputs，例「将模拟 10,000 条路径 × 30 年 · 均值 4.5% · 波动 12%」）让空白承载信息；红线不变——EmptyRulerArt size 56 不缩放、464 宽、1093×508 零溢出、en / zh-Hant 不碰撞。做完仍超 40% → 动作前空态属有意负空间，按 §7-2 R2 列证。
- **C6（主会话裁决 2026-12-02）** P14 IC-3「principles 内容定格、余高以页底画布负空间呈现」 vs §7-2（principles 页级 56–74%）。裁决：**覆盖至必要程度**——分页预算 = 该视口实际可用高度，卡片可随内容增长到可用高度为止（整节装得下就保持内容高，这不是 P14 退役的那种「阅读体撑满页框」拉伸），页数须为最小（§7-2 R1）。双栏「索引 + 正文」属 IA 变更，本轮不做，登记为后续候选。做完后其余页签内容属互斥、放不进 → 有意负空间。
- **C7（主会话裁决 2026-12-02 / 2026-12-03 补录）** P10 §1.0「等高槽——槽外固定区恒定时槽高恒定，内容切换等高互换」 vs §7-2（freedom 双栏左右卡 40–55%，用户头号投诉 P0）。裁决：**判缺陷，覆盖**——双栏态凡等高槽已为展开态预留高度且零溢出的视口档，核心参数（回报/通胀 + 实时区）默认展开；敏感性图若同样在预留高度内被入口行遮蔽且放得下，也默认可见。逐档实测后再开启，不许假设「仅高屏」。2026-12-03 补录：1536/1366 档预留组（子女/健康/买房）装不进同屏时，废弃语义混淆的折叠文字钮，改为等高槽正上方显式两段 SegBar（`回报与通胀` ⇄ `子女·健康·买房`，与右卡同族）；高视口两组同屏时不渲染切换条（消除误点收起空腔孤态）。check-functional 改为读取实际态辅助函数。此后仍有空白且确无隐藏内容 → 有意负空间。
- **C8（主会话裁决 2026-12-03 #9，登记不做）** 自由刻度敏感性龙卷风图横轴取 0–220 万使柱体只占中段、行标签离柱体约 500px——登记为后续迭代候选，本轮不动。

---

## §9 评审意见处置表（2026-11-30 独立评审 F1–F7 逐条处置）

复核方式声明：运行时数据两类来源——(a) 评审会话独立复现（hero bug 13/13 恒旧值，协议同 §0.1、chromium-1228、dist = 干净源码 5653005 构建，材料在案）；(b) 本修订会话以同款协议重测（探针 `F:/ZCodeData/p16-revrev/probe-revision.mjs`、读数留档 `revision-findings.json`，均仓库外，全录 §0.3）；静态引用逐条重读源码核验（下表「核验」列）。**七条意见全部成立采纳，无不成立条目**；PASS 面（评审核过成立的证据面①–⑩）对应条款未改动，仅按其③注记语义细化、其⑦维持 C1 现状。

| # | 意见 | 结论 | 处置落点 | 核验（本会话执行） |
| --- | --- | --- | --- | --- |
| F1 | 判定⑧⑨误杀 `.wf-sr-only` 视觉隐藏载体（阻断） | 成立，采纳 | §6.1-6-2/6-3 增「视觉隐藏载体」构造性豁免（computed clip-path 全裁 ∪ client 面积 ≤2px 且 overflow 含 hidden；沿文本归属元素祖先链遍历，与 aria-hidden 豁免并列、零计数口径）+ `srOnlyCarrierExempt` 计数入汇总（6-5）；豁免遍历口径明示 = 判定⑦步 3 `inEllipsisCarrier` 同构（zero-scroll-check.mjs:144-149）；§2.2-1 注记豁免保障 | 实测 BasicCalculator.tsx:1091 在册实例：盒 1×1、文本 rect 170.4×18、自身即 overflow:hidden 祖先客户区 1×1（§0.3，与评审读数逐位一致）；grep 在册渲染点 9 处全数命中；global.css:1602-1610 定义实读（position:absolute + 1px + margin:-1px + overflow:hidden + clip-path:inset(50%) + nowrap） |
| F2 | 判定⑩几何零相交不可达，且与 C3「拦截不可能 + ⑩计数=0」双口径互斥（阻断） | 成立，采纳 | 判定⑩改双断言：①气泡全链 computed pointer-events none + ②带内交互元素中心点 `document.elementsFromPoint` 穿透采样（顶层命中为气泡链节点即挂）；几何相交降为观测项照记不判挂（§6.1-6-4、§3-4）；C3 裁决改写、废除「几何计数 = 0」半边，`presets.appliedHint` 气泡保留为判定⑩触发载体 | 实测：top 气泡带 @1536×758 与 @320×568 各与 9 个交互元素相交（切换条 tab×5 + select×2 + switch + 按钮）；wrapper 裸类 `arco-message-wrapper`(+`-top`/`-bottom`) 在位、§3-2 选择器可命中；基线 pe = wrapper none / `.arco-message` auto；elementsFromPoint 顶层命中 = 气泡本体（§0.3）。评审输入叶 bottom 带 6 交材料在案，本会话未逐点复现（fresh-context bottom 气泡落于结果叶实测 0 交——与「相交随页面状态而定」不矛盾，不影响「几何口径不可达」结论） |
| F3 | §3-3 清单漏登记 8 处瞬态调用点（高） | 成立，采纳 | 清单补全至迁移删后 15 处并逐点标挂载页：新增 ReversePanel.tsx:478（算例按钮第二条渲染路径）+ ScenarioPanel.tsx:292/:296/:298/:304/:310/:336/:337（pro scenario 页签 AdvancedPanel.tsx:72 与 risk scenario 叶 RiskPage.tsx:56 双活跃挂载）；清单权威口径改 `grep -rnE "Message\\.|Notification\\.|Toast\\." src/`（16 调用行−迁移 1 = 15；3 注释行不计），防清单漂移 | grep 全仓实测 16 处调用行与评审逐一吻合；两个挂载点实读（AdvancedPanel.tsx:72、RiskPage.tsx:56） |
| F4 | §1.3 chrome 常数与 §1.4 页高列被实测证伪，移动档 +13~+27 冒进（高） | 成立，采纳 | §1.3 公式按实测常数重写：桌面 H−113 / 移动 H−141 / 320 档 H−155.3（预算取保守值 413）+ CSS 注释脱节登记（`--wf-topbar-h:56px` vs 实测 29/73；「48/56 锁定」:474/:569 vs 实测 44/58.3，注释级勘误）；§1.4 页高列全表重算（桌面 +39 保守方向、移动纠正冒进方向）；§2.2-6 新增切换条紧凑条款（折行 58.3 → 目标 ≤48px） | 本会话 11 视口 chrome 实测与评审读数全组一致：947→834 / 1046→933 / 854→741 / 758→645 / 767→654 / 635→522 / 631→518 / 508→395 / 667→526 / 640→499 / 568→413（§0.3） |
| F5 | §8-C4 与 §2-3 冲突：全退役后 C4 通道失去承载、登记语义悬空（中） | 成立，采纳 | 采评审方案一（收窄退役范围）：§2-1 阈值 580→508、§2-2 双模语义（矩阵 = 泄漏哨兵 / H<508 = 通道承接「放行 + 明示、禁静默裁切」）、§2-3 样式块与横幅分支保留为 H<508 专用 + C4 裁决同步改写——矩阵内数学不可能触发（最低档 508 不 < 508），红线 4 不受扰动 | 审计 §7-B 复读确认审计只要求撤 <580 例外档与矩阵下探至 1093×508/320×568，未要求删除 H<508 通道——收窄方案不弱化审计硬基线；App.tsx:116-119/:124-126/:133/:156-158 实读（belowFloor 分支即 580 阈值载体） |
| F6 | 堆叠档槽页高度零预算，最紧档裁决被推给返工（中） | 成立，采纳 | §1.4 堆叠表增「槽页预算」列（243/430/403/245 = 页高 − hero 带总高）并写明承载与互斥口径：明细/敏感性经入口行进入、与输入区互斥让位（§1-1-2 增槽页态注记：状态在 store 零丢失、hero 输出卡恒挂载不受影响）；明细 2 行×44 + SlotPager ≤44 = 132 ≤ 243/245 逐行入表 | 预算算术按 §0.3 实测页高执行（395−152=243、526−96=430、499−96=403、413−168=245）；SlotPager 等高互换既有机制 BasicCalculator.tsx:552-556 实读（isNarrow 分页 + Pager） |
| F7 | 引用与实况小偏差三处（低） | 成立，采纳 | ① §0.2/§1-1-4 勘误改双落点（:671 实文「同位保留」+ :18 文件头「重挂，语义保留」；结论不变）；② §1.3 宽口径改引 :592（max-width）/:594（padding）、margin-top 改引 :621，§4-4-5 改引 :592；③ §6.2 增「已有资产轮预期读数不变」回归注记（防未来误接线的回归步骤，非恒真断言空转） | ① :671/:18 实读比对；② grep 实位（:592 max-width、:594 padding、:621 margin-top）；③ :563 `baselineInputs` / :618 `calcBaseline(baseline)` / :1054-1055 `progressInputs.currentAssets` 实读——资产不进基线推导，hero/明细/说明句按设计不变 |
