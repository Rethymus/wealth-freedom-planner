# P22-A3 实现规范（草案）：个人账户记账利率接入——个人账户从「零增值」到「年利率路径」

| 项 | 值 |
| --- | --- |
| 文档性质 | 施工规范草案（只读调研后产出；本文档轮次零施工，不写实现代码）。覆盖 handover §9 P22 路线图（docs/handover.md:684）中的「个人账户记账利率」单项 = p22-research 备忘录 §三 落点 A-2（仓外 `F:/ZCodeData/tmp-sweepdrv/p22-research.md:64-86`；A-1 计发月数全表、A-2 法定退休年龄推演已收口，见 handover §6.13/§6.14） |
| 基线 | `4d8e72c`（P22-A2 已合龙；开工 `git status` 干净已确认） |
| 输入物（起草会话全读） | `src/wasm/src/pension.rs`（全文）、`src/wasm/src/lib.rs:113-125`、`src/wasm/bridge.ts:741-853`、`src/wasm/tests/integration.rs:1058-1130`、`src/wasm/Cargo.toml`；`src/services/finance.ts`（calcPension :373-396 / calcLifecycle :1066-1148 / assembleTimeline :890-1004 / deriveTimelineSummary :1016-1029）；`src/data/pensionParams.ts`（全文）、`src/data/defaults.ts:184-216`、`src/data/reconciliation.ts`（全文）、`src/data/assumptions.ts:41-155`；`src/store/useCalculatorStore.ts`（pension 切片 :112/:236/:239/:443/:489-494）；`src/components/advanced/PensionPanel.tsx:37-83/:332-335`、`src/components/LifeTrajectoryCard.tsx:43-83/:135-144`、`src/components/PlanReport.tsx:173-184/:269-271`、`src/components/advanced/InsightsPanel.tsx:34-173`；`scripts/check-lifecycle.mjs`（L1 :214-273 / L7 :606-619 / L11-D :927-944 / L13 :1227-1279）、`scripts/check-wasm-smoke.mjs`（全文）、`scripts/check-param-sync.mjs`（机制 B 目标 :318-320）、`scripts/check-data.mjs`（N 组 :1000-1109 / O 组 :1131-1145 / K4 :640-660）、`scripts/check-share.mjs`（:120/:208/:251）、`scripts/check-i18n-budget.mjs`（pension 行 :208-215/:250-252）；`src/services/share.ts`（v4 键清单 :66/:316-322）；佐证补读 `docs/p20-spec.md`（风格模板）、`docs/data-dictionary.md`（台账格式）、`docs/handover.md`（§6.13/§6.14/§790） |
| 体积基线 | handover §6.14：dist 总和 **1,676,242 B / 2,000,000 B（余量 323,758 B）**；wasm 实测 `dist/assets/finance_core_bg-J67wWqle.wasm` = **366,746 B**（2026-12-11 直读）。本文全部预算以此为起点；施工第一步必须 `npm run build && npm run check:size` 实测复核（p20-spec 同款纪律） |
| 范围红线 | 本文档轮次唯一产出 = 本文件（其余仓库文件零触碰）；施工轮红线：① **既有锚点不得静默变化**——全部重推导逐条登记于 §3 表（新旧值 + 独立推导式），施工 commit 与本表一一对应；② L11-F 纯函数缝零触碰（`TimelineArgs` 契约不动，`pensionAnnual` 仍是显式输入）；③ `targetRetireAge` 手填语义零触碰（P22-A2 裁定延续，pensionParams.ts:118-121）；④ 不新增运行时依赖；⑤ 基础养老金算式零触碰（pension.rs:232-247，本批只动个人账户段） |
| 期望纪律 | §3 是本批全部新锚点的唯一出处——**推导在先、实跑核对在后**（禁止「引擎跑出什么填什么」）；§3 数值为闭式独立推导，f64 引擎递推与闭式在 10 位以上有效数字处可有 ULP 级差，落库时按既有 `near(…, 0.01)` 容差实跑逐位复核；旧锚点逐条登记新旧值（禁止只改值不留痕） |

---

## §0 总览与批次划分

一句话方案：个人账户养老金从「当前余额 ÷ 计发月数」（pension.rs:249-254，零增值）升级为「余额 ×(1+未来记账利率)^距退休年数 ÷ 计发月数」；未来利率为用户可调字段（默认 2%/年），2016–2025 官方历史利率表入库数据层（在当前年份锚定下结构性不进算路，见 §2.2 证明）；历史表 + 锚年常量 + 纯函数落在 `pensionParams.ts`（数据台账治理），增值算路落在 Rust `estimate_pension`（金额公式单源引擎，契约 +1 个 `Option` 缺省字段——P7/P0-1 `targetRetireAge` 同款「缺省 = 现状零漂移」先例）。

| 批 | 内容 | 预估字节增量 |
| --- | --- | --- |
| A 批（数据层 + UI，零算路变化） | `pensionParams.ts` 新增 `ACCOUNT_CREDIT_RATES`（2016–2025 十值，@data-meta PE3）+ `PENSION_RATE_ANCHOR_YEAR = 2026` + `rateAt(year)` 纯函数 + `PENSION_DEFAULTS.accountRatePct = 2`；PensionPanel 新字段（NumberField + FieldTip 携历史段摘要）；三语键；data-dictionary 三行；check-data 新组 P；check-i18n-budget +1 行 | TS ≈ +2–3 KB（wasm 零触碰） |
| B 批（算路接线 + 锚点重推导 + 契约） | Rust `PensionInput.future_rate_pct: Option<Decimal>` + 增值算路 + `integration.rs` 新增 growth 锚块；`bridge.ts` §i 契约注释升级；`reconciliation.ts` 锚点重推导（L1 / L11-D / L13）+ `check-lifecycle.mjs` 字面量同步；share v6；PlanReport 参数表登记；口径注三处勘误（pension.rs 头注 / bridge.ts §i / p1-spec §3.0） | wasm ≈ +0.5–1.5 KB；TS ≈ +1–2 KB |
| 合计 | — | **≈ +4–6.5 KB**（余量 323,758 B，占比 ~1.5%–2%）；两批可合并一次施工，合并时 §3 锚点表一次到位 |

---

## §1 现状语义摸底（file:line 全实读）

### §1.1 estimate_pension 算路：个人账户零增值

- **公式口径**（pension.rs:4-16 逐字在案，源出 docs/p1-spec.md §3.0「施工不得偏离」）：
  - 基础养老金 =（社平工资 + 社平工资×缴费指数）÷2 × 缴费年限 ÷100（pension.rs:232-247）——**本批零触碰**；
  - 个人账户养老金 = `account_balance ÷ months_divisor`（pension.rs:250-254）——**账户余额按当前估计值直接除以计发月数，不做任何年增长**（pension.rs:8-10 大胆简化注释明文「账户余额按当前估计值直接除以计发月数（不做未来增值假设）」；bridge.ts:793/:820 同口径）；
  - 预计月养老金 = 基础 + 个人账户（pension.rs:255）。
- **「利率取哪个字段、是否有每年调增」的直接回答：都不存在。** `PensionInput`（pension.rs:45-95）15 个字段中与账户相关的只有 `account_balance`（:88-90，校验 `check_nonneg_money` :193），无任何利率/增速字段，无逐年循环，无调增逻辑。
- **校验序**（pension.rs:168-195，docs/p1-spec.md §3.3）：…current_age(:179) → retire_age(:180) → retire > current **硬约束**(:181 `ensure(retire_age > current_age)`) → target_retire_age（缺省不触发，:184-187）→ contrib_years(:188) → contrib_index(:189-192) → account_balance(:193) → avg_monthly_wage(:194) → months_divisor(:195)。**§2.5 新字段校验插在 :195 之后（末位）。**
- **错误分支**（pension.rs:207-225）：实际回报 ≤ 0 → 乘数族安全值 + 时间字段回显——该分支先于账户计算 return，本批增值算路（§2.5）插在其后，分支形状零改动。
- 任务书所称「calculate_pension / accumulate 路径」勘误：wasm 契约实名 `estimate_pension`（lib.rs:122-125）；`simulate_accumulation`（accumulation.rs）与 `run_monte_carlo_bootstrap`（bootstrap.rs）**均不消费 account_balance / 养老金任何字段**（grep `pension|account_balance` 于 accumulation.rs / bootstrap.rs / sequence.rs / withdrawal.rs 零命中）——个人账户只存在于 estimate_pension 一条链路，波及面据此收窄。

### §1.2 领取段语义链：pensionMonthly → 时间线常量年金

1. `PensionPanel.tsx:83` `calcPension({ ...baseline, ...pensionInputs, monthsDivisor: effectiveMonths })`——`effectiveMonths` 经 `effectiveMonthsDivisor`（pensionParams.ts:201-208，P22-A1 全表联动单源函数，:198-200 注释明文三处消费方同取单源）。
2. `calcLifecycle`（finance.ts:1090-1148）并行调 `calcPension`（:1097）与 `calcAccumulation`（:1098），取 `pensionMonthly`（:1117，业务错误降级 0）→ **`pensionAnnual = pensionMonthly × 12`（finance.ts:1135）**。
3. `assembleTimeline`（finance.ts:890-1004）：领取段净支取 = `max(0, living_t − pensionAnnual)`（:979-984，养老金隐式耗用于生活费）；`pensionStart` 恰挂 `t = yearsToRetire + 1` 行（:985）；耗尽行/耗尽次行 realPension 记 `pensionAnnual ÷ cumInfl`（:921/:988，H-01/H-05 购买力域）。
4. 消费方：LifeTrajectoryCard（:135-144 月养老金 + pensionStartAt）、PlanReport（:173-184 参数表 + metricPension）、InsightsPanel E1 对账段（:145-173 以 `buildLifecycleInput` + `calcLifecycle` 实跑复算，锚值取 reconciliation.ts）。
- **推论（波及面核心）**：`pensionMonthly` 是领取段唯一上游——个人账户增值改变 `pensionMonthly` 后，**所有消费 `pensionAnnual` 的时间线行（t ≥ 31 类）与购买力域内养老金实际值全部随之变化**；t ≤ yearsToRetire 的行（积累段/桥接段）结构性不受影响。`yearsToRetire = retireAge − currentAge`（finance.ts:1092；Rust 侧 pension.rs:197），`retire > current` 校验（pension.rs:181）保证 n ≥ 1。

### §1.3 数据层与输入字段清单（养老金相关）

- `pensionParams.ts`：`GENDER_GROUPS` + `legalRetirementAge`（:50-141，P22-A2）；`PENSION_MONTHS_TABLE` 40–70 全表 31 档（:164-196，@data-meta PE1 :142-151）；`effectiveMonthsDivisor`（:201-208）；`PENSION_AVG_WAGE_ANCHOR_CNY = 10787`（:228，@data-meta PE2 :210-221）；`PENSION_WAGE_SOURCE_NOTE`（:234-238，P22-A1 口径语义修正）；`PensionInputs` 8 字段（:241-262：currentAge/retireAge/targetRetireAge/contribYears/contribIndex/**accountBalance**(:256-257「可在电子社保卡/当地社保 App 查询」= 当前余额语义)/avgMonthlyWage/monthsDivisor）。
- `defaults.ts:186-197` `PENSION_DEFAULTS`：currentAge 30 / retireAge 60 / targetRetireAge 60 / contribYears 30 / contribIndex 0.6 / **accountBalance 50000**(:194) / avgMonthlyWage = PE2 锚点 / monthsDivisor = 表[60]。
- `useCalculatorStore.ts`：`pensionInputs` 切片（:112/:236）+ `pensionMonthsSynced`（:125/:239）；分享恢复帧 :443-447、编码帧 :489-494。
- `share.ts:319-322`：v4/v5 pension 切片**严格 8 键清单**（「缺任一键 → 整体 null，禁止部分恢复」:316 注释同款纪律）——§4.2 v6 升格的依据。

### §1.4 门禁锚点现状盘点（受影响判据先行）

| 门禁 | 现状 | 与本批的耦合面 |
| --- | --- | --- |
| check-lifecycle | L1–L13 共 8 算例（RECON_CASES 单源 reconciliation.ts，check-lifecycle.mjs:96-107 anchorOf 取锚）+ 少量字面量直写 | L1 / L11-D / L13 部分锚变（§3.2 表）；L7 / L8 / L10 / L12 / L11-F 全部不变（判据：受断行号 t 或 FI 首达年全部 < 31，或 `pensionAnnual` 显式输入） |
| check-wasm-smoke | 23 断言 = baseline 7（:83-101）+ 溢出 3（:118-127）+ monte_carlo 6（:140-158）+ bootstrap 3（:174-179）+ accumulation 4（:194-202） | **零受影响**（全文件无 estimate_pension 块）；可选扩展 +3 见 §4.4 |
| check-param-sync | 14 行 PASS（机制 A effectiveInputs 深相等 / B 接线存在性 / C css） | **零受影响**（机制 B 只读 ReversePanel/MonteCarloPanel/AccumulationPanel 三文件 :318-320，不含 PensionPanel；14 行无一消费 pension 切片） |
| check-data | N 组 RECON 夹具纪律（:1000-1109）/ O 组计发月数全表（:1131-1145）/ K4 时效（:648 pensionParams 工资锚 18 个月） | N 组键集校验（N1 :1058-1063 覆写键 ⊆ defaults 切片键集）对新默认键自动放行；新增 P 组断言见 §4.6 |
| check-share | v5 往返 + 三语键集（:120 夹具 / :208 缺键 null / :251 键集清单） | v6 升格三处（§4.6） |
| cargo test | integration.rs §11 estimate_pension：P-A（:1078-1104）/ P-B（:1108-1130）/ 恒等式 / 校验序 / T2 缺省分支 | P-A/P-B **零漂移**（§3.3 Option 缺省裁定）；新增 growth 块 |

---

## §2 提案语义

### §2.1 利率表：2016–2025 十值入库（含底稿差异登记）

**登记（取证 > 底稿，P22-A1 先例 handover §6.13 裁定①同款）**：任务底稿列出的 9 值「8.31/7.61/8.29/7.12/7.61/6.04/6.69/3.97/2.62」与 p22-research 备忘录 §3 关键数据表**不一致**（底稿缺 2022=6.12、7.61 重复出现且年份错位）。本 spec 以备忘录 §3 为准——该表经两独立开源仓库逐值交叉一致且逐年带文号（gogodo/yanglaojisuan `account-rates.ts` + ZnS77/fire-calculator `docs/养老金规则.md`；反例 FDU-INS 表 2016=8.51% 与双源矛盾已明确不采信）。施工时按 P22-A1/A2 纪律再做一轮官方原文抽核（人社部官网检索「记账利率」年度通知），不一致即以原文纠正并登记。

| 年份 | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 利率（%） | 8.31 | 7.12 | 8.29 | 7.61 | 6.04 | 6.69 | 6.12 | 3.97 | 2.62 | 1.50 |
| 置信度 | 高（双源+文号，2016–2024 同） | | | | | | | | | **中**（单点执行口径，需部级原文复核） |

- 落点：`pensionParams.ts` 新增 `export const ACCOUNT_CREDIT_RATES: Readonly<Record<number, number>>`（键 = 日历年，值 = 百分数如 8.31），@data-meta 组 **PE3**（SOURCE_TYPE: official / CHECKED_AT 施工日 / NEXT_DUE: 2027-07 年度通知发布窗口，届时补采 2026 年度值 / EXPIRY: L1 年度发布制——发布机制 = 人社部、财政部年度通知，2017-04《统一和规范职工养老保险个人账户记账利率办法》确立）。
- **2025 = 1.50 一并入库**（超出底稿「2016–2024」范围，裁定理由：中置信值不参与任何算路——§2.2 证明历史段在当前锚下结构性不可达，入库零数值风险；表尾越贴近当前年，「窗口年份全落未发布段」的标量精确性前提越稳，见 §2.2）。
- 数据形态裁定：表存**百分数数值**（8.31）不存小数（0.0831）——与 `nominalReturnPct` 等既有百分点字段族口径一致（pension.rs:62-67 注释「百分点」惯例），换算只在 `rateAt`/Rust 消费点做一次。

### §2.2 年份锚定裁定：历史段在当前锚下结构性不可达（本批最重要裁定）

**裁定**：利率路径按**日历年**锚定，锚年 = 数据层常量 `PENSION_RATE_ANCHOR_YEAR = 2026`（@data-meta 年度维护项；**禁止 `Date.now()`**——全仓确定性铁律（逐字节可复现断言族）下，动态时钟会让全部锚点随日历漂移）。

**结构性证明（历史段不可达）**：个人账户增值窗口 = 第 1…n 个积累年，对应日历年 `anchor + 1 … anchor + n`（n = yearsToRetire ≥ 1，pension.rs:181 硬约束）。anchor = 2026 → 窗口 ⊆ [2027, +∞)；历史表域 = [2016, 2025]；交集为空。**即对任何合法输入，历史值不进算路**——「用户当前年龄往回推算哪些年落在历史段」的答案：回溯段（用户年龄 −10…−1 岁，对应 2016–2025）落在**已计入今日余额的历史**里（用户填的是电子社保卡可查的当前余额，pensionParams.ts:256-257），模型不重建历史（重建需逐年缴费基数与入账时点建模，输入不可得，否决，见 §2.6）。

**标量精确性前提（本批 Rust 契约只需一个标量利率的依据）**：窗口年份 ⊆ 未发布段 → 每个积累年利率恒 = 未来缺省值 → 增值 = `(1+r)^n` 一次整数幂，**逐日历年循环与标量幂在当前锚下数学等价**。预留裁定：若未来把锚年推进使窗口触碰表尾之后新入库的年份值（如 2027 年度值入库且锚年 ≥ 2027），标量前提失效，届时需把「逐年利率向量」入契约（登记为 P22-B/P23 候选扩展，**不在本批**；在那之前表内新增未来年份值不改变任何算路，由 PE3 NEXT_DUE 注释显式声明，防「加了表就以为改了算路」的误读）。

### §2.3 未来段裁定：固定默认 2%、用户可调（否决「社平增速 −1.5pp」联动）

**裁定**：新增用户可调字段 `accountRatePct`（百分点，默认 **2**），应用于全部未发布年份；不做「社平增速 − 1.5pp」联动。理由：

1. **联动方案的依赖不存在**：本模型现状根本不建模社平工资逐年增长（pension.rs:8-9「社平工资与缴费指数不做逐年增长假设（按用户填入值直接代入）」在册）——做 −1.5pp 联动必须先引入「社平增速」假设字段，并把基础养老金拖入增长建模，牵动 P-A 基础养老金锚点族与整个 estimate_pension 公式，波及面放大一个数量级，超出「记账利率接入」单项边界；
2. 两方案同为行业共识（memo §3：常见做法即「联动参数**或**独立低值假设 1.5%–2.5%」，fire-calculator 明文「绝不能均值外推」）；独立低值 + 可调是开源主流做法（gogodo/yanglaojisuan 配置文件样例）；
3. 默认 2 的取值依据：2024 实际 2.62 / 2025 实际 1.50 的中枢 ≈ 2；与 memo §4 落点建议的「计发基数增长默认 2%」天然对齐——未来 P22-B 若引入该字段，−1.5pp 联动只是把默认值改派生式的一行改动，本裁定不关死该门；
4. 可调范围 [0, 10] 百分点（上沿取历史最大值 8.31 之上留余量，与 contrib_index [0,10] 域宽惯例一致）。

### §2.4 2016 前边界裁定：同走 2% 缺省，不另立「旧固定值」

**裁定**：TS 数据层纯函数 `rateAt(year: number): number` 定义为总域函数——`year ∈ [2016, 2025]` 查 `ACCOUNT_CREDIT_RATES`；`year ≤ 2015` 与 `year ≥ 2026` 一律返回未来缺省 2。**理由**：① 制度边界事实——全国统一记账利率自 2016 年才逐年公布（memo §3：此前各省参考一年期存款利率约 2%–3%），与 2% 缺省同量级，2% 即是该段历史的合理近似；② §2.2 已证明 ≤2015 年份在算路中不可达，该分支纯属总域完备性（供 tooltip / 台账 / 单测引用），为它另立「旧固定值」是第三个利率概念的死配置；③ 单一缺省让「未来年份」「制度前年份」「未发布年份」三段共用一个假设字段，UI 只需解释一件事。

### §2.5 算路与契约（Rust 侧）

```text
校验（插 pension.rs:195 months_divisor 之后，校验序末位）：
  future_rate_pct: Option<Decimal>；Some(v) → ensure(v ∈ [0, 10], 「未来记账利率须在 [0, 10]（百分点）」)
  None → 不触发校验（target_retire_age 缺省先例 pension.rs:184-187 同款）
增值算路（插 :249 「个人账户养老金」计算之前，实际回报 ≤ 0 错误分支 :207-225 之后）：
  let n = years_to_retire（:197 已算，≥ 1 由 :181 保证）
  let balance' = match future_rate_pct { Some(r) => account_balance × (1 + r/100)^n（rust_decimal
                 MathematicalOps::checked_powi 整数次幂，checked 乘法链，溢出走既有「数值溢出」分支）,
                 None => account_balance }
  account = round2(balance' ÷ months_divisor)（:250-254 原式只换余额来源）
```

- **舍入语义**：全程精确、仅输出字段 round2（现行纪律 pension.rs:35-36）；§3.1 手算按两位小数中间值复核（本批算例两法同值 651.57）。
- **输出面零改动**：PensionOutput 不加字段（增值已体现在 `accountPensionMonthly`/`pensionMonthly`；否决新增 `projectedBalance` 输出——无处消费，推导式入台账即可）。
- **`None` 缺省语义**（本批锚点纪律的支点）：缺省 = 维持「不做增值假设」旧口径——与 P7/P0-1 `targetRetireAge` 的「缺省 = 现状零漂移」（bridge.ts:750-756）完全同构；TS 侧所有调用经 `PENSION_DEFAULTS` 展开恒携带 `accountRatePct: 2`，故**用户路径全量切新口径、Rust 直调旧锚零漂移**（§3.3）。
- **简化声明（诚实标注，随口径注升级在册，§4.9）**：① 只对当前余额计息，**不含未来继续缴费的账户增量**（低估方向）；② 退休时点一次性 ÷ 计发月数，**领取段账户利息与逐月支取序列不建模**（现状简化延续）；③ 待遇每年上调、过渡性养老金、省级计发基数差异维持不建模（现状清单延续）。

### §2.6 被否决变体清单（防回潮）

| 变体 | 否决理由 |
| --- | --- |
| 历史回溯重构（按 2016–2025 官方利率反推用户余额的过往增值） | 需逐年缴费基数/入账时点/省级口径建模，输入不可得；今日余额已内含历史增值，重复应用即双重计息 |
| TS 侧预投影（finance.ts 算好投影余额再提交 account_balance，wasm 零改动） | `accountBalance` 字段语义跨层分裂（同一键两代含义）；「全程 rust_decimal 纯金额精确运算」（pension.rs:35）出现 f64 缺口；公式注释三处失真。金额公式归引擎是 p1-spec §3.0 在册原则 |
| 输出加 `projectedBalance` 字段 | §2.5，无消费位 |
| 「社平增速 −1.5pp」联动默认 | §2.3 |
| 2016 前另立旧固定值 | §2.4 |

---

## §3 锚点重推导登记（红线载体——施工 commit 必须与本表逐条对应）

### §3.1 示例级手算：L1 `pensionMonthly` 2,842.03 → **3,133.89**（全链）

输入（reconciliation.ts:134-150 L1 main + PENSION_DEFAULTS 未覆写键）：currentAge 30 / retireAge 60 / targetRetireAge 30（覆写）/ contribYears 30 / contribIndex 0.6 / accountBalance 50,000（默认）/ avgMonthlyWage 10,343（RECON_WAGE_FIXTURE 覆写 :41）/ monthsDivisor 139 / accountRatePct 2（新默认）。

```text
① 距退休年数 n = 60 − 30 = 30；积累窗口日历年 = 2027…2056，全落未发布段 → r = 2%（§2.2）
② 投影余额 = 50,000 × 1.02³⁰ = 50,000 × 1.8113615841… = 90,568.0792… 元
③ 个人账户养老金 = 90,568.0792 ÷ 139 = 651.5687… → round2 = 651.57   [旧：50,000 ÷ 139 = 359.71]
④ 基础养老金（零触碰）=（10,343 + 10,343×0.6）÷ 2 × 30 ÷ 100 = 8,274.4 × 0.30 = 2,482.32
⑤ pensionMonthly = round2(2,482.32 + 651.57) = 3,133.89                [旧 2,842.03，Δ +291.86]
⑥ 年金 = 3,133.89 × 12 = 37,606.68                                     [旧 34,104.36，Δ +3,502.32]
```

时间线锚由 Δannual 精确传播：领取段 t ≥ 31 满足 `ΔA_t = ΔA_{t−1} × 1.045 + 3,502.32`（新旧两路递推式逐项相减，养老金增量线性叠加、与资产水平无关）→ `ΔA₃₁ = 3,502.32`；`ΔA₆₀ = 3,502.32 × Σ_{k=0..29} 1.045^k = 3,502.32 × 61.007070 = 213,666.28`。

### §3.2 check-lifecycle / reconciliation 全锚点登记表（★ = 必须改值）

| 锚点 | 旧值 | 新值（闭式推导） | 判定 | 推导式 / 不变理由 |
| --- | --- | --- | --- | --- |
| L1 `pensionMonthly`（recon :146 + lifecycle :239） | 2,842.03 | **3,133.89** | ★ | §3.1 全链 |
| L1 `bridgeFundingNeeded`（recon :147） | 1,435,200.00 | 不变 | ○ | = round2(35,880×12 修正——按现状式 monthlyExpense×multiplier，纯生活费×乘数，与养老金零耦合（pension.rs:295-303） |
| L1 `closingAssets` 行 30 = A₃₀（recon :148） | 3,559,230.95 | 不变 | ○ | 行 1–30 为桥接段（workEnd = 0、领取自 t = 31 起，finance.ts:979-985 判据 `t > yearsToRetire`），消费不到 pensionAnnual |
| L1③ 行支取字面 `34,104.36`（lifecycle :253/:261） | 34,104.36 | **37,606.68** | ★ | = pensionMonthly × 12（§3.1 ⑥） |
| L1③ 行 31 净支取字面（lifecycle :261） | 66,291.49 − 34,104.36 | **66,291.49 − 37,606.68 = 28,684.81** | ★ | 66,291.49 = living₃₁ = 35,880×1.02³¹，不变 |
| L1 表 A₃₁ 字面（lifecycle :262 / recon L13 行 31 :285） | 3,687,209.22 | **3,690,711.54** | ★ | + Δannual = 3,502.32（§3.1） |
| L1④ 逐年最小增量下限（lifecycle :269） | ≥ 40,182.55 | 不改值（方向安全） | ○ | 每个领取段行增量 Δ≥ 0（§3.1 传播式），积累/桥接段不变 → 下限断言保持绿；施工时实跑复核并留实测值 |
| L1⑤ 终值 A₆₀ 字面（lifecycle :271） | 10,282,865.09 | **10,496,531.37** | ★ | + 3,502.32 × 61.007070 = +213,666.28（§3.1） |
| L1⑥/L1① 等（fiFirstYear 0、bridgeYears 30、horizon 60、depletedYear −1、pensionStart@31、全行 closing > 0） | — | 全部不变 | ○ | 时间口径字段与逐行正性均与金额增量无关（+Δ 后仍全正） |
| L7 全部（fi base 7 / P₅ 1,324,896.96 / fi event 23） | — | 全部不变 | ○ | 受断行 5（t=5<31）与 FI 首达年 7/23（<31），消费不到领取段年金 |
| L8 / L10 / L12 全部（fi 14/11/20/23、行支取字面、A₃₀ g4 12,767,892.35） | — | 全部不变 | ○ | 同判据：受断行号与 FI 年全部 < 31；L10 行 30 在工作段（t=30 ≤ workEnd=30） |
| L11-D `metShare` / `cumulativeGap`（recon :213-214） | 1 / 0 | 不变 | ○ | realFunded = 净支取 + realPension 恒等于生活费（H-01 口径），与年金绝对值无关 |
| L11-D `realPensionSum`（recon :215 + lifecycle :944） | 175,465.53 | **≈192,836.59** | ★ | 产品默认月养老金 2,948.59 → **3,240.45**（基础 2,588.88 + 50,000×1.02³⁰÷139 = 651.57）；年金 35,383.08 → 38,885.40；× Σ 1.02⁻ᵗ = 4.9591 → 38,885.40×4.9591 = 192,836.59（容差 0.5 实跑复核） |
| L11-F 三锚（recon :236-238） | 0.05 / 1,335,200 / 788,090.42 | **全部不变** | ○ | **红线判定：纯函数缝不受影响**——`pensionAnnual` 为 TimelineArgs 显式输入（recon :227/:232），不经 estimate_pension；本批对 assembleTimeline/derivePurchasingPower 零触碰 |
| L12 行 5 = 1,358,019.39（recon :259） | 不变 | ○ | t=5 < 31 |
| L13① `pensionMonthly` 字面（lifecycle :1254/:1256 两处） | 2,842.03 | **3,133.89** | ★ | = L1 同输入同值（reconciliation.ts:268-273 基线子运行 = L1 算例输入去重共享） |
| L13② 基线行 1 / 行 2 / 行 30（recon :282-284） | 1,746,408.15 / 1,787,666.97 / 3,559,230.95 | 不变 | ○ | t ≤ 30 不消费年金 |
| L13② 基线行 31 / 行 60（recon :285-286） | 3,687,209.22 / 10,282,865.09 | **3,690,711.54 / 10,496,531.37** | ★ | = L1 行值（§3.1 传播式） |
| L13③ 行 3–20 字面 + 行 3/20 补锚（:1265/:1271/:1272） | — | 不变 | ○ | 事件段 t ≤ 20 |
| L13③ 行 31–60 支取式字面（:1269） | living − 34,104.36 | **living − 37,606.68** | ★ | 年金字面同步 |
| L13④ 组合 A₆₀ 字面（:1274） | 4,503,802.13 | **4,717,468.41** | ★ | +213,666.28（增量传播式与资产水平无关——组合路径同闭式） |
| L13④ `closingDelta` ΔA₆₀（recon :287 + :1275） | −5,779,062.96 | **−5,565,396.68** | ★ | −5,779,062.96 + 213,666.28 |

所有 ★ 新值落两处：`reconciliation.ts` 对应锚的 `anchor` + `note`（note 补新推导式，同现行「锚点值逐条出处」体例 ：125-131）+ `check-lifecycle.mjs` 字面量（行号见上）。ULP 纪律：闭式值为 f64 独立推导，施工以引擎实跑逐位核对（`near(…, 0.01)` / L11-D 0.5 容差），不一致即停下来查推导（禁止改容差迁就）。

### §3.3 Rust 侧锚点（integration.rs §11）

- **P-A（:1078-1104）/ P-B（:1108-1130）/ 恒等式 / 校验序 / T2 缺省分支全部零漂移**：`pension_input(_t)` 构造器（:1064-1082）不携带新键 → serde `Option` 缺省 None → 旧口径（§2.5）。`pension_known_values_default_caliber` 的 359.71 / 2,842.03 等断言**逐字不动**，且注释补一句「零增值口径 = future_rate_pct 缺省 None 的载体」。
- **新增 growth 锚块**（与 P-A 同输入 + `"futureRatePct":2`）：断言 `accountPensionMonthly = 651.57`、`pensionMonthly = 3,133.89`（§3.1 手算）、`futureRatePct:0` 与缺省 None 输出逐字段相等（数值等价断言；注释声明语义不同）、`Some(11)` 触发校验错「未来记账利率须在 [0, 10]（百分点）」、溢出输入走既有「数值溢出」分支。新锚推导式写入测试注释（§3.1 引用）。

---

## §4 波及面清单（逐项）

### §4.1 wasm / Rust

| 项 | 改动 |
| --- | --- |
| `pension.rs` PensionInput | +1 字段 `future_rate_pct: Option<Decimal>`（`#[serde(default)]` + `arbitrary_precision_option`，同 target_retire_age :78-79 逐字同法）；**无字段删除**，既有 15 字段零改动 |
| `pension.rs` 校验序 | 末位（:195 后）+1 档；docs/p1-spec.md §3.3 校验顺序表 +1 行登记 |
| `pension.rs` 算路 | :249 之前 + 增值块（§2.5）；`use crate::common::*` 的 `pct_to_frac` 复用（:228 同款） |
| `pension.rs` 头注 | :8-10「不做未来增值假设」改写为记账利率口径（B 批） |
| `lib.rs` / error_output / PensionOutput | **零改动**（入口签名不变；error_output 形状不变 :143-162） |
| `integration.rs` | P-A/P-B 逐字不动 + 新增 growth 锚块（§3.3） |
| wasm 字节预算 | 增量 = Option 解析 + 一次校验 + checked_powi + 乘法 ≈ **+0.5–1.5 KB**（opt-level=z + LTO 下经验估计）；366,746 B → 约 367–368 KB，dist 余量 323,758 B 充裕；施工第一步实测（Cargo.toml 发布档注释 :31-38 为体积执法口径） |

### §4.2 TS 契约与数据层

| 文件 | 改动 |
| --- | --- |
| `pensionParams.ts` | + `ACCOUNT_CREDIT_RATES`（@data-meta PE3 §2.1）+ `PENSION_RATE_ANCHOR_YEAR`（§2.2）+ `rateAt()` 总域纯函数（§2.4）+ `PensionInputs` + `accountRatePct: number`（:256 accountBalance 之后，注释携「未来年份假设利率（百分点）；历史官方值见 ACCOUNT_CREDIT_RATES，当前锚下不进算路」） |
| `defaults.ts` | `PENSION_DEFAULTS` + `accountRatePct: 2`（:194 后） |
| `bridge.ts` | `PensionInput` + `accountRatePct?`（:766 后，注释 = §2.5 缺省语义）+ §i 语义块 :820 account 公式行升级 + 新增记账利率小节（窗口锚定 + 标量前提 + 简化声明 §2.5） |
| `finance.ts` | **零改动**（calcPension 透传；parsePension :373-391 输出面不变；calcLifecycle 经 `...input.pension` :1097 自动携带新键；assembleTimeline 零触碰——L11-F 缝红线） |
| `share.ts` | **v6**：版本头注 :58-66 登记（形状变更即递增、旧链接与情景库存档一次性失效——v4 先例 :64）；pension 严格键清单 :321 + `accountRatePct`（encode 恒写 / decode 严格——「禁止部分恢复」纪律不破，v5 载荷解码 null 是预期行为并加断言，§4.6） |
| `PensionPanel.tsx` | accountBalance 字段（:332-335）后 +1 NumberField（`pension.accountRate` label + tooltip）；提交帧 :83 经 spread 自动携带，**零提交代码改动**；store/分享帧同自动（:443/:489 spread 透传） |
| `LifeTrajectoryCard.tsx` / `InsightsPanel.tsx` / `ScenarioPanel.tsx` | **零改动**（:69/:121 spread 透传；InsightsPanel E1 实跑复算自动取新锚） |
| `PlanReport.tsx` | 参数表 :175-184 +1 行（未来记账利率）；:269-271 依赖数组 +1 键 |
| `assumptions.ts`（可选） | lens 登记表 +1 条（hostLabelKey: "pension.accountRate"，五键透镜；随 A 批或 B 批收口均可，登记即可） |

### §4.3 check-lifecycle（Node L1/L7/L13 等）

- 改值面 = §3.2 全部 ★ 行：`reconciliation.ts` 5 个锚对象（L1 pensionMonthly / L11-D realPensionSum / L13 行 31 / 行 60 / ΔA₆₀）+ note 列推导式更新 + 头注 :127-131 行号引注复核；
- 字面量面 = `check-lifecycle.mjs` 6 处：:253 / :261 / :262 / :271（L1）、:1254 与 :1256（L13① 同值两处）、:1269（L13③ 年金）、:1274（L13④）；:269（minGrow 下限）不改值但补一行实测 console 复核注释；
- 注释面 = :141-143（「L1 pensionMonthly 2,842.03…按它独立推导」等比例值）同步改写；
- **L7 / L8 / L10 / L12 / L11-F 断言区段零 diff**（红线：P9 六组零 diff 纪律 :25 的精神延续——不动不相关断言）。

### §4.4 check-wasm-smoke（23 断言）

- **受影响项 = 0**（§1.4；23 断言无 estimate_pension 块，新字段不影响任何既有契约调用）；
- 可选扩展（建议做，不强制）：新增 estimate_pension 烟测块 +3 断言（缺省键 = 旧锚 2,842.03 / +`futureRatePct:2` = 3,133.89 / `futureRatePct:0` ≡ 缺省），23 → 26；理由：smoke 定位是「真实发布 wasm 契约烟测」，estimate_pension 此前无块属既有缺口，本批动了该契约顺手补齐。

### §4.5 check-param-sync

- **受影响断言 = 0 / 14**：机制 A（effectiveInputs 深相等，消费 reverse/MC/accum 切片）、机制 B（源码字面锚只读 ReversePanel/MonteCarloPanel/AccumulationPanel 三文件，:318-320）、机制 C（css）均不消费 pension 切片与 PensionPanel；`defaults.ts` 作为依赖转译加载（:100-104）对新默认键无断言耦合。

### §4.6 check-data / check-share / check-i18n-budget / freshness

- **check-data 新组 P**（随 A 批）：直载转译 `pensionParams.ts`（O 组 :1131 同款机制），断言 ① `ACCOUNT_CREDIT_RATES` 键集 = 2016–2025 连续 10 档；② 采样值 {2016: 8.31, 2019: 7.61, 2022: 6.12, 2024: 2.62, 2025: 1.5}（含底稿错位风险最高的 2019/2022 两档）；③ `rateAt` 判性行（2016 命中表 / 2015 与 2026 返回缺省）；④ `PENSION_RATE_ANCHOR_YEAR = 2026` 在册；⑤ PE3 @data-meta 四字段在位（K 组机制）；N 组 :1035 `PENSION_DEFAULTS` 展开自动含新键，N1/N2 断言零改动。
- **check-share v6 三处**：夹具 pension 切片 :120 + 键；缺新键的 v5 载荷 → null 断言（:208 v4 缺键断言同构 +1）；三语键集清单 :251-252 + `pension.accountRate` / `pension.accountRateTooltip`。
- **check-i18n-budget**：§11.1 预算表 +1 hard 行 `{ key: "pension.accountRate", limits: [10, 10, 21] }`（行 13 字段标签两列档，:208-209 同款推导式：CJK ⌊152/14⌋=10 / EN ⌊152/7⌊=21；「未来记账利率」= 6 ≤ 10、「未來記賬利率」= 6、"Future crediting rate" = 21，三语实测守成）；tooltip / formulaNote 为多行折行档不入预算（:250-252 estimateNotCertified 先例同形态）。
- **freshness / K4**：不加 K4 断言行——`metaSources` 每文件取首个 CHECKED_AT（:656），pensionParams 单文件单行结构限制下 PE1 计发月数表同现状（靠 @data-meta NEXT_DUE 保鲜）；记账利率年度复核节奏登记在 PE3 NEXT_DUE（2027-07）+ data-dictionary 行。

### §4.7 dist 字节预算评估

| 项 | 增量估计 | 依据 |
| --- | --- | --- |
| wasm（Rust 字段 + 校验 + checked_powi） | +0.5–1.5 KB | §4.1；optimize-wasm.mjs 固化链不受影响 |
| TS（表 + 纯函数 + 字段 UI + 三语 + share） | +2.5–4 KB | 表 10 值 ≈ 0.3 KB；FieldTip 长文案 ×3 语 ≈ 1.2 KB；其余 ≈ 1–2.5 KB |
| 合计 | **≈ +4–6.5 KB**，占余量 323,758 B 的 1.2%–2% | 施工第一步 `npm run build && npm run check:size` 实测复核；超预估 2 倍即停下查 Tree-shaking（表被 Dart 侧未用导出拖入等） |

### §4.8 数据台账（docs/data-dictionary.md §一表 +3 行）

| 键 / 常量 | 落点 | 现值 | 口径与来源摘要 | 核证等级 | 复核节奏 | check:data 组 |
| --- | --- | --- | --- | --- | --- | --- |
| ACCOUNT_CREDIT_RATES | pensionParams.ts（施工行号） | 2016–2025 十值（§2.1 表） | 人社部、财政部年度通知全国统一公布（2017-04《记账利率办法》确立）；双开源仓库交叉一致含文号；2025 = 1.50 为执行口径单点（中置信，标注在列） | official（2016–2024）/ official-待部文（2025） | 年度（通知约年中发布，NEXT_DUE 2027-07 补采 2026 值） | P |
| PENSION_RATE_ANCHOR_YEAR | pensionParams.ts | 2026 | 工程锚：利率窗口锚年；禁动态时钟（确定性铁律）；锚年推进触碰表尾新值时需契约升级（§2.2 预留裁定） | 工程参数 | 随 PE3 年度轮 | P |
| PENSION_DEFAULTS.accountRatePct | defaults.ts | 2 | 未来记账利率假设（百分点）；memo §3 行业共识低值带 1.5%–2.5%，取 2024/2025 实际值（2.62/1.50）中枢并与 P22-B 计发基数增长默认对齐 | 工程假设 | 无固定（随利率走势年度轮顺带复核） | P |

### §4.9 口径注勘误（文档衔接，B 批收口项）

| 位置 | 现文 | 处置 |
| --- | --- | --- |
| pension.rs:8-10 头注 | 「账户余额按当前估计值直接除以计发月数（不做未来增值假设）」 | 改写为记账利率口径 + 窗口锚定一句 + 简化声明（§2.5 三条） |
| bridge.ts:793 / :820 | 「= 个人账户余额估计 ÷ 计发月数」 | 升级为投影余额口径；§i 新增小节（同 P7 桥接段增写先例 :829-853） |
| docs/p1-spec.md §3.0 | 「账户余额按当前估计值直接除以计发月数」逐字口径 | 勘误登记（H-01/H-05 对 p9-spec §3.2 勘误先例）：原「大胆简化」条目中「不做未来增值假设」子句废止，改记新口径与缺省 None 语义 |
| i18n `pension.formulaNote`（三语既有键） | 公式注文案 | 改写：补「账户余额按未来记账利率（默认 2%/年，可改）复利至退休；历史官方利率 2016–2025 见台账；不含未来缴费增量与领取段利息」 |

---

## §5 施工划分与验收清单

### A 批：数据层 + UI（零算路变化，可独立验收）

1. `pensionParams.ts`：PE3 表 + 锚年常量 + `rateAt` + `PensionInputs.accountRatePct`；
2. `defaults.ts` 默认 2；PensionPanel 字段 + FieldTip（携「2016=8.31% … 2025=1.50%，2026 年度值待发布；未来年份按此假设复利」摘要）；三语 6 新键 + formulaNote 改写；
3. data-dictionary +3 行；check-data 组 P；check-i18n-budget +1 行。
- **验收**：`check:data`（新组 P 绿）→ `check:i18n` / `check:share`（三语键集一致）→ `tsc` / `check:naming` → `check:lifecycle` **复跑全绿零锚点漂移**（本批算路未接线，wasm 零触碰、cargo test 零触碰）→ `check:size`（TS 增量实测）。serde 对未知键宽容（pension.rs PensionInput 无 `deny_unknown_fields`，多余 `accountRatePct` 键被忽略）——A 批先行入库不破坏任何运行路径。

### B 批：算路接线 + 锚点重推导 + 契约（依赖 A 批键在位）

1. Rust 字段 + 校验 + 增值块 + 头注勘误；`cargo test`（P-A/P-B 零漂移 + growth 块绿）→ `wasm-pack build` + optimize-wasm；
2. `bridge.ts` §i 升级；`reconciliation.ts` + `check-lifecycle.mjs` 按 §3.2 逐条落 ★ 新值（note 列推导式同步）；p1-spec §3.0 勘误；
3. share v6 + check-share 三处；PlanReport 登记；（可选）smoke +3 断言；（可选）lens 条目。
- **验收**：`check:lifecycle`（新锚逐条 = §3.2 表，容差内）→ `check:wasm-smoke`（23 或 26 绿）→ `check:param-sync`（14 行复跑绿）→ `check:data` / `check:share` / `check:i18n` / `check:size` / `check:zero-scroll`（面板新字段触面后至少一次 --full）→ 主会话亲读 2x 截图（handover §10 纪律：门禁全绿不是验收）→ handover §6.x 收口段 + seal 链续登记。

### 合并施工裁定

两批可合并为一次 PR（改动面 ≈ 12 文件，与 P22-A2 量级相当）；合并时铁律不变：**A 批内容先提交（或至少先编译通过）、锚点重推导在 B 批内容中逐条可见**；若拆分则按上序，A 批收口即是一个可回滚的安全点。

---

## §6 登记项汇总

1. **锚点登记**：§3.2 表 13 处 ★ + 2 处方向安全复核——施工 commit message 引本表行号；新旧值并列，禁止静默。
2. **三语键预估清单**：新增 `pension.accountRate`、`pension.accountRateTooltip`（zh-CN / zh-Hant / en 共 6 键）；改写既有 `pension.formulaNote` 三语文案（非新增）；（可选）`insights.lens.accountRate.{value,source,year,scope,limit}` ×3 语 = 15 键。check-share 三语键集断言自动覆盖新键。
3. **share v6**：旧分享链接与情景库存档一次性失效（v4 先例措辞）；版本头注登记。
4. **L11-F 缝红线复核结论**：不受影响（§3.2 ○ 行）——`pensionAnnual` 显式输入是缝本体，本批所有增值语义都在缝上游（estimate_pension）。
5. **wasm 字节预算**：§4.7；执法口径不变（dist ≤ 2,000,000 B 硬线 + check:size）。
6. **校验顺序登记**：p1-spec §3.3 顺序表 +「未来记账利率」末位档。
7. **与 P22 后续批衔接**：逐年利率向量契约扩展（§2.2 预留）、「计发基数增长」字段与 −1.5pp 联动派生默认（§2.3）、计发基数语义/省份快照（memo §4，B 批候选）、个人养老金第三支柱层（memo §5，B 批候选）——均不在本批。
8. **底稿差异登记**：§2.1 任务底稿 9 值与备忘录 §3 十值的差异处置（取证 > 底稿）；勘误对象 = 本任务书，非备忘录。
