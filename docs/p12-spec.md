# P12 实现规范：多资产组合与回撤约束 · risk 页组合叶 · README 素材重制 · 零滚动测量口径升级 F-09

| 项 | 值 |
| --- | --- |
| 文档性质 | 实施规范（施工蓝图；本文档轮次零施工，不改任何产品代码与数值） |
| 输入物（起草会话全读） | `docs/research-p12-portfolio.md`（路线裁决 A 案 + 数据登记 §3 + 切片 §5）、素材计划（素材清单员返回值 existing/shotPlan/readmeEdits——起草会话自本工作流运行档案 actor_2_1 `submit_result` 载荷实读提取，非转抄）、`src/wasm/src/montecarlo.rs`（355 行全读）、`src/wasm/src/bootstrap.rs`（363 行全读）、`src/wasm/src/lib.rs`（127 行全读）、`src/wasm/Cargo.toml`（全读）、`src/wasm/bridge.ts`（MC 契约段 :276-615）、`src/data/defaults.ts`（MC 段 :126-163）、`src/data/indexSeries.ts`（:1-139 全读）、`src/components/RiskPage.tsx`（57 行全读）、`src/components/TaskPages.tsx`（151 行全读）、`src/components/slots.tsx`（92 行全读）、`src/components/advanced/MonteCarloPanel.tsx`（结构段 :290-364/:533-560/:820-860/:1195-1266）、`src/services/share.ts`（:1-72 + :286/:354 锚点）、`src/services/routeState.ts`（:1-57）、`scripts/check-share.mjs`（版本闸与断言组锚点）、`scripts/check-data.mjs`（组 I/J/K 段）、`scripts/check-lifecycle.mjs`（L1-L13 头注与样例）、`scripts/check-size.mjs`（全读）、`scripts/check-i18n-budget.mjs`（BUDGET 表机制）、`scripts/check-naming.mjs`、`scripts/zero-scroll-check.mjs`（322 行全读）、`docs/p10fix-spec.md`（F-09 登记 :420）、`docs/p10-spec.md`（§9-A1 锚） |
| 范围红线 | ①零新依赖：package.json 与 Cargo.toml 均零新条目（聚合/MDD/压力全部纯 f64/Decimal 手写，rand/rand_distr 既有）；②四任务导航 + 副行描述设计零改动（TaskSwitcher.tsx:20-25 TASK_NAV_KEYS 五项与 atlas.nav.*Desc 键族不动）；③零滚动契约：任何视口 ≥580px 高不得出现滚动容器/回退横幅/内容裁切，槽内容超限走槽内分页消化；④测试期望纪律：只许语义有意变更 + 独立推导登记，禁止为过测试改期望；⑤分享契约：新增业务输入面（组合权重/相关矩阵/回撤容忍阈值）→ share 版本 7→8 并扩 check-share 往返断言（§4）；⑥工作流不执行 git commit/push/deploy——由主会话收口；⑦文档零禁词（起草后复扫，附 A；评审修订后复扫，附 B） |
| 基线实测（起草会话实跑，2026-11-29，HEAD 8a294dd 工作树） | `cargo test --manifest-path src/wasm/Cargo.toml` → **75 通过**（15 单元 + 60 集成，4.7s）；`npm run check:data` → 十一组（A–K）全过；`node scripts/check-share.mjs` → v7 九组全过；`node scripts/check-size.mjs` → `DIST_TOTAL_KB=1953`/`WASM_MAX_KB=349` 通过，node 按同规则逐字节求和 dist（11 文件，排除 .git）= **1,999,344 B，对 2,000,000 B 硬线余量 = 656 B**；wasm 356,864 B（对 800,000 B 门禁余量 443,136 B；对 p10 §8.2 缓冲线 387,590 B 余量 30,726 B）；`check-lifecycle` L1–L13（89 项）/`check-currency` 五组/`check-a11y` 63 组/`check-param-sync` 14 行/`check-i18n-budget` 硬键/`check-naming`（13 禁词）全部 exit 0 |

---

## §0 冲突与裁决登记（两处需求冲突必先裁决，施工不得绕开本表）

| # | 冲突/勘误 | 裁决 |
| --- | --- | --- |
| C-1 | **dist 硬线余量仅 656 B**（§基线实测）vs P12 UI 增量估算 ≈6–8KB minified（PortfolioPanel + i18n 114 条（38 键 ×3 语，§3.3 修订后计数）+ 组合数据层 + MC 读数行）——**门禁不放宽、不特批，P12 不回收必破线** | 施工顺序硬约束：UI 落地前**先执行回收盘点**（§8 顺序 0）：①Arco 按需样式 purge denylist 复盘（`scripts/plugins/purgeArcoCss.ts` 头注释机制、p5-spec §13 同款流程，dry-run 报告与产物差值一致后落地，历史先例回收 73,380 B）；②回收实测 ≥8KB 方可落 UI；不足 → 降档（§3.5 降档序）或缓置切片并如实登记终点态，**宁可缓置不破线** |
| C-2 | 调研 §3.1 worked example 写 μ_p=13.40%、σ_p(ρ=+0.3)=32.19% | 起草会话按登记两位小数输入独立复算：μ_p = 0.6×19.56+0.4×4.21 = **13.42**；σ_p(ρ=+0.3) = √(0.36×53.26²+0.16×3.39²+0.48×0.3×53.26×3.39) = **32.39**（算式全文入 §1.4 注，组 L 与 cargo 单测按 13.42/32.39 落）；ρ=−0.42 → 31.41、ρ=0 → 31.98 与调研一致 |
| C-3 | 调研 §3.1 金×债点估计 +0.32（2005–2025 窗）落在其建议编辑区间 [−0.1, +0.3] 之外 | 默认值取钳制上沿 **+0.30**（区间自洽优先；+0.32 作注释登记），编辑区间维持 [−0.1, +0.3] |
| C-4 | 调研切片 S4 压力情景输入含「资产/支出」 | 本规范收窄为**纯收益口径**（不含支取与通胀上行）：压力卡回答「该情景下资产路径形态」，含支取路径语义归 MC 轨（两轨混算会重复计通胀上行且无法手算对表）；UI 口径句明示（§3.4 键 `pf.stressNote`） |
| C-5 | 任务书「check-lifecycle 是否需要新增行」 | **裁决：零新增行**。P12 不触生命周期引擎与 calcLifecycle 调用面；L1–L13 既有 89 项断言零变化即为回归门禁（§7.2）。check-param-sync 同裁零新增（组合参数无联动机制，禁止新增联动——若施工轮确需，先扩普查表并单独登记） |
| C-6 | 素材计划含待 owner 裁定项（demo-mobile-home 视口、6 张零消费旧图去留） | 裁决：demo-mobile-home.png 按 **375×812 重摄**（375×667 档在册而 812 为在册标准移动档）；6 张零消费旧图 + 仅注提及的 demo-mobile-montecarlo.png **保留不动**（docs/assets 不入 dist、零体积成本；是否删除归下轮素材清理，不在本轮红线内） |

## §1 Rust core 扩展（src/wasm/src/；Cargo.toml 零改动）

### §1.1 新模块 portfolio.rs（组合聚合纯函数）

```rust
pub struct PortfolioInput {           // serde camelCase；Decimal 全字段 arbitrary_precision
    weights_pct: [Decimal; 4],        // [股, 债, 金, 通胀挂钩] 百分点，各 ∈ [0,100]，Σ 恰 100
    corr_pct: [Decimal; 6],           // 上三角序：[股债, 股金, 股挂, 债金, 债挂, 金挂]，各 ∈ [-100,100]
    mu_pct: [Decimal; 4],             // 各类期望（百分点，|v| ≤ 1000）
    sigma_pct: [Decimal; 4],          // 各类波动（百分点，须 > 0 且 ≤ 1000）
    series: Option<[Vec<Decimal>; 2]>, // 自助模式：[股年度序列, 债年度序列]（库内对齐窗口）
}
pub struct PortfolioOutput { mu_p_pct: Decimal, sigma_p_pct: Decimal, series_pct: Option<Vec<Decimal>>, error: String }
```

- μ_p = Σ wᵢμᵢ、σ_p = √(ΣᵢΣⱼ wᵢwⱼρᵢⱼσᵢσⱼ)（ρᵢᵢ=1；六格即对称矩阵，构造上无不对称态）；Decimal 入参精确解析后 f64 统计域计算，输出 round2（montecarlo.rs:33 精度惯例同款）。
- 校验序固定：权重逐域（0–100 **非负整数**百分点，非整数即 err——§4 share 逐域校验同整数域）→ Σ=100（严格相等，整型域内整数加法精确可判定）→ ρ 六格域 → μ/σ 域 → series 元素域（bootstrap.rs:165-171 同式：|v| ≤ 1000 且 > −100）；任一失败 → error + 全 0 安全形状（lib.rs:19 错误约定）。
- 自助序列聚合：r_p,t = Σ wᵢrᵢ,t 逐年聚合（series[0]/[1] 按索引对齐，长度不等 → error「序列窗口须对齐」）；金/挂钩无库内序列 → 权重 >0 时 series 字段被 UI 拒填（§3.3 门控），引擎侧 series 存在但对应权重 >0 → error（双层防御）。

### §1.2 montecarlo.rs / bootstrap.rs 增补逐路径 MDD（引擎唯一增量，不扰随机流）

- 每路径维护 `running peak`（初值 = assets0）与 `mdd`：每年末 assets > 0 时 `peak = max(peak, assets); mdd = max(mdd, 1 − assets/peak)`；assets = 0 帧（含路径耗尽与 percent 终点年归零两态）→ `mdd = max(mdd, 1.0)`（peak 不变）；assets0 = 0 → MDD 记 1.0。**percent 终点年归零口径（评审补定义）**：montecarlo.rs:274-277 的 percent_final_year 豁免只作用于 depleted 标志、不影响本簿记——同帧读取（:269 处 assets 已被钳 0）照记 mdd = 1.0 而 depleted = false：「资产归零即满回撤」按资产路径事实判定，MDD 与策略耗尽是两口径、不互相推断。零额外随机流消耗——纯簿记，抽样顺序 :233/:246 不变。
- 输出增补 `max_drawdown_p50/p75/p95`（type-7 复用 common.rs:134 `quantile_f64`，两位小数，0–1 域）；两 MC 函数输出 struct 同步补字段，error_output（montecarlo.rs:135/bootstrap.rs:134）补安全值 0.0。
- 输入增补可选 `drawdown_tolerance_pct: Option<Decimal>`（百分点 ∈ (0,100]）；提供时输出 `drawdown_breach_prob` = P(MDD > t/100)（6 位小数，round6_f64 惯例；超限严格大于），`#[serde(skip_serializing_if = "Option::is_none")]` 对称用于该输出字段——缺省不输出，TS 侧声明为可选（§2）。

### §1.3 新模块 stress.rs（确定性压力情景；lib.rs 挂 `run_stress_scenario`，run_safe 兜底复用 :40-58）

- 输入：`weights_pct[4]`、`shock_returns_pct[4]`（按资产类的冲击年收益，数据层锚点 §1.4）、`recovery_returns_pct: Vec<Decimal>`（恢复期逐年收益年表）或 `recovery_annual_rate_pct + max_recovery_years` 二选一、`current_assets`。
- 递推（C-4 纯收益口径）：第 1 年组合冲击 r₀ = Σwᵢ·shockᵢ；年末资产 A₁ = A₀×(1+r₀)，其后 Aₜ = Aₜ₋₁×(1+rₜ)；MDD 同 §1.2 running-peak；`recovery_years` = 首个 Aₜ ≥ A₀ 的 t − 1（**恢复期年数，不含冲击年**——评审差一修正；冲击年末已 ≥ A₀ → **0**），全程未收复 → **−1 哨兵**（如实承载「恢复未完成」，禁止硬编恢复年数——调研 §2.3-4）。
- 输出：`shock_year_return_pct`（两位小数）、`path_year_end: Vec<f64>`、`max_drawdown`、`recovery_years`、`error`。确定性函数零随机流（reverse.rs 闭式解/sequence.rs 确定性框架先例同构）。

### §1.4 cargo 单测对表（新增 ≥14；每条算式入注释，禁魔法期望数——check-data.mjs:28 同纪律）

| 测试名 | 夹具与手算期望（推导式） |
| --- | --- |
| portfolio_mu_sigma_worked_example | w=60/40、μ=19.56/4.21、σ=53.26/3.39、ρ=−0.42：μ_p=0.6×19.56+0.4×4.21=**13.42**；σ_p=√(0.36×53.26²+0.16×3.39²+0.48×(−0.42)×53.26×3.39)=√986.62550976=**31.41**；ρ=0 → **31.98**、ρ=+0.3 → **32.39**（C-2 勘误口径） |
| portfolio_rho_boundaries | σ₁=σ₂=1、w=50/50：ρ=+1 → σ_p=Σwσ=**1**（线性）；ρ=0 → **0.70711**（√2/2）；ρ=−1 → |0.5−0.5|=**0**（完全对冲下界） |
| portfolio_validation_errors | Σw=99.9 → err；w=−1 → err；ρ=100.5 → err；σ=0 → err；六格逐域 |
| joint_series_aggregation_known | 股=[10,−5]、债=[2,1]、w=50/50 → r_p=[**6.0, −2.0**]；窗口长度不等 → err |
| mdd_monotonic_up_zero | [100,110,120] → **0**；mdd_single_point_zero [100] → **0**（峰=初值） |
| mdd_drawdown_recovery_half | [100,50,100] → peak=100，谷年 1−50/100=**0.50**，恢复不回改 |
| mdd_depleted_one | assets0=100、spend 路径耗尽 → **1.0**（含 assets0=0 即耗尽态） |
| mdd_percent_final_year_zero_one | §1.2 簿记口径单测：终点年 assets=0 帧（percent_final_year 豁免态）→ mdd=**1.0**、depleted=**false**（峰 100、末帧 0 → 1 − 0/100；montecarlo.rs:274 豁免只作用耗尽标志——评审口径补定义的可执行承载） |
| mdd_quantiles_known | 五路径 MDD=[0,0.2,0.5,0.9,1.0] → P50=pos=0.5×4=2 恰中=**0.50**；P75=**0.90**；P95=0.9+0.8×(1.0−0.9)=**0.98**（type-7） |
| mc_mdd_byte_identical_regression | seed 42 × MONTE_CARLO_DEFAULTS（defaults.ts:127-137）两次运行逐字节一致（含新 MDD 字段）；**既有 75 测试零 diff**——MDD 簿记不扰随机流的回归证明（测试期望纪律：任何既有期望变化都须独立推导登记，本轮预期零变化） |
| mc_breach_prob_known | 五路径同上夹具、tolerance=0.85 → 超限路径 2/5=**0.4**（严格大于口径：0.9 > 0.85 与 1.0 > 0.85 两条超限；修订会话 node 实算 2/5 = 0.40——评审 P0 勘误，原稿「1/5=0.2」与括号自注矛盾）；tolerance 缺省 → 字段不出现 |
| stress_shock_worked_example | CN 2008 锚 [−65.31, +10.45, 0, 0]（源 = csi300tr[2008]/cba00101[2008]，§3.4 逐锚登记）、w=60/40：r₀=0.6×(−65.31)+0.4×10.45=**−35.006→−35.01**；A₀=1,000,000 → A₁=**649,940.00**、MDD=0.35006→**0.35** |
| stress_recovery_years | 恢复年化 +5%：A₁=649,940.00 起 1.05^k ≥ 1,000,000 → k=**9**（终值 1,008,270.26；k 不含冲击年，§1.3 定义——字面「首个 Aₜ ≥ A₀ 的 t」= 10，评审差一勘误）；上限 5 年 → **−1** 哨兵（未恢复态） |
| stress_year_table_mode | 恢复年表 [−10, +20, +8]：A 路径逐年可手算闭合；recovery_years 同口径不含冲击年（§1.3）；未收复 → −1 |

## §2 wasm 桥接与 TS 类型（src/wasm/bridge.ts + lib.rs）

1. lib.rs 挂两个新导出：`aggregate_portfolio(input: &str) -> String`（portfolio::handle + 专属 error_output）、`run_stress_scenario(input: &str) -> String`（stress::handle）——`(input: string) => string` JSON 进出约定与 run_safe 兜底原样（lib.rs:40-58）。
2. bridge.ts 新类型：`PortfolioInput`/`PortfolioOutput`（§1.1 形状；series 项可选）、`StressScenarioInput`/`StressScenarioOutput`（§1.3 形状）；`MonteCarloInput` 增可选 `drawdownTolerancePct?: number`、`MonteCarloOutput` 增 `maxDrawdownP50/P75/P95: number` 与可选 `drawdownBreachProb?: number`（skip_serializing_if 对应——TS 侧 `?`）；两 MC 契约注释段（bridge.ts:370/:606）各补一段 MDD 口径文字。
3. services/finance.ts 增 `calcPortfolioAggregate` / `calcStressScenario`（calcMonteCarlo :312 同款 FinanceResult 包装，wasm 加载门一致）；**calcMonteCarlo/calcMonteCarloBootstrap 签名零变化**（bootstrap 组合序列仍走既有 `series` 入参——聚合发生在引擎侧 §1.1，bootstrap.rs 输入形状零改动）。
4. 重建链零变化：`npm run build`（tsc → optimize-wasm → vite）；wasm 尺寸预算：增量 ≤ 30,726 B（缓冲线 387,590 − 实测 356,864），预期实际 +2–6KB（三纯函数模块，无新 crate）。

## §3 risk 页 UI 叶设计（组合构建器 + MDD 读数；导航零改动）

### §3.1 结构与落点

- **RiskPage K1 叶切换条 2→3 叶（有意变更登记：p10-spec §1.3 K1「两叶」注册项由本轮扩为三叶）**：`RiskLeaf = "sim" | "scenario" | "portfolio"`，第三 chip 复用 SegBar（RiskPage.tsx:39-48 同构）；chip 标签新键 `pf.title`。hidden 非卸载 + visited 首展挂载语义原样保留（RiskPage.tsx:22-34）。**四任务导航零改动**：TaskSwitcher/副行描述/任务深链 ?task=risk 全不动（?task 全集 ATLAS_TASK_IDS = routeState.ts:20；:24 为 DEFAULT_TASK——评审锚点勘误）。
- 新组件 `src/components/advanced/PortfolioPanel.tsx`：固定区 = 读数行（μ_p/σ_p + 口径 Tag + 应用按钮）+ SlotPager；SlotBox 槽内 **3 页**：P1 权重（四类 NumberField 0–100，整数步进 1——§1.1 百分点整型域同款 + Σ 实时校验行）、P2 相关性（六格 InputNumber，逐格钳制编辑区间 + 「恢复默认」按钮 + 样本量 FieldTip）、P3 压力情景（三张情景卡，§3.4）。纯前端即时计算（引擎聚合 μs 级，无防抖）；应用按钮把 μ_p/σ_p 写入 `monteCarloInputs.nominalReturnMeanPct/StdPct` 并**置 `mcMeansSynced=false`（解锁，有意变更登记——组合应用值是用户显式输入面，不得被基线联动覆盖）**，随后切回 sim 叶。
- **自助模式门控**：金/挂钩权重 > 0 时自助应用钮禁用 + 提示键 `pf.applyBootstrapBlock`（无库内序列，诚实边界——调研 §3.4-③；sp500long 落库后下轮扩「海外股票」类再登记）。
- **MonteCarloPanel MDD 读数行**：结果槽增 MDD P50/P75/P95 三读数 + 超限概率（tolerance 已设时）；落位页由实施轮按 200px 槽高实测裁定（结果槽现 3 页，若加页 SlotPager total 3→4 = 有意变更登记）；参数槽增 `drawdownTolerancePct` NumberField（0–100，空 = 不启用；缺省空，不进 MONTE_CARLO_DEFAULTS——组 I/D 既有默认值断言零变化）。口径句键 `mc.drawdownNote`「按年末值计，年内更大回撤见压力情景」强制随 MDD 行渲染（调研 §2.3-2）。

### §3.2 槽内分页与零滚动

新固定区两行（读数行 + 应用钮行）使 risk 页页框固定区 +68px 内（K1 40 + 读数 ~28）；槽内容超限一律走 SlotPager 分页消化（slots.tsx:61 既有原语，零新交互词汇——p10 红线 4）；判定终审 = p10-spec §9-A1 程序化断言（§6 runner 正式化后 `check-zero-scroll --quick` 入门禁序列第 13 道、`--full` 入双验收——§7.2 口径）。三页具体行数（每页 ≤4 行控件）由实施轮按 §8 A-9 实测回填，本规范不提供静态 ✓（p10-spec 文档头「验收底稿」行 p10-spec.md:8 同款诚实声明——评审锚点勘误：非 §8，p10-spec §8 是尺寸预算）。

### §3.3 i18n 键清单（新键 38 ×3 语 = 114 条——pf.* 34 + mc.* 4；评审计数勘误：原稿表逐行实数 36 键而标 35，修订并新增 2020 披露卡两键后终值 38；命名空间 `pf.` 短前缀——键名即 dist 成本，C-1 协同）

| 键组 | zh-CN 文案 | 备注 |
| --- | --- | --- |
| `pf.title` | 组合构建器 | K1 chip + SlotPager label；**单行档 → check-i18n-budget BUDGET 新增行** |
| `pf.weightStock/weightBond/weightGold/weightLinked` | 股票/债券/黄金/通胀挂钩 | 四标签单行档 → BUDGET |
| `pf.weightSumOk/weightSumErr` | 合计 100% / 合计 {{sum}}% ≠ 100% | 校验行（单行插值档 → BUDGET，§7.2） |
| `pf.corrTitle` | 相关性（年度收益） | P2 页题 |
| `pf.corrStockBond/StockGold/StockLinked/BondGold/BondLinked/GoldLinked` | 股 × 债 / 股 × 金 / 股 × 挂钩 / 债 × 金 / 债 × 挂钩 / 金 × 挂钩 | 六格标签 |
| `pf.corrReset` | 恢复默认相关性 | 按钮 |
| `pf.corrTip` | 样本量 n=21（Fisher 95% 区间 [−0.72, +0.01]）…金列为美元口径代理；通胀挂钩为建模构念（无境内可投标的） | FieldTip 长文 |
| `pf.expReturn/vol` | 组合期望 μ / 组合波动 σ | 读数行标签 |
| `pf.caliberPlan/caliberHist` | 规划假设口径 / 历史复算口径 | 口径 Tag |
| `pf.caliberTip` | 双口径并列：历史均值受三个极端年支配严重偏乐观，规划默认为保守工程值；均非「预期收益」承诺 | FieldTip（调研 §3.4-④⑤ 最重警示句） |
| `pf.apply/applyBootstrapBlock` | 应用到模拟叶 / 自助模式要求黄金与通胀挂钩权重为 0（无库内序列） | 应用钮/门控提示 |
| `pf.stressTitle/stress2008/stress2020/stress2022` | 历史压力情景 / 2008 型（全球金融危机）/ 2020 型（疫情 V 型）/ 2022 型（股债同跌） | P3 页三卡标题 |
| `pf.stressShock/stressRecover/stressUnrecovered/stressPeakValley/stressRecoverMonths` | 冲击年 {{v}} / 约 {{years}} 年收复 / 至今未收复（距峰约 {{gap}}） / 年内峰谷 {{v}} / 约 {{months}} 个月收复 | 卡读数（−1 哨兵走 Unrecovered；PeakValley/RecoverMonths 为 2020 披露卡专用数据层常量，不走引擎——评审 P1 修订；单行插值档 → BUDGET，§7.2） |
| `pf.stressNote` | 纯收益口径（不含支取与通胀）；回撤按年末值计，年内更大回撤见模拟叶压力锚 | 口径句（C-4） |
| `pf.doneAria` | 组合期望 {{mu}}、波动 {{sigma}} | aria-live 播报 |
| `mc.drawdownTitle/drawdownTolerance/drawdownBreach/drawdownNote` | 最大回撤分布 / 回撤容忍阈值 % / 超限概率 / 按年末值计，年内更大回撤见压力情景 | MC 面板四键（复用 mc 命名空间） |

### §3.4 数据层 `src/data/portfolio.ts`（新文件；不动 defaults.ts 既有值）

预设参数（规划假设口径为默认——C-2/调研 §3.4-⑤ 保守化）+ 历史复算对照 + 压力锚点 + 元数据（沿 IndexSeries 四字段先例 nameKey/kindKey/fetchedAt/sourceUrl，indexSeries.ts:73-76 同式）：

- **默认权重（A-2/A5b 读数与截图唯一基准——评审 P3⑦ 补登记）**：股 60 / 债 40 / 金 0 / 挂钩 0；规划口径聚合 μ_p = 0.6×8.0 + 0.4×4.0 = **6.40**、σ_p = √(0.36×12.0² + 0.16×3.5² + 0.48×(−0.42)×12.0×3.5) = √45.3328 = **6.73**（6.732964 舍入；修订会话 node 复算复核——推导式入 A-2 断言注释）。
- 四类 μ/σ **规划假设口径（默认）**：股 8.0/12.0、债 4.0/3.5、金 5.0/20.0、挂钩 1.5/4.0（工程参数；股 σ=12.0 与现行 MC 默认 σ 同族 defaults.ts:131）。
- **历史复算口径（对照，仅股/债有值）**：股 19.56/53.26、债 4.21/3.39（本会话自 indexSeries.ts:103-128 逐值复算，n=21，corr=−0.4218——起草会话 node 实算在案；**源序列 = 股 csi300tr 全收益、债 cba00101 财富口径 2005–2025 对齐窗**，修订会话 node 复算 19.5590/53.2601、4.2119/3.3894、corr=−0.4218 复核成立）；金/挂钩该口径不适用（明示「无库内序列」）。与压力锚股类双口径（下条）互独立、不互推。
- 相关矩阵默认值（编辑区间沿调研 §3.1）：股债 −0.42 [−0.6,0]、股金 +0.14 [−0.2,0.2]、股挂 +0.1 [0,0.3]（工程参数中值）、债金 **+0.30**（C-3 钳制上沿；区间 [−0.1,0.3]）、债挂 +0.5 [0.3,0.7]（工程参数）、金挂 +0.1 [0,0.3]（工程参数）；对角恒 1 不可编。
- 压力锚点表（全部收盘/年度口径，调研 §3.2 逐值照录；**逐锚登记源序列**——股类双口径系调研 §3.2 照录的事实混用、非本规范新裁定：2008 冲击年按全收益锚复算、2022/2020 年度登记值为价格口径——评审 P0 修订）：
  - **2008 型 CN** 年度 [−65.31（csi300tr 全收益）, +10.45（cba00101）]；恢复期引擎输入 recovery_annual_rate_pct=5.0 + max_recovery_years=5（工程参数，年化率+上限口径——默认 60/40 下 9 年 > 5 年上限 → −1 哨兵，§1.4 同式）；「恢复未完成」与距峰 −8.9% 为**数据层历史事实披露**（调研 §3.2：月收盘至 2025-12 未收复 2007 峰）。2008 US 年度 [−36.55, +20.10]、恢复 4.1 年（披露对照）。
  - **2020 型 CN = 数据层披露卡（不走 §1.3 年度引擎）**：年内峰谷 −16.08%、恢复约 3 个月（`pf.stressPeakValley`/`pf.stressRecoverMonths` 载）——年度引擎下该情景无回撤（年度 +27.21/+2.97 对照必注），峰谷不能由「按资产类的冲击年收益」输入得出、3 个月亦非整数年 recovery_years 可承载（评审 P1 修订）。
  - **2022 型 CN** 年度 [−21.63（csi300 价格）, +3.30（cba00101）]；恢复期引擎输入同式 5.0/5（默认 60/40 下 k=3 收复：883,420×1.05³ = 1,022,669 ≥ A₀，引擎值随用户权重变）；「恢复未完成」与距峰 −5.6% 为数据层历史事实披露。2022 US 年度 [−18.04, −17.83]（Damodaran，非库内序列——组 L 不涉）。
  - **引擎量与数据层量裁定（评审 P2 修订）**：冲击年收益、恢复年数 = 引擎输出（随用户权重变）；「未收复态」与「距峰」（−8.9%/−5.6%）= 数据层历史事实（不随权重变）。卡渲染分支：引擎 recovery_years ≥ 1 → `pf.stressRecover`；= 0 → `pf.stressRecover`（{{years}} 如实为 0——该权重下冲击年末已收复）；= −1 → `pf.stressUnrecovered`（{{gap}} 取数据层距峰）。年内峰谷锚（−72.30%/−16.08%/−28.65%）入 `corrTip` 同级披露字段，不作引擎输入。
- **组 L 断言同源纪律**：与库内序列同源的压力锚值必须**逐锚钉名源序列**并在断言中按年份对齐逐值严格相等——2008 股 → csi300tr、2008 债 → cba00101、2022 股 → csi300（价格）、2022 债 → cba00101、2020 年度对照 → csi300 + cba00101（跨表单一真源，§7.1；评审 P0 修订）。

### §3.5 新令牌与降档序

**本轮零新令牌裁定**：MDD 条形/情景卡/口径 Tag 全部复用既有语义令牌（涨跌/警示/文本三级与图表色板）；63 组对比度门禁零回退即为合规。若施工轮确需新令牌：先在 check-a11y PAIRS 增补「新值 × 在役底」对子（浅深双主题）并全过再上色（预审条款，63→N 组）。降档序（C-1 触发时按序执行并登记）：①压力卡 3→2 张（2008/2020 先留）；②相关性六格只读（默认矩阵不可编，编辑区间纪律移除）；③P2/P3 并页（3→2 页）；④组合叶缓置整叶（MDD 读数行保留——引擎增量已落，UI 缓置可下轮直落）。

## §4 share 契约 v8（新增业务输入面 → 版本闸 7→8）

- `SHARE_LINK_VERSION` 7→**8**（share.ts:65）；`ShareState` 新增四必填键：`portfolioEnabled: boolean`、`portfolioWeightsPct: number[4]`（**百分点整数域 0–100**，Σ=100 严格相等 + 逐域校验——§1.1 整型域同款，评审一致性修订）、`portfolioCorrPct: number[6]`（域 [−1,1]——载荷以小数承载）、`drawdownTolerancePct: number`（0–100，0 = 未启用）。解码端逐键严格校验（布尔/数组逐元/域含整数判定），任一不符 → 整体 null（禁止部分恢复，share.ts:13 纪律——评审锚点勘误）；v7 及更早链接与情景库存档一次性失效、无迁移代码（share.ts:35-47/:61-64 版本决策注释链延续——评审锚点勘误）。编码端无条件写四键（发送方所见 = 接收方所得——组合权重不入载荷则接收方 MC 输入失真）。
- 压力情景零载荷键（三卡输入为数据层常量 + 当前权重，无用户输入面——C-4/§3.1）；`portfolioEnabled=false` 时权重/相关仍随载荷携带（形状恒定，键集不随开关变化——解码端校验面最简）。
- check-share.mjs 扩展（现九组 → **十组**）：断言 0 版本闸 `=== 8`（:152 同位）；**断言 10 v8 组合键组**：10a 合法夹具 encode→decode 四键逐值恒等（含 portfolioEnabled true/false 两态）；10b v7 键集 + v:7 编码 → null（版本闸一次性失效，:431-437 同式）；10c 权重 Σ≠100 / 负权重 / 非整数百分点 → null；10d 相关域越界（|ρ|>1）→ null；输出句更新为「v8 往返（含事件数组 + 单源化布尔闸 + 组合四键）…十组断言全部通过」。

## §5 README 素材重制（shotPlan 全文并入；素材计划原文见本节，消费行号为素材清单员实测）

### §5.1 现状欠账（素材清单员实测，2026-11-29）

docs/assets 38 个 demo-*（zh 根）；README.md `<img>` 消费 31 个（:53-workbench/:59-workbench-flow/:65-basic/:71-montecarlo/:77-colorblind/:85/:90/:95/:100/:105/:110/:115/:120/:125/:130/:135/:140/:145/:150 成对行号结构；:154 NOTE 仅文字提及 mobile-montecarlo）；目录在库但双 README 零消费 6 个（export-png/keyboard/responsive-1440/responsive-375/tornado/waterfall——处置 C-6 保留）。docs/assets/en 29 个全部被 README.en.md 消费（行号与 zh 逐行对偶 :53-:145/:149）；en 缺 zh 的 9 个。**仅 workbench/flow 四件（2026-11-24）是新五任务壳素材；其余 zh27+en27 为旧壳截图（2026-11-18~21）——欠账主体。**

### §5.2 shotPlan（通道与通用协议 + A/B/C 三组；P12 增补 1 张）

- **通道**：`npm run build` → `node F:/ZCodeData/tmp-sweepdrv/serve-dist.mjs dist 4199` → `http://127.0.0.1:4199/wealth-freedom-planner/`；playwright-core 经 createRequire 自 F:/ZCodeData/tmp-sweepdrv/node_modules 引入，chromium 用 ms-playwright 缓存 chromium-1228。
- **通用协议**：视口 1366×768、deviceScaleFactor=2；`addInitScript` 预置 localStorage `wf-lang=zh-CN|en`、`wf-theme=light`；每图独立全新 context；导航走深链 `?task=<id>`（freedom|life|risk|principles|pro）与 `?task=pro&panel=<key>`（九键 reverse/accumulation/pension/loan/rental/monte-carlo/tax/scenario/insights）；深链不可达态用点击（life 页 L1 五组分段 + 规划/资产组内标签；risk 页 K1 叶条 + 槽切换「图表⇄参数」；freedom ≥1200 双栏 + F3 槽切换 + 反向卡双态；principles 五条目 + 条目内分页）；每次点击等落定（240ms/步 + 末态 2s，wasm 防抖后再截）；文件名 zh 落 docs/assets/、en 落 docs/assets/en/ 两语同名，旧图同名覆盖（README 引用路径不变）。
- **A 五任务主图集（9+1 张）**：A1 demo-workbench.png（重制）?task=freedom 默认双栏；A2 demo-workbench-flow.gif（重录，zh 382 帧/en 383 帧先例 p10-spec:428；录屏全程页内零滚动）；A3 demo-life-trajectory.png（新）；A4 demo-life-events.png（新）；**A5 demo-risk-sim.png（新）：?task=risk 模拟叶运行后（种子 42）——P12 增补要求画面含 MDD 读数行**；**A5b demo-risk-portfolio.png（新，P12 增补）：?task=risk 点「组合构建器」叶，默认权重读数 + 压力卡可见（槽内 P1 或切至 P3 均可，登记实际态）**；A6 demo-risk-scenario.png（新；**双验收第 1 轮勘误：A6 弃用不产出——情景叶已由 B 组重制的 demo-scenarios.png 承载（旧名 + 原消费行号），A6 两语孤儿文件不消费、不入库，处置登记见附 C**）；A7 demo-principles.png（新）；A8 demo-principles-chain.png（新）；A9 demo-pro.png（新）。
- **B 旧壳特性截图重制（沿用原文件名+原消费行号，题注随 §5.3 改）**：demo-basic.gif（freedom 连续输入 2,990→5,600→8,000）；demo-montecarlo.gif（risk 5,000 路径→种子 42→2024 重跑）；demo-colorblind.gif（顶栏色盲开关，建议 risk 运行后切）；demo-bootstrap-mc.png（risk 收益模式→历史自助抽样→运行）；demo-withdrawal.png（risk 支取策略→阈值带→运行）；demo-sequence.png（risk 模拟叶序列风险对照起点滚动）；demo-scenarios.png（risk 情景叶存「基准版/省吃版」并排）；demo-accumulation.png + demo-reverse-savings.png（life→规划→打工模拟，后者切反推+MC 验证）；demo-pension.png（life→规划→社保养老金）；demo-reverse-examples.png（freedom 反向卡编辑态点算例 A）；demo-reverse.png（反向卡读数态）；demo-sensitivity.png（freedom F3 敏感性槽——题注必须从「点展开」改槽切换口径）；demo-presets.png（freedom 点「单身租房」+填已有资产）；demo-share.png（freedom 复制分享链接出提示）；demo-dark-home.png（freedom 深色）；demo-home-annotated.png / demo-montecarlo-annotated.png（红框后期加工）；demo-loan.png / demo-rental.png / demo-tax.png（life 对应组）；demo-city-groups.png / demo-intl-global.png（rental 城市分组下拉/国际组选中）；demo-currency-usd.png（顶栏 CNY→USD）；demo-lang-zh-hant.png / demo-lang-en.png（仅 zh README 消费，en 版不摄）。
- **C 例外**：demo-mobile-home.png → 375×812 重摄（C-6）；demo-install-pwa.png 沿用（DevTools 清单核验、与壳无关）；6 张零消费旧图保留不动（C-6）。全部条目由截图工程师逐张登记「文件名 ← 视口/语言/任务状态/到达协议」，到达不了的如实登记并跳过。

### §5.3 readmeEdits 要点（双语对偶逐行对表；行号为素材清单员实测）

①:83-91 面板⑦表头与题注 →「人生轨迹→规划→社保养老金」+ bootstrap「风险实验室→模拟叶→历史自助抽样」定位句；②:93-:101 ⑧/⑥/⑨/① 旧编号 → 情景叶/反推储蓄/原理档案/反向卡新落点；③:103-:106 敏感性「点展开」已失实**必改**（F3 槽切换口径）+ 分享行落点微调；④:108-:121 presets/首屏/MC 标注题注随新截图改写（「首屏」改「自由刻度默认视图+顶栏主题按钮」口径）；⑤:123-:146 反向/贷款/收租/税/币种/城市分组/语言切换 → 新落点定位句；⑥:148-:151 PWA 段文字可不改（登记可选重制低优先）；⑦:153-:154 NOTE 素材清单口径随重制后新素材集更新（含 A5b 新图名）；⑧:158/:163/:292 功能表与局限注「面板⑨/六处面板」计数改「原理档案/四任务」口径；⑨en 版逐行对偶（:288 "panel ⑨" 等）+ 五任务译名与 README.en.md:43 一致；⑩GIF 三件（basic/montecarlo/colorblind）重录后题注补任务定位句（不算叙事改写）。**P12 增补段**：risk 组合叶一节（新截图 A5b 配文——组合权重→μ_p/σ_p→MDD 分布→压力卡的最短叙事 + 双口径警示句 + 「组合历史值为复算口径非预期收益」纪律句），两语语义对齐；全部界面数值以截图当时真实运行为准并脚注登记口径，推不出的数字不写。

## §6 测量口径升级 F-09 + check-zero-scroll 正式化

### §6.1 幻影盒判定（zero-scroll-check.mjs 升级；F-09 登记 p10fix-spec.md:420）

判定②（:96-106 全后代枚举）命中溢出元素为 `input[type=radio|checkbox]` 且不可见（`getBoundingClientRect` 宽高 0 或 offsetParent null）时进入**幻影盒路径**，判定序固定三步（评审 P2 修订——补白名单与降记关系）：
①选择器匹配对象 = **不可见 input 自身**（非命中盒）——`input.matches(PHANTOM_WHITELIST)` 任一条目命中才适用命中盒补救；非白名单不可见 input **不补救、照常记 P2 违例**（保守默认：白名单外新增幻影源须先补条目 + 证据注释，防测量口径漂移静默放行）；
②白名单 input 改测其**组件命中盒**（`el.closest("label") ?? el.parentElement`）几何——通过 → 计数 +1 不判挂；仍溢出 → 照常记 P2 违例（白名单只豁免「隐藏 input 自身盒」，不豁免命中盒溢出，更不豁免任何可见元素）；
③计数管道：pageStepFn 判定②内 `window.__zs.phantomWhitelisted += 1`（页面上下文跨 evaluate 持续，:162-166 同机制）；done 分支 out 增可选字段 `phantomWhitelisted: number`（读自 window.__zs 后随清理——返回契约向后兼容增列），runSweep 逐组写入 record 并汇总（§6.2）。
白名单常量 `PHANTOM_WHITELIST` 首条目：`.wf-segbar input / .wf-adv-seg input`（Arco 隐藏 input 自身几何较 label 盒 Δ3–6px，F-09 实测登记 p10fix-spec.md:420）——白名单条目须附证据注释（来源 finding + 实测 Δ）。④⑤判定与在册矩阵结构零变化（--full 仍 300 + 30 组）。

### §6.2 runner 正式化 scripts/check-zero-scroll.mjs（新脚本）

- 复用 `zero-scroll-check.mjs` 导出的 VIEWPORTS/LANGS/THEMES/TASKS/runSweep（:45-66/:251）。**矩阵参数（评审 P2 修订）**：现 runSweep(driver) 无矩阵参数、视口循环硬编 `[...VIEWPORTS, ...BELOW_FLOOR_VIEWPORTS] × LANGS × THEMES × TASKS`（:251-256）——正式化时 runSweep 增可选第二参 `matrix`（`{ viewports?, langs?, themes?, tasks? }`，逐维缺省 = 现常量全矩阵；①–⑤判定、低于下限档收窄口径与组记录结构零变化）：`--quick` 传 `viewports: [1366×768, 375×667]` 两视口子集 → 60 组（子集不含 320×568 → 汇总 belowFloor.groups = 0，照常输出不参与判定）；`--full` 不传 = 300 + 30 = 330 组。driver 组装：env `WF_SWEEP_DRV`（缺省 F:/ZCodeData/tmp-sweepdrv）内 createRequire 引入 playwright-core，chromium 可执行取 ms-playwright 缓存（chromium-1228 起逐目录探测）+ 静态服务 spawn `serve-dist.mjs dist <port>`（端口占用则顺延）。
- **两档**：`--quick`（缺省）= 2 视口（1366×768、375×667）× 3 语 × 2 主题 × 5 任务 = **60 组**；`--full` = 在册 10 视口全矩阵 300 组 + 低于下限档 30 组 = **330 组**（约 17.5 分钟量级）。输出汇总 JSON 摘要（组数/失败组/白名单计数/耗时；白名单计数经 §6.1 管道聚合：window.__zs.phantomWhitelisted → done 帧 out 可选字段 → runSweep 逐组 record.phantomWhitelisted → 汇总总计），失败组逐条列 state+issue。
- **SKIPPED 语义**：driver 目录/playwright-core/chromium 任一缺失 → 打印 `SKIPPED（环境缺驱动：<缺失项>）` 并 **exit 0**（门禁链不因环境缺驱动而挂；双验收复测员按此语义如实登记，不得谎报 PASS——工作流 ask#11 契约）。有 driver 而有违例 → exit 1。

## §7 门禁断言扩清单（逐道裁决：扩/不扩 + 理由）

### §7.1 check-data 新组 L（组合参数登记机读；A–K 零变化锁定）

- L1 相关矩阵域：六格 ρ∈[−1,1]、区间表与 §3.4 一致、对角恒 1（数据层常量断言）；
- L2 权重与预设域：四类 μ/σ 规划默认值逐值（8.0/12.0、4.0/3.5、5.0/20.0、1.5/4.0）+ 历史复算对照值（19.56/53.26、4.21/3.39，注释载算式）；
- L3 压力锚跨表同源（**逐锚钉名源序列**——评审 P0 修订）：portfolio.ts 压力表中库内同源值按年份对齐与**具名序列**逐值严格相等——2008 股 −65.31 = csi300tr[2008]、2008 债 +10.45 = cba00101[2008]、2022 股 −21.63 = csi300[2022]、2022 债 +3.3 = cba00101[2022]、2020 年度对照 +27.21 = csi300[2020] / +2.97 = cba00101[2020]（断言注释载源序列名与股类双口径说明，§3.4——2008 全收益、2022/2020 价格，系调研 §3.2 照录）；
- L4 溯源：source 关键字（中证指数/中国债券/Damodaran/财政部）、fetchedAt 格式与 ≤ 构建日、样本量披露串在位（「n=21」「Fisher」等）、恢复未完成两处登记在位（哨兵 −1 或等价标记 + 距峰百分数）；
- L5 台账同步：data-dictionary.md 含组合参数表登记行（readFileSync 字面量断言——文件内容断言机制沿组 K readFileSync 同式成立；组 K 现状为 src/data 七文件 @data-meta 源文本断言，check-data.mjs:516-528，data-dictionary.md 读取系本组首例、非既有先例——评审 P3⑥ 勘误）。

### §7.2 其余各道逐项

| 门禁 | 裁决 |
| --- | --- |
| check-lifecycle | **零新增行**（C-5；L1–L13 89 项零变化 = 回归门禁） |
| check-param-sync | **零新增行**（组合无联动机制；禁止新增联动，C-5） |
| check-i18n-budget | **扩**：BUDGET 表新增单行档键行——纯标签键：pf.title、四权重标签、六相关标签、μ/σ 读数标签、口径 Tag（caliberPlan/caliberHist）、mc.drawdownTolerance/Breach/Title；**单行插值读数键（评审 P3② 补入）**：pf.weightSumOk/weightSumErr（Σ 校验行）、pf.stressShock/stressRecover/stressUnrecovered/stressPeakValley/stressRecoverMonths（卡读数）——插值占位宽按 check-i18n-budget.mjs 头注 F2 先例约定（占位常量 ≈21px）入推导式；**豁免登记**：pf.doneAria（aria-live 播报文本，不参与版面单行约束）、pf.corrTip/caliberTip/applyBootstrapBlock/stressNote/mc.drawdownNote（FieldTip/口径句长文多行折行档，非单行关键文案）——逐键上限推导式照 §11.1 式（⌊320 槽内宽 ÷ 字宽⌋）入注释 |
| check-a11y | 零新令牌 → 63 组零回退；若施工引入新令牌 → 先扩 PAIRS 再上色（§3.5 预审条款） |
| check-currency | 零新增（组合读数金额走既有 formatMoney/convert 链） |
| check-share | §4（v8 十组） |
| check-naming | 零参数变化；docs+src 全量扫描零命中（本文与全部新增文件） |
| check-size | C-1 闸门：回收先行；wasm 缓冲线 387,590 B（§2-4）；dist 硬线 2,000,000 B 不放宽 |
| check-zero-scroll | §6 正式化；--quick 入门禁序列（p10fix-spec.md:426 十二道清单不含本道——实读核实——新增后门禁序列为 **13 道**，gateSeq 登记第 13 道，评审 P3⑤ 勘误） |

## §8 施工顺序与验收协议

**顺序**（每步完成即跑其右侧门禁，全绿进下一步）：
0. **回收盘点（先于一切 UI）**：Arco purge denylist dry-run 实测 → 登记「回收 X B / 终态余量 Y B」；<8KB → 触发 §3.5 降档序或切片缓置裁决并登记；
1. §1.1 portfolio.rs + 单测 → `cargo test`；2. §1.2 MDD（两 MC 函数）+ 单测（含 75 零 diff 回归）→ `cargo test`；3. §1.3 stress.rs + 单测 → `cargo test`；4. §2 桥接 + lib.rs 挂载 → `cargo test` + wasm-pack 重建；
5. §3.4 portfolio.ts + 组 L → `check:data`；6. §4 share v8 → `check:share`；
7. §3.1-§3.3 UI（PortfolioPanel + RiskPage 三叶 + MC MDD 行）+ i18n 三语 → `tsc --noEmit` + `check:i18n-budget`；
8. §6 zero-scroll-check 幻影盒升级 + check-zero-scroll runner → `check-zero-scroll --quick`（缺驱动按 SKIPPED 登记放行）；
9. `npm run build && check:size`（C-1 终验：dist ≤ 2,000,000 B）；10. §5 截图重制（依赖 7）+ README 双语改写 → 禁词扫描；11. 十二门禁全量 + check-zero-scroll --quick 复跑（第 13 道，§7.2）+ 双验收（§8 协议）。

**验收断言（全过才收口；A1 判定 = p10-spec §9-A1 三重判定经 §6.2 runner 执行）**：

- [ ] **A-1 引擎**：`cargo test --manifest-path src/wasm/Cargo.toml` 全绿——既有 75 条零 diff + 新增 ≥14 条逐条命中 §1.4 手算值；同 seed 同输入（含 MDD 字段）逐字节一致。
- [ ] **A-2 组合读数**：默认预设（权重 60/40/0/0，§3.4）下 μ_p/σ_p 与 §3.4 预设聚合一致（断言注释载推导式：μ_p = 0.6×8.0+0.4×4.0 = **6.40**；σ_p = √(0.36×12.0²+0.16×3.5²+0.48×(−0.42)×12.0×3.5) = √45.3328 = **6.73**——评审 P3⑦ 补）；历史复算口径切换后读数 = 19.56/4.21 加权（w=60/40 → μ 13.42、σ 31.41，ρ=−0.42）。
- [ ] **A-3 MDD 读数**：seed 42 × 默认参数运行后 P50/P75/P95 ∈ [0,1] 两位小数且与引擎单测同夹具值一致；容忍阈值 85 时超限概率字段出现、清空时消失。
- [ ] **A-4 压力卡**：2008 CN 卡冲击年 −35.01%（0.6×(−65.31)+0.4×10.45 = −35.006 → −35.01；源 = csi300tr[2008]/cba00101[2008]，§3.4 逐锚登记）、恢复态「至今未收复（距峰约 −8.9%）」——引擎 −1 哨兵（恢复输入 5.0%/5 年上限：默认 60/40 下 9 年 > 5 年）+ 距峰为数据层历史事实；2020 卡为**数据层披露卡（不走引擎）**：年内峰谷 −16.08%（`pf.stressPeakValley`）+ 恢复约 3 个月（`pf.stressRecoverMonths`）+ 年度口径对照 +27.21/+2.97 注在位；2022 卡 −11.66%（0.6×(−21.63)+0.4×3.3 = −11.658 → −11.66；−21.63 为 csi300 价格口径，§3.4 登记在案）+ 引擎恢复约 3 年（默认 60/40，随用户权重变）；三卡口径句 `pf.stressNote` 在位。
- [ ] **A-5 分享 v8**：组合开启态链接 encode→decode 四键恒等；关闭态同构；v7 旧链接 → null 且提示重生成；权重 Σ≠100 载荷 → null。
- [ ] **A-6 数据门禁**：`check:data` 组 A–K 零变化 + 组 L 全过（含 L3 跨表同源逐值相等、L5 台账行在位）。
- [ ] **A-7 UI 三语 × 双主题**：新键 38 ×3 语逐键在位无裸键（§3.3 修订后计数）；`check:i18n-budget` 新行全过；组合叶三页遍历（zh-CN/zh-Hant/en × light/dark）无裸键/无错语。
- [ ] **A-8 导航零回归**：TaskSwitcher 五项 label/desc 三语与基线逐字 diff 为空；`?task=` 五深链 + pro 九 panel 深链全数落地；K1 三 chip 44px 命中。
- [ ] **A-9 零滚动**：`node scripts/check-zero-scroll.mjs --quick` exit 0（或 SKIPPED 登记）+ `--full` 330 组全过（双验收复测员执行）；幻影盒白名单计数输出且白名单条目证据注释在位；组合叶三页无裁切（②′ 判定）。
- [ ] **A-10 对比度**：`check:a11y` 63 组零回退（零新令牌裁决兑现；如有新令牌则新对子全过）。
- [ ] **A-11 尺寸**：`npm run build && check:size` exit 0——dist ≤ 2,000,000 B、wasm ≤ 387,590 B；C-1 回收实测数与净增记账（≤ 20KB 上限）登记在案；超线即返工不特批。
- [ ] **A-12 素材与 README**：shotPlan 条目完成清单（文件名←视口/语言/协议）逐张在案，A5b 在列；README 双语新叙事逐行对偶、界面数值带截图口径脚注、旧壳叙事清零；`check:naming` 对 README.md/README.en.md/docs/p12-spec.md 零命中。

---

## 附 A：本规范自身合规自检（起草会话实跑记录）

| # | 检查 | 命令/方法 | 结果 |
| --- | --- | --- | --- |
| A-1 | 十二门禁基线 | cargo test / check:data / check-share / check-size / check-lifecycle / check-currency / check-a11y / check-param-sync / check-i18n-budget / check-naming（命令见§基线实测行） | 全部 exit 0（读数见基线行）；`npm run build` 未跑（零施工轮无 wasm 变更，构建基线沿用 check-size 现存 dist 读数并声明） |
| A-2 | 手算对表独立推导 | node 实算：μ_p/σ_p worked example（13.42/31.41/31.98/32.39）、ρ 三边界（1/0.707107/0）、MDD 五路径分位（0.50/0.90/0.98）、压力三式（−35.006→−35.01/649,940.00/恢复 9 年/−11.658/−13.89）、库内 corr=−0.4218 与 μ/σ 四值（自 indexSeries.ts 数组对齐 2005–2025 窗复算，与调研 A-2 一致） | 全部在案（§1.4 与 §0 C-2 即推导结果） |
| A-3 | dist 余量逐字节 | node 按检查大小 walk() 同规则求和 dist（排除 .git） | 1,999,344 B / 余量 656 B → C-1 |
| A-4 | 素材计划 provenance | 自工作流运行档案 actor_2_1 `submit_result` 载荷实读提取 existing/shotPlan/readmeEdits 全文 | §5 照录非转抄；P12 增补 A5b 为本规范新增项（已标注） |
| A-5 | 禁词自检 | `node scripts/check-naming.mjs "<十三词交替式>"` 对 src/（基线零命中）+ grep -inE 同式扫描本文件全文（起草后复跑） | 本文件 0 命中 |
| A-6 | 局限声明 | — | ①组合叶三页行数/固定区高度为静态推算，A-9 实测为唯一裁决；②dist 增量 ≈6–8KB 为 minified 估算，真值以 build+check:size 为准；③Arco purge 回收量未实测（dry-run 属施工轮步骤 0）；④cargo 新增测试数「≥13」（修订后 ≥14，附 B P3-③）以实现命名计，A-1 按全绿+零 diff 判定；⑤`npm run build` 本轮未跑（零施工），C-1 闸门数值链在施工轮闭合 |

---

## 附 B：独立评审意见处置表（2026-11-29 修订会话；全部意见经源文件/实算逐条核实后处置，**15 条全部成立、无一驳回**）

| # | 评审意见 | 处置 | 修订落点与核实依据 |
| --- | --- | --- | --- |
| P0-1 | §1.4 mc_breach_prob_known 期望 0.2 与括号自注（0.9/1.0 两条）自相矛盾 | 成立——采纳改期望 | §1.4 改「2/5 = 0.4（严格大于：0.9 > 0.85 与 1.0 > 0.85 两条）」。修订会话 node 实算（F:/ZCodeData/tmp-p12rev/calc.mjs ①）：MDD=[0,0.2,0.5,0.9,1.0] 中 >0.85 = [0.9,1.0] 两条 → 0.40；对照 >0.95 = [1.0] → 0.20 |
| P0-2 | §1.3 recovery_years 字面定义含冲击年（t=10）与 §1.4 期望 k=9 差一 | 成立——采纳改定义 | §1.3 改「t − 1（恢复期年数，不含冲击年；A₁ ≥ A₀ → 0）」，§1.4 stress_recovery_years / stress_year_table_mode 同步注口径。node 实算（calc.mjs ②）：A₁=649,940.00、1.05^k ≥ 1e6 → k=9（终值 1,008,270.26；k−1 步终值 960,257.39 < 1e6）、字面 t = 10 |
| P0-3 | L3 跨表同源锚不定 + 股类压力锚双口径混用未声明 | 成立——采纳逐锚登记案 | §3.4 压力锚点表/组 L 纪律、§7.1 L3、A-4 逐锚钉源序列（2008 股→csi300tr、2022/2020 股→csi300、债→cba00101）并明示双口径系调研 §3.2 照录的事实混用。源文件实查：indexSeries.ts:105 csi300tr[2008]=−65.31（csi300:67 为 −65.95）、csi300:68 [2020]=+27.21/[2022]=−21.63（csi300tr:106 为 +29.89/−19.84）、cba00101:125-127 [2008]=+10.45/[2020]=+2.97/[2022]=+3.3。**不采「统一口径重算」案**：统一 csi300tr 需改调研登记锚值（−21.63→−19.84）并连带 2022 卡 −11.66→−10.58（node 实算 −10.5840，calc.mjs ④），属数据口径重裁决超出勘误范围；逐锚登记已消除「未声明的口径分裂」 |
| P1-1 | i18n 键计数错（标 35/105，表逐行实数 36） | 成立——采纳改计数 | §3.3 表逐行清点复核 = 36 键（pf 32 + mc 4，修订会话逐行数）；2020 披露卡新增 stressPeakValley/stressRecoverMonths 两键后终值 **38 键 ×3 语 = 114 条**——C-1、§3.3 头、A-7 三处与 §7.2 BUDGET 行同步 |
| P1-2 | 2020 卡 −16.08% + 3 个月与年度引擎不兼容 | 成立——采纳披露卡案 | §3.4 明示 2020 卡 = 数据层披露卡（不走 §1.3 年度引擎）+ 新增两键（月度文案 `pf.stressRecoverMonths`「约 {{months}} 个月收复」）；A-4 同步改写。research-p12-portfolio.md:102-104 实读自证年度口径该情景无回撤（+27.21/+2.97）。**不采「峰谷型引擎输入/输出」案**：§3.4 既有裁定「年内峰谷锚不作引擎输入」在先，为一卡增设引擎面属超需求工程量 |
| P2-1 | 恢复态双机制未裁定（引擎 vs 数据层） | 成立——采纳裁定 | §3.4 增「引擎量与数据层量裁定」段：冲击年/恢复年 = 引擎（随权重变）、未收复态与距峰 = 数据层历史事实（不随权重变）+ 卡渲染三分支（≥1 / 0 / −1）；2008 CN 与 2022 CN 恢复期引擎输入登记（5.0% 年化 × 5 年上限；默认 60/40 下 2008→−1、2022→k=3，node 实算 883,420×1.05³=1,022,669，calc.mjs ②） |
| P2-2 | --quick 与 runSweep(driver) 签名不匹配 | 成立——采纳补机制 | §6.2 补 runSweep 可选第二参 matrix（逐维缺省 = 现常量全矩阵，判定与组结构零变化）+ 白名单计数经 window.__zs → done 帧 out → runSweep record 的聚合管道。zero-scroll-check.mjs 实读：runSweep(driver) :251 无矩阵参数、:255 硬编全矩阵、:235 返回契约 {done,state,issues,states}、:162-166 window.__zs 持续机制 |
| P2-3 | 白名单与降记关系不明 | 成立——采纳固化判定序 | §6.1 三步判定序：①选择器匹配对象 = 不可见 input 自身，非白名单不补救照记违例；②白名单测命中盒，过→计数不判挂、不过→记违例；③计数管道。§6.2 汇总管道同步 |
| P3-① | 锚点漂移四处（share.ts:23→13、share.ts:15-19→35-47/:61-64、routeState.ts:24→:20、p10-spec §8 头注→:8 验收底稿行） | 成立——采纳改锚 | §4、§3.1、§3.2 四处锚点改。修订会话逐文件实读核实：share.ts:13「不做部分恢复」、:35-47/:61-64 版本决策注释、:65 VERSION=7；routeState.ts:20 ATLAS_TASK_IDS、:24 DEFAULT_TASK；p10-spec.md:8 验收底稿行（§8 为尺寸预算，:320-331） |
| P3-② | §7.2 BUDGET 清单缺单行插值键 | 成立——采纳补入 | §7.2 BUDGET 行补 pf.weightSumOk/Err + 五卡读数插值键（占位宽沿 check-i18n-budget.mjs 头注 F2 占位常量先例）；pf.doneAria（aria 播报不渲染）与四长文键（FieldTip/口径句折行档）注豁免理由 |
| P3-③ | percent 终点年归零路径 MDD 口径未定义 | 成立——采纳补定义 | §1.2 补：assets = 0 帧 → mdd = max(mdd, 1.0)，percent_final_year 豁免只作用 depleted 标志（两口径独立不互推）；§1.4 新增 mdd_percent_final_year_zero_one 单测行（新增测试数下限随行数 ≥14）。montecarlo.rs:269-277 实读核实（:273 assets 钳 0、:274-277 percent_final_year 仅免 depleted） |
| P3-④ | 权重「百分点整型域」§1.1 有、§4 无——不一致 | 成立——采纳限整数案 | §1.1 明示非负整数百分点（非整数即 err）、§4 portfolioWeightsPct 补整数域 + 解码整数判定 + 10c 补「非整数 → null」、§3.1 P1 NumberField 整数步进 1——Σ=100 严格相等在整数域内精确可判定 |
| P3-⑤ | 十二门禁清单不含 zero-scroll，「第 12 道」口径错 | 成立——采纳改 13 道 | §3.2/§7.2/§8 步 11 改口径：p10fix-spec.md:426 十二道清单实读核实不含 zero-scroll（零滚动另列）→ 新增后门禁序列 = 13 道，gateSeq 登记第 13 道 |
| P3-⑥ | L5「组 K 先例同式」表述不准 | 成立——采纳改表述 | §7.1 L5 改「机制沿组 K readFileSync 同式成立；data-dictionary.md 读取系本组首例、非既有先例」。check-data.mjs:516-528 实读：组 K = META_FILES 七文件 @data-meta 源文本正则断言，无 data-dictionary.md 读取 |
| P3-⑦ | 默认权重未声明（A-2/A5b 隐含 60/40） | 成立——采纳补登记 | §3.4 增默认权重 60/40/0/0 + 规划口径聚合 μ_p=6.40/σ_p=6.73 推导式；A-2 断言注释预填。node 实算（calc.mjs ③）：μ_p=6.40、σ_p=6.732964→6.73 |

**修订会话自查（本轮实跑/实读，非转抄）**：

- **禁词复扫**：`grep -inE "apple|bytedance|tencent|cupertino|毛玻璃|液态玻璃|玻璃|阻尼|弹簧|spring|damp|glass|liquid" docs/p12-spec.md`（十三词式 = p8-spec.md:443 所载，修订后全文含本附 B 复扫）→ 命中仅本行模式字面量指涉、零实质命中；`node scripts/check-naming.mjs "<同式>"` 对 src/ 基线复扫 → 零命中（见下方自查记录行实测读数）。
- **数值复算**：`node F:/ZCodeData/tmp-p12rev/calc.mjs` 六组输出全部命中修订值（①breach>0.85 = 2/5 = 0.40；②恢复 k=9/字面 t=10/2022 k=3；③规划 60/40 μ_p=6.40、σ_p=6.732964；④2022 双口径 −11.6580/−10.5840；⑤库内 csi300tr 19.5590/53.2601、bond 4.2119/3.3894、corr −0.4218 与九个锚值逐一名实相符；⑥type-7 分位 0.5/0.9/0.98）。
- **断言可执行性自查**：§1.4 全部手算期望可由登记夹具 + 注释推导式闭合（breach 0.4 修正后夹具/期望/自注三者一致；恢复 k=9 与 §1.3 新定义一致）；A-2/A-4 数值全部带推导式且源序列登记在案，2020 分支不再断言引擎输出（披露卡常量在位断言）；A-1 既有 75 零 diff 口径不受 §1.2 簿记补定义影响（簿记纯增量、不触抽样流）；§6.2 两档组数 60/330 与 matrix 缺省语义可落地；§7.1 L3 逐锚具名序列可机读。**未执行项如实登记**：cargo/npm 各门禁套件本轮零施工未跑（本规范为文档轮次，§基线实测为起草会话 2026-11-29 记录）；zero-scroll 300/330 组矩阵未执行（§6 runner 属施工轮新脚本、无可运行物）；check-naming 十三词原词表出自 p8-spec.md:443（在库），src/ 复扫已按此词表执行。
- **基线复扫读数**（修订会话实跑）：`node scripts/check-naming.mjs "apple|bytedance|tencent|cupertino|毛玻璃|液态玻璃|玻璃|阻尼|弹簧|spring|damp|glass|liquid"` → `[check-naming] src/ 零禁词命中，审计通过`（exit 0）。

---

## 附 C：双验收第 1 轮 FAIL 修复登记（2026-11-29 修复会话实跑；产品缺陷改产品、测量口径缺陷改测量脚本；零测试期望变更）

双验收第 1 轮判 FAIL（high 1 + medium 5 + low 12；PASS 项不重复登记）。本附登记全部 findings 的处置与复验读数；被测态 = 修复后工作树重建 dist（`npm run build`，tsc --noEmit 含）。

| # | finding（严重度） | 处置 | 复验证据（本会话实跑） |
| --- | --- | --- | --- |
| F1 | high：EN MC 结果槽读数表 1366×768 横向裁切（table.arco-descriptions-table w=1394、right=1538 > 1366，「Initial withdrawal rate 7.18%」「Final-year withdrawal ¥60,227.97」整列不可见） | **产品修复**（配方终态 = 30/20，32/18 中间档勘误见 F7-e）：①`global.css` 槽内 Descriptions 桌面档（≥768）fixed 布局 + 标签列 30%/值列 20%（md:2 四格行；排除 .wf-output-breakdown 自有 40% 配方；页级非槽表格零触碰），`MonteCarloPanel` 四处 Descriptions 挂 `wf-mc-desc`——根因系组件库 label `width:1px + nowrap` 使表格 min-content 超容器、被 `.arco-descriptions-body` 的 overflow:hidden 静默裁切；②布局 lab 四方案对照实测（wrap+auto 与 fixed 等分均致标签列塌缩 40px、行 5–7 折、槽纵向溢出 581>535，不可行）后取 fixed 定比例（标签列折行 ≤2、表高 57–125px，列比例与改前 auto 分布同域——zh 渲染零变化）；③连带收口：运行后图表页「读数表+图+注+分页器」组合在 1366×650/620 槽溢出（240 档 449>417、391>387——**原版 nowrap 裁切态 620 更重 ≈453**），新增 hooks `useVeryShortViewport`（max-height 659.9px）+ `mcChartH` 深矮档 240→150（200/180/160 档 620 仍溢 2–4px），终验收口 | 终验探针（headless chromium，修复后 dist）：EN 1366×768 / 650 / 620、768×1024、1024×768 × 结果槽四页 + zh 1366×768 四页 → `slotOverV/H=false、bodyClip=false、值文本出格=0、pageOver=false、banner=false、表 w=1078、right=1222≤1366` 全部成立；重摄 `docs/assets/en/demo-risk-sim.png`（1366×768@2x light，运行后 3/4 主图页）帧内 ¥64,936.61 / 5,000 paths × 30 years / 7.18% / ¥0 / ¥0 / ¥60,227.97 全部在帧，README.en.md:91 题注数值全部帧内可见——叙事与截图一致恢复 |
| F2 | medium：docs/assets/en/demo-risk-portfolio.png 与 zh 帧同 MD5（82598e3f04）、且系旧构建帧（缺 P1 槽分页器 + migrate toast 压槽底） | **重摄 zh + en 两帧**（当前构建；1366×768@2x light；?task=risk → 组合构建器叶 → 槽内 P1 权重页；toast 退场后取帧） | 摄前帧 sanity：`pager="1/3"`、stats `["6.4%","6.73%"]`、K1 checked chip 组合构建器/Portfolio、toast 不可见；两帧 zh/en 各自本语摄屏（内容逐像素独立），README.md:95 / README.en.md:95 题注「前序轮摄、本轮未重摄」改为「摄于 2026-11-29 构建」并补分页器/6.4 尾零裁显示/历史口径不适用句三事实 |
| F3 | medium：深色主题 `.wf-segbar` checked 档文字对比度 1.90:1（#4A6FA5 对 fill-3∷bg-3 合成底 rgb(68,68,69)） | **产品修复**：`global.css` 新增 `[data-theme="dark"]` 下 `.wf-segbar/.wf-adv-seg` checked 文字色 `#A6C0E4`（--wf-ring-halo 同值深色令牌）；`check-a11y` PAIRS 增补「深 SegBar 选中档 #A6C0E4 / 选中档合成底 #444445」对子（ref 5.23，静态档首次把 Arco Radio.Button checked 组件组合入册） | 浏览器复测（zh-Hant dark 1366×768 组合叶）：checked 文字 rgb(166,192,228)、合成底 rgb(68,68,68)（与 finding 逐像素实测 rgb(68,68,69) 同值域）→ **5.26:1 ≥ 4.5**；未选中档白字 14.34:1；`node scripts/check-a11y-contrast.mjs` → exit 0（64 组令牌对 0 违规） |
| F4 | medium：EN 口径档桌面截断（Planning assumpti…）+ 375 溢出（Radio.Group right=379 > vw=375、页根 scrollWidth +20）+ 叶切换条首 chip 375 三语截断 | **产品修复**（纯 CSS 两处）：①`.wf-segbar/.wf-adv-seg` chips `flex: 1 1 0 → 1 1 auto`（等分把长标签 chip 压到「等份额 < 内容宽」而省略；auto 基 = 内容优先分宽 + grow 等分余量，残余溢出仍走在册单行省略＋aria 全文机制）；②`.wf-pf-readout .wf-segbar { flex: 1 1 auto; min-width: 0 }`（组作为 flex item 原 min-width:auto 拒缩至 min-content 363 > 行宽 343 即溢出来源） | 浏览器复测：1366 en K1 三 chip 与口径档两 chip 均 `clipped=false`（口径档 529/516px 全文）；375 en/zh-CN/zh-Hant K1 三 chip 均 `clipped=false`；375 en 口径档两 chip 省略（161/149 < 171/159——窄档在册机制承载、aria 全文）且 `barRight=359 ≤ 359、pageSW=343=cw` 零溢出；320 en（低于下限档）pageSW=cw=288 零溢出 |
| F5 | low：histBlocked 态复用 `pf.applyBootstrapBlock` 错状态归属 | **产品修复**：新键 `pf.histCaliberBlock` ×3 语（「历史复算口径对黄金与通胀挂钩不适用（无库内序列）」等），`PortfolioPanel.tsx` histBlocked 分支改挂新键；`check-i18n-budget` 豁免注补登记（与 applyBootstrapBlock 同长文折行档） | 浏览器复测（金权重 30 + 历史口径）：zh-CN / zh-Hant / en 三语口径句逐字命中新键值、读数 —/—、应用禁用；`node scripts/check-i18n-budget.mjs` exit 0（硬门禁键全部达标） |
| F6 | low：demo-risk-scenario.png 两语孤儿（untracked 零消费） | **显式登记弃用 + 删除两文件**：情景叶已由 B 组重制 demo-scenarios.png 承载（§5.2 A6 行已加勘误注） | `grep -c demo-risk-scenario README.md README.en.md` = 0/0；两文件已删（untracked，不入库） |
| F7 | medium：check-zero-scroll 判定①/②′仅纵向、判定②横向仅拦 auto/scroll——hidden 静默裁切不在册（F1/F4 即从此漏过） | **测量口径修复（F-12）**：`zero-scroll-check.mjs` ①补页根横向（belowFloor 收窄口径与纵向同构）；②overflowX=hidden 且 scrollWidth 超限改测「结构内容裁切」（存在元素子级矩形超出自身客户区右缘 +2px 才挂——豁免文字省略载体：computed `text-overflow:ellipsis` 元素，其 scrollWidth 溢出即单行省略在册机制本体）；②′三载体（.wf-slot/.wf-reverse-card/.wf-risk-leaf）补横向轴。**F-12 首跑即暴露 4 类既有 hidden 横向缺陷（旧判定全盲），均已产品修复**（F7-b/c/d/e 行） | F1/F4 类 hidden 横向裁切自此在册：F1 原状态（表 1394 > 槽 1080 的 descriptions-body 结构裁切）在新判定下可复现为违例——修复前 dist 探针已验证该状态 scrollWidth 差 314px 可检出；新暴露缺陷修复后 `--quick` 60 组 0 失败（读数见门禁复验行） |
| F7-b | F-12 新暴露（medium 类同）：en 375 pro 组内页签被静默裁出可点域（`.arco-tabs-header-wrapper` scrollWidth 455/469 > 287；页签行宽 = 内容宽且无箭头兜底，第 2+ 页签真实用户不可达——Arco 仅 translateX 平移拽回活动页签；仅 en 触发，zh 页签短不溢出） | **产品修复**：①`AdvancedPanel` Tabs 挂 `wf-adv-tabs-{页签数}`（组内 2/3/4）；②`global.css` ≤480 档：`.arco-tabs-header` 行宽钉死 100% + border-box（行自身 content-box 3px 内边距曾再溢 6px；百分比封宽原以超宽行自身为解析基、失效），header-title 按数均分封宽（3×32% / 4×24% / 2×49%）+ capsule 内边距收窄 4px + 单行省略——全文经既有 `title={descKey}` 悬停属性与 aria 语义兜底（在册「单行省略＋全文可达」机制同形） | 贪心遍历探针（en light/dark pro，375）：修复前 24 处 issues → 修复后 wrapper/SLOT 零命中（残余仅为文字省略载体、F-12 豁免不挂）；`--quick` en×双主题 pro 组零失败 |
| F7-c | F-12 新暴露（medium 类同）：自由刻度核心参数折叠头长标签溢出页根（Arco 按钮 nowrap，zh 标签「核心参数（回报率与通胀；默认 名义 4.5% / 通胀 2%）展开」≈378px > 375 档容器 317px，页根 scrollWidth 407 > 343；en 同态 600 > 343） | **产品修复**：`.wf-core-toggle` 放开 `white-space: normal`——桌面容器充裕渲染零变化，窄档折行两行（无信息丢失；行高增量由槽 flex 吸收，A9 纵向判定随 sweep 终审） | 375 zh-CN freedom 基础参数态页根 scrollWidth 407→343=cw（drill 探针逐态零命中）；`--quick` freedom ×3 语 ×双主题零失败 |
| F7-d | F-12 新暴露（low 类同）：情景叶叠影态触控命中包装被槽 flex column stretch 拉满整行且负 margin 超出槽客户区（`.wf-touch-target` 1048 > 槽 1046、scrollWidth 1056 > 1046，两视口同构 +10px） | **产品修复**：`.wf-slot-body > .wf-touch-target { align-self: flex-start }`——仅直挂子级生效（嵌套于行容器的既有用法零触碰），命中区 hug 开关本体（44 命中不变） | 1366/375 zh-CN pro 叠影态槽横向零溢出（drill 探针）；`--quick` pro ×3 语 ×双主题 ×双视口零失败 |
| F7-e | F-12 新暴露（--full 档）：768×1024 en pro 结果统计表被 body 静默裁切（反向 804 > 700 / 贷款 719 > 700，en light+dark ×4 组；仅 en、仅 768 档触目——1366 槽 1080 容器充裕）。两类同根：①md:3 六格统计表（裸 Descriptions，ReversePanel 反向 / LoanPanel 贷款 / MC 序列两表）在槽内基线 30/20 归一后值列 13.3% = 93 − 组件库 20px 内边距 = 53px < 最长金额文本 92px（「¥1,698,006.38」实测）——文本出格被裁；②md:2 读数表值列 18% 在 768 槽 ≈660px 下值文本域 79px < 85px（¥60,227.97 出格 6px——sweep 不可达的运行后状态，探针补测坐实） | **产品修复**：①md:2 基线值列 18%→20%（值文本域 92px ≥ 85；标签列 32→30% 保持行折行 ≤2）；②md:3 挂专类 `wf-desc-md3`（ReversePanel / LoanPanel / MonteCarloPanel 序列两表）→ ≥768 档 fixed 16.5/16.5 + 内边距 2px（值文本域 = 700×16.5% − 4 ≈ 111px ≥ 92px；标签 115px 折行 ≤2；column=1 两格行归一放满 50/50）；③MC 深矮图档随标签折行增量 160→150（F1 行注同步） | `desc-probe`（768 en pro 贪心遍历）：反向/贷款 body 零裁切（初始态 + 全 radio 态）；`mc-verify768`（EN 1366×768 / 768×1024 / 1024×768 / 650 / 620 + zh 1366×768 运行后四页）：`slotOverV/H、bodyClip、值文本出格、pageOver、banner` 全零；重摄 4 帧（zh/en risk-sim + risk-portfolio）帧 sanity 全过 |
| F8 | medium：A-3「清空时超限概率行消失」不成立（清空回弹 85，根因 fields.tsx handleChange 非有限值直 return） | **产品修复**（A-3 字面语义兑现，零口径变更）：`fields.tsx` NumberField 新增 opt-in `onEmpty`（清空回调，缺省 = 既有「保留上次有效值」行为零变化）；`MonteCarloPanel` 容忍阈值字段接线 `onEmpty → setInputs({ drawdownTolerancePct: undefined })`（与显式 0 = 未启用同态收敛） | 按 F:/ZCodeData/tmp-retest-r1/probe.mjs 同协议复跑：fill 85 → 运行 → 超限概率 **95.64%** 出现 ✓；fill("") + Tab → 显示值 before "85" / after **"0"**（原 finding 记录的回弹 FAIL 态消除）→ 运行 → 行消失 ✓；置 0 → 消失 ✓；再置 85 → 95.64% 复现 ✓ |
| F19 | low：runner「组数 300（含低于下限档 30 组）」措辞易误读 | **测量脚本措辞修复**：改「在册组数 N（另：低于下限档 M 组独立登记，不进 PASS 计数）」 | `check-zero-scroll.mjs` 输出行已改；语义零变化（exit 判定仍仅取在册组） |
| A-2 注 | low：spec 6.40 vs 渲染 6.4（format.ts maximumFractionDigits 裁尾零全局既有约定）；「与引擎单测同夹具值一致」子句未独立复核 | **登记不改判**：6.40 与 6.4 数值恒等（README 两语题注已补尾零裁显示注）；引擎子句维持上轮「结构性一致（UI 直渲染引擎输出 + 引擎同 seed 确定性单测通过）、未独立重算 seed42 默认参数三元组」的范围登记 | 本会话读数 μ/σ = 6.4%/6.73%（重摄帧 sanity stats 与上轮探针同值）；历史口径 13.42/31.41 上轮已逐字命中、本轮零触碰该路径 |

**门禁复验（修复会话实跑读数，终版构建）**：`npm run build` ✓（tsc --noEmit 含）；`node scripts/check-size.mjs` → 尺寸门禁通过（DIST_TOTAL ≤ 2,000,000 B、wasm ≤ 387,590 缓冲线）✓；`node scripts/check-a11y-contrast.mjs` → exit 0（64 组令牌对 0 违规，含 F3 新增对子）✓；`node scripts/check-i18n-budget.mjs` → exit 0 ✓；`check-lifecycle` L1–L13（89 项）/ `check-currency` 五组 / `check-param-sync` 14 行 / `check-share` v8 十组 / `check-data` 十二组（含 L）/ `check-naming` src/ 零命中（docs 扫描 = 上轮同读数 README 0/0、p12-spec 2 处模式字面量自指行 :259/:262）→ 全部 exit 0 ✓；`node scripts/check-zero-scroll.mjs --quick` → **exit 0：在册组数 60、失败组 0、幻影盒白名单计数 0、耗时 263s**；`node scripts/check-zero-scroll.mjs --full` → **exit 0：在册组数 300（另：低于下限档 30 组独立登记）、失败组 0、幻影盒白名单计数 0、耗时 973s**——330 组全矩阵携 F-12 新判定走查通过（上轮同命令 972s 基线读数同域）。

**范围如实登记（未复核项延续）**：①上轮 A-7 的 zh-Hant/en 仅资源级对表（未做文本级裸键断言）范围不变——本轮新增键 histCaliberBlock 经浏览器实渲染三语命中验证（zh-CN/zh-Hant/en 三语逐字）+ 三语键集对表 40 键一致；②上轮 A-12 的双语叙事逐行对偶编辑性审读与截图工程师逐张台账全文未复核——本轮素材触碰 = 重摄 6 帧（zh/en demo-risk-sim、zh/en demo-risk-portfolio——F1/F2/F7-e 配方改动波及帧内读数表列宽；zh/en demo-dark-home——F3 深色选中档色变更波及该帧在册 segbar chip，按原登记协议 1440×900@2x 重摄）+ 95 行域两题注改写，其余素材零触碰；③cargo test 未复跑（本轮零 Rust 变更，A-1 沿用上轮 97 passed 读数）。
