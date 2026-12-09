# P20 实现规范（草案）：可信度与可移植性——假设透镜 · 模型卡 · 可打印报告 · 对账段 · 情景导出

| 项 | 值 |
| --- | --- |
| 文档性质 | 施工规范草案（只读调研后产出；本文档轮次零施工，不写实现代码）。覆盖 handover §9.3 P20 的 **①②④⑤⑥** 五项；③（计划导出 v2）与 ⑦（发布收口）已完成 / 已覆盖，不纳入 |
| 输入物（起草会话全读） | `docs/handover.md`（§9.3 路线图、§6.5 体积基线、§6 M-15）；`src/data/insights.ts`、`src/data/defaults.ts`、`src/data/pensionParams.ts`、`src/data/freshness.ts`；`src/components/fields.tsx`、`src/components/PlanFileActions.tsx`、`src/components/advanced/InsightsPanel.tsx`、`src/components/advanced/ScenarioPanel.tsx`；`src/i18n/locales/zh-CN.ts`（insights / plan / atlas 区）；`scripts/check-i18n-budget.mjs`、`scripts/check-lifecycle.mjs`、`scripts/check-currency.mjs`、`scripts/check-size.mjs`、`scripts/check-naming.mjs`、`scripts/plugins/purgeArcoCss.ts`；`src/styles/global.css`（@media print 块）；`src/App.tsx`、`src/main.tsx`、`src/services/planFile.ts`、`src/services/share.ts`（ShareState 形状）、`src/services/finance.ts`（导出面）；佐证补读 `docs/p9-spec.md`、`docs/p16-spec.md`、`package.json` |
| 体积基线 | handover §6.5：P19 ①③ 后 dist 总和 **1,620,937 B / 2,000,000 B（余量 379,063 B）**；资产 `index-1im_nRy_.js` 1,073,512 / `index-Dcet4nTS.css` 172,095 / `finance_core_bg-J67wWqle.wasm` 366,746。本文全部预算以此为起点；施工第一步必须 `npm run build && npm run check:size` 实测复核（后台门禁可能已改写 dist，handover 读数不作实时值） |
| 范围红线 | 四任务导航 IA / 路由 / 键盘语义零改动（handover §1 硬约束 3）；四任务五条目（原理档案 E1–E5 ≤5）不增删，只允许既有条目内加段（先例：E5 已承载声明迁入 + 数据时效清单 + 模型卡，InsightsPanel.tsx:493-531）；不新增运行时依赖（package.json 零增量）；`src/wasm/**` 逐字节不动（五项全部零 Rust 触面）；零滚动与量测分页纪律对原理档案不留例外（handover §1 硬约束 1）；check:naming 禁词（check-naming.mjs:13）对本文与全部新增文件零命中 |
| 期望纪律 | 全部新增数值锚点以 scripts/check-lifecycle.mjs 既有断言值为准（其本身是独立推导产物，p9-spec §4）；本文不引入任何新期望值，只有「把既有锚点搬到用户可见处」 |

---

## §0 总览与批次划分

| 项 | 内容 | 一句话方案 | 预估字节增量 |
| --- | --- | --- | --- |
| P20 ⑥ | 情景对比表机器可读导出 | ScenarioPanel 导出图片旁加「导出 CSV」；数据源 = 屏显同一 `shownCols`；Blob + a[download] 零依赖 | ≈ 1 KB |
| P20 ② | 模型卡与已知限制 | 模型卡 v0.2 结构化扩写（用途 / 方法 / 输入输出 / 边界 / 已知限制 / 不做清单），放原理档案 E5 既有模型卡段（page 变体） | ≈ 3 KB |
| P20 ④ | 可打印报告 | 纯 `@media print` 重构：打印时渲染隐藏的「报告文档」DOM（跨任务关键输入与结果 + 标题/日期/参数表），打印样式只显示它 | ≈ 8 KB |
| P20 ① | 假设透镜 | 新数据层 `src/data/assumptions.ts`（13 个默认值 → 台账条目）+ 台账三语键迁移 + `NumberField` 增 `lensId` 可选 prop（Tooltip 结构化内容，零新组件） | ≈ 18–20 KB |
| P20 ⑤ | 对账段 | 原理档案 E1 新增「独立推导对账」段（page 变体）：锚点值数据层单源化（check-lifecycle 同源）+ 页内按需复算本机引擎 + 一致标记 | ≈ 5 KB |
| 合计 | — | — | **≈ 35–40 KB**（余量 379 KB，占比 ~10%） |

**建议施工顺序与批次（locale 三份文件是唯一共享资源，按批串行；批内可并行）**

- **批 1（先做最小项，热身 + 回收字节会计口径）**：⑥ 情景 CSV（ScenarioPanel.tsx 单文件 + locales scenario 区）∥ ② 模型卡扩写（locales insights 区 + InsightsPanel 模型卡段）。两批动的 locale 键区不相邻（scenario 区 :763-802 vs insights 区 :229-316），可由两路并行施工、locale 由主会话合并（handover §6.5 三路并行先例，文件边界零冲突）。
- **批 2（台账三语基建，①的前置）**：locales 新增 `insights.lens.*` 键区（纯新增，与批 1 不冲突）+ `src/data/assumptions.ts` 新文件 + check-data 扩展（zh 一致性防漂移断言）。
- **批 3（①透镜 UI）**：fields.tsx `lensId` prop + AssumptionTip + 四处宿主接线（BasicCalculator / PensionPanel / MonteCarloPanel / LoanPanel / AccumulationPanel）+ global.css 少量样式。依赖批 2 键在位。
- **批 4（④打印报告）**：新组件 `src/components/PlanReport.tsx` + App 接线 + global.css 打印块重写。与批 2/3 文件零交集，可并行；仅 global.css 与批 3 共享（不同区段，追加块）。
- **批 5（⑤对账段）**：`src/data/reconciliation.ts` 锚点数据 + check-lifecycle 改造为取数于该文件（断言区段零 diff）+ InsightsPanel E1 新段。与批 3/4 并行（InsightsPanel 与 ② 共享文件——若 ② 在批 1 已收口则无冲突；否则 ⑤ 排 ② 之后）。

每批收口统一跑：`npm run build`（含 tsc）→ `check:size` → `check:share`（三语键集自动覆盖新键）→ `check:i18n`（新增登记行）→ `check:data`（①⑤ 扩展后）→ `check:lifecycle`（⑤ 改造后）→ `check:zero-scroll --full`（原理档案 / 报告 DOM 触面后至少一次）→ 主会话亲读 2x 截图（handover §10 纪律：门禁全绿不是验收）。

---

## §1 P20 ① 假设透镜（每个默认值可点开看来源 / 年份 / 口径 / 局限，三语）

### §1.1 现状与出处（file:line）

- **台账已有结构、只有简中**：`src/data/insights.ts:22` 三级核证类型（official / media / video）；`:25-36` `InsightEntry`（value / source / year / scope / verification 五字段）；`:55-146` `INSIGHT_CHAIN_STEPS` 10 环（存款利率 → 480 乘数）；`:149-166` 市场消费 2 条；`:169-178` 分城市育儿 4 条；`:181-206` 医疗 3 条。文件头 `:14-17` 明文纪律「value / source / year / scope 为简中数据口径（**不入 i18n**，同 presets.note 惯例）」——P20 ① 要兑现三语，**必须登记推翻这条惯例**（见 §1.5 风险）。
- **i18n 里已有的只是环节标签**：zh-CN.ts:247-256 `chainDeposit1y`…`chainMultiplier` 十个 labelKey（en.ts:272-281 同构）；`:257-259` 三个核证 Tag 键。zh-CN.ts:5-8 语言资源文件头同样声明「数据层来源注释暂不纳入多语言」。
- **默认值键与消费方**：`src/data/defaults.ts:37-47` `BASELINE_DEFAULTS`（monthlyExpense 2990 :39、costPerChild 580000 :42、healthReserve :43、majorInvestment :44、nominalReturnPct 4.5 :45、inflationPct 2.0 :46）；`:105-110` LOAN_DEFAULTS（3.9%）；`:127-137` MONTE_CARLO_DEFAULTS（σ 12 / σ 1）；`:186-197` PENSION_DEFAULTS（contribIndex 0.6 :193、avgMonthlyWage = 锚点 :195）；`:201-216` ACCUMULATION_DEFAULTS（同 σ）；`:229-247` FX_RATE_SNAPSHOT（含 @data-meta :229）。养老金锚点 `src/data/pensionParams.ts:63` `PENSION_AVG_WAGE_ANCHOR_CNY = 10787`（来源注释 :57-62 在案）、计发月数表 `:27`。
- **透镜可复用的展示位**：`src/components/fields.tsx:49` NumberFieldProps.tooltip + `:236-244` `FieldTip`（Arco Tooltip，trigger `["hover","focus"]`、tabIndex=0、aria-label 直读全文——键盘可达先例，p4-spec §7 A5）。字段级 ⓘ 已遍布各面板，透镜锚点直接落同一标签行。
- **无 Popover / Drawer 先例**：grep src/ 零命中；main.tsx:23-48 按需 CSS 只引入 20 组件（Tooltip :47 在册，Popover 不在册）——引 Popover = 新组件 JS + 新 style/css.js 引入，且 purgeArcoCss 的 denylist 机制要求逐组件复核（scripts/plugins/purgeArcoCss.ts:31-45）。

### §1.2 方案与选型理由

**数据结构**：新文件 `src/data/assumptions.ts`，透镜登记表 = `Record<LensId, LensEntry>`：

```ts
interface LensEntry {
  /** 字段名（复用宿主既有标签键，登记表不重复存） */
  hostLabelKey: string;
  /** 台账四字段 + 局限，全部走 i18n 键（insights.lens.<id>.value / .source / .year / .scope / .limit） */
  valueKey: string; sourceKey: string; yearKey: string; scopeKey: string; limitKey: string;
  /** 核证等级（复用 InsightVerification 三枚举与 insights.tag* 三键） */
  verification: InsightVerification;
  /** 可选：指向 insights.ts 台账条目的 labelKey（有则页面 E2 同条目可互指；无则空） */
  chainRef?: string;
}
```

13 个第一批目标（默认值键 → lens id → 台账条目来源），逐个列出：

| # | 默认值（出处） | lens id | 核证 | 台账内容来源 |
| --- | --- | --- | --- | --- |
| 1 | 月开销 2,990（defaults.ts:39） | `lensMonthlyExpense` | official | INSIGHT_MARKET_ENTRIES[1]（insights.ts:159-165，35,869 元/年取整） |
| 2 | 名义回报 4.5%（defaults.ts:45、:130、:206 三处同源） | `lensNominalReturn` | video | INSIGHT_CHAIN_STEPS chainNominal（insights.ts:110-118） |
| 3 | 通胀 2.0%（defaults.ts:46、:132、:208） | `lensInflation` | video | chainInflation（insights.ts:119-127，含 2022–2025 实际 CPI 对照） |
| 4 | 单孩成本 580,000（defaults.ts:42） | `lensCostPerChild` | media | INSIGHT_CHILD_COST_REGIONS（insights.ts:169-178，报告原文 53.8 万 vs 视频示例 58 万的勘误一并进局限） |
| 5 | 健康预留 200,000（defaults.ts:43） | `lensHealthReserve` | video | INSIGHT_HEALTH_ENTRIES[1]（insights.ts:190-197，保守区间 15–50 万） |
| 6 | 重大投入 0（defaults.ts:44） | `lensMajorInvestment` | video（工程默认） | 新写：无外部来源，用户自行填写大额一次性支出 |
| 7 | 孩子数 0（defaults.ts:41） | `lensChildCount` | video（工程默认） | 新写：默认不计划要孩子的首屏口径（参考线 = 2990 × 480 + 200,000） |
| 8 | 社平工资锚 10,787（pensionParams.ts:63） | `lensPensionWage` | official | NBS 2025 城镇非私营 129,441 元/年 ÷ 12 取整（2026-05-15 发布，官方直读；私营 71,590 对照进局限） |
| 9 | 计发月数 139（pensionParams.ts:27，60 岁档） | `lensPensionMonths` | official | 国发〔2005〕38 号附表（60→139、55→170、50→195）；局限：2005 年表定口径未随延迟退休调整 |
| 10 | 缴费基数指数 0.6（defaults.ts:193） | `lensContribIndex` | media | 多数省份缴费基数下限 ≈ 社平 60%；局限：按本人缴费工资核定的简化 |
| 11 | 回报波动 σ 12% / 通胀 σ 1%（defaults.ts:131-133、:207-209） | `lensReturnVol` | video | 规划假设；局限：σ 无权威单一来源，12% 量级参照宽基股指长期波动，不代表未来 |
| 12 | 贷款利率 3.9%（defaults.ts:107、:116） | `lensLoanRate` | video（占位） | 常见房贷参考占位值（defaults.ts:104 注释「待数据研究员校准」原文入局限） |
| 13 | 汇率快照（defaults.ts:230-247） | `lensFxSnapshot` | snapshot | open.er-api.com，接口时点 2026-11-20（@data-meta :229 在案）；局限：离线快照随实施时点冻结 |

**展示机制选型（Tooltip 结构化内容，弃 Popover/Drawer）**：

- 选 **A（推荐）**：`fields.tsx` 新增 `AssumptionTip`（Trigger = Arco Tooltip 既有组件，`trigger={["hover","focus","click"]}`，content = 结构化 ReactNode：核证 Tag + 值 + 来源 / 年份 / 口径 / 局限四行）。理由：① Tooltip JS 与 CSS 已在产物内（main.tsx:47），零新组件字节；② 与 FieldTip 同一交互家族（键盘 focus 可达先例 fields.tsx:236-244），新增 click 触发满足「点开」与触屏；③ 覆盖层零布局高度，不触碰零滚动几何（P5 §5「全文下沉 FieldTip」先例已在 330 组矩阵在册）；④ 长文多行豁免登记有先例（check-i18n-budget.mjs:192-196「FieldTip / 口径句长文多行折行档」豁免注）。
- 备选 B（Popover/Drawer）：交互更强（可内滚、可带关闭钮），但要新引组件 + style/css.js + purge 复核 + 弹层容器键盘语义（App.tsx:352 Esc 分支需扩），字节与风险都更高——登记为 P23 候选，本轮不做。
- **触发位**：`NumberFieldProps` 增可选 `lensId?: string`；有值时在标签行 FieldTip 旁渲染第二个图标触发器（样式类区分，aria-label = 新键 `insights.lens.open`，插值字段名）。宿主接线第一批五处：BasicCalculator 基线五参数 + 反向卡同名字段（复用同一 lensId）、PensionPanel（社平 / 计发月数 / 缴费指数三字段）、MonteCarloPanel 与 AccumulationPanel（σ 两字段）、LoanPanel（利率）。CurrencySection 汇率快照区复用既有 tooltip，只挂 lensFxSnapshot 引用句，不加触发器（零布局变化）。
- **双源防漂移**：insights.ts 数据层本轮**不删不改**（E2 面板渲染与 freshness labelKey 匹配不动，InsightsPanel.tsx:124-153 / freshness.ts:43-50 依赖现状）；assumptions.ts 只存 i18n 键不存值。zh-CN 键值必须与 insights.ts 被引用条目的字段逐字相等——由 check-data 扩展断言承载（§1.6）。

### §1.3 改动文件清单（预估）

| 文件 | 改动 |
| --- | --- |
| `src/data/assumptions.ts`（新） | 13 条 LensEntry 登记表（纯键引用 + verification + chainRef，零文案值） |
| `src/components/fields.tsx` | `lensId` prop + `AssumptionTip` 组件（≈ +50 行） |
| `src/components/BasicCalculator.tsx` | 基线五参数与反向卡同名字段挂 `lensId`（7 处 prop） |
| `src/components/advanced/PensionPanel.tsx` / `MonteCarloPanel.tsx` / `AccumulationPanel.tsx` / `LoanPanel.tsx` | 各 1–3 处 prop |
| `src/i18n/locales/{zh-CN,zh-Hant,en}.ts` | `insights.lens.*` 新键区 ≈ 70 键 ×3 语 |
| `src/styles/global.css` | `.wf-lens-tip` 内容排版 ≈ +15 行 |
| `scripts/check-data.mjs` | zh 一致性断言（§1.6） |

### §1.4 三语键清单与预算

- 触发器与骨架 6 键：`insights.lens.open`（「查看「{{name}}」的默认值依据」）、`.title`（「默认值依据」）、`.sourceLabel`（「来源」）、`.yearLabel`（「年份 / 时点」）、`.scopeLabel`（「口径」）、`.limitLabel`（「局限与注意」）。核证 Tag 复用 `insights.tagOfficial/tagMedia/tagVideo`（zh-CN.ts:257-259）。
- 台账键：13 目标 × {value, source, year, scope, limit} = 65 键（childCount / majorInvestment 两条工程默认的 value 取「0（默认值）」形态）。**登记口径**：全部 `insights.lens.*` 键按「长文多行折行档」入 check-i18n-budget.mjs 豁免注（:192-196 先例），不入 BUDGET 硬表；仅 `insights.lens.open` 插值档按行 15 整行短句式登记（上限 CJK 21 / en 42，:131 推导式先例）。
- 字节：zh 约 13 × 160 字 × 3 B ≈ 6.2 KB + zh-Hant ≈ 6.2 KB + en ≈ 13 × 200 字 ≈ 2.6 KB + 键名 70 × 3 × ~30 B ≈ 6.3 KB → **≈ 21 KB**（i18n 部分）；连同数据映射与组件 ≈ **18–22 KB**（§0 表取 18–20 KB 计盘，上限 25 KB 硬线照 p9-spec §8.3 同款纪律：超线先回收再裁条目，候选裁撤序 = lensChildCount / lensMajorInvestment 两条工程默认并入宿主 tooltip）。

### §1.5 字节预算估算

见 §1.4；wasm +0（零 Rust 触面）；主 JS 增量 = assumptions.ts 映射 + AssumptionTip + 接线 ≈ +2.5 KB；CSS ≈ +0.4 KB。

### §1.6 验证计划（复用 + 新增）

- 复用：`check:share` 断言 5（三语键集一致，自动覆盖新键）；`check:i18n`（新登记行）；`check:zeroscroll --full`（透镜触发器落在既有字段标签行，330 组回归——触发器图标属新增可见元素，须全矩阵复测）；`check:a11y` / `check:naming`。
- **新增（check-data 扩展，静态门禁）**：esbuild 打包 `assumptions.ts` + 三语 locales + `insights.ts`，断言：① 每个 `chainRef` 指向的 insights 条目存在；② zh-CN 的 value/source/year/scope 键值与被引用 insights 条目字段**逐字相等**（防双源漂移的硬闸）；③ lens id 与宿主接线存在性（源码字面匹配，check-param-sync 机制 B 同风格，check-param-sync.mjs 在册先例）。
- 行为探针（主会话，仓库外 playwright 先例 p16m-audit.mjs）：三语各切一遍 → 点开 2 个透镜 → 断言内容含核证 Tag 与四行标签、无裸键渲染；320×568 触屏宽度下 click 触发可达、Esc/外点收起。
- 变异验证（handover §10 纪律）：把 check-data 一致性断言临时改错一个字，门禁必须判挂。

### §1.7 风险与登记项

- **惯例推翻登记（必做）**：zh-CN.ts:5-8「数据层来源注释不入多语言」与 insights.ts:14-17「value / source / year / scope 简中口径不入 i18n」两处头注释，随实现轮改写为「透镜台账键（insights.lens.*）自 P20 起三语；数据层本体仍简中，一致性由 check-data 断言」——属有意变更，登记进 docs/data-dictionary.md 对应条目。
- 触屏可达性：Tooltip 的 click 触发在 iOS Safari 无 hover 态，依赖 click/focus——探针必须覆盖 320×568 实测，不假设可用。
- 长内容在小视口的遮挡：Tooltip 弹层在 320 档可能盖住触发器自身——在册覆盖层豁免口径（P16 §3 / 判定⑩穿透采样）不受影响，但内容宽度需 CSS 上限（max-width + 折行），实测后定值。
- 双源漂移是结构性风险（insights.ts 与 locales 各存一份简中文案），硬闸 = check-data 断言；若后续轮把 E2 面板也迁到键渲染（单一事实来源），登记为 P23 候选并删本断言。

---

## §2 P20 ② 模型卡与已知限制

### §2.1 现状与出处（file:line）

- 模型说明现有三键：zh-CN.ts:313-315 `modelTitle`（「模型卡 · v0.1」）/ `modelBody`（用途 + 输入 + 输出一段话）/ `modelLimits`（边界声明一段话）；en.ts:349-351 同构。
- 渲染位唯一：`InsightsPanel.tsx:292-300` `modelCardSection`，仅原理档案页变体（`page=true`）E5「声明」条目第 2 页渲染（`:516-517` `page && noticePage === 1` 分支）；pro 页签槽变体（page=false）不渲染。handover §9.5「风险页一段 modelBody」的表述与现状不符（RiskPage grep 零命中）——以 InsightsPanel 实况为准，本文据此勘误登记。
- 原理档案「声明」段 = Footer 两行迁入（`app.footerDisclaimer` / `app.footerPrivacy`，InsightsPanel.tsx:499-502 键复用不改名，文件头 :3 注释在案）。

### §2.2 方案与选型理由

- **放原理档案 E5 既有模型卡段原地扩写**（不放风险页、不加新条目）：E5 已是「声明 + 模型卡 + 数据时效清单」的归宿，IA 零变化；page 变体分页按 R1 最小页数自适应（p16-spec §8-C6），内容增长由既有量测分页承载。
- **v0.1 一段话 → v0.2 结构化六节**（扩写 + 拆分，不丢现有语义）：`modelTitle` 值升版；`modelBody` / `modelLimits` **退役**（三语同步删键——键集一致门禁自动承载），新键七枚逐节承载（§2.4）；渲染为小节标题 + caption 阅读段（复用 `.wf-entry-reading` 既有类，InsightsPanel.tsx:11-13 渲染压缩先例）。
- 内容口径（简中基准，三语同构改写）：① 用途与定位（承 modelBody 前半）；② 方法（确定性现金流 + 生命周期装配 + 蒙特卡洛正态/历史自助 + 三类支取策略 + 序列对照——对应四任务实际能力）；③ 输入与输出清单（承 modelBody 后半）；④ 适用边界（承 modelLimits）；⑤ 已知限制（税表 JP/SG/AU/CA 为 2025 口径且复核受限 handover M-10；敏感性单变量；长寿风险以固定年限表达、无生命表；养老金简化两层公式不含记账利率与计发基数增长——P22 前口径）；⑥ 不做什么（不构成投资/税务/法律建议、不预测市场、不推荐产品、无账户无后端）。

### §2.3 改动文件清单（预估）

| 文件 | 改动 |
| --- | --- |
| `src/i18n/locales/{zh-CN,zh-Hant,en}.ts` | insights 区：删 2 键（modelBody / modelLimits）、改 1 键值（modelTitle → 「模型卡 · v0.2」）、增 7 键 |
| `src/components/advanced/InsightsPanel.tsx` | modelCardSection 改结构化渲染（≈ +25 行；分页页数常量不动——由 R1 最小页数自适应） |

### §2.4 三语键清单与预算

`insights.modelPurpose` / `.modelMethod` / `.modelIo`（输入输出合并一节）/ `.modelBoundaries` / `.modelKnownLimits` / `.modelNotDo` / `.modelDataNote`（数据时点与三级核证指引，指向 E3/E4）。7 新键 ×3 语 ≈ 2.6 KB（en 略长）；删 2 键回收 ≈ −0.9 KB；净 **≈ +1.8 KB**。长文多行档豁免登记（check-i18n-budget.mjs:192-196 先例），零硬表新增。

### §2.5 字节预算估算

 locales +1.8 KB、InsightsPanel +0.6 KB ≈ **+2.5 KB**（§0 表取 3 KB 上限计盘）。

### §2.6 验证计划

- 复用：`check:share`（删键后三语键集一致自动判验——删键漏一边即挂）；`check:i18n`（BUDGET 无 model* 行，零扰动）；`check:zeroscroll --full`（E5 内容变长 → 页数自适应，330 组回归）；`check:naming`。
- 新增探针：主会话读图——原理档案 E5 翻至模型卡页，三语各一遍，断言六节标题齐、无裸键；en 320×568 档模型卡页不分页裁切（compactEnFormula 分页矩阵在 InsightsPanel.tsx:165-177 的既有判定族不受影响，须实测）。
- 变异验证：无（纯内容项，以键集门禁 + 读图承载）。

### §2.7 风险与登记项

- E5 页数在部分视口 +1（内容变长）——原理档案「不留例外」红线由量测分页 + 330 组矩阵承载；若某档 3→4 页触发 R1 尾页均衡异常，按 p16-spec §7-2 裁决口径处置并登记。
- 「已知限制」表述须与 handover §6 在册缺陷/登记项对齐（M-10 税表、L-12 空态语气等），不得宣称已修复——收口时由主会话逐句对照。
- modelBody/modelLimits 删键属既有键退役：三 locale 必须同轮同步，中途构建会被 check:share 判挂（p18b 中止先例，handover §6.3——删键与预算登记须同轮落地）。

---

## §3 P20 ④ 可打印报告

### §3.1 现状与出处（file:line）

- 打印按钮 = 裸 `window.print()`：`PlanFileActions.tsx:68-70`（导出/导入/打印三按钮 ：62-71）；该组件仅挂在自由刻度页两处（BasicCalculator.tsx:1368、:1550——堆叠与双栏两形态各一）。
- 打印样式现状：`global.css:2466-2479` `@media print` 单块——隐藏 header/按钮，放开 overflow/height，`*` 强制黑白；**没有报告文档概念**。
- M-15 实测（handover §6 表 :208 与 §6.3 实测表 :358-368）：每次只出当前任务当前分页一页快照（自由刻度 1 页约 1/4 版面、原理档案只出第 1/3 页、专业模式第 1/2 页；无标题、无日期、无参数汇总、无跨任务结果；残留孤立页码「1/4」）。根因：量测分页只把当前页挂进 DOM + `@media print` 只按屏幕 DOM 裁。
- 计划文件 v1 已有数据：`planFile.ts:4-6`（format/version/上限 64KB）、`:9-19` serialize（载荷 = `encodeShareState`，**不透明分享编码、只有输入没有结果**——P20 ③ 已完成项的结论，handover §9.5 :549）；ShareState 21 键形状见 share.ts:86-122。
- 任务路由：App.tsx:41-48 DIGIT_TASKS + :641-701 五任务页容器（hidden 非卸载、visitedTasks 首展挂载 :286-288）。

### §3.2 方案与选型理由

**两案对比**：

- **案 a（推荐）：纯 `@media print` 重构 + 打印时渲染「报告文档」DOM**。点击「打印」→ 组装报告数据（store 切片 + 既有 `calc*` 服务，finance.ts:306-468 导出面零新增）→ `flushSync` 渲染隐藏报告根 → `window.print()` → `afterprint` 卸载。屏幕态零 DOM（不渲染），零滚动几何零扰动。打印 CSS：`html[data-wf-print]` 门闩 + `@media print` 只显示 `.wf-report` 子树、隐藏全部任务页。
- 案 b：新增「导出打印视图」路由态（如 `?print=1`）。弃决理由：① routeState.ts 解析链与深链规范化（App.tsx:314-319）要扩第四条通道，触碰「四任务路由不得改动」红线的边缘；② 分享 hash `#s=` 与 query 路由双通道互不触碰的既有纪律（App.tsx:278 注释）多一个交互面；③ 打印入口必须在按钮一步完成，路由态让「打印」变成两跳。
- **报告 DOM 结构草案**（`src/components/PlanReport.tsx`，纯只读、无输入控件）：

```
<div class="wf-report" role="document" aria-hidden（屏幕态不渲染，无此节点）>
  <h1>财富自由规划 · 计划报告</h1>
  <p class="wf-report-meta">生成时间 {{time}} · 本地计算 · 引擎口径与数据时点见原理档案</p>
  <section 参数汇总表>：基线六参数（月开销/孩子/单孩/健康/重大/回报/通胀）· 养老金（年龄/年限/指数/账户/社平/计发月数）
    · 打工积累（收入/储蓄/年限/目标）· 蒙特卡洛（资产/支出/均值/σ/年限/路径数/seed）· 税务与多币种 · 贷款 · 收租
  <section 自由刻度>：参考线 / 精确口径 / 明细五行（读 store 已有读数或 calcBaseline 现算）
  <section 人生轨迹>：FI 首达年 / 期末资产 / 耗尽年 / 购买力达标率与缺口（calcLifecycle 现算，或读最近一次读数缓存）
  <section 风险实验室>：MC 参数 + 达成概率（已运行态读结果；未运行显示「未运行」占位）· 支取策略
  <section 情景对比>：已存情景各列 8 指标（复用 ScenarioPanel computeColumn 同口径；空库显示「无已存情景」）
  <section 关键假设>：透镜台账首批 13 条的值+来源+年份（§1 建成后引用；未建成前先列基线六参数来源一句话）
  <section 声明>：app.footerDisclaimer / footerPrivacy 键复用
</div>
```

- 计算策略：报告打开即全量现算（五组确定性调用 + calcLifecycle，均在 50ms 预算族内，check-lifecycle.mjs:463-473 实测口径）会拖慢点击响应；**推荐落点 = 分区现算**——参数表与自由刻度同步现算（毫秒级），人生轨迹 / 情景对比两区在 `beforeprint` 前惰性补齐（同步 await 后再 print）。实施时以实测为准：若全量 < 200ms 则一次现算（探针登记实测值）。
- 现有 `@media print` 块（global.css:2466-2479）整体重写：以 `[data-wf-print]` 为前提的选择器组替代（保留块内既有「放开 overflow/height」经验，补「隐藏五任务页与切换条」）。M-15 的孤立页码残留随任务页整体隐藏自然消失。
- 按钮：`plan.print` 键值沿用（zh-CN.ts:40「打印」），行为变更属语义有意变更（登记）；打印按钮仍只在自由刻度页——其余任务的可达打印走浏览器菜单（`beforeprint` 事件同样触发报告组装，行为一致）。

### §3.3 改动文件清单（预估）

| 文件 | 改动 |
| --- | --- |
| `src/components/PlanReport.tsx`（新） | 报告文档组件 ≈ +180 行 |
| `src/components/PlanFileActions.tsx` | 打印按钮改组装流程（≈ +40 行） |
| `src/App.tsx` | 报告根挂载点 + `data-wf-print` 门闩 + beforeprint 接线（≈ +20 行） |
| `src/styles/global.css` | `@media print` 块重写 + `.wf-report` 排版 ≈ +80 行净增 |
| `src/i18n/locales/{zh-CN,zh-Hant,en}.ts` | 新键 ≈ 18 枚（§3.4） |

### §3.4 三语键清单与预算（估 18–20 键）

`report.title`（「财富自由规划 · 计划报告」）/ `.meta`（生成时间插值）/ `.dataNote` / `.secParams` / `.secFreedom` / `.secLife` / `.secRisk` / `.secScenarios` / `.secAssumptions` / `.secNotice` / `.thParam`（「参数」）/ `.thValue`（「数值」）/ `.mcNotRun`（「未运行蒙特卡洛模拟」）/ `.noScenarios`（「无已存情景」）/ `.lifeNotReady`（wasm 未就绪占位）/ `.openAria`（报告容器 aria 名）/ `.secLifeEmpty` / `.genFailed`（组装失败提示，回退裸打印）。≈ 18 键 ×3 语 ≈ 2.4 KB。登记：`report.title` 入 BUDGET 硬档（A4 页标题行实测守成）；其余长文档豁免注。

### §3.5 字节预算估算

组件 + App 接线 ≈ +4.5 KB、CSS ≈ +1.2 KB、locales ≈ +2.4 KB → **≈ +8 KB**。wasm +0。

### §3.6 验证计划

- 复用：`tsc` + `check:size`；`check:zeroscroll --full`（屏幕态不渲染报告，理论上零扰动——仍须全矩阵证明「不渲染态」成立）；`check:a11y`（报告容器 aria 名在册）；`check:share` / `check:i18n`。
- **新增打印探针（复用仓库外 p18m-print.mjs 先例，handover §11 :604）**：三任务（freedom / life / risk）+ 原理档案各触发一次 → 断言 PDF 页数 ≥ 2、首页含标题与生成时间、参数表含「月开销 2,990」与「名义回报 4.5%」、人生轨迹区含 FI 首达读数、屏幕态切换后报告 DOM 不存在（`document.querySelector(".wf-report") === null`）。M-15 修复前读数（各任务 1 页快照）作为对照基线。
- 行为断言（check-functional 候选扩一段）：改月开销 2990→5000 后触发打印，报告参数表须读 5,000（证明报告吃实时 store，非快照缓存）——运行成本高（PDF 生成），先以探针承载、门禁化归 P24 候选。
- 变异验证：撤掉 `[data-wf-print]` 隐藏分支重建，探针必须打出屏幕快照（页数回落 1 页）判挂。

### §3.7 风险与登记项

- `beforeprint`（浏览器菜单触发）路径与按钮路径必须同一组装函数——两路分叉是 M-15 类缺陷的温床，实施时以单函数 + 两触发点承载并写注释登记。
- 打印分页控制（section 内 `break-inside: avoid`）在 Chromium 与 Safari 表现有差——探针以 Chromium 为准（既有驱动），Safari 人工抽查登记为人工项（p17-report §6 未执行清单同款口径）。
- 报告数据与 `planFile` v2（已完成项）的关系：本轮只做「打印」；「报告随计划文件导出」不做（③ 收口范围已定，handover §9.3）。
- 情景对比区消费 computeColumn 同口径：为避免复制八指标算式，实施时把 computeColumn 提升为模块导出供 PlanReport 复用（ScenarioPanel.tsx:95 内部函数 → export，零行为变化，登记）。

---

## §4 P20 ⑤ 对账段（把仓库里的独立推导算例用用户读得懂的方式列出）

### §4.1 现状与出处（file:line）

- 锚点值全部在 `scripts/check-lifecycle.mjs`（L1–L13，p9-spec §4.1 算例表）：基线五行 1,746,408.15 / 1,787,666.97 / 3,559,230.95 / 3,687,209.22 / 10,282,865.09（L13② :1218-1222，跨文档对表 P8 §1）；L1 月养老金 2,842.03 / 桥接 1,435,200.00（:198-199）；L2 首达 11、暴跌行 1,046,254.92、回撤 −597,303.28（:261-273）；L3 首达 30、实口径富余 19,331.87（:312-321）；L4 耗尽年 41、乘数族错误分支安全值（:364-380）；L5 无养老金终值 4,400,471.38（:458）；L7 购房 P₅ = 1,324,896.96、fi 7→23（:566-579）；L8 育儿行 3 = 31,836.24 / 行 20 = 44,578.42、fi 14→20（:637-645）；L9 医疗 36,569.83 / 40,376.05、fi 14→16（:695-703）；L10 收入增长 65,239.20 / 12,767,892.35、fi 14→11（:748-756）；L11 购买力族（fi 19 :811、R₁₉ 1,642,280 :827、gap 164,800 :855、域空哨兵 −1 :860、修复前「缺口」= 养老金实际值 175,465.53 :904、L11-F 耗尽计划 5% / 12.5% / 缺口 1,335,200 / 788,090.42 :978-1017、L11-G 60% / 70,148.96 :1054-1060）；L12 重叠年合并闭式 1,358,019.39（:1148）；L13 组合 ΔA₆₀ = −5,779,062.96（:1235）。币种锚：check-currency.mjs:39-47（1,635,200 × 0.14 ≈ 228,928、逆向精确回写）。
- 这些数字用户完全看不到（handover §9.2 :495「仓库里的独立推导算例很强，但用户看不到」）。
- 展示位先例：原理档案条目内加段是既有机制——E5 已承载声明迁入 + 模型卡 + 数据时效清单三段（InsightsPanel.tsx:493-531）；条目内两级切换（SlotPager 分页）为既有形态（:182-203 chain 分页）。

### §4.2 方案与选型理由

- **放置位置（裁定）**：原理档案 **E1「公式与口径」新增段「独立推导对账」**，仅 page 变体渲染（pro 页签槽变体 2 页预算零改动——先例：模型卡段同样只在 page 变体渲染，InsightsPanel.tsx:516-517）。不放独立任务页（四任务 IA 红线）；不放 E5（对账属「公式算得对不对」，语义归属 E1；E5 已有三段密度高）。
- **每条算例展示结构（四列读法）**：`算例名（一句话场景）` → `输入`（白话：如「30 岁停工、60 岁起领养老金、现有本金 1,706,225.60 元」）→ `独立推导锚点`（闭式/手算值 + 一句推导口径）→ `本机引擎实测` + `一致标记`（差 ≤ 0.01 元显「一致」徽标，否则红显「不一致——请勿采信本页读数」）。
- **引擎复算策略（零新增引擎导出）**：页面经既有 `calcLifecycle` / `calcPension` 导出（finance.ts:394/:606 面已含全部所需）按需复算。**不挂载即跑**（原理档案首帧零额外计算，L5 50ms 性能门禁的串行纪律不受影响）——段内放「复算本机引擎」按钮，点击后逐条跑选摘算例（≤4 次 calcLifecycle，实测 ≤ 200ms），结果写入组件态。复算输入 = 算例夹具（defaults.ts 打包真值 + 显式覆写，与 check-lifecycle.mjs:96-119 SCENARIO_OVERRIDES 同构——数据层直接 import `defaults.ts`，不手抄）。
- **锚点单源化（本轮唯一的脚本改动，防双源漂移）**：新数据层 `src/data/reconciliation.ts` 导出 `RECON_CASES`（id / 场景键 / 输入覆写 / 锚点字段值），check-lifecycle.mjs 改为从该文件取锚（断言式与容差 ±0.01 不变，区段零 diff——只换期望值的来源行）；页面对照表消费同一文件。**选摘第一批 8 条**（覆盖主干叙事，避免 E1 页数膨胀）：L1（桥接 + 五行）、L7（购房推迟 16 行）、L8（育儿 18 行）、L10（收入增长）、L11-D（养老金计入后达标 100%/缺口 0，附「修复前曾误报缺口 175,465.53」一句）、L11-F（耗尽计划 5% / 1,335,200）、L12（重叠年 1,358,019.39）、L13（ΔA₆₀ −5,779,062.96）。其余锚点（L2/L3/L4/L5/L9/L11-G/H、币种锚）登记为第二批候选。
- 「逐字节一致标记」展示口径：引擎输出与锚点都按 `round2` 展示到分（check-lifecycle.mjs:120 同名函数口径），一致判定 = |差| ≤ 0.01（断言容差同值）。

### §4.3 改动文件清单（预估）

| 文件 | 改动 |
| --- | --- |
| `src/data/reconciliation.ts`（新） | RECON_CASES 8 条（输入覆写 + 锚点值 + 场景键引用） |
| `scripts/check-lifecycle.mjs` | L1–L13 期望值改为 import RECON_CASES（断言本体零 diff；文件头注释补记单一事实来源） |
| `src/components/advanced/InsightsPanel.tsx` | E1 对账段（page 变体）：表格段 + 复算按钮 + 一致标记（≈ +70 行） |
| `src/i18n/locales/{zh-CN,zh-Hant,en}.ts` | 新键 ≈ 16 枚（§4.4） |

### §4.4 三语键清单与预算

骨架 9 键：`insights.reconTitle`（「独立推导对账」）/ `.reconIntro`（说明句：锚点由门禁断言钉住、本机实测由你打开页面时的计算核心当场复算）/ `.reconInput`（「输入」）/ `.reconAnchor`（「独立推导锚点」）/ `.reconEngine`（「本机引擎实测」）/ `.reconMatch`（「一致（差 ≤ 0.01 元）」）/ `.reconMismatch`（「不一致——请勿采信本页读数」）/ `.reconRun`（「复算本机引擎」）/ `.reconRunning`（「复算中…」）。算例名 8 键：`insights.reconCaseL1`…`reconCaseL13b`（一句话场景名，如「算例 · 提前退休与养老金桥接」）。≈ 17 键 ×3 语 ≈ 2.2 KB；`reconTitle` 入 BUDGET 硬档（条目内小节标题，行 8 同式 ⌊120/14⌋=8 / ⌊120/7⌋=16——须按实际落点定推导式）；其余豁免注。金额数字不入键（数据层承载，与 insights.ts value 字段惯例一致）。

### §4.5 字节预算估算

数据层 8 条 ×（覆写 + 锚点数字）≈ +1.2 KB；展示段 ≈ +1.5 KB；locales ≈ +2.2 KB → **≈ +5 KB**。check-lifecycle 改造不入 dist。wasm +0。

### §4.6 验证计划

- 复用：`check:lifecycle`（改造后 L1–L13 **全部断言零 diff** 重跑全绿——这一条本身就是「锚点单源化没改语义」的验收）；`check:data`（新文件纯数据校验可挂靠现有九组结构）；`check:share` / `check:i18n` / `check:zeroscroll --full`（E1 页数自适应回归）；`check:naming`。
- 新增断言（check-data 扩展）：① RECON_CASES 的覆写键集 ⊆ 对应 defaults 切片键集（防错别字键静默无效——check-lifecycle.mjs:139-152 夹具漂移哨兵同思想）；② 页面接线存在性（E1 段渲染 RECON_CASES.length 条，源码字面锚）。
- 行为探针（主会话）：打开原理档案 E1 → 点「复算本机引擎」→ 断言 8 条全部「一致」徽标；再手改月开销为 5,000（store 变了）→ 复算仍「一致」（证明复算用算例夹具而非页面 store——夹具独立性的正向证明）；把 reconciliation.ts 某锚点临时改 1 元 → 页面应显「不一致」且 check:lifecycle 判挂（变异验证双通道）。
- 50ms 纪律：探针不复算 MonteCarlo；对账复算只含确定性调用，不与构建并发（handover §3 纪律照抄）。

### §4.7 风险与登记项

- check-lifecycle 改造是既有断言文件的触面：验收红线 = `git diff` 中 L1–L13 断言表达式（`near`/`assert` 调用与容差）零变化，仅期望值字面量来源替换；实施前先跑一次基线留档（handover §6 同款「修复前读数」纪律）。
- 页面「不一致」态是新增的面向用户告警文案：若 wasm 加载失败（wasmFailed 态），对账段按钮禁用并显 `lifeNotReady` 型占位——不静默。
- E1 在 en / 窄视口的页数自适应：对账表格列多（四列读法），320 档改为纵排卡片式（同一 DOM，CSS 断点承载）——330 组矩阵覆盖，实测后定样式。
- 「修复前曾误报」一句（L11-D 案例）是产品诚实度的展示点，也是历史包袱的展示点：文案经用户裁定后再定稿，草案先入键、收口时可改值（键不变）。

---

## §5 P20 ⑥ 情景对比表机器可读导出

### §5.1 现状与出处（file:line）

- 对比列数据全在组件内：`ScenarioPanel.tsx:69-79` `CompareCol`（values: string[] 8 项 + spend 档案值）；`:82-91` METRIC_KEYS 八行键序；`:95-145` `computeColumn`（values 装配 :133-143，金额经展示币种换算 money/moneyFixed）；`:460-462` `shownCols = baseCol + validCols`（屏显与导出统一列序）；首行「年支出（基期）」档案行 :478-487。
- 现有导出只有 PNG：`:429-454` `onExport`（Canvas 2D 手绘 → toBlob → a[download] 零依赖先例），触发按钮 `:638-645`（「导出图片」，禁用条件 = validCols.length === 0 :641）；键 `scenario.export / exportNote / exportDone / exportFailed`（zh-CN.ts:791-794）。

### §5.2 方案与选型理由

- **触发位**：`wf-scenario-head` 行内、导出图片按钮旁新增「导出 CSV」`Button size="small"`（同款 wf-pressable；禁用条件同 :641——valid 列数为 0 时禁用）。槽头一行三控（标题 / 图片钮 / CSV 钮 + FieldTip）在 320 档的宽度需实测（头部单行化机制 ：626-632 在册）；超宽则 CSV 钮并入图片钮旁的下拉——备选形态，实测裁决。
- **文件生成**：Blob + `URL.createObjectURL` + a[download]（planFile.ts 导出与 ScenarioPanel PNG 同款先例，零新依赖）；文件名 `scenario-compare-YYYY-MM-DD.csv`（buildExportFilename 先例，ScenarioPanel.tsx:450）。
- **CSV 形态（机器可读 + Excel 友好）**：首行 BOM `\uFEFF`（中文 Excel 直开不乱码）；表头 = `指标,${列名…}`（首列指标名 + 每情景一列，列序 = shownCols）；首数据行 = `年支出（基期,档案值）,…`（spend 行 :478-487 同序）；其后 8 行 = METRIC_KEYS × values。单元格经 CSV 转义（含逗号/引号/换行加引号包裹）+ **公式注入卫生**：以 `= + - @` 开头的单元格前置 `'`（OWASP CSV Injection 惯例；情景名是用户输入、可含任意字符，必须防）。值直接取 `c.values` 字符串——**与屏显逐字符一致**（PNG 导出同款纪律，:430 注释在案），不自建第二套格式化。
- JSON 导出：**本轮不做**（数据与 CSV 同源同序，JSON 无增量信息；少 2 键少一份代码）。登记 P23 候选（若 P21 用户测试提出程序化消费需求再开）。
- 失败路径：Blob/下载异常 → `Message.error`，需独立键（既有 `scenario.exportFailed` 文案是「导出图片失败」，不能复用）。

### §5.3 改动文件清单（预估）

| 文件 | 改动 |
| --- | --- |
| `src/components/advanced/ScenarioPanel.tsx` | `onExportCsv`（≈ +35 行）+ 按钮（+8 行）；`buildScenarioTableBitmap` 旁新增 `buildScenarioCsv` 纯函数（可落 `src/services/exportScenarios.ts`——该文件已存在，p16-spec §3-3 在册，形态更贴） |
| `src/i18n/locales/{zh-CN,zh-Hant,en}.ts` | scenario 区 +3 键 |

### §5.4 三语键清单与预算

`scenario.exportCsv`（「导出 CSV」）/ `.exportCsvDone`（「对比表 CSV 已导出」）/ `.exportCsvFailed`（「导出 CSV 失败」）。3 键 ×3 语 ≈ 0.25 KB。登记：`exportCsv` 入 BUDGET 硬档——槽头按钮行，同 `pf.corrReset` 行 15 整行短句式（CJK ≤21 / en ≤42，check-i18n-budget.mjs:135 推导式先例；按实际落位宽复核）。

### §5.5 字节预算估算

JS ≈ +0.7 KB、locales ≈ +0.25 KB → **≈ +1 KB**。wasm +0。

### §5.6 验证计划

- 复用：`check:share` / `check:i18n` / `tsc` / `check:size`；`check:zero-scroll --full`（槽头多一枚按钮 → 头部行宽变化，含 320×568 档的存档情景态——该态已在 H-07 后的 check:functional 9 态断言族在册，handover §6.4 :415）。
- 新增断言（check-functional 候选扩一段 / 首轮探针承载）：存 1 个情景 + 改月开销 3,500 → 触发导出（playwright `download` 事件）→ 断言 CSV 内容：列数 = 2（基准 + 存档）、基准列年支出 = 42,000、已存列冻结 60,000（H-06 断言族同款对照值，handover §6.3 :350）；CSV 以 BOM 开头；情景名含逗号时引号包裹正确。
- 变异验证：把 values 换成另一数组源（如硬编码）→ 断言判挂（证明「与屏显逐字符一致」被断言钉住）。
- 探针必须覆盖双宿主（risk 页签与 pro 页签，AdvancedPanel.tsx:72 / RiskPage.tsx:56 双活跃挂载，p16-spec §3-3 在册）。

### §5.7 风险与登记项

- CSV 注入卫生是硬要求不是可选项：用户可命名情景为 `=cmd|...` 形态——转义函数必须单测（断言进 check:functional 或独立静态用例）。
- 值为「—」的失败列（failed=true）在 CSV 里如何表达：与屏显同形直接写「—」（机器可读性让位于一致性，登记为有意裁定；P23 若开 JSON 导出可补 null 语义）。
- 槽头 320 档宽度是唯一几何风险：备选形态（下拉收纳）实测后裁决，登记即触面。

---

## §6 收口核对单（每批通用）

- [ ] `npm run build`（tsc + wasm 优化 + vite）零错误；`check:size` exit 0 且增量 ≤ 本节预算 × 1.5（超线先按 §0 裁撤序回收）。
- [ ] `check:share`（三语键集）+ `check:i18n`（新登记行全部达标）+ `check:naming`（禁词零命中）+ `check:a11y` + `check:data`（①⑤ 扩展后）exit 0。
- [ ] 触面原理档案 / 情景槽 / 字段标签行的批次：`check:zero-scroll --full` 330 组全绿（--quick 90 组日常、收口 --full）。
- [ ] ⑤ 批次：`check:lifecycle` L1–L13 断言零 diff 全绿 + 性能 ≤ 50ms 串行单跑（handover §3 纪律）。
- [ ] 主会话亲读 2x 截图：每批至少三语各一组 + 320×568 一组（handover §10「门禁全绿不是验收」）。
- [ ] handover §5 门禁台账 / §7 问题登记 / §9 路线图按收口惯例更新（由主会话执行，子代理不得改 handover）。

## §7 与既有规范的衔接

- p9-spec §3.2（购买力口径勘误后语义）：L11-D / L11-F / L11-G 展示文案必须按勘误后口径表述（「实际可负担购买力 realFunded」「整个停工后窗口」），不得复现修复前的旧定义。
- p16-spec §8 铁律十条沿用：零新依赖（红线 1）、禁词（红线 2）、期望纪律（红线 3——本轮无期望变更，只有锚点搬家）、零滚动（红线 4）、四任务导航（红线 6）。
- p10fix §11.1 / check-i18n-budget 的登记纪律：任何入硬表键必须带推导式注释（why 字段），豁免键入文件尾豁免注——两处都不得留无注记行。
- docs/data-dictionary.md：①⑤ 的两个新数据文件（assumptions.ts / reconciliation.ts）须在收口时补登记条目（纯展示数据层、不入计算路径、不得被 src/wasm/** 引用——insights.ts:17-18 纪律同文照抄）。
