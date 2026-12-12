# 不变量审计——系统隐藏底线规矩的发现、证明与反例搜索

> 基线：f352eaa / P22-C（58ab106）/ 全量 390 组门禁绿 / Mimosa seal `ad8b8519…` 0 发现。
> 方法：三来源交叉（1a Rust 源码数学性质提取 → 1b Bug 修复提交链规律提取 → 1c 黑盒行为观察），每条不变量附数学表述 + 来源 + 检验代码 + 反例。
> 纪律：本文件只登记不变量与反例——不做修复、不做重构、不删代码。

---

## I-A 精度与确定性不变量（来源：Rust 源码 1a）

### INV-01：同种子同输入 → 输出逐字节一致

**数学表述**：∀ seed s, ∀ 合法输入 x：run_monte_carlo(x, s) ≡ run_monte_carlo(x, s)（逐字节）
**来源**：1a montecarlo.rs:246 `StdRng::seed_from_u64(seed)` 固定种子 + :252-357 路径循环无外部状态依赖
**证明**：StdRng (ChaCha12) 是确定性 PRNG——同种子产生完全相同的随机数序列。循环内不依赖系统时间/地址/环境变量。
**反例搜索**：并发调用不同实例间无共享状态（`StdRng` 实例局部）。✅ 无反例。
**风险**：`f64` 浮点运算跨平台（x86 vs ARM）可能产生不同精度——但 wasm32 固定为 32 位浮点环境，同目标跨浏览器一致。
**检验**：check-lifecycle.mjs 每次运行对同锚值断言（已覆盖）。

---

### INV-02：金额运算全程 Decimal，不经 f64 中转

**数学表述**：∀ 金额类输入/中间值/输出：类型 = `rust_decimal::Decimal`（128 位定点，精度 28 位有效数字）
**来源**：1a common.rs:1-10 精度纪律声明 + baseline.rs/pension.rs 全部金额字段 `#[serde(with = "arbitrary_precision")]`
**反例搜索**：❌ **发现一处例外**——`montecarlo.rs:209` `let assets0 = inp.current_assets.to_f64().unwrap_or(0.0)`。蒙特卡洛的初始资产从 Decimal 转为 f64。
**风险定性**：f64 精度 15-17 位有效数字，对 ≤1e15 的金额足够（1e15 的 f64 表示误差 < 1 元）。但严格来说这是一个 Decimal → f64 → 计算的转换，不是「全程 Decimal」。
**已登记**：common.rs:9 明文「唯一例外是蒙特卡洛模拟内部按 rand/rand_distr 约定使用 f64」。
**检验**：Node 与浏览器对同一 seed 的 MC 输出逐字节一致（可在 Phase 2 差分测试验证）。

---

### INV-03：输出金额统一 round2（MidpointAwayFromZero）

**数学表述**：∀ 金额输出 o：o = round2(raw)，其中 round2(x) = sign(x) × ⌊|x| × 100 + 0.5⌋ ÷ 100
**来源**：1a common.rs:15-17 `RoundingStrategy::MidpointAwayFromZero`
**反例搜索**：❌ 无反例（round2_f64 的 round() 也走 half-away-from-zero）。但 round2_f64 用 `(x × 100).round() / 100` 而非 Decimal 域运算——f64 精度损失在大数值时可能产生不同的舍入方向。**这是一个 Decimal 域 round2 与 f64 域 round2_f64 的潜在不一致**，仅影响 MC 统计输出（非金额精确运算域）。
**检验**：common.rs 单元测试覆盖三种边界情况。

---

### INV-04：输入校验在计算之前（校验→计算顺序不可倒置）

**数学表述**：∀ 函数 f(input)：先通过全部校验（check_nonneg_money / check_pct_signed / ensure / to_u32_int），再进入计算块。校验失败 → 返回 error，不产生部分计算结果。
**来源**：1a baseline.rs:100-112 / pension.rs:186-219 / montecarlo.rs:176-206
**反例搜索**：❌ 无反例。每个 `compute()` 函数的第一个代码块都是校验链。
**例外**：pension.rs:232-248 的「通胀率需低于名义回报率」检查在校验链**之后**、计算**中间**——但这不是校验链的漏洞，而是业务规则（real ≤ 0 是合法输入但无法计算）。
**检验**：check-data 组 A-L 的校验断言。

---

### INV-05：溢出防御——全部 checked 算术，溢出返回 Err 而非 panic

**数学表述**：∀ 算术运算 op(a, b)：`checked_op(a, b)` 替代裸 `a op b`；None → `Err("数值溢出")` → 安全值 0 输出。
**来源**：1a baseline.rs:159-167（M-04 ① checked_add 链）+ pension.rs checked_mul/div/powi 链
**反例搜索**：❌ **发现一处**——pension.rs:296 `round2(basic.checked_add(account)...)` 是 checked ✓。但 montecarlo.rs:301 `assets = assets * (1.0 + r) - spend` 是**裸乘法+裸减法**（f64 域）。
**风险定性**：f64 域有 `is_nan()/is_finite()` 防御（:303-314），正溢出钳制为 f64::MAX、负值/NaN 钳 0。非金额精确运算域，已有防御。
**已登记**：montecarlo.rs:303-314 显式防御注释。
**检验**：极端输入测试（baseline.rs 单元测试 extreme_inputs_overflow_error_not_panic）。

---

## I-B 分位与排序不变量（来源：Rust 源码 1a）

### INV-06：分位数单调递增

**数学表述**：∀ 升序序列 s，∀ p₁ < p₂ ∈ [0,1]：quantile(s, p₁) ≤ quantile(s, p₂)
**来源**：1a common.rs:134-146 `quantile_f64`（type-7 线性插值）
**证明**：type-7 定义 pos = q×(n−1)；q₁ < q₂ → pos₁ ≤ pos₂；升序序列中 sorted[lo₁] ≤ sorted[lo₂] → 插值结果单调。
**反例搜索**：❌ 无反例（数学证明成立）。
**检验**：MC 输出 p5 ≤ p25 ≤ median ≤ p75 ≤ p95 在每次模拟后隐式满足（排序保证）。
**应用**：P23-1 分位带线（前端从 50 条路径客户端推导的逐岁分位）也遵循此不变量（column.sort 后 pct() 单调）。

---

### INV-07：耗尽概率 ∈ [0, 1]，6 位小数

**数学表述**：∀ MC 输出：0 ≤ depletion_prob ≤ 1
**来源**：1a montecarlo.rs:360 `round6_f64(depleted_count / paths)`；depleted_count ∈ [0, paths] → 比值 ∈ [0, 1]
**反例搜索**：❌ 无反例（depleted_count 是计数器，paths 是正整数）。

---

### INV-08：MDD ∈ [0, 1]，且 assets=0 帧 → MDD ≥ mdd_prev

**数学表述**：∀ 路径 p，∀ 帧 t：MDD_p ∈ [0, 1]；A_t = 0 → MDD_p ≥ MDD_{p,t-1}
**来源**：1a common.rs:177-193 `DrawdownBook`
**证明**：mdd = max(mdd_prev, 1 − assets/peak)；assets > 0 → 0 ≤ 1 − assets/peak ≤ 1（assets ≤ peak）；assets = 0 → 1.0 ≤ 1。单调不减由 max 保证。
**反例搜索**：❌ 无反例。

---

## I-C 输入域不变量（来源：Rust 源码 1a）

### INV-09：金额输入 ∈ [0, 1e15]

**数学表述**：∀ check_nonneg_money(name, v)：0 ≤ v ≤ 10¹⁵
**来源**：1a common.rs:54-59
**反例搜索**：❌ 无反例。

### INV-10：retire_age > current_age（硬约束）

**数学表述**：∀ pension 输入：retire_age > current_age
**来源**：1a pension.rs:197
**反例搜索**：❌ 无反例（ensure 硬约束）。

### INV-11： σ > 0（MC 分布参数）

**数学表述**：∀ MC 输入：nominal_return_std_pct > 0 且 inflation_std_pct > 0
**来源**：1a montecarlo.rs:182-189
**反例搜索**：❌ 无反例（σ ≤ 0 返回 Err）。

---

## I-D 分支与策略不变量（来源：Rust 源码 1a）

### INV-12：支取策略阶序不可倒置

**数学表述**：threshold 策略的判定顺序恒为：超带降支 → 低于带升支 → 负收益冻结 → 常规通胀上调。不可交换。
**来源**：1a withdrawal.rs:163-192（规则顺序在函数体中线性排列）
**反例搜索**：❌ 无反例。但 `no_cut_last_years` 窗口只作用于超带降支（:179 的 `(years - year) > p.no_cut_last_years` 条件），不影响其他规则。
**检验**：withdrawal.rs 单元测试 threshold_band_boundaries / threshold_nocut_boundary 逐界覆盖。

### INV-13：percent 策略五步序不可倒置

**数学表述**：实际摊还 → 名义化 → 上限 → 地板 → 可用资产钳制。顺序变更会改变结果。
**来源**：1a withdrawal.rs:240-268
**反例搜索**：❌ 无反例（顺序在函数体中线性排列，且 cap/floor 的先后有语义依赖——cap 在 floor 之前意味着 floor 可以突破 cap，这是设计意图而非 bug）。

---

## I-E 可复现性不变量（来源：Rust 源码 1a）

### INV-14：抽样顺序固定（先回报后通胀，路径外层年份内层）

**数学表述**：∀ MC/bootstrap/accumulation 路径循环：每年先 nd.sample() 再 nid.sample()，顺序不变即随机流不变。
**来源**：1a montecarlo.rs:267-275 / accumulation.rs:5-8
**反例搜索**：❌ 无反例。withdrawal.rs 策略层不消耗随机流（模块注释 :12 明示）。
**检验**：common.rs:155-157「同 seed 同输入输出逐字节一致」的 byte-identical 回归测试（mc_mdd_byte_identical_regression / bootstrap_mdd_byte_identical_regression）。

### INV-15：P22-A3 持续成功率两段式随机流隔离

**数学表述**：pass2 派生种子 = seed ⊕ ((p+1) × 0x9E3779B97F4A7C15)；pass1 流序与 sustainYears 解耦。
**来源**：1a accumulation.rs:31-38
**反例搜索**：spec §g 三不变（pass1 流序不变 / sustainYears=0 逐字节一致 / >0 时既有字段逐字节一致）由 accumulation_sustained_invariant_same_seed 测试承载。

---

## I-F 数据层不变量（来源：Rust + TS 1a）

### INV-16：计发月数全表键集 = 40–70 连续 31 档

**数学表述**：∀ PENSION_MONTHS_TABLE 键 k：k ∈ {40, 41, …, 70}，无缺档无多档
**来源**：1a check-data 组 O1 断言
**检验**：check-data.mjs 组 O1 `Object.keys(monthsTable).map(Number)` deepEqual `[40..70]`

### INV-17：分位带前端推导与 wasm 口径一致

**数学表述**：前端逐岁 pct(p) ≡ wasm quantile_f64(sorted, p)（同为 type-7 线性插值）
**来源**：P23-1 前台施工——MonteCarloPanel.tsx chartData useMemo + common.rs:134-146 同式
**检验**：数学等价性由同式保证；P23-1 探针测三卡月数与 monotonic

---

## I-G 修复提交链规律提取（来源：1b，19 条 fix 提交）

### PAT-01：零滚动纪律——「裁切不可接受，分页是唯一出路」

**来源**：66982e5 / e6ea244 / 8a294dd / 1729434——四条 fix 均为裁切修复
**规律**：任何 UI 元素在在册视口（320/375/480/768/1093/1366/1536/1920 × zh/en × 浅/深）中出现裁切 → 必须分页或紧凑化，不允许 overflow:scroll。
**不变量**：∀ 在册视口 × ∀ 任务/面板态：无任何元素超出视口边界（390 组零滚动门禁承载）。

### PAT-02：单源纪律——「同一计算只允许一处实现」

**来源**：1729434（参数单源修正）/ 3bc3090（H-06 参数联动接回）
**规律**：同一数值的多个消费方必须经同一个纯函数获取（如 effectiveMonthsDivisor / effectiveMonteCarlo）。
**不变量**：∀ 计算结果 c 被多处消费：存在唯一函数 f(x) → c，所有消费方调用 f。

### PAT-03：诚实性纪律——「工具不说谎」

**来源**：7702a75（购买力恒 100% 是 bug 不是 feature）/ dd591ab（诚实性文案）/ d5bed41（哨兵文案·永续限定）
**规律**：当模型对某个输入组合无法给出有意义的结果时，必须显式声明「无法计算」或「不在范围」，而不是静默返回一个看似正确但实际失真的数。
**不变量**：∀ 输入组合：输出要么是精确计算结果，要么是显式错误/占位——不存在「看似正确实则失真」的第三态。

### PAT-04：三语一致性——「改 zh 必须同步 zh-Hant 和 en」

**来源**：f0f62c4（繁中同缺一并回补）/ 5bad0bd（25 键 ×3 语）
**规律**：任何 locale 键的增删改必须三份文件同步。
**不变量**：∀ locale 键 k：k ∈ zh-CN ⇔ k ∈ zh-Hant ⇔ k ∈ en；三语文本集合的键集 deepEqual。
**检验**：check-share / check-i18n 每次运行断言。

### PAT-05：字节预算——「每个字节都要有主人」

**来源**：66982e5（回收 3,446 B）/ 3bc3090（字节回收）
**规律**：dist 总和 ≤ 2,000,000 B 红线；任何新增必须同步评估字节增量。
**不变量**：dist ≤ 2,000,000 B 恒成立。
**检验**：check:size 门禁。

### PAT-06：哨兵可观测——「错误不能被静默吞掉」

**来源**：66982e5（M-16 溢出哨兵落 DOM 属性）/ P22-A2 __reconErr / P22-C __compareErr
**规律**：运行时诊断信息不能只走 console（terser drop_console 剥光）——必须落到 DOM 属性或 window 全局。
**不变量**：∀ 运行时异常：存在一个 DOM 可观测信号（data-wf-leak / __reconErr / __compareErr）。

---

## I-H 黑盒行为观察（来源：1c，设计——执行留 Phase 2）

### 随机输入生成器设计（Phase 2 执行）

生成器域定义：
- 合法域：各字段取其校验范围（如金额 [0, 1e15]、百分比 [-1000, 1000]、年数 [1, 200]）
- 边界域：各字段取 0、最大值、最大值+1、-1
- 越界域：NaN、Infinity、-Infinity、极小正数（1e-28）、极大值（1e28）
- 组合域：随机选取 3-7 个字段的随机值组合成完整输入

对每个 wasm 函数（13 个导出）运行 ≥1000 次随机输入，记录：
- 输出是否成功（error 为空）
- 输出金额是否 ∈ [0, 1e15]（或合法域）
- 输出分位是否单调
- 同输入重复调用是否同输出

---

## 反例汇总

| 反例 | 不变量 | 描述 | 状态 |
|---|---|---|---|
| montecarlo.rs:209 Decimal→f64 | INV-02 | MC 域初始资产经 f64 转换（非全程 Decimal） | 已登记（common.rs:9 设计例外） |
| round2_f64 vs round2 | INV-03 | f64 域舍入与 Decimal 域舍入可能方向不同（大数值精度损失） | 已登记（MC 统计域设计例外） |
| montecarlo.rs:301 裸乘减 | INV-05 | f64 域裸算术（非 checked） | 已登记（:303-314 is_nan/is_finite 防御覆盖） |
| 探针文本 includes | — | 导语含关键词导致 includes 假阳性（P22-C 教训 §6.17） | 已修正（改元素计数） |
| git add -A | — | 多会话并行期间误扫入 61 个非本批文件（7f25aa4 更正） | 已更正 + .gitignore + §10 登记 |

---

## 下一步

- Phase 2：将上述不变量转化为 property-based test 套件（fast-check 或自写随机生成器）+ 变异测试 + 差分测试
- Phase 3：依赖图构建 + 覆盖率验证 + 增量删除
- 最终：分支清理 + 收官交接文档
