//! run_monte_carlo_bootstrap —— 蒙特卡洛历史自助抽样。契约见 src/wasm/bridge.ts
//! MonteCarloBootstrapInput（输出复用 MonteCarloOutput）。
//!
//! 口径（与 bridge.ts「run_monte_carlo_bootstrap 语义」一致）：
//! - 仅改变收益样本来源：名义回报不再从正态分布抽样，改为每年从 series 中
//!   **有放回均匀重抽** 1 个元素（i.i.d.，忽略年份顺序与序列相关性——真实市场
//!   存在波动聚集与自相关，自助抽样不覆盖，由上层如实标注）。
//! - nominalReturnMeanPct / nominalReturnStdPct 在本模式下**仅校验、不参与计算**
//!   （σ > 0 照常校验；回报正态分布不构造）；通胀仍按其均值/标准差的正态分布抽样。
//! - 随机数：`StdRng::seed_from_u64(seed)` 固定种子（rand 0.8）。抽样顺序固定：
//!   路径外层、年份内层，每年先抽「序列元素索引」（均匀有放回，单次消耗随机流）、
//!   再抽通胀正态样本；耗尽 break 语义与 run_monte_carlo 相同（任一年末资产 ≤ 0
//!   即终止该路径）。同 seed 同输入 → 输出逐字节一致。
//! - 回报样本 = 所抽元素 ÷ 100（序列预转换一次性完成），随后沿用既有防御：
//!   < −0.99 钳为 −0.99（与 montecarlo.rs 同口径）。
//! - 通胀样本、递推（spend *= 1 + infl; assets = assets * (1 + r) − spend）、
//!   耗尽判定、统计（depletionProb 6 位小数、期末分位 type-7 两位小数、
//!   samplePaths 50 条索引公式）与 run_monte_carlo 完全一致。
//! - 校验顺序固定：当前资产/年支出 → 序列非空 → 序列逐元素（|v| ≤ 1000 且
//!   v > −100）→ 均值/标准差四字段（σ > 0 + |v| ≤ 1000，仅校验）→ 年数/路径数/
//!   种子。σ ≤ 0 / years ≤ 0 / 序列为空 / 序列元素越界 → error。
//!
//! 模块结构与 montecarlo.rs 同构（与 accumulation.rs 同先例：常量 MAX_YEARS /
//! MAX_PATHS / SAMPLE_COUNT 同值、模块内私有、刻意不跨模块共享；输出 struct
//! 私有字段重复定义，不改既有模块）。
//!
//! 精度说明：本函数的统计抽样与递推按 rand/rand_distr 约定使用 f64（蒙特卡洛是
//! 统计估计，f64 为该领域的标准做法）；金额入参仍按 arbitrary_precision 精确解析
//! 后转 f64，输出统一舍入。
//!
//! 支取策略（P2/F1）：strategy/threshold/percent 三可选字段经 withdrawal.rs 解析，
//! 与 run_monte_carlo 共用同一策略层；缺省 fixed = 上述现状口径（零行为变化）。
//! 抽样顺序（先抽序列索引、再抽通胀）不变——可复现性铁律见 bridge.ts §1。
//! freezeOnLoss 的「上一年回报样本」在本模式为所抽序列元素（bridge.ts §2.1）。
//! percent 策略耗尽判定窗口为第 1..years−1 年末；输出增补 sampleWithdrawalPaths
//! 与末年支取额三分位（语义见 bridge.ts §2.2）。

use rand::rngs::StdRng;
use rand::seq::SliceRandom;
use rand::SeedableRng;
use rand_distr::{Distribution, Normal};
use rust_decimal::{prelude::*, Decimal};
use serde::{Deserialize, Serialize};

use crate::common::*;
use crate::withdrawal::{
    next_spend_percent, next_spend_threshold, percent_cap_base, resolve_strategy,
    PercentParamsInput, Strategy, ThresholdParamsInput,
};

/// 防御性规模上限（与 montecarlo.rs 同值，模块内私有）
const MAX_YEARS: u32 = 200;
const MAX_PATHS: u32 = 100_000;
/// 样本路径条数（bridge.ts 固定口径）
const SAMPLE_COUNT: usize = 50;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapInput {
    /// 当前资产（元）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    current_assets: Decimal,
    /// 年支出基期值（元/年）——上行前基期支出，第 1 年支出 = 该值 × (1 + 第1年通胀样本)
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    annual_spend: Decimal,
    /// 名义回报率均值（百分点；本模式仅校验、不参与计算）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    nominal_return_mean_pct: Decimal,
    /// 名义回报率标准差（百分点；本模式仅校验、不参与计算）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    nominal_return_std_pct: Decimal,
    /// 通胀率均值（百分点）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    inflation_mean_pct: Decimal,
    /// 通胀率标准差（百分点，须 > 0）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    inflation_std_pct: Decimal,
    /// 模拟年数（1–200）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    years: Decimal,
    /// 模拟路径数（1–100000）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    paths: Decimal,
    /// 随机种子
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    seed: Decimal,
    /// 支取策略（缺省 = "fixed" 现状口径；fixed / inflation_uplift / threshold / percent 四枚举之一——inflation_uplift 为 P7/P0-3 正名、与 fixed 同一数值路径，见 withdrawal.rs）
    strategy: Option<String>,
    /// 阈值带调整型参数（strategy = "threshold" 时必填）
    threshold: Option<ThresholdParamsInput>,
    /// 余额比例型参数（strategy = "percent" 时必填）
    percent: Option<PercentParamsInput>,
    /// 回撤容忍阈值（百分点，(0, 100]；P12 §1.2 可选增量——提供时输出
    /// drawdown_breach_prob = P(MDD > t/100)（严格大于），缺省不输出该字段）
    #[serde(default, with = "rust_decimal::serde::arbitrary_precision_option")]
    drawdown_tolerance_pct: Option<Decimal>,
    /// 历史年度回报序列（百分点；plain 字段，按字面量精确解析）
    series: Vec<Decimal>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapOutput {
    /// 资产耗尽概率（0–1，6 位小数）
    depletion_prob: f64,
    /// 期末资产中位数（元，耗尽路径记 0）
    median_terminal: f64,
    /// 期末资产第 5 百分位（元）
    p5: f64,
    /// 期末资产第 25 百分位（元）
    p25: f64,
    /// 期末资产第 75 百分位（元）
    p75: f64,
    /// 期末资产第 95 百分位（元）
    p95: f64,
    /// 50 条代表性路径的逐年年末值（每条长度 = years）
    sample_paths: Vec<Vec<f64>>,
    /// 50 条代表性路径的逐年当年支取额（名义元，两位小数；耗尽当年及以后记 0）
    sample_withdrawal_paths: Vec<Vec<f64>>,
    /// 末年支取额第 5 百分位（元，全部路径，type-7，两位小数；耗尽路径记 0）
    withdrawal_p5: f64,
    /// 末年支取额中位数（元）
    withdrawal_median: f64,
    /// 末年支取额第 95 百分位（元）
    withdrawal_p95: f64,
    /// 逐路径最大回撤第 50 百分位（0–1，type-7，两位小数；P12 §1.2 增量。
    /// 口径：按年末值计的 running-peak 最大回撤——年内更大回撤由上层口径句
    /// 引导至压力情景轨；MDD 与策略耗尽是两口径、不互相推断）
    max_drawdown_p50: f64,
    /// 逐路径最大回撤第 75 百分位（0–1，两位小数）
    max_drawdown_p75: f64,
    /// 逐路径最大回撤第 95 百分位（0–1，两位小数）
    max_drawdown_p95: f64,
    /// MDD 超限概率（0–1，6 位小数，严格大于口径）——仅 drawdown_tolerance_pct
    /// 在位时输出（skip_serializing_if 对称；TS 侧声明为可选）
    #[serde(skip_serializing_if = "Option::is_none")]
    drawdown_breach_prob: Option<f64>,
    /// "" 表示成功（bridge.ts 全局错误约定的增量兼容字段）
    error: String,
}

pub fn handle(input: &str) -> String {
    match compute(input) {
        Ok(out) => serde_json::to_string(&out).unwrap_or_else(|_| error_output("输出序列化失败")),
        Err(e) => error_output(&e),
    }
}

/// 错误/异常时的安全输出形状（数值 0、samplePaths 空数组，与 run_monte_carlo 相同）。
pub fn error_output(msg: &str) -> String {
    serde_json::to_string(&BootstrapOutput {
        depletion_prob: 0.0,
        median_terminal: 0.0,
        p5: 0.0,
        p25: 0.0,
        p75: 0.0,
        p95: 0.0,
        sample_paths: Vec::new(),
        sample_withdrawal_paths: Vec::new(),
        withdrawal_p5: 0.0,
        withdrawal_median: 0.0,
        withdrawal_p95: 0.0,
        max_drawdown_p50: 0.0,
        max_drawdown_p75: 0.0,
        max_drawdown_p95: 0.0,
        drawdown_breach_prob: None,
        error: msg.to_string(),
    })
    .unwrap_or_else(|_| {
        "{\"depletionProb\":0,\"medianTerminal\":0,\"p5\":0,\"p25\":0,\"p75\":0,\"p95\":0,\"samplePaths\":[],\"sampleWithdrawalPaths\":[],\"withdrawalP5\":0,\"withdrawalMedian\":0,\"withdrawalP95\":0,\"maxDrawdownP50\":0,\"maxDrawdownP75\":0,\"maxDrawdownP95\":0,\"error\":\"内部错误\"}"
            .to_string()
    })
}

fn compute(input: &str) -> Result<BootstrapOutput, String> {
    let inp: BootstrapInput =
        serde_json::from_str(input).map_err(|e| format!("输入解析失败：{e}"))?;
    check_nonneg_money("当前资产", inp.current_assets)?;
    check_nonneg_money("年支出", inp.annual_spend)?;
    // 收益序列：至少 1 个元素；逐元素 |v| ≤ 1000（百分点）且 > −100（回报率不得低于 −100%）
    ensure(
        !inp.series.is_empty(),
        "收益序列须为至少 1 个元素的数值数组",
    )?;
    for v in &inp.series {
        check_pct_signed("收益序列元素", *v)?;
        ensure(
            *v > Decimal::from(-100),
            "收益序列元素须大于 -100（百分点，回报率不得低于 -100%）",
        )?;
    }
    // 均值/标准差四字段照 montecarlo.rs 同序校验（σ > 0 + |v| ≤ 1000）——仅校验不参与计算
    check_pct_signed("名义回报率均值", inp.nominal_return_mean_pct)?;
    check_pct_signed("通胀率均值", inp.inflation_mean_pct)?;
    ensure(
        inp.nominal_return_std_pct > Decimal::ZERO,
        "名义回报率标准差须大于 0（σ ≤ 0 视为异常参数）",
    )?;
    ensure(
        inp.inflation_std_pct > Decimal::ZERO,
        "通胀率标准差须大于 0（σ ≤ 0 视为异常参数）",
    )?;
    check_pct_signed("名义回报率标准差", inp.nominal_return_std_pct)?;
    check_pct_signed("通胀率标准差", inp.inflation_std_pct)?;
    let years = to_u32_int("模拟年数", inp.years, 1, MAX_YEARS)?;
    let paths = to_u32_int("模拟路径数", inp.paths, 1, MAX_PATHS)?;
    let seed = to_u64_int("随机种子", inp.seed)?;
    // 回撤容忍阈值（P12 §1.2 可选；(0, 100] 百分点）——校验追加在既有校验序之后，
    // 既有错误消息优先级零变化
    let drawdown_tol_frac = match inp.drawdown_tolerance_pct {
        Some(t) => {
            ensure(
                t > Decimal::ZERO && t <= Decimal::from(100),
                "回撤容忍阈值须在 (0, 100]（百分点）范围内",
            )?;
            Some(t.to_f64().unwrap_or(0.0) / 100.0)
        }
        None => None,
    };

    // 金额入参：精确解析（Decimal）后转 f64（蒙特卡洛统计域既有惯例）
    let assets0 = inp.current_assets.to_f64().unwrap_or(0.0);
    let spend0 = inp.annual_spend.to_f64().unwrap_or(0.0);

    // 支取策略解析与校验（与 montecarlo.rs 同一策略层；缺省 fixed，零行为变化）
    let strategy = resolve_strategy(
        &inp.strategy, inp.threshold, inp.percent, inp.current_assets, inp.annual_spend,
    )?;
    // threshold：初始支取率 wr0；percent：上限基数 cap_base（请求级常量，全程缓存）
    let (wr0, cap_base) = match &strategy {
        Strategy::Threshold(_) => (spend0 / assets0, 0.0),
        Strategy::Percent(pp) => (0.0, percent_cap_base(assets0, pp.r, years)),
        Strategy::Fixed => (0.0, 0.0),
    };

    // 通胀正态分布（σ > 0 已校验，rand_distr 构造失败属内部异常）；
    // 回报正态 nd 不构造——均值/标准差不参与计算，分布由序列决定
    let nid = Normal::new(
        inp.inflation_mean_pct.to_f64().unwrap_or(0.0) / 100.0,
        inp.inflation_std_pct.to_f64().unwrap_or(0.0) / 100.0,
    )
    .map_err(|e| format!("通胀率正态分布构造失败：{e}"))?;

    // 序列预转换（一次性）：百分点 → 小数
    let series_f: Vec<f64> = inp
        .series
        .iter()
        .map(|d| d.to_f64().unwrap_or(0.0) / 100.0)
        .collect();

    // samplePaths 抽样索引：均匀 50 条、含首尾；paths < 50 时按公式重复抽取
    let sample_idx: Vec<usize> = (0..SAMPLE_COUNT)
        .map(|k| {
            ((k as f64) * ((paths - 1) as f64) / ((SAMPLE_COUNT - 1) as f64)).round() as usize
        })
        .collect();
    let sample_flags: Vec<bool> = (0..paths).map(|p| sample_idx.contains(&(p as usize))).collect();
    let mut sampled: Vec<Option<Vec<f64>>> = (0..paths).map(|_| None).collect();
    let mut sampled_withdrawal: Vec<Option<Vec<f64>>> = (0..paths).map(|_| None).collect();

    let mut rng = StdRng::seed_from_u64(seed);
    let mut terminals = Vec::with_capacity(paths as usize);
    let mut final_withdrawals = Vec::with_capacity(paths as usize);
    let mut mdds = Vec::with_capacity(paths as usize);
    let mut depleted_count: u64 = 0;

    for p in 0..paths {
        let want_sample = sample_flags[p as usize];
        let mut yearly: Vec<f64> = Vec::with_capacity(if want_sample { years as usize } else { 0 });
        let mut yearly_withdrawal: Vec<f64> =
            Vec::with_capacity(if want_sample { years as usize } else { 0 });
        let mut assets = assets0;
        let mut spend = spend0;
        let mut cum_infl = 1.0_f64; // 累计通胀因子（percent 摊还口径用；累计本身不消耗随机流）
        let mut r_prev = 0.0_f64; // 上一年回报样本（threshold 冻结规则用；bootstrap 模式 = 所抽序列元素）
        let mut depleted = false;
        // P12 §1.2：逐路径 MDD 簿记（running-peak；纯增量、零随机流消耗——抽样顺序
        // :248/:252 不变）
        let mut dd = DrawdownBook::new(assets0);

        for year in 1..=years {
            // 抽样顺序固定：每年先抽「序列元素」（有放回均匀重抽，单次消耗随机流），
            // 再抽通胀正态样本（决定可复现性；策略层不得改变本顺序）
            let mut r = series_f.choose(&mut rng).copied().unwrap_or(0.0);
            if r < -0.99 {
                r = -0.99; // 防御：回报率样本 < −99% 无物理意义（与 montecarlo.rs 同口径）
            }
            let mut infl = nid.sample(&mut rng);
            if infl < -0.99 {
                infl = -0.99; // 防御：通胀样本 < −99%（价格不能为负）
            }
            let cum_prev = cum_infl;
            cum_infl *= 1.0 + infl; // cum_infl_t = ∏(1 + 通胀样本)（含当年；纯簿记，不触随机流）

            // 当年支取额按策略分支（与 run_monte_carlo 共用 withdrawal.rs 策略层；
            // freezeOnLoss 的「上一年回报样本」在本模式为所抽序列元素）
            match &strategy {
                Strategy::Fixed => {
                    // 名义口径（P1 逐字节口径）：支出按通胀上行
                    spend *= 1.0 + infl;
                }
                Strategy::Threshold(tp) => {
                    spend = next_spend_threshold(spend, assets, wr0, infl, r_prev, year, years, tp);
                }
                Strategy::Percent(pp) => {
                    spend = next_spend_percent(
                        assets, cum_prev, cum_infl, r, spend, year, years, spend0, cap_base, pp,
                    );
                }
            }
            r_prev = r; // 记录本年回报样本（所抽序列元素），供下一年 threshold 冻结规则

            // 名义口径递推（与 run_monte_carlo 逐行同口径）：资产按回报样本增长
            assets = assets * (1.0 + r) - spend; // 年末资产

            if assets.is_nan() || assets <= 0.0 {
                // 资产 ≤ 0 记为耗尽并终止该路径；耗尽当年及以后各年记 0。
                // percent 策略例外：终点年资产 ≤ 0（归零/残值）不计入耗尽（bridge.ts §2.2）
                assets = 0.0;
                let percent_final_year = matches!(strategy, Strategy::Percent(_)) && year == years;
                if !percent_final_year {
                    depleted = true;
                }
            } else if !assets.is_finite() {
                assets = f64::MAX; // 防御：正溢出钳制（正常参数不会触发）
            }
            // P12 §1.2 MDD 簿记（同帧读取——percent_final_year 豁免只作用 depleted 标志、
            // 不影响本簿记：assets = 0 帧 → mdd = max(mdd, 1.0)，depleted 仍可为 false）
            dd.observe(assets);
            if want_sample {
                yearly.push(round2_f64(assets));
                // 逐年当年支取额（名义元，两位小数）：耗尽当年及以后记 0
                if depleted {
                    yearly_withdrawal.push(0.0);
                } else {
                    yearly_withdrawal.push(round2_f64(spend));
                }
            }
            if depleted {
                break;
            }
        }
        mdds.push(dd.mdd);

        if depleted {
            depleted_count += 1;
            if want_sample {
                while yearly.len() < years as usize {
                    yearly.push(0.0);
                }
                while yearly_withdrawal.len() < years as usize {
                    yearly_withdrawal.push(0.0);
                }
            }
            terminals.push(0.0);
            final_withdrawals.push(0.0); // 耗尽路径末年支取额记 0（bridge.ts §2.2）
        } else {
            terminals.push(assets);
            final_withdrawals.push(round2_f64(spend));
        }
        if want_sample {
            sampled[p as usize] = Some(yearly);
            sampled_withdrawal[p as usize] = Some(yearly_withdrawal);
        }
    }

    // 耗尽概率（6 位小数）
    let depletion_prob = round6_f64(depleted_count as f64 / paths as f64);

    // 期末值分位数：升序排序 + 线性插值（type-7，NumPy 默认方法），金额两位小数
    terminals.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let q = |qv: f64| round2_f64(quantile_f64(&terminals, qv));

    // 末年支取额分位数：全部路径、升序 + type-7、两位小数（耗尽路径记 0）
    final_withdrawals
        .sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let wq = |qv: f64| round2_f64(quantile_f64(&final_withdrawals, qv));

    // P12 §1.2：逐路径 MDD 三分位（type-7 复用 quantile_f64，两位小数，0–1 域）
    let [mdd_p50, mdd_p75, mdd_p95] = mdd_percentiles(&mut mdds);
    // 超限概率：P(MDD > t)（严格大于口径），仅容忍阈值在位时输出
    let breach = drawdown_tol_frac.map(|t| drawdown_breach_prob(&mdds, t));

    let sample_paths: Vec<Vec<f64>> = sample_idx
        .iter()
        .map(|&i| sampled[i].clone().unwrap_or_default())
        .collect();
    let sample_withdrawal_paths: Vec<Vec<f64>> = sample_idx
        .iter()
        .map(|&i| sampled_withdrawal[i].clone().unwrap_or_default())
        .collect();

    Ok(BootstrapOutput {
        depletion_prob,
        median_terminal: q(0.5),
        p5: q(0.05),
        p25: q(0.25),
        p75: q(0.75),
        p95: q(0.95),
        sample_paths,
        sample_withdrawal_paths,
        withdrawal_p5: wq(0.05),
        withdrawal_median: wq(0.5),
        withdrawal_p95: wq(0.95),
        max_drawdown_p50: mdd_p50,
        max_drawdown_p75: mdd_p75,
        max_drawdown_p95: mdd_p95,
        drawdown_breach_prob: breach,
        error: String::new(),
    })
}

/// 逐路径回撤簿记（running-peak；P12 §1.2，与 montecarlo.rs 同构——模块内私有、
/// 刻意不跨模块共享，与 accumulation.rs 常量先例同纪律）。纯增量统计、零随机流消耗。
struct DrawdownBook {
    peak: f64,
    mdd: f64,
}

impl DrawdownBook {
    fn new(assets0: f64) -> Self {
        Self { peak: assets0, mdd: 0.0 }
    }
    /// 年末帧簿记：assets > 0 → peak = max(peak, assets)、mdd = max(mdd, 1 − assets/peak)；
    /// assets = 0 帧（含路径耗尽与 percent 终点年归零两态）→ mdd = max(mdd, 1.0)
    /// （peak 不变）。assets0 = 0 → 峰值 0、全程 0 帧 → mdd = 1.0。
    fn observe(&mut self, assets: f64) {
        if assets > 0.0 {
            if assets > self.peak {
                self.peak = assets;
            }
            self.mdd = self.mdd.max(1.0 - assets / self.peak);
        } else {
            self.mdd = self.mdd.max(1.0);
        }
    }
}

/// MDD 三分位（P50/P75/P95；type-7 与既有分位同口径，两位小数）。
fn mdd_percentiles(mdds: &mut Vec<f64>) -> [f64; 3] {
    mdds.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    [
        round2_f64(quantile_f64(mdds, 0.5)),
        round2_f64(quantile_f64(mdds, 0.75)),
        round2_f64(quantile_f64(mdds, 0.95)),
    ]
}

/// MDD 超限概率 P(MDD > t)（严格大于；6 位小数——depletionProb 概率惯例同款）。
fn drawdown_breach_prob(mdds: &[f64], tol_frac: f64) -> f64 {
    let n = mdds.iter().filter(|m| **m > tol_frac).count();
    round6_f64(n as f64 / mdds.len().max(1) as f64)
}

// ---------------------------------------------------------------------------
// P12 §1.4 单测对表（bootstrap 模式 MDD 侧：seed 42 × 默认参数逐字节回归 +
// 分位/超限辅助函数已知值）
// ---------------------------------------------------------------------------
#[cfg(test)]
mod tests {
    use super::*;

    /// bootstrap 默认夹具（defaults.ts:127-137 + csi300tr 序列字面量同源——
    /// 与 integration.rs mc_input 家族同型的本地载体）
    fn defaults_input(extra: &str) -> String {
        format!(
            "{{\"currentAssets\":500000,\"annualSpend\":35880,\
              \"nominalReturnMeanPct\":4.5,\"nominalReturnStdPct\":12,\
              \"inflationMeanPct\":2,\"inflationStdPct\":1,\
              \"years\":30,\"paths\":2000,\"seed\":42,\
              \"series\":[-7.66,125.23,163.28,-65.31,95.95,-12.98,-22.46,9.8,-5.33,55.85,\
              7.22,-9.26,24.25,-23.64,39.19,29.89,-3.52,-19.84,-9.14,18.24,20.98]{extra}}}"
        )
    }

    /// seed 42 × 默认夹具两次运行逐字节一致（含新 MDD 字段）——bootstrap 侧簿记
    /// 不扰随机流的回归证明（抽样顺序「先抽序列索引、再抽通胀」不变）。
    #[test]
    fn bootstrap_mdd_byte_identical_regression() {
        let a = handle(&defaults_input(""));
        let b = handle(&defaults_input(""));
        assert_eq!(a, b, "同 seed 同输入两次运行须逐字节一致（含 MDD 字段）");
        let out = serde_json::from_str::<serde_json::Value>(&a).unwrap();
        assert_eq!(out["error"], "");
        for k in ["maxDrawdownP50", "maxDrawdownP75", "maxDrawdownP95"] {
            let v = out[k].as_f64().unwrap();
            assert!((0.0..=1.0).contains(&v), "{k} = {v} 应在 [0,1] 域");
        }
        assert!(out.get("drawdownBreachProb").is_none(), "容忍阈值缺省 → 字段不出现");
        // 容忍阈值在位 → 字段出现且 ∈ [0,1]
        let with = serde_json::from_str::<serde_json::Value>(&handle(&defaults_input(
            ",\"drawdownTolerancePct\":50",
        )))
        .unwrap();
        let v = with["drawdownBreachProb"].as_f64().unwrap();
        assert!((0.0..=1.0).contains(&v), "超限概率应在 [0,1]（实测 {v}）");
    }

    /// 分位与超限辅助函数已知值（与 montecarlo.rs 同构同值——五路径夹具推导一致：
    /// type-7 P50 = 0.50 / P75 = 0.90 / P95 = 0.98；P(MDD > 0.85) = 2/5 = 0.40）。
    #[test]
    fn bootstrap_mdd_helpers_known() {
        let mut mdds = vec![0.0, 0.2, 0.5, 0.9, 1.0];
        assert_eq!(mdd_percentiles(&mut mdds), [0.5, 0.9, 0.98]);
        let arr = [0.0, 0.2, 0.5, 0.9, 1.0];
        assert_eq!(drawdown_breach_prob(&arr, 0.85), 0.4);
    }

    /// 耗尽路径 MDD = 1.0（bootstrap 模式接线承载）：极端序列 + 高支出 → 全路径耗尽。
    #[test]
    fn bootstrap_mdd_depleted_one() {
        let raw = handle(
            "{\"currentAssets\":100,\"annualSpend\":200,\
              \"nominalReturnMeanPct\":0,\"nominalReturnStdPct\":0.000000001,\
              \"inflationMeanPct\":0,\"inflationStdPct\":0.000000001,\
              \"years\":1,\"paths\":5,\"seed\":42,\"series\":[-100]}"
        );
        // 序列元素须 > −100（域校验）——先校验负例，再用合法边界值
        let out = serde_json::from_str::<serde_json::Value>(&raw).unwrap();
        assert!(out["error"].as_str().unwrap().contains("-100"), "序列元素 −100 应报错（须 > −100）");
        let raw = handle(
            "{\"currentAssets\":100,\"annualSpend\":200,\
              \"nominalReturnMeanPct\":0,\"nominalReturnStdPct\":0.000000001,\
              \"inflationMeanPct\":0,\"inflationStdPct\":0.000000001,\
              \"years\":1,\"paths\":5,\"seed\":42,\"series\":[-99.99]}"
        );
        let out = serde_json::from_str::<serde_json::Value>(&raw).unwrap();
        assert_eq!(out["error"], "");
        assert_eq!(out["depletionProb"], 1.0, "首年 100×(1−0.9999) − 200 < 0 → 全路径耗尽");
        assert_eq!(out["maxDrawdownP50"], 1.0, "耗尽帧 0 → mdd = 1.0");
    }
}
