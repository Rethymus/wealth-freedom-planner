/**
 * 组合参数数据层（P12 §3.4；docs/p12-spec.md §3.4，研究档案
 * docs/research-p12-portfolio.md §3 登记值经实施轮 node 复算后落库）。
 *
 * 时效机读说明（indexSeries.ts 先例同构）：本文件有意不放 @data-meta 注释块——
 * 时效元数据走结构化字段 fetchedAt / sourceUrl（单一真源，注释块 + 字段双写必漂移），
 * 由 check:data 组 L4 机读断言。全部锚值经本会话 node 实算复核（2026-11-29）。
 *
 * 双口径纪律（研究档案 §3.4-④⑤ 最重警示）：规划假设口径为默认（保守工程值）；
 * 历史复算口径仅作可选对照并列展示——库内复算 μ_p/σ_p 远高于规划默认
 * （60/40 → 13.42/31.41 vs 6.40/6.73），且 A 股 2005–2025 算术均值受 2006/2007/2009
 * 三个极端年支配、对前瞻规划严重偏乐观。组合历史值只能写「历史复算口径」，
 * 不得写「预期收益」（组 I/D 断言纪律对组合层同样适用；pf.caliberTip 承载）。
 */
import { INDEX_SERIES } from "./indexSeries";

/** 资产类标识（股 / 债 / 金 / 通胀挂钩） */
export type AssetClassId = "stock" | "bond" | "gold" | "linked";
export const ASSET_CLASS_IDS: AssetClassId[] = ["stock", "bond", "gold", "linked"];

/** 组合构建器业务输入切片（store portfolioInputs 与 share v8 载荷键的形状单一真源） */
export interface PortfolioInputs {
  /** 四类权重（百分点整数域 0–100，Σ 恰 100）：[股, 债, 金, 通胀挂钩] */
  weightsPct: [number, number, number, number];
  /** 上三角相关六格（小数承载，域 [−1,1]）：[股债, 股金, 股挂, 债金, 债挂, 金挂] */
  corrPct: [number, number, number, number, number, number];
}

/** 通胀挂钩类参照锚（研究档案 §3.3：建模构念登记）——美国财政部官方「每日实际
 *  收益率曲线」2026-11-27 行：10 年期 TIPS 实际收益率 +2.79%（5Y 2.58 / 7Y 2.68 /
 *  10Y 2.79 / 20Y 3.05 / 30Y 3.19，本会话官方页直读）。规划默认 1.5% 显著低于当前
 *  锚（保守侧）；FRED DFII10 复核入口已登记未核证（网络受限，非已核证来源）。 */
/* LINKED_CLASS_REF_ANCHOR 数据口径注：美国财政部每日实际收益率曲线（官方直读）
 * 2026-11-27 / tenYearRealYieldPct=2.79 / check-data 组 L 消费 tenYearRealYieldPct。
 * 来源：home.treasury.gov daily_treasury_real_yield_curve 页直读。 */
export const LINKED_CLASS_REF_ANCHOR = {
  source: "美国财政部每日实际收益率曲线（官方直读）",
  fetchedAt: "2026-11-27",
  tenYearRealYieldPct: 2.79,
  sourceUrl:
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_real_yield_curve",
} as const;

/** 组合参数四字段先例（indexSeries.ts:73-76 同式） */
export interface PortfolioMeta {
  /** 数据来源说明（简中；机读关键字供组 L4 断言） */
  source: string;
  /** 拉取/读取日期（ISO 8601 YYYY-MM-DD；机读） */
  fetchedAt: string;
  /** 溯源 URL（机读；不入 UI 文案） */
  sourceUrl?: string;
}

/** 各资产类参数（μ/σ 百分点） */
export interface ClassParams {
  muPct: number;
  sigmaPct: number;
}

/** 默认权重（A-2 读数与截图 A5b 唯一基准；评审 P3-⑦ 补登记）：股 60 / 债 40 / 金 0 / 挂钩 0 */
export const PORTFOLIO_DEFAULT_WEIGHTS_PCT: [number, number, number, number] = [60, 40, 0, 0];

/**
 * 四类 μ/σ 双口径。
 * - 规划假设口径（默认）：工程参数——股 σ=12.0 与现行 MC 默认 σ 同族
 *   （defaults.ts MONTE_CARLO_DEFAULTS.nominalReturnStdPct = 12）；
 * - 历史复算口径（对照，仅股/债有值）：自 indexSeries.ts 序列对齐 2005–2025 窗
 *   逐值复算（n=21）：股（csi300tr 全收益）μ=19.5590→19.56、σ=53.2601→53.26；
 *   债（cba00101 财富口径）μ=4.2119→4.21、σ=3.3894→3.39（2026-11-29 node 实算，
 *   与研究档案 A-2 一致）；金/挂钩无库内序列 → 该口径不适用（null 如实承载）。
 */
export const PORTFOLIO_CLASS_PARAMS: {
  plan: Record<AssetClassId, ClassParams>;
  history: Record<AssetClassId, ClassParams | null>;
} = {
  plan: {
    stock: { muPct: 8.0, sigmaPct: 12.0 },
    bond: { muPct: 4.0, sigmaPct: 3.5 },
    gold: { muPct: 5.0, sigmaPct: 20.0 },
    linked: { muPct: 1.5, sigmaPct: 4.0 },
  },
  history: {
    stock: { muPct: 19.56, sigmaPct: 53.26 },
    bond: { muPct: 4.21, sigmaPct: 3.39 },
    gold: null, // 无库内序列（历史复算口径不适用——UI 门控 pf.applyBootstrapBlock 承载）
    linked: null, // 建模构念，无市场序列（研究档案 §3.3）
  },
};

/** 相关性格（上三角六格；id 序 = 引擎 corr_pct 上三角序） */
export interface CorrEntry {
  id: "stockBond" | "stockGold" | "stockLinked" | "bondGold" | "bondLinked" | "goldLinked";
  /** 默认值（小数 ρ；share v8 载荷同小数域 [−1,1]——引擎侧 ×100 承载） */
  default: number;
  /** 编辑区间（小数 ρ） */
  min: number;
  max: number;
}

/**
 * 相关矩阵默认值与编辑区间（研究档案 §3.1 登记表 + §0 C-3 裁决）：
 * - 股债 −0.42 [−0.6, 0]：库内 csi300tr×cba00101 2005–2025 复算（corr=−0.4218 → 登记两位 −0.42；
 *   n=21，Fisher 95% 区间 [−0.72, +0.01]——样本量披露见 PORTFOLIO_META_NOTE）；
 * - 股金 +0.14 [−0.2, 0.2]：Damodaran 金列 × 标普含股息列 2005–2025 窗（+0.1418）；
 * - 股挂 +0.1 [0, 0.3]：工程参数中值（挂钩为建模构念，研究档案 §3.3）；
 * - 债金 +0.30 [−0.1, 0.3]：C-3 裁决取钳制上沿（点估计 +0.32 落在建议区间 [−0.1,+0.3]
 *   之外——区间自洽优先；+0.32 作注释登记）；
 * - 债挂 +0.5 [0.3, 0.7]：工程参数（久期重叠定性，未逐项核证如实标注）；
 * - 金挂 +0.1 [0, 0.3]：工程参数。
 */
export const PORTFOLIO_CORR: CorrEntry[] = [
  { id: "stockBond", default: -0.42, min: -0.6, max: 0 },
  { id: "stockGold", default: 0.14, min: -0.2, max: 0.2 },
  { id: "stockLinked", default: 0.1, min: 0, max: 0.3 },
  { id: "bondGold", default: 0.3, min: -0.1, max: 0.3 }, // C-3：钳制上沿（点估计 +0.32 注释登记）
  { id: "bondLinked", default: 0.5, min: 0.3, max: 0.7 },
  { id: "goldLinked", default: 0.1, min: 0, max: 0.3 },
];

/** 对角恒 1（数学恒等，不可编——组 L1 数据层常量断言） */
export const PORTFOLIO_CORR_DIAGONAL = 1;

/** 样本量与区间披露串（pf.corrTip 组成部分；组 L4 断言锚：「n=21」「Fisher」） */
export const PORTFOLIO_META_NOTE = {
  sampleSize: "n=21（2005–2025）",
  fisher: "Fisher 95% 区间 [−0.72, +0.01]",
  source: "中证指数/中国债券/Damodaran/财政部",
  fetchedAt: "2026-11-29",
  sourceUrl: "https://www.csindex.com.cn",
} as const;

/** 库内序列按年取值（组 L3 跨表同源断言与压力锚构造共用；越界年份 → undefined） */
export function seriesValueByYear(
  id: "csi300" | "csi300tr" | "cba00101",
  year: number,
): number | undefined {
  const s = INDEX_SERIES[id];
  const idx = year - s.firstYear;
  return idx >= 0 && idx < s.annualReturnsPct.length ? s.annualReturnsPct[idx] : undefined;
}

/** 压力情景卡 id */
export type StressScenarioId = "s2008" | "s2020" | "s2022";

/**
 * 压力情景卡（三卡；调研 §3.2 逐值照录 + §3.4 逐锚登记源序列）。
 *
 * **引擎量与数据层量裁定（评审 P2-1 修订）**：
 * - 引擎量（随用户权重变）：冲击年收益（shockReturnsPct × 用户权重 → run_stress_scenario）、
 *   恢复年数（recoveryAnnualRatePct/maxRecoveryYears 引擎输入 → 引擎输出）；
 * - 数据层历史事实（不随权重变）：未收复态与距峰（gapFromPeakPct）、年内峰谷
 *   （intraYearPeakValleyPct——仅披露，不作引擎输入）。
 *
 * **股类双口径系调研 §3.2 照录的事实混用、非本层裁定**：2008 冲击年按全收益锚
 * （csi300tr）复算、2022/2020 年度登记值为价格口径（csi300）——组 L3 逐锚钉名
 * 源序列机读断言；2020 卡为数据层披露卡（不走引擎——评审 P1-2 修订：年度引擎下
 * 该情景无回撤，峰谷/月数非年度引擎可承载）。
 */
export interface StressCard {
  id: StressScenarioId;
  /** 引擎输入：按资产类的冲击年收益（百分点；[股, 债, 金, 挂钩]）——库内同源值
   *  逐锚自具名序列派生（单一真源，组 L3 断言同源成立性） */
  shockReturnsPct: [number, number, number, number];
  /** 引擎输入：恢复期年化收益率（百分点；工程参数） */
  recoveryAnnualRatePct: number;
  /** 引擎输入：恢复上限年数（年）——默认 60/40 下 2008 型 9 年 > 5 年上限 → 引擎
   *  −1 哨兵（「恢复未完成」+ 距峰披露）；2022 型 k=3 < 5 → 引擎 3 年 */
  recoveryMaxYears: number;
  /** 数据层历史事实：恢复未完成态的距峰百分数（−8.9 / −5.6；pf.stressUnrecovered 的
   *  {{gap}} 载体；仅 2008/2022 卡有值——恢复完成卡为 null） */
  gapFromPeakPct: number | null;
  /** 数据层披露：年内峰谷（百分点；−72.30 / −16.08 / −28.65，调研 §3.2 复算链——
   *  仅披露字段，不作引擎输入） */
  intraYearPeakValleyPct: number;
  /** 2020 披露卡专用：恢复约 3 个月（pf.stressRecoverMonths 载体；非整数年） */
  recoverMonths: number | null;
  /** 2020 披露卡专用：年度口径对照（csi300[2020]=+27.21 / cba00101[2020]=+2.97——
   *  「年度口径该情景无回撤」的对照必注） */
  annualContrastPct: [number, number] | null;
}

/**
 * 三卡锚值全部自库内具名序列派生（seriesValueByYear 单一真源派生——与 indexSeries
 * 逐值恒等由构造保证，组 L3 机读复核同源断言）：
 * - 2008 CN：股 −65.31 = csi300tr[2008]（全收益）、债 +10.45 = cba00101[2008]；
 * - 2022 CN：股 −21.63 = csi300[2022]（价格）、债 +3.30 = cba00101[2022]；
 * - 2020 对照：股 +27.21 = csi300[2020]、债 +2.97 = cba00101[2020]（年度口径对照）。
 * 美元口径对照（披露对照登记，不入引擎、不入 UI 三语键）：2008 US 年度
 * [−36.55, +20.10]、恢复约 4.1 年；2022 US 年度 [−18.04, −17.83]（Damodaran 表
 * 2026-11-29 实读；研究档案 A-3/A-4）。
 */
function shockOf(stock: number | undefined, bond: number | undefined): [number, number, number, number] {
  if (stock === undefined || bond === undefined) {
    throw new Error("压力锚年份越界：库内序列窗口不含该年度");
  }
  return [stock, bond, 0, 0];
}

export const PORTFOLIO_STRESS_CARDS: StressCard[] = [
  {
    id: "s2008",
    shockReturnsPct: shockOf(seriesValueByYear("csi300tr", 2008), seriesValueByYear("cba00101", 2008)),
    recoveryAnnualRatePct: 5.0,
    recoveryMaxYears: 5,
    gapFromPeakPct: -8.9, // 月收盘至 2025-12 未收复 2007 峰（此后最高月收距峰 −8.9%，调研 §3.2 月线复算）
    intraYearPeakValleyPct: -72.3, // 2007-10-16 → 2008-11-04 收盘复算（峰在 2007 年）
    recoverMonths: null,
    annualContrastPct: null,
  },
  {
    id: "s2020",
    // 披露卡：shockReturnsPct 不作引擎输入（年度口径该情景无回撤——+27.21/+2.97 对照承载）
    shockReturnsPct: shockOf(seriesValueByYear("csi300", 2020), seriesValueByYear("cba00101", 2020)),
    recoveryAnnualRatePct: 0, // 披露卡不驱动引擎（UI 分支豁免）
    recoveryMaxYears: 0,
    gapFromPeakPct: null,
    intraYearPeakValleyPct: -16.08, // 2020-03-05 反弹高点 → 2020-03-23 谷（调研 §3.2 日线复算）
    recoverMonths: 3, // 2020-07-01 收复峰（约 3 个月）
    annualContrastPct: [
      seriesValueByYear("csi300", 2020) ?? 0,
      seriesValueByYear("cba00101", 2020) ?? 0,
    ],
  },
  {
    id: "s2022",
    shockReturnsPct: shockOf(seriesValueByYear("csi300", 2022), seriesValueByYear("cba00101", 2022)),
    recoveryAnnualRatePct: 5.0,
    recoveryMaxYears: 5,
    gapFromPeakPct: -5.6, // 至 2025-12 月收盘未收复 2022 初峰（最高月收 4,640.69 @2025-09，距 −5.6%）
    intraYearPeakValleyPct: -28.65, // 2022-01-04 → 2022-10-31 收盘复算
    recoverMonths: null,
    annualContrastPct: null,
  },
];
