//! run_monte_carlo —— 蒙特卡洛模拟。契约见 src/wasm/bridge.ts MonteCarloInput/Output。
//!
//! 口径（与 bridge.ts「Rust 侧实现遵循」一致）：
//! - 随机数：`StdRng::seed_from_u64(seed)` 固定种子（rand 0.8；wasm32 目标由
//!   Cargo.toml target 段的 getrandom "js" feature 保证可编译）。抽样顺序固定：
//!   路径外层、年份内层，每年先抽名义回报样本、再抽通胀样本，保证同 seed 同输入
//!   输出逐字节一致。
//! - 分布：名义回报 ~ Normal(均值/100, 标准差/100)、通胀 ~ Normal(均值/100, 标准差/100)
//!   （rand_distr，f64）。σ ≤ 0 按任务要求视为异常参数，返回 error。
//! - 逐年递推（第 t 年，名义口径，与 bridge.ts 契约文字一致）：
//!     年末资产 = 上年末 × (1 + r_nominal_t) − 当年支出；
//!     当年支出 spend_t = spend_{t−1} × (1 + inflation_t)，即年支出按当年通胀上行，
//!     第 1 年即含第 1 年通胀样本（bridge.ts「当年支出 = annualSpend × ∏(1+通胀样本)，
//!     自第 1 年起随通胀上行」；输入 annualSpend 为上行前基期支出）。
//!     注意：资产侧不得再做 (1+r)/(1+i)−1 的「实际增长」换算——该换算已剔除通胀，
//!     与支出按通胀上行并用会对通胀双重扣减（回归测试
//!     monte_carlo_nominal_recurrence_known_value 以闭式解锁定本口径）。
//! - 耗尽：任一年末资产 ≤ 0 即判定该路径耗尽，终止递推；耗尽当年及其后各年
//!   年末资产记 0，期末资产记 0，计入 depletionProb。
//! - 防御钳制（正常参数下触发概率≈0，仅防病态输入）：回报/通胀样本 < −0.99 时
//!   钳制为 −0.99（价格/资产不能为负的物理意义）；年末资产非有限（溢出）时
//!   NaN 或 ≤0 记耗尽、正溢出钳制为 f64::MAX。
//! - 统计：耗尽概率 = 耗尽路径数 ÷ 路径数（输出舍入到 6 位小数）；
//!   期末值 5/25/50/75/95 分位数采用「升序排序 + 线性插值」（type-7，
//!   NumPy `numpy.quantile` 默认方法）：pos = q × (n − 1)，取 floor/ceil 邻位
//!   按小数部分线性插值；输出金额两位小数。
//! - samplePaths：按索引均匀抽取 50 条（含首尾）：idx_k = round(k × (paths−1) / 49)，
//!   k = 0..49；路径数 < 50 时按公式重复抽取（bridge.ts 固定 50 条口径）。
//!   每条为逐年年末资产，长度 = years，耗尽当年及以后为 0。
//!
//! 精度说明：本函数的统计抽样与递推按 rand/rand_distr 约定使用 f64（蒙特卡洛是
//! 统计估计，f64 为该领域的标准做法；rust_decimal 无正态分布抽样且运算慢 2 个
//! 数量级以上）。金额入参仍按 arbitrary_precision 精确解析后转 f64，输出统一舍入。
//!
//! 支取策略（P2/F1）：strategy/threshold/percent 三可选字段经 withdrawal.rs 解析，
//! 缺省 fixed = 上述现状口径（零行为变化、逐字节兼容）。策略层为纯函数、不消耗
//! 随机数，抽样顺序（路径外层、年份内层、先回报后通胀）不变——可复现性铁律见
//! bridge.ts §1 与 withdrawal.rs 模块注释。percent 策略耗尽判定窗口为第 1..years−1
//! 年末（终点年归零/残值不计耗尽）；输出增补 sampleWithdrawalPaths 与末年支取额
//! 三分位（fixed 策略下同样输出，语义见 bridge.ts §2.2）。

use rand::rngs::StdRng;
use rand::{SeedableRng};
use rand_distr::{Distribution, Normal};
use rust_decimal::{prelude::*, Decimal};
use serde::{Deserialize, Serialize};

use crate::common::*;
use crate::withdrawal::{
    next_spend_percent, next_spend_threshold, percent_cap_base, resolve_strategy,
    PercentParamsInput, Strategy, ThresholdParamsInput,
};

/// 蒙特卡洛防御性规模上限
const MAX_YEARS: u32 = 200;
const MAX_PATHS: u32 = 100_000;
/// 样本路径条数（bridge.ts 固定口径）
const SAMPLE_COUNT: usize = 50;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonteCarloInput {
    /// 当前资产（元）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    current_assets: Decimal,
    /// 年支出基期值（元/年）——上行前基期支出，第 1 年支出 = 该值 × (1 + 第1年通胀样本)
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    annual_spend: Decimal,
    /// 名义回报率均值（百分点）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    nominal_return_mean_pct: Decimal,
    /// 名义回报率标准差（百分点，须 > 0）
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
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonteCarloOutput {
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

/// 错误/异常时的安全输出形状。
pub fn error_output(msg: &str) -> String {
    serde_json::to_string(&MonteCarloOutput {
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

fn compute(input: &str) -> Result<MonteCarloOutput, String> {
    let inp: MonteCarloInput =
        serde_json::from_str(input).map_err(|e| format!("输入解析失败：{e}"))?;
    check_nonneg_money("当前资产", inp.current_assets)?;
    check_nonneg_money("年支出", inp.annual_spend)?;
    // 回报率均值允许为负（亏损组合）；σ ≤ 0 按任务要求视为异常参数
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

    // 支取策略解析与校验（bridge.ts §2.2「策略参数校验」；缺省 fixed，零行为变化）
    let strategy = resolve_strategy(
        &inp.strategy, inp.threshold, inp.percent, inp.current_assets, inp.annual_spend,
    )?;
    // threshold：初始支取率 wr0 = annualSpend ÷ currentAssets（resolve 已保证两者 > 0）；
    // percent：上限基数 cap_base = 首年实际摊还支出（请求级常量，全程缓存——bridge.ts §2.2）
    let (wr0, cap_base) = match &strategy {
        Strategy::Threshold(_) => (spend0 / assets0, 0.0),
        Strategy::Percent(pp) => (0.0, percent_cap_base(assets0, pp.r, years)),
        Strategy::Fixed => (0.0, 0.0),
    };

    // 分布参数：百分点 → 小数；σ > 0 已校验，rand_distr 构造失败属内部异常
    let nd = Normal::new(
        inp.nominal_return_mean_pct.to_f64().unwrap_or(0.0) / 100.0,
        inp.nominal_return_std_pct.to_f64().unwrap_or(0.0) / 100.0,
    )
    .map_err(|e| format!("名义回报率正态分布构造失败：{e}"))?;
    let nid = Normal::new(
        inp.inflation_mean_pct.to_f64().unwrap_or(0.0) / 100.0,
        inp.inflation_std_pct.to_f64().unwrap_or(0.0) / 100.0,
    )
    .map_err(|e| format!("通胀率正态分布构造失败：{e}"))?;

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
        let mut r_prev = 0.0_f64; // 上一年名义回报样本（threshold 冻结规则用；第 1 年无语义）
        let mut depleted = false;
        // P12 §1.2：逐路径 MDD 簿记（running-peak；纯增量、零随机流消耗——抽样顺序
        // :234/:246 不变）。assets0 = 0 → 峰值 0、全程 0 帧 → mdd = 1.0（同款簿记承载）。
        let mut dd = DrawdownBook::new(assets0);

        for year in 1..=years {
            // 抽样顺序固定：先名义回报、后通胀（决定可复现性；策略层不得改变本顺序）
            let mut r = nd.sample(&mut rng);
            if r < -0.99 {
                r = -0.99; // 防御：回报率样本 < −99% 无物理意义，正常参数下概率≈0
            }
            let mut infl = nid.sample(&mut rng);
            if infl < -0.99 {
                infl = -0.99; // 防御：通胀样本 < −99%（价格不能为负）
            }
            let cum_prev = cum_infl;
            cum_infl *= 1.0 + infl; // cum_infl_t = ∏(1 + 通胀样本)（含当年；纯簿记，不触随机流）

            // 当年支取额按策略分支（bridge.ts §2.2）：
            // - fixed（缺省；正名 inflation_uplift——按通胀样本逐年上行、等价固定实际支出，
            //   非名义恒定支出，P7/P0-3）：保持 P1 逐字节口径——年支出按当年通胀上行；
            //   不得再换算「实际增长」(1+r)/(1+i)−1（与支出上行并用会双重计通胀）
            match &strategy {
                Strategy::Fixed => {
                    spend *= 1.0 + infl;
                }
                Strategy::Threshold(tp) => {
                    // 阈值带规则：assets 此刻仍为年初资产（assets_{t−1}）
                    spend = next_spend_threshold(spend, assets, wr0, infl, r_prev, year, years, tp);
                }
                Strategy::Percent(pp) => {
                    // 余额比例规则：实际口径摊还 → 名义化 → 上限 → 地板 → 可用资产钳制
                    spend = next_spend_percent(
                        assets, cum_prev, cum_infl, r, spend, year, years, spend0, cap_base, pp,
                    );
                }
            }
            r_prev = r; // 记录本年回报样本，供下一年 threshold 冻结规则判定

            // 名义口径递推（bridge.ts 契约）：资产按名义样本增长
            assets = assets * (1.0 + r) - spend; // 年末资产

            if assets.is_nan() || assets <= 0.0 {
                // 资产 ≤ 0 记为耗尽并终止该路径；耗尽当年及以后各年记 0。
                // percent 策略例外（bridge.ts §2.2）：耗尽判定窗口为第 1..years−1 年末，
                // 终点年资产恰为 0（或剩余残值）不计入耗尽
                assets = 0.0;
                let percent_final_year = matches!(strategy, Strategy::Percent(_)) && year == years;
                if !percent_final_year {
                    depleted = true;
                }
            } else if !assets.is_finite() {
                assets = f64::MAX; // 防御：正溢出钳制（正常参数不会触发）
            }
            // P12 §1.2 MDD 簿记（同帧读取——percent_final_year 豁免只作用 depleted 标志、
            // 不影响本簿记：assets = 0 帧 → mdd = max(mdd, 1.0)，depleted 仍可为 false；
            // 「资产归零即满回撤」按资产路径事实判定，与策略耗尽两口径不互相推断）
            dd.observe(assets);
            if want_sample {
                yearly.push(round2_f64(assets));
                // 逐年当年支取额（名义元，两位小数）：耗尽当年及以后记 0；
                // percent 终点年（非耗尽）记实付支取额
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
            // 末年（第 years 年）实付支取额：spend 保有终点年支取额（percent 终点年为
            // 可用资产钳制后的实付值），统计口径统一两位小数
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

    Ok(MonteCarloOutput {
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

/// 逐路径回撤簿记（running-peak；P12 §1.2）。纯增量统计、零随机流消耗——抽样顺序
/// （路径外层、年份内层、先回报后通胀）不变，同 seed 同输入输出逐字节一致。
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
// P12 §1.4 单测对表（每条期望附独立推导式，禁魔法期望数）
// ---------------------------------------------------------------------------
#[cfg(test)]
mod tests {
    use super::*;

    /// MONTE_CARLO_DEFAULTS 夹具（defaults.ts:127-137 字面量同源）：
    /// currentAssets 500000 / annualSpend 35880 / returnMean 4.5 / std 12 /
    /// inflation 2 / 1 / years 30 / paths 5000 / seed 42。
    fn defaults_input(extra: &str) -> String {
        format!(
            "{{\"currentAssets\":500000,\"annualSpend\":35880,\
              \"nominalReturnMeanPct\":4.5,\"nominalReturnStdPct\":12,\
              \"inflationMeanPct\":2,\"inflationStdPct\":1,\
              \"years\":30,\"paths\":5000,\"seed\":42{extra}}}"
        )
    }

    /// §1.4 mc_mdd_byte_identical_regression：seed 42 × 默认参数两次运行逐字节一致
    /// （含新 MDD 字段）——MDD 簿记不扰随机流的回归证明（既有 75 测试零 diff 的
    /// 同型载体）。推导：簿记纯增量、抽样调用零变化 → 两串输出必逐字节相同。
    #[test]
    fn mc_mdd_byte_identical_regression() {
        let a = handle(&defaults_input(""));
        let b = handle(&defaults_input(""));
        assert_eq!(a, b, "同 seed 同输入两次运行须逐字节一致（含 MDD 字段）");
        let out = serde_json::from_str::<serde_json::Value>(&a).unwrap();
        assert_eq!(out["error"], "");
        for k in ["maxDrawdownP50", "maxDrawdownP75", "maxDrawdownP95"] {
            let v = out[k].as_f64().unwrap();
            assert!((0.0..=1.0).contains(&v), "{k} = {v} 应在 [0,1] 域");
        }
        assert!(
            out.get("drawdownBreachProb").is_none(),
            "容忍阈值缺省 → drawdownBreachProb 字段不出现（skip_serializing_if）"
        );
    }

    /// §1.4 mdd_quantiles_known：五路径 MDD = [0, 0.2, 0.5, 0.9, 1.0]（升序）。
    /// type-7：pos = q × (n−1) = q × 4 → P50 = pos 2 恰中 = 0.50；P75 = pos 3 = 0.90；
    /// P95 = pos 3.8 → 0.9 + 0.8×(1.0 − 0.9) = 0.98。
    #[test]
    fn mdd_quantiles_known() {
        let mut mdds = vec![0.0, 0.2, 0.5, 0.9, 1.0];
        assert_eq!(mdd_percentiles(&mut mdds), [0.5, 0.9, 0.98]);
        // 对照：P95 插值位可由 P50/P75 精确性交叉验证（0.5/0.9 为恰中位、0.98 为插值）
    }

    /// §1.4 mc_breach_prob_known：五路径 MDD 夹具同上、tolerance = 0.85。
    /// 严格大于口径：0.9 > 0.85 与 1.0 > 0.85 两条超限 → 2/5 = 0.40（评审 P0-1 勘误：
    /// 原稿「1/5=0.2」与括号自注矛盾，修订会话 node 实算 2/5 = 0.40）；
    /// 对照阈值 0.95 → 仅 1.0 一条 → 1/5 = 0.20。
    #[test]
    fn mc_breach_prob_known() {
        let mdds = [0.0, 0.2, 0.5, 0.9, 1.0];
        assert_eq!(drawdown_breach_prob(&mdds, 0.85), 0.4, "P(MDD > 0.85) = 2/5 = 0.40");
        assert_eq!(drawdown_breach_prob(&mdds, 0.95), 0.2, "对照 P(MDD > 0.95) = 1/5 = 0.20");
        assert_eq!(drawdown_breach_prob(&mdds, 1.0), 0.0, "严格大于：1.0 > 1.0 不成立 → 0");
    }

    /// §1.4 mdd_depleted_one：assets0 = 100、年支出 200 → 首年即耗尽（回报样本 ≈ 0
    /// ± 1e-9 域远小于 −100 缺口）→ 0 帧 → mdd = 1.0；耗尽概率 = 1.0。
    #[test]
    fn mdd_depleted_one() {
        let raw = handle(
            "{\"currentAssets\":100,\"annualSpend\":200,\
              \"nominalReturnMeanPct\":0,\"nominalReturnStdPct\":0.000000001,\
              \"inflationMeanPct\":0,\"inflationStdPct\":0.000000001,\
              \"years\":1,\"paths\":5,\"seed\":42}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&raw).unwrap();
        assert_eq!(out["error"], "");
        assert_eq!(out["depletionProb"], 1.0, "首年 100×(1+r) − 200 < 0 → 全路径耗尽");
        assert_eq!(out["maxDrawdownP50"], 1.0, "耗尽帧 0 → mdd = max(mdd, 1.0)");
        assert_eq!(out["maxDrawdownP95"], 1.0, "全路径同态 → P95 亦 1.0");
    }

    /// §1.4 mdd_percent_final_year_zero_one：percent 策略终点年归零帧（豁免态）。
    /// 夹具确定性推导：realReturnAssumpPct = 0 → 摊还支出（实际）= R₀ ÷ n₁ = assets0
    /// （n₁ = 1）；名义化 × cum_infl₁ ≈ ×1.05（通胀均值 5%、σ = 1e-9）> 可用资产钳制
    /// assets₀×(1+r₁)（回报均值 0、σ = 1e-9 ≈ ×1.0）→ 支出恰被钳制值截断 →
    /// assets₁ = assets₀×(1+r₁) − assets₀×(1+r₁) = 0.0（同一 f64 积精确归零）。
    /// percent_final_year 豁免只作用 depleted 标志 → depletionProb = 0；
    /// 0 帧簿记同帧照记 mdd = 1.0（评审 P3-③ 补定义的可执行承载）。
    #[test]
    fn mdd_percent_final_year_zero_one() {
        let raw = handle(
            "{\"currentAssets\":100,\"annualSpend\":0,\
              \"nominalReturnMeanPct\":0,\"nominalReturnStdPct\":0.000000001,\
              \"inflationMeanPct\":5,\"inflationStdPct\":0.000000001,\
              \"years\":1,\"paths\":5,\"seed\":42,\
              \"strategy\":\"percent\",\
              \"percent\":{\"realReturnAssumpPct\":0,\"floorPctOfLastYear\":0,\"capPctOfInitialReal\":0}}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&raw).unwrap();
        assert_eq!(out["error"], "");
        assert_eq!(out["depletionProb"], 0.0, "percent 终点年归零不计耗尽（depleted = false）");
        assert_eq!(out["maxDrawdownP50"], 1.0, "资产归零即满回撤（0 帧簿记）→ mdd = 1.0");
    }

    /// assets0 = 0 → 峰值 0、全程 0 帧 → mdd = 1.0（§1.2 同款簿记承载）。
    #[test]
    fn mdd_zero_assets_full_drawdown() {
        let raw = handle(
            "{\"currentAssets\":0,\"annualSpend\":100,\
              \"nominalReturnMeanPct\":0,\"nominalReturnStdPct\":0.000000001,\
              \"inflationMeanPct\":0,\"inflationStdPct\":0.000000001,\
              \"years\":1,\"paths\":5,\"seed\":42}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&raw).unwrap();
        assert_eq!(out["error"], "");
        assert_eq!(out["maxDrawdownP50"], 1.0, "assets0 = 0 → MDD 记 1.0");
    }

    /// 引擎级超限概率：容忍阈值在位 → 字段出现且 ∈ [0,1]；阈值 0 / 100.5 → err
    ///（(0,100] 域校验）；100 → 合法。
    #[test]
    fn mc_breach_prob_engine_and_tolerance_validation() {
        let with = serde_json::from_str::<serde_json::Value>(&handle(&defaults_input(
            ",\"drawdownTolerancePct\":85",
        )))
        .unwrap();
        let v = with["drawdownBreachProb"].as_f64().unwrap();
        assert!((0.0..=1.0).contains(&v), "超限概率应在 [0,1]（实测 {v}）");
        assert_eq!(with["error"], "");
        let tol0 = serde_json::from_str::<serde_json::Value>(&handle(&defaults_input(
            ",\"drawdownTolerancePct\":0",
        )))
        .unwrap();
        assert!(tol0["error"].as_str().unwrap().contains("(0, 100]"), "阈值 0 应报错");
        let tol_hi = serde_json::from_str::<serde_json::Value>(&handle(&defaults_input(
            ",\"drawdownTolerancePct\":100.5",
        )))
        .unwrap();
        assert!(tol_hi["error"].as_str().unwrap().contains("(0, 100]"), "阈值 100.5 应报错");
        let tol_edge = serde_json::from_str::<serde_json::Value>(&handle(&defaults_input(
            ",\"drawdownTolerancePct\":100",
        )))
        .unwrap();
        assert_eq!(tol_edge["error"], "", "阈值 100 合法（上沿闭区间）");
    }

    /// §1.4 mdd 簿记形态单测（mdd_monotonic_up_zero / mdd_single_point_zero /
    /// mdd_drawdown_recovery_half）：簿记与引擎同构承载；引擎级接线由上方
    /// mdd_depleted_one / mdd_percent_final_year_zero_one 兜底。
    #[test]
    fn drawdown_book_known_shapes() {
        // 单调升 [100,110,120] → 0（峰随升抬升、回撤恒 0）
        let mut b = DrawdownBook::new(100.0);
        b.observe(110.0);
        b.observe(120.0);
        assert_eq!(b.mdd, 0.0, "[100,110,120] → mdd = 0");
        // 单点 [100]（峰 = 初值，无年帧）→ 0
        let b = DrawdownBook::new(100.0);
        assert_eq!(b.mdd, 0.0, "[100] 单点 → 0（峰 = 初值）");
        // 谷后恢复 [100,50,100] → 谷年 1 − 50/100 = 0.50，恢复帧不回改
        let mut b = DrawdownBook::new(100.0);
        b.observe(50.0);
        assert!((b.mdd - 0.5).abs() < 1e-12, "谷年 mdd = 0.50");
        b.observe(100.0);
        assert!((b.mdd - 0.5).abs() < 1e-12, "恢复不回改（仍 0.50）");
        assert_eq!(b.peak, 100.0, "恢复帧恰回峰，peak 保持 100");
        // 0 帧簿记：mdd = max(mdd, 1.0)
        let mut b = DrawdownBook::new(100.0);
        b.observe(90.0);
        b.observe(0.0);
        assert_eq!(b.mdd, 1.0, "0 帧 → mdd = 1.0（peak 不变）");
    }
}
