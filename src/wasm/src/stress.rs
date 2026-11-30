//! run_stress_scenario —— 确定性压力情景（P12 §1.3；docs/p12-spec.md §1.3，
//! 研究档案 docs/research-p12-portfolio.md §2.3-3）。
//!
//! 契约见 src/wasm/bridge.ts StressScenarioInput/Output 段。口径（C-4 收窄：
//! 纯收益口径，不含支取与通胀上行——压力卡回答「该情景下资产路径形态」，含支取
//! 路径语义归 MC 轨；两轨混算会重复计通胀上行且无法手算对表）：
//! - 递推：第 1 年组合冲击 r₀ = Σ wᵢ·shockᵢ（wᵢ = 权重百分点 ÷ 100），
//!   年末资产 A₁ = A₀×(1+r₀)，其后 Aₜ = Aₜ₋₁×(1+rₜ)（恢复期逐年收益）。
//! - MDD 与 MC 族 running-peak 同口径（§1.2）：peak 初值 = current_assets；
//!   Aₜ > 0 → peak = max(peak, Aₜ)、mdd = max(mdd, 1 − Aₜ/peak)；Aₜ = 0 帧 →
//!   mdd = max(mdd, 1.0)；A₀ = 0 → 全程 0 帧 → mdd = 1.0。
//! - recovery_years = 首个 Aₜ ≥ A₀ 的 t − 1（t 自冲击年 = 1 起计；恢复期年数
//!   **不含冲击年**——评审差一修正；冲击年末已 ≥ A₀ → 0）；恢复年表耗尽或
//!   年化率模式达 max_recovery_years 上限仍未收复 → **−1 哨兵**（如实承载
//!   「恢复未完成」，禁止硬编恢复年数——research-p12 §2.3-4）。
//! - 恢复期输入二选一：recovery_returns_pct（逐年收益年表）或
//!   recovery_annual_rate_pct + max_recovery_years（年化率 + 上限年数）；
//!   两者同时在位或均缺省 → error。
//! - 确定性纯函数、零随机流（reverse.rs 闭式解 / sequence.rs 确定性框架先例同构）；
//!   Decimal 入参精确解析后 f64 统计域递推（蒙特卡洛族精度惯例），输出两位小数。
//! - 校验序固定（任一失败 → error + 全 0 安全形状 / recovery_years = −1）：
//!   ① 权重逐域（0–100 非负整数，Σ 恰 100——portfolio.rs 同整数域）；
//!   ② 冲击年收益逐域（|v| ≤ 1000，有符号——亏损年为负）；
//!   ③ 恢复期收益逐域（|v| ≤ 1000 且 > −100，bootstrap.rs 序列元素同式）；
//!   ④ max_recovery_years ∈ [1, 200] 整数（年化率模式）；
//!   ⑤ current_assets ≥ 0（非负金额，money_cap 同款上限）。

use rust_decimal::{prelude::*, Decimal};
use serde::{Deserialize, Serialize};

use crate::common::*;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StressScenarioInput {
    /// 四类权重（百分点，各 ∈ [0,100] 非负整数，Σ 恰 100）：[股, 债, 金, 通胀挂钩]
    #[serde(deserialize_with = "de_arr4")]
    weights_pct: [Decimal; 4],
    /// 按资产类的冲击年收益（百分点，有符号；数据层压力锚点表）
    #[serde(deserialize_with = "de_arr4")]
    shock_returns_pct: [Decimal; 4],
    /// 恢复期逐年收益年表（百分点）——与年化率模式二选一
    recovery_returns_pct: Option<Vec<Decimal>>,
    /// 恢复期年化收益率（百分点）——须与 max_recovery_years 成对提供
    #[serde(default, with = "rust_decimal::serde::arbitrary_precision_option")]
    recovery_annual_rate_pct: Option<Decimal>,
    /// 年化率模式恢复上限年数（[1, 200] 整数）
    #[serde(default, with = "rust_decimal::serde::arbitrary_precision_option")]
    max_recovery_years: Option<Decimal>,
    /// 情景前资产（元，≥ 0）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    current_assets: Decimal,
}

/// 定长 Decimal 数组字段的精确解析（serde_json arbitrary_precision 全局特性下数字
/// token 以字面量字符串抵达 visit_str——rust_decimal visitor 按字面量精确解析，
/// 不经 f64 中转）；元素个数不符即字段级错误（精确 4 元素）。
fn de_arr4<'de, D: serde::Deserializer<'de>>(d: D) -> Result<[Decimal; 4], D::Error> {
    let v = Vec::<Decimal>::deserialize(d)?;
    v.try_into()
        .map_err(|bad: Vec<Decimal>| serde::de::Error::invalid_length(bad.len(), &"4 元素数组"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StressScenarioOutput {
    /// 组合冲击年收益（百分点，两位小数）= Σ wᵢ·shockᵢ
    shock_year_return_pct: f64,
    /// 逐年年末资产（元，两位小数；首元素 = 冲击年年末，其后为恢复期）
    path_year_end: Vec<f64>,
    /// 路径最大回撤（0–1，两位小数；running-peak 口径）
    max_drawdown: f64,
    /// 恢复期年数（不含冲击年；冲击年末已收复 → 0；未收复 → −1 哨兵）
    recovery_years: i64,
    /// "" 表示成功（bridge.ts 全局错误约定）
    error: String,
}

pub fn handle(input: &str) -> String {
    match compute(input) {
        Ok(out) => serde_json::to_string(&out).unwrap_or_else(|_| error_output("输出序列化失败")),
        Err(e) => error_output(&e),
    }
}

/// 错误/异常时的安全输出形状（全 0 + recovery_years = −1 哨兵 + 空路径）。
pub fn error_output(msg: &str) -> String {
    serde_json::to_string(&StressScenarioOutput {
        shock_year_return_pct: 0.0,
        path_year_end: Vec::new(),
        max_drawdown: 0.0,
        recovery_years: -1,
        error: msg.to_string(),
    })
    .unwrap_or_else(|_| {
        "{\"shockYearReturnPct\":0,\"pathYearEnd\":[],\"maxDrawdown\":0,\"recoveryYears\":-1,\"error\":\"内部错误\"}"
            .to_string()
    })
}

/// 逐路径回撤簿记（running-peak；与 montecarlo.rs DrawdownBook 同构——模块内私有、
/// 刻意不跨模块共享，与 accumulation.rs 常量先例同纪律）。
struct DrawdownBook {
    peak: f64,
    mdd: f64,
}

impl DrawdownBook {
    fn new(assets0: f64) -> Self {
        Self { peak: assets0, mdd: 0.0 }
    }
    /// 年末帧簿记：assets > 0 → 峰值抬升与回撤计算；assets = 0 帧（含耗尽与
    /// percent 终点年归零两态）→ mdd = max(mdd, 1.0)（peak 不变）。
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

fn compute(input: &str) -> Result<StressScenarioOutput, String> {
    let inp: StressScenarioInput =
        serde_json::from_str(input).map_err(|e| format!("输入解析失败：{e}"))?;

    // ① 权重逐域（0–100 非负整数）+ Σ 恰 100（portfolio.rs 同整数域）
    for (i, w) in inp.weights_pct.iter().enumerate() {
        ensure(
            *w >= Decimal::ZERO && *w <= Decimal::from(100) && *w % Decimal::ONE == Decimal::ZERO,
            &format!("权重[{i}] 须为 0–100 的非负整数百分点"),
        )?;
    }
    let w_sum = inp.weights_pct.iter().copied().sum::<Decimal>();
    ensure(
        w_sum == Decimal::from(100),
        &format!("四类权重合计须恰为 100（当前 {w_sum}）"),
    )?;
    // ② 冲击年收益逐域（|v| ≤ 1000，有符号）
    for (i, s) in inp.shock_returns_pct.iter().enumerate() {
        check_pct_signed("冲击年收益", *s).map_err(|e| format!("冲击收益[{i}]：{e}"))?;
    }
    // ③ 恢复期输入二选一 + 逐域
    let recovery: Vec<Decimal> = match (&inp.recovery_returns_pct, inp.recovery_annual_rate_pct, inp.max_recovery_years) {
        (Some(table), None, None) => {
            for (k, v) in table.iter().enumerate() {
                check_pct_signed("恢复期收益", *v).map_err(|e| format!("恢复收益[{k}]：{e}"))?;
                ensure(
                    *v > Decimal::from(-100),
                    "恢复期收益须大于 -100（百分点，回报率不得低于 -100%）",
                )?;
            }
            table.clone()
        }
        (None, Some(rate), Some(max_years)) => {
            check_pct_signed("恢复期年化收益率", rate)?;
            let years = to_u32_int("恢复上限年数", max_years, 1, 200)?;
            vec![rate; years as usize]
        }
        (Some(_), _, _) | (_, Some(_), None) | (_, None, Some(_)) => {
            return Err("恢复期输入须二选一：逐年收益年表，或年化率 + 上限年数成对提供".to_string());
        }
        (None, None, None) => {
            return Err("恢复期输入缺省：须提供逐年收益年表，或年化率 + 上限年数".to_string());
        }
    };
    // ⑤ 情景前资产 ≥ 0（非负金额）
    check_nonneg_money("情景前资产", inp.current_assets)?;

    // f64 统计域递推（蒙特卡洛族惯例；Decimal 精确解析后转换）
    let assets0 = inp.current_assets.to_f64().unwrap_or(0.0);
    let r_shock = inp
        .shock_returns_pct
        .iter()
        .zip(inp.weights_pct.iter())
        .map(|(s, w)| s.to_f64().unwrap_or(0.0) * w.to_f64().unwrap_or(0.0) / 100.0)
        .sum::<f64>();

    // 冲击年：A₁ = A₀ × (1 + r₀)（r₀ 百分点 → 小数）
    let mut book = DrawdownBook::new(assets0);
    let mut path: Vec<f64> = Vec::with_capacity(1 + recovery.len());
    let mut recovery_years: i64 = -1;
    let mut assets = assets0 * (1.0 + r_shock / 100.0);
    book.observe(assets);
    path.push(round2_f64(assets));
    // 冲击年末已 ≥ A₀（含 A₀ = 0 的 0 帧恒等态）→ recovery_years = 0（不含冲击年）
    if assets >= assets0 {
        recovery_years = 0;
    }
    if recovery_years < 0 {
        for (t, r) in recovery.iter().enumerate() {
            // 恢复期收益同为百分点 → 小数
            assets *= 1.0 + r.to_f64().unwrap_or(0.0) / 100.0;
            book.observe(assets);
            path.push(round2_f64(assets));
            if assets >= assets0 {
                // 恢复表 0 基索引 t 对应年号 T = t + 2（年 1 = 冲击年）；
                // recovery_years = T − 1 = t + 1（恢复期年数，不含冲击年）
                recovery_years = (t + 1) as i64;
                break;
            }
        }
    }

    Ok(StressScenarioOutput {
        shock_year_return_pct: round2_f64(r_shock),
        path_year_end: path,
        max_drawdown: round2_f64(book.mdd),
        recovery_years,
        error: String::new(),
    })
}

// ---------------------------------------------------------------------------
// 单测对表（docs/p12-spec.md §1.4；每条期望附独立推导式，禁魔法期望数）
// ---------------------------------------------------------------------------
#[cfg(test)]
mod tests {
    use super::*;

    /// 断言助手：数值字段统一 as_f64 比较（serde_json arbitrary_precision 全局特性下
    /// Value 数字按字面量字符串相等，取 f64 位型最稳）。
    fn f(obj: &serde_json::Value, key: &str) -> f64 {
        obj[key].as_f64().unwrap_or_else(|| panic!("缺少数值字段 {key}：{obj}"))
    }

    /// §1.4 stress_shock_worked_example：CN 2008 锚（源 = csi300tr[2008] = −65.31 全收益、
    /// cba00101[2008] = +10.45 财富口径，indexSeries.ts 逐值；数据层 §3.4 逐锚登记）。
    /// 推导：w=60/40 → r₀ = 0.6×(−65.31) + 0.4×10.45 = −39.186 + 4.18 = −35.006 → −35.01；
    /// A₀ = 1,000,000 → A₁ = 1,000,000×(1−0.35006) = 649,940.00；
    /// MDD = 1 − 649,940/1,000,000 = 0.35006 → 0.35（峰 = 初值 1,000,000）；
    /// 恢复输入 5.0% 年化 × 5 年上限（工程参数，§3.4）：1.05^k 增长最深点即第 1 恢复年
    /// （0.35 为峰值回撤），5 年内未收复 → −1 哨兵。
    #[test]
    fn stress_shock_worked_example() {
        let out = serde_json::from_str::<serde_json::Value>(&handle(
            "{\"weightsPct\":[60,40,0,0],\"shockReturnsPct\":[-65.31,10.45,0,0],\
              \"recoveryAnnualRatePct\":5.0,\"maxRecoveryYears\":5,\"currentAssets\":1000000}",
        ))
        .unwrap();
        assert_eq!(out["error"], "", "合法情景应无错误");
        assert_eq!(f(&out, "shockYearReturnPct"), -35.01, "r₀ = 0.6×(−65.31)+0.4×10.45 = −35.006 → −35.01");
        assert_eq!(out["pathYearEnd"][0].as_f64().unwrap(), 649940.0, "A₁ = 1,000,000×(1−0.35006) = 649,940.00");
        assert_eq!(f(&out, "maxDrawdown"), 0.35, "MDD = 1 − 649,940/1,000,000 = 0.35006 → 0.35");
        assert_eq!(out["recoveryYears"], -1, "5 年上限内 649,940×1.05^5 = 829,506.44 < 1,000,000 → −1 哨兵");
    }

    /// §1.4 stress_recovery_years：恢复年化 +5%：A₁ = 649,940.00 起 1.05^k ≥ 1,000,000
    /// → k = 9（1.05^8 = 1.4774554 × 649,940 = 960,257.39 < 1e6；1.05^9 = 1.5513282 ×
    /// 649,940 = 1,008,270.26 ≥ 1e6）→ recovery_years = 9（t = 10，t − 1 = 9；
    /// **不含冲击年**——评审差一修正口径）；上限 5 年 → −1 哨兵（未恢复态）。
    #[test]
    fn stress_recovery_years() {
        let out = serde_json::from_str::<serde_json::Value>(&handle(
            "{\"weightsPct\":[60,40,0,0],\"shockReturnsPct\":[-65.31,10.45,0,0],\
              \"recoveryAnnualRatePct\":5.0,\"maxRecoveryYears\":12,\"currentAssets\":1000000}",
        ))
        .unwrap();
        assert_eq!(out["recoveryYears"], 9, "1.05^9 × 649,940 = 1,008,270.26 ≥ 1e6 → k=9（t=10，t−1=9）");
        let path: Vec<f64> = out["pathYearEnd"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_f64().unwrap())
            .collect();
        assert_eq!(path.len(), 10, "冲击年 + 9 个恢复年（收复即止）= 10 帧");
        assert_eq!(path[9], 1008270.26, "末帧 = 649,940 × 1.05^9 = 1,008,270.26");
        assert_eq!(f(&out, "maxDrawdown"), 0.35, "MDD 全程最深 = 冲击年 0.35（恢复期单调回升不回改）");
    }

    /// §1.4 stress_year_table_mode：恢复年表 [−10, +20, +8]（w=60/40、2008 CN 锚冲击）。
    /// 推导：A₁ = 649,940.00 → A₂ = ×0.9 = 584,946.00 → A₃ = ×1.2 = 701,935.20 →
    /// A₄ = ×1.08 = 758,090.02（649,940×0.9 = 584,946；×1.2 = 701,935.2；×1.08 =
    /// 758,090.016 → 两位小数 758,090.02）；全程 < A₀ → −1 哨兵；
    /// MDD 最深 = 1 − 584,946/1,000,000 = 0.415054 → 0.42。
    #[test]
    fn stress_year_table_mode() {
        let out = serde_json::from_str::<serde_json::Value>(&handle(
            "{\"weightsPct\":[60,40,0,0],\"shockReturnsPct\":[-65.31,10.45,0,0],\
              \"recoveryReturnsPct\":[-10,20,8],\"currentAssets\":1000000}",
        ))
        .unwrap();
        assert_eq!(out["error"], "");
        assert_eq!(out["recoveryYears"], -1, "三年恢复表全程未收复 → −1 哨兵");
        let path: Vec<f64> = out["pathYearEnd"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_f64().unwrap())
            .collect();
        assert_eq!(
            path,
            vec![649940.0, 584946.0, 701935.2, 758090.02],
            "逐年闭合：649,940 → ×0.9 = 584,946 → ×1.2 = 701,935.20 → ×1.08 = 758,090.02"
        );
        assert_eq!(f(&out, "maxDrawdown"), 0.42, "MDD = 1 − 584,946/1e6 = 0.415054 → 0.42（恢复不回改）");
    }

    /// 冲击年末已收复 → recovery_years = 0（不含冲击年——评审差一修正口径承载）。
    /// 推导：正冲击 +10% → A₁ = 1,100,000 ≥ A₀ = 1,000,000 → 0。
    #[test]
    fn stress_recovered_in_shock_year_zero() {
        let out = serde_json::from_str::<serde_json::Value>(&handle(
            "{\"weightsPct\":[100,0,0,0],\"shockReturnsPct\":[10,0,0,0],\
              \"recoveryReturnsPct\":[5],\"currentAssets\":1000000}",
        ))
        .unwrap();
        assert_eq!(out["recoveryYears"], 0, "A₁ = 1,100,000 ≥ A₀ → 0（不含冲击年）");
        assert_eq!(f(&out, "maxDrawdown"), 0.0, "全程高于初值 → MDD = 0");
    }

    /// §1.4 mdd 单点/耗尽簿记（engine 级）：A₀ = 0 → 全程 0 帧 → mdd = 1.0；
    /// 恢复二选一缺省 → err；两者同时在位 → err。
    #[test]
    fn stress_edges() {
        let zero_assets = serde_json::from_str::<serde_json::Value>(&handle(
            "{\"weightsPct\":[100,0,0,0],\"shockReturnsPct\":[-10,0,0,0],\
              \"recoveryReturnsPct\":[5],\"currentAssets\":0}",
        ))
        .unwrap();
        assert_eq!(f(&zero_assets, "maxDrawdown"), 1.0, "A₀ = 0 → 0 帧 → MDD = 1.0（§1.2 口径）");
        assert_eq!(zero_assets["recoveryYears"], 0, "A₁ = 0 ≥ A₀ = 0 → 0（恒等态收复）");
        let neither = handle(
            "{\"weightsPct\":[100,0,0,0],\"shockReturnsPct\":[0,0,0,0],\"currentAssets\":1000000}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&neither).unwrap();
        assert!(out["error"].as_str().unwrap().contains("缺省"), "恢复输入均缺省应报错");
        let both = handle(
            "{\"weightsPct\":[100,0,0,0],\"shockReturnsPct\":[0,0,0,0],\
              \"recoveryReturnsPct\":[5],\"recoveryAnnualRatePct\":5.0,\"maxRecoveryYears\":3,\
              \"currentAssets\":1000000}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&both).unwrap();
        assert!(out["error"].as_str().unwrap().contains("二选一"), "恢复输入重复应报错");
        let rate_only = handle(
            "{\"weightsPct\":[100,0,0,0],\"shockReturnsPct\":[0,0,0,0],\
              \"recoveryAnnualRatePct\":5.0,\"currentAssets\":1000000}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&rate_only).unwrap();
        assert_ne!(out["error"], "", "年化率缺上限年数应报错（成对提供）");
        // 权重非整数
        let frac = handle(
            "{\"weightsPct\":[60.5,39.5,0,0],\"shockReturnsPct\":[0,0,0,0],\
              \"recoveryReturnsPct\":[5],\"currentAssets\":1000000}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&frac).unwrap();
        assert_ne!(out["error"], "", "非整数权重应报错（portfolio 同整数域）");
    }

    /// DrawdownBook 簿记单测（§1.4 mdd_monotonic_up_zero / mdd_single_point_zero /
    /// mdd_drawdown_recovery_half——簿记与引擎同构承载，接线由上方 engine 级测试兜底）。
    #[test]
    fn drawdown_book_known_shapes() {
        // 单调升 [100,110,120] → mdd = 0（峰随升抬升，回撤恒 0）
        let mut b = DrawdownBook::new(100.0);
        b.observe(110.0);
        b.observe(120.0);
        assert_eq!(b.mdd, 0.0, "[100,110,120] → 0（单调升）");
        // 单点 [100]（峰 = 初值，无帧）→ 0
        let b = DrawdownBook::new(100.0);
        assert_eq!(b.mdd, 0.0, "[100] 单点 → 0（峰 = 初值）");
        // 谷后恢复 [100,50,100] → 谷年 1 − 50/100 = 0.50，恢复不回改
        let mut b = DrawdownBook::new(100.0);
        b.observe(50.0);
        assert!((b.mdd - 0.5).abs() < 1e-12, "谷年 mdd = 0.50");
        b.observe(100.0);
        assert!((b.mdd - 0.5).abs() < 1e-12, "恢复帧 mdd 不回改（仍 0.50）");
        assert_eq!(b.peak, 100.0, "恢复帧恰回峰，peak 保持 100");
    }
}
