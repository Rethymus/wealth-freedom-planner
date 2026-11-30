//! aggregate_portfolio —— 多资产组合层聚合（P12 §1.1；路线裁决案 A「组合层预聚合」，
//! docs/p12-spec.md §1.1；研究档案 docs/research-p12-portfolio.md §2）。
//!
//! 契约见 src/wasm/bridge.ts PortfolioInput/PortfolioOutput 段。口径：
//! - 解析聚合（正态模式）：μ_p = Σ wᵢμᵢ、σ_p = √(ΣᵢΣⱼ wᵢwⱼρᵢⱼσᵢσⱼ)（ρᵢᵢ=1；
//!   六格 corr_pct 即对称矩阵上三角，构造上无不对称态）。联合正态向量的线性组合
//!   仍为正态（Markowitz 1952 均值-方差框架基座），逐资产 Cholesky 多流后聚合与
//!   本函数在组合层分布完全一致（案 B 无信息增益，research-p12 §2.2）。
//! - 自助模式：联合年度序列聚合 r_p,t = Σ wᵢrᵢ,t 逐年聚合（series[0]/[1] 按索引
//!   对齐）；金/挂钩无库内序列 → series 存在但对应权重 > 0 → error（UI 门控之外
//!   的引擎侧双层防御，§1.1）。
//! - 精度纪律：Decimal 入参按字面量精确解析（arbitrary_precision）后转 f64 统计域
//!   计算（蒙特卡洛族惯例，montecarlo.rs 注释同款），输出 round2（两位小数，
//!   MidpointAwayFromZero 惯例经 round2_f64 承载）。
//! - 校验序固定（任一失败 → error + 全 0 安全形状，lib.rs 错误约定）：
//!   ① 权重逐域（0–100 非负整数百分点，非整数即 err——share v8 逐域校验同整数域，
//!      Σ=100 在整型域内严格相等精确可判定）；② Σ 权重恰 100；③ ρ 六格域
//!      [−100, 100]（百分点承载小数 ×100？否——corr_pct 以百分点承载相关系数的
//!      百分比刻度：域 [−100,100] 对应 ρ∈[−1,1]，如 −42 ↔ −0.42）；
//!   ④ μ 域（|v| ≤ 1000）与 σ 域（> 0 且 ≤ 1000）；⑤ series 元素域
//!   （bootstrap.rs 同式：|v| ≤ 1000 且 > −100）。
//! - 确定性纯函数、零随机流；错误约定：输出 JSON `error` 非空时其余字段取安全值
//!   （0 / None 空序列）。

use rust_decimal::{prelude::*, Decimal};
use serde::{Deserialize, Serialize};

use crate::common::*;

/// 资产类别数（股 / 债 / 金 / 通胀挂钩）
const N_ASSETS: usize = 4;
/// 上三角相关格数（对称矩阵去对角：4×4 − 4 对角 = 6）
const N_CORR: usize = 6;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PortfolioInput {
    /// 四类权重（百分点，各 ∈ [0,100] 非负整数，Σ 恰 100）：[股, 债, 金, 通胀挂钩]
    #[serde(deserialize_with = "de_arr4")]
    weights_pct: [Decimal; N_ASSETS],
    /// 上三角相关（百分点刻度承载 ρ×100，各 ∈ [−100,100]）：
    /// [股债, 股金, 股挂, 债金, 债挂, 金挂]
    #[serde(deserialize_with = "de_arr6")]
    corr_pct: [Decimal; N_CORR],
    /// 各类期望收益（百分点，|v| ≤ 1000）
    #[serde(deserialize_with = "de_arr4")]
    mu_pct: [Decimal; N_ASSETS],
    /// 各类波动（百分点，须 > 0 且 ≤ 1000）
    #[serde(deserialize_with = "de_arr4")]
    sigma_pct: [Decimal; N_ASSETS],
    /// 自助模式：[股年度序列, 债年度序列]（库内对齐窗口；金/挂钩无库内序列）
    series: Option<[Vec<Decimal>; 2]>,
}

/// 定长 Decimal 数组字段的精确解析（serde_json arbitrary_precision 全局特性下数字
/// token 以字面量字符串抵达 visit_str——rust_decimal visitor 按字面量精确解析，
/// 不经 f64 中转）；元素个数不符即字段级错误。
fn de_arr4<'de, D: serde::Deserializer<'de>>(d: D) -> Result<[Decimal; 4], D::Error> {
    let v = Vec::<Decimal>::deserialize(d)?;
    v.try_into()
        .map_err(|bad: Vec<Decimal>| serde::de::Error::invalid_length(bad.len(), &"4 元素数组"))
}

fn de_arr6<'de, D: serde::Deserializer<'de>>(d: D) -> Result<[Decimal; 6], D::Error> {
    let v = Vec::<Decimal>::deserialize(d)?;
    v.try_into()
        .map_err(|bad: Vec<Decimal>| serde::de::Error::invalid_length(bad.len(), &"6 元素数组"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortfolioOutput {
    /// 组合期望（百分点，两位小数）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    mu_p_pct: Decimal,
    /// 组合波动（百分点，两位小数）
    #[serde(with = "rust_decimal::serde::arbitrary_precision")]
    sigma_p_pct: Decimal,
    /// 自助模式聚合年度序列（百分点，两位小数；仅 series 入参在位且校验通过时输出）
    #[serde(serialize_with = "ser_series")]
    series_pct: Option<Vec<Decimal>>,
    /// "" 表示成功（bridge.ts 全局错误约定）
    error: String,
}

/// Option<Vec<Decimal>> 的字面量序列化（serde_json arbitrary_precision 全局特性下
/// Number::from_str 按字面量精确进 JSON，不经 f64 中转——与 rust_decimal
/// arbitrary_precision::serialize 同式，逐元素展开）。
fn ser_series<S: serde::Serializer>(v: &Option<Vec<Decimal>>, s: S) -> Result<S::Ok, S::Error> {
    match v {
        None => s.serialize_none(),
        Some(list) => {
            let nums: Vec<serde_json::Number> = list
                .iter()
                .map(|d| {
                    serde_json::Number::from_str(&d.to_string())
                        .map_err(serde::ser::Error::custom)
                })
                .collect::<Result<_, _>>()?;
            s.serialize_some(&nums)
        }
    }
}

pub fn handle(input: &str) -> String {
    match compute(input) {
        Ok(out) => serde_json::to_string(&out).unwrap_or_else(|_| error_output("输出序列化失败")),
        Err(e) => error_output(&e),
    }
}

/// 错误/异常时的安全输出形状（全 0 + 无序列）。
pub fn error_output(msg: &str) -> String {
    serde_json::to_string(&PortfolioOutput {
        mu_p_pct: Decimal::ZERO,
        sigma_p_pct: Decimal::ZERO,
        series_pct: None,
        error: msg.to_string(),
    })
    .unwrap_or_else(|_| {
        "{\"muPPct\":0,\"sigmaPPct\":0,\"seriesPct\":null,\"error\":\"内部错误\"}".to_string()
    })
}

/// 权重逐域校验：0–100 非负整数百分点（非整数即 err——share v8 同整数域）。
fn check_weight(name: &str, v: Decimal) -> Result<(), String> {
    ensure(
        v >= Decimal::ZERO && v <= Decimal::from(100),
        &format!("{name} 须为 0–100 的非负整数百分点"),
    )?;
    ensure(
        v % Decimal::ONE == Decimal::ZERO,
        &format!("{name} 须为非负整数百分点（{v} 非整数）"),
    )
}

/// 上三角索引表：(i, j) 六格顺序 = [股债, 股金, 股挂, 债金, 债挂, 金挂]
const CORR_PAIRS: [(usize, usize); N_CORR] = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 3)];

fn compute(input: &str) -> Result<PortfolioOutput, String> {
    let inp: PortfolioInput =
        serde_json::from_str(input).map_err(|e| format!("输入解析失败：{e}"))?;

    // ① 权重逐域（0–100 非负整数）
    for (i, w) in inp.weights_pct.iter().enumerate() {
        check_weight("组合权重", *w).map_err(|e| format!("权重[{i}]：{e}"))?;
    }
    // ② Σ 恰 100（整型域内整数加法精确可判定）
    let w_sum = inp.weights_pct.iter().copied().sum::<Decimal>();
    ensure(
        w_sum == Decimal::from(100),
        &format!("四类权重合计须恰为 100（当前 {w_sum}）"),
    )?;
    // ③ ρ 六格域 [−100, 100]（百分点刻度 ↔ ρ ∈ [−1, 1]）
    for (k, r) in inp.corr_pct.iter().enumerate() {
        ensure(
            *r >= Decimal::from(-100) && *r <= Decimal::from(100),
            &format!("相关性格[{k}] 须在 [-100, 100]（百分点刻度，对应 ρ ∈ [-1, 1]）"),
        )?;
    }
    // ④ μ 域 |v| ≤ 1000；σ 域 > 0 且 ≤ 1000
    for (i, m) in inp.mu_pct.iter().enumerate() {
        check_pct_signed("资产类期望", *m).map_err(|e| format!("期望[{i}]：{e}"))?;
    }
    for (i, s) in inp.sigma_pct.iter().enumerate() {
        ensure(
            *s > Decimal::ZERO && *s <= pct_cap(),
            &format!("波动[{i}] 须大于 0 且不超过 1000（百分点）"),
        )?;
    }
    // ⑤ series 元素域（bootstrap.rs:165-171 同式）+ 对齐 + 金/挂钩双层防御
    let series = match &inp.series {
        None => None,
        Some(pair) => {
            let eq = &pair[0];
            let bq = &pair[1];
            ensure(
                !eq.is_empty() && !bq.is_empty(),
                "自助序列须为至少 1 个元素的数值数组",
            )?;
            for v in eq.iter().chain(bq.iter()) {
                check_pct_signed("自助序列元素", *v)?;
                ensure(
                    *v > Decimal::from(-100),
                    "自助序列元素须大于 -100（百分点，回报率不得低于 -100%）",
                )?;
            }
            ensure(
                eq.len() == bq.len(),
                "序列窗口须对齐（股与债年度序列长度不等）",
            )?;
            // 金/挂钩无库内序列：对应权重 > 0 → error（引擎侧双层防御）
            ensure(
                inp.weights_pct[2] == Decimal::ZERO && inp.weights_pct[3] == Decimal::ZERO,
                "自助序列聚合要求黄金与通胀挂钩权重为 0（无库内序列）",
            )?;
            // Decimal 域逐年聚合：r_p,t = Σ wᵢrᵢ,t（整型权重 × 两位小数序列元素，
            // Decimal 除以 100 精确；再 round2 输出两位小数）
            let agg: Vec<Decimal> = eq
                .iter()
                .zip(bq.iter())
                .map(|(a, b)| {
                    let mut acc = Decimal::ZERO;
                    for (i, v) in [a, b].iter().enumerate() {
                        acc += *v * inp.weights_pct[i] / Decimal::from(100);
                    }
                    round2(acc)
                })
                .collect();
            Some(agg)
        }
    };

    // f64 统计域聚合（蒙特卡洛族惯例：Decimal 精确解析后转 f64）
    let w: [f64; N_ASSETS] = [
        inp.weights_pct[0].to_f64().unwrap_or(0.0) / 100.0,
        inp.weights_pct[1].to_f64().unwrap_or(0.0) / 100.0,
        inp.weights_pct[2].to_f64().unwrap_or(0.0) / 100.0,
        inp.weights_pct[3].to_f64().unwrap_or(0.0) / 100.0,
    ];
    let mu: [f64; N_ASSETS] = [
        inp.mu_pct[0].to_f64().unwrap_or(0.0),
        inp.mu_pct[1].to_f64().unwrap_or(0.0),
        inp.mu_pct[2].to_f64().unwrap_or(0.0),
        inp.mu_pct[3].to_f64().unwrap_or(0.0),
    ];
    let sg: [f64; N_ASSETS] = [
        inp.sigma_pct[0].to_f64().unwrap_or(0.0),
        inp.sigma_pct[1].to_f64().unwrap_or(0.0),
        inp.sigma_pct[2].to_f64().unwrap_or(0.0),
        inp.sigma_pct[3].to_f64().unwrap_or(0.0),
    ];
    let rho = |i: usize, j: usize| -> f64 {
        if i == j {
            return 1.0; // 对角恒 1（构造上不可编）
        }
        for (k, (a, b)) in CORR_PAIRS.iter().enumerate() {
            if (*a == i && *b == j) || (*a == j && *b == i) {
                return inp.corr_pct[k].to_f64().unwrap_or(0.0) / 100.0;
            }
        }
        0.0
    };
    // μ_p = Σ wᵢμᵢ；σ_p = √(ΣᵢΣⱼ wᵢwⱼρᵢⱼσᵢσⱼ)
    let mu_p = (0..N_ASSETS).map(|i| w[i] * mu[i]).sum::<f64>();
    let mut var_p = 0.0_f64;
    for i in 0..N_ASSETS {
        for j in 0..N_ASSETS {
            var_p += w[i] * w[j] * rho(i, j) * sg[i] * sg[j];
        }
    }
    // 负方差浮点噪声防御（构造上 var ≥ 0；数值下溢时钳 0）
    let sigma_p = var_p.max(0.0).sqrt();

    Ok(PortfolioOutput {
        mu_p_pct: dec2(mu_p),
        sigma_p_pct: dec2(sigma_p),
        series_pct: series,
        error: String::new(),
    })
}

/// f64 统计输出 → Decimal 两位小数（round2_f64 后以「{:.2}」规范字面量精确承接——
/// 避开 from_f64_retain 的二进制尾数拖尾；超 Decimal 域的病态值回落安全 0）。
fn dec2(v: f64) -> Decimal {
    let r = round2_f64(v);
    if !r.is_finite() {
        return Decimal::ZERO;
    }
    Decimal::from_str(&format!("{r:.2}"))
        .unwrap_or_else(|_| Decimal::from_f64_retain(r).unwrap_or(Decimal::ZERO))
}

// ---------------------------------------------------------------------------
// 单测对表（docs/p12-spec.md §1.4；每条期望附独立推导式，禁魔法期望数）
// ---------------------------------------------------------------------------
#[cfg(test)]
mod tests {
    use super::*;

    fn input_json(weights: [i64; 4], corr: [i64; 6], mu: [i64; 4], sigma: [i64; 4]) -> String {
        format!(
            "{{\"weightsPct\":{:?},\"corrPct\":{:?},\"muPct\":{:?},\"sigmaPct\":{:?}}}",
            weights, corr, mu, sigma
        )
    }

    /// 断言助手：serde_json arbitrary_precision 全局特性下 Value 数字按字面量字符串
    /// 相等（"649940.00" ≠ "649940.0"）——统一取 as_f64 后按 f64 位型比较（同字面量
    /// 解析到同一最近 double）。
    fn f(obj: &serde_json::Value, key: &str) -> f64 {
        obj[key].as_f64().unwrap_or_else(|| panic!("缺少数值字段 {key}：{obj}"))
    }

    /// §1.4 portfolio_mu_sigma_worked_example
    /// 推导（C-2 勘误口径，登记两位小数输入独立复算）：
    /// μ_p = 0.6×19.56 + 0.4×4.21 = 11.736 + 1.684 = 13.42
    /// σ_p(ρ=−0.42) = √(0.36×53.26² + 0.16×3.39² + 2×0.6×0.4×(−0.42)×53.26×3.39)
    ///              = √(1021.185936 + 1.838736 − 36.39919008) = √986.62548192 ≈ 31.4107 → 31.41
    /// σ_p(ρ=0)    = √(1021.185936 + 1.838736) = √1023.024672 ≈ 31.9848 → 31.98
    /// σ_p(ρ=+0.3) = √(1021.185936 + 1.838736 + 25.9994016) = √1049.0240736 ≈ 32.3887 → 32.39
    #[test]
    fn portfolio_mu_sigma_worked_example() {
        // μ/σ 入参按百分点字面量精确解析（arbitrary_precision）；金/挂钩占位 σ=0.1 > 0 合法
        let p = |corr: &str| {
            handle(&format!(
                "{{\"weightsPct\":[60,40,0,0],\"corrPct\":[{corr},14,10,30,50,10],\
                 \"muPct\":[19.56,4.21,0,0],\"sigmaPct\":[53.26,3.39,0.1,0.1]}}"
            ))
        };
        let out = serde_json::from_str::<serde_json::Value>(&p("-42")).unwrap();
        assert_eq!(out["error"], "", "合法 worked example 应无错误");
        assert_eq!(f(&out, "muPPct"), 13.42, "μ_p = 0.6×19.56+0.4×4.21 = 13.42");
        assert_eq!(f(&out, "sigmaPPct"), 31.41, "σ_p(ρ=−0.42) = √986.62548 ≈ 31.41");
        let zero = serde_json::from_str::<serde_json::Value>(&p("0")).unwrap();
        assert_eq!(f(&zero, "sigmaPPct"), 31.98, "σ_p(ρ=0) = √1023.0247 ≈ 31.98");
        let pos = serde_json::from_str::<serde_json::Value>(&p("30")).unwrap();
        assert_eq!(f(&pos, "sigmaPPct"), 32.39, "σ_p(ρ=+0.3) = √1049.0241 ≈ 32.39");
    }

    /// §1.4 portfolio_rho_boundaries：σ₁=σ₂=1、w=50/50。
    /// ρ=+1 → σ_p = |0.5×1 + 0.5×1| = 1（完全同向线性）；
    /// ρ=0  → σ_p = √(0.25+0.25) = √0.5 = 0.70711（√2/2）→ round2 = 0.71；
    /// ρ=−1 → σ_p = |0.5×1 − 0.5×1| = 0（完全对冲下界；√(max(0)) = 0）。
    #[test]
    fn portfolio_rho_boundaries() {
        let p = |corr: i64| {
            handle(&format!(
                "{{\"weightsPct\":[50,50,0,0],\"corrPct\":[{corr},0,0,0,0,0],\
                 \"muPct\":[0,0,0,0],\"sigmaPct\":[1,1,0.1,0.1]}}"
            ))
        };
        let plus = serde_json::from_str::<serde_json::Value>(&p(100)).unwrap();
        assert_eq!(plus["error"], "");
        assert_eq!(f(&plus, "sigmaPPct"), 1.0, "ρ=+1 ⇒ σ_p = Σwσ = 1（线性）");
        let mid = serde_json::from_str::<serde_json::Value>(&p(0)).unwrap();
        assert_eq!(f(&mid, "sigmaPPct"), 0.71, "ρ=0 ⇒ σ_p = √0.5 = 0.70711 → round2 0.71");
        let minus = serde_json::from_str::<serde_json::Value>(&p(-100)).unwrap();
        assert_eq!(f(&minus, "sigmaPPct"), 0.0, "ρ=−1 ⇒ σ_p = |0.5−0.5| = 0（对冲下界）");
    }

    /// §1.4 portfolio_validation_errors：Σw=99.9 → err；w=−1 → err；ρ=100.5 → err；
    /// σ=0 → err；六格逐域（抽首末两格）；σ 越上界 → err。
    #[test]
    fn portfolio_validation_errors() {
        // Σ = 99 ≠ 100（整数域合法但和不为 100）
        let bad_sum = handle(&input_json([60, 39, 0, 0], [0, 0, 0, 0, 0, 0], [0; 4], [1, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&bad_sum).unwrap();
        assert!(out["error"].as_str().unwrap().contains("100"), "Σ=99 应报错");
        // Σ = 99.9 携带非整数权重（整数域判定先于求和）
        let frac = handle(
            "{\"weightsPct\":[60,39.9,0,0],\"corrPct\":[0,0,0,0,0,0],\
              \"muPct\":[0,0,0,0],\"sigmaPct\":[1,1,1,1]}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&frac).unwrap();
        assert_ne!(out["error"], "", "非整数权重应报错");
        // 负权重（−1 + 101 = 100，和成立但域越界）
        let neg = handle(&input_json([-1, 101, 0, 0], [0, 0, 0, 0, 0, 0], [0; 4], [1, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&neg).unwrap();
        assert_ne!(out["error"], "", "w=−1 应报错（域下界）");
        // 权重 101 越上界（101 + −1 = 100，和成立但域越界）
        let hi = handle(&input_json([101, -1, 0, 0], [0, 0, 0, 0, 0, 0], [0; 4], [1, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&hi).unwrap();
        assert_ne!(out["error"], "", "w=101 越上界应报错");
        // ρ 越界（格 0 = 股债 100.5）
        let rho_hi = handle(&input_json([50, 50, 0, 0], [101, 0, 0, 0, 0, 0], [0; 4], [1, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&rho_hi).unwrap();
        assert_ne!(out["error"], "", "ρ=100.5 越域应报错");
        // ρ 末格（金挂 −100.5）
        let rho_lo = handle(&input_json([50, 50, 0, 0], [0, 0, 0, 0, 0, -101], [0; 4], [1, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&rho_lo).unwrap();
        assert_ne!(out["error"], "", "ρ=−100.5 越域应报错");
        // σ = 0
        let sig0 = handle(&input_json([50, 50, 0, 0], [0, 0, 0, 0, 0, 0], [0; 4], [0, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&sig0).unwrap();
        assert_ne!(out["error"], "", "σ=0 应报错");
        // σ = 1001 越上界
        let sig_hi = handle(&input_json([50, 50, 0, 0], [0, 0, 0, 0, 0, 0], [0; 4], [1001, 1, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&sig_hi).unwrap();
        assert_ne!(out["error"], "", "σ=1001 应报错");
    }

    /// §1.4 joint_series_aggregation_known：股=[10,−5]、债=[2,1]、w=50/50
    /// → r_p = [0.5×10+0.5×2, 0.5×(−5)+0.5×1] = [6.0, −2.0]；窗口长度不等 → err。
    #[test]
    fn joint_series_aggregation_known() {
        let ok = handle(
            "{\"weightsPct\":[50,50,0,0],\"corrPct\":[0,0,0,0,0,0],\
              \"muPct\":[0,0,0,0],\"sigmaPct\":[1,1,0.1,0.1],\
              \"series\":[[10,-5],[2,1]]}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&ok).unwrap();
        assert_eq!(out["error"], "", "合法联合聚合应无错误");
        let series = out["seriesPct"].as_array().unwrap();
        assert_eq!(
            series.iter().map(|v| v.as_f64().unwrap()).collect::<Vec<f64>>(),
            vec![6.0, -2.0],
            "r_p,t = Σ wᵢrᵢ,t = [6.0, −2.0]"
        );
        let mis = handle(
            "{\"weightsPct\":[50,50,0,0],\"corrPct\":[0,0,0,0,0,0],\
              \"muPct\":[0,0,0,0],\"sigmaPct\":[1,1,0.1,0.1],\
              \"series\":[[10,-5],[2,1,3]]}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&mis).unwrap();
        assert_ne!(out["error"], "", "序列长度不等应报错");
        assert!(out["error"].as_str().unwrap().contains("对齐"), "错误语应含「对齐」");
        // 金权重 > 0 且 series 在位 → error（双层防御）
        let gold = handle(
            "{\"weightsPct\":[40,40,20,0],\"corrPct\":[0,0,0,0,0,0],\
              \"muPct\":[0,0,0,0],\"sigmaPct\":[1,1,1,1],\
              \"series\":[[10,-5],[2,1]]}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&gold).unwrap();
        assert_ne!(out["error"], "", "金权重 > 0 且自助序列在位应报错（双层防御）");
    }

    /// 空序列 → err（「自助序列须为至少 1 个元素」）；series 缺省 → 输出无 seriesPct 键
    /// （Option None 序列化 null——桥接层 TS 类型声明为可选）。
    #[test]
    fn portfolio_series_edges() {
        let empty = handle(
            "{\"weightsPct\":[50,50,0,0],\"corrPct\":[0,0,0,0,0,0],\
              \"muPct\":[0,0,0,0],\"sigmaPct\":[1,1,0.1,0.1],\
              \"series\":[[],[2,1]]}",
        );
        let out = serde_json::from_str::<serde_json::Value>(&empty).unwrap();
        assert_ne!(out["error"], "", "空序列应报错");
        let absent = handle(&input_json([60, 40, 0, 0], [-42, 14, 10, 30, 50, 10], [800, 400, 0, 0], [1000, 350, 1, 1]));
        let out = serde_json::from_str::<serde_json::Value>(&absent).unwrap();
        assert_eq!(out["error"], "");
        assert!(
            out.get("seriesPct").map(|v| v.is_null()).unwrap_or(true),
            "series 缺省 → seriesPct 为 null"
        );
    }
}
