/**
 * 独立推导对账算例登记表（P20 ⑤ 对账段；docs/p20-spec.md §4.2。批 5——锚点单一事实
 * 来源）。RECON_CASES 第一批 8 条：每条登记「场景键引用（labelKey）+ 输入覆写（夹具）
 * + 锚点字段值（独立推导期望）」——期望值全部为 check-lifecycle.mjs 既有独立推导断言值
 * （p8/p9-spec §3/§4 算例表），本文件不引入任何新期望值（p20-spec 期望纪律）。
 *
 * 双消费者（防双源漂移的结构承载）：
 * - scripts/check-lifecycle.mjs：L1/L7/L8/L10/L11-D/L11-F/L12/L13 断言期望值改取锚于
 *   本文件 fields[].anchor（断言表达式与容差零 diff——只换期望值字面量的来源行）；
 * - 原理档案 E1「独立推导对账」段（InsightsPanel.tsx page 变体尾页）：按需复算本机
 *   引擎，逐字段与 anchor 对照（round2 展示到分，|差| ≤ 0.01 显一致徽标）。
 *
 * 夹具纪律（check-lifecycle.mjs:96-108 SCENARIO_OVERRIDES 同构，check-data 组 N 断言钉住）：
 * - L1/L7/L8/L10/L12/L13 手算锚按社平工资 10,343 元/月独立推导 → 夹具显式覆写
 *   avgMonthlyWage: 10343（RECON_WAGE_FIXTURE）；
 * - L11-D 用产品默认 10,787（PENSION_AVG_WAGE_ANCHOR_CNY，覆写空对象直取 defaults 真值）——
 *   两条输入线并存、互不污染（与 SCENARIO_OVERRIDES 登记口径逐字一致）；
 * - L11-F 为纯函数缝算例（TimelineArgs 直驱、零 wasm）：pensionAnnual 为显式输入
 *   （0 / 20,000），无 PensionInputs 切片可承载工资覆写——覆写纪律对其结构性不适用
 *   （其锚点与社平工资零耦合，见 check-lifecycle.mjs L11-F 注）。
 *
 * 纪律（同 assumptions.ts 头注）：
 * - 本文件为纯展示/门禁数据层，不参与页面默认值计算；不得被 src/wasm/** 引用；
 * - inputNote / fields[].note 为简中数据口径单语（惯例同 insights.ts value 字段、
 *   docs/data-dictionary.md 简中惯例）；场景名走 insights.reconCase* 三语键；
 * - 夹具 = defaults.ts 打包真值 + 显式覆写（over 切片），不手抄默认值（M-12 病根防线）；
 *   装配唯一入口 = buildLifecycleInput，两消费者同源。
 */
import {
  ACCUMULATION_DEFAULTS,
  BASELINE_DEFAULTS,
  LOAN_DEFAULTS,
  PENSION_DEFAULTS,
  RENTAL_DEFAULTS,
} from "./defaults";
import type { AccumulationInput, AmortizeInput, BaselineInput, RentalAnalysisInput } from "../wasm/bridge";
import type { PensionInputs } from "./pensionParams";
import type { LifecycleInput, LifecycleOpts, LifeEventInput, TimelineArgs } from "../services/finance";

/** 算例夹具社平工资覆写值（元/月）——L1/L7/L8/L10/L12/L13 手算锚的输入线（见头注） */
const RECON_WAGE_FIXTURE = 10343;

/** 算例覆写切片（覆写 = 算例声明的输入；键集合法性由 check-data 组 N1 对 defaults 切片断言） */
export interface ReconOver {
  base?: Partial<BaselineInput>;
  accum?: Partial<AccumulationInput>;
  pension?: Partial<PensionInputs>;
  loan?: Partial<AmortizeInput>;
  rental?: Partial<RentalAnalysisInput>;
  lifeEvents?: readonly LifeEventInput[];
  opts?: LifecycleOpts;
}

/** 锚点字段 id（引擎取值路径选择用；closingDelta = 组合路径行值 − 本算例 base 路径同行值） */
export type ReconAnchorId =
  | "pensionMonthly"
  | "bridgeFundingNeeded"
  | "closingAssets"
  | "withdrawal"
  | "contribution"
  | "fiFirstYear"
  | "metShare"
  | "cumulativeGap"
  | "realPensionSum"
  | "closingDelta";

/** 单条锚点（anchor = 独立推导期望；note = 简中推导口径一句） */
export interface ReconAnchor {
  id: ReconAnchorId;
  /** 锚点值（check-lifecycle 断言期望 + 页面对照基准，双源同值） */
  anchor: number;
  /** 推导口径注（简中单语，惯例同 insights.ts value） */
  note: string;
  /** 行号（1 起）——closingAssets / withdrawal / contribution / closingDelta 必带 */
  row?: number;
  /** 子运行键（variants 键；单运行算例可省略） */
  run?: string;
}

/** 第一批对账算例 id（8 条；check-data 组 N0 断言逐字在册） */
export type ReconCaseId = "L1" | "L7" | "L8" | "L10" | "L11D" | "L11F" | "L12" | "L13";

interface ReconCaseBase {
  id: ReconCaseId;
  /** 场景名键（insights.reconCase* 三语；值域由 check-data 组 N3 对三语 flats 断言） */
  labelKey: string;
  /** 输入白话摘要（简中单语，惯例同 insights.ts value） */
  inputNote: string;
  /** 锚点字段（顺序 = 页面展示顺序） */
  fields: readonly ReconAnchor[];
}

/** 生命周期算例（calcLifecycle 按需复算；variants = 命名子运行覆写，同输入 JSON 去重共享调用） */
export interface ReconCaseLifecycle extends ReconCaseBase {
  engine: "lifecycle";
  variants: Record<string, ReconOver>;
}

/** 纯函数缝算例（assembleTimeline + derivePurchasingPower 直驱、零 wasm；L11-F 专属） */
export interface ReconCaseTimeline extends ReconCaseBase {
  engine: "timelinePure";
  variants: Record<string, TimelineArgs>;
}

export type ReconCase = ReconCaseLifecycle | ReconCaseTimeline;

/**
 * 装配唯一入口：defaults.ts 打包真值 + 算例覆写 → LifecycleInput。
 * check-lifecycle.mjs（esbuild 打包）与 InsightsPanel E1 段共用——禁两处内联重推（M-12 教训）。
 */
export function buildLifecycleInput(c: ReconCaseLifecycle, run: string): LifecycleInput {
  const over = c.variants[run];
  if (!over) throw new Error(`reconciliation: 算例 ${c.id} 无子运行 ${run}`);
  return {
    base: { ...BASELINE_DEFAULTS, ...over.base },
    accum: { ...ACCUMULATION_DEFAULTS, ...over.accum },
    pension: { ...PENSION_DEFAULTS, ...over.pension },
    loan: { ...LOAN_DEFAULTS, ...over.loan },
    rental: { ...RENTAL_DEFAULTS, ...over.rental },
    ...(over.lifeEvents?.length ? { lifeEvents: over.lifeEvents } : {}),
    ...(over.opts ? { opts: over.opts } : {}),
  };
}

/**
 * 第一批对账算例（8 条；顺序 = E1 段展示顺序 = 任务书锚点清单序）。
 * 锚点值逐条出处（check-lifecycle.mjs 断言行，P22-A3 施工轮行号复核）：L1 桥接备资 :240 /
 * pensionMonthly :241 / A₃₀ :262；L7 P₅ :610/:612/:640、fi :622/:623；L8 行 20 :684/:686、
 * fi :688/:689；L10 行 1 :793、行 30 :796、fi :799/:800；L11-D 达标 :934 / 缺口 :935 /
 * 养老金合计 :951；L11-F 缺口 :1050 / 变体 :1061；L12 行 5 :1197；L13 基线五行 :1268-1272、
 * ΔA₆₀ :1285。L8 行 3 与 L11-F 达标率为展示补锚（门禁同值、来源见 note）。
 * P22-A3（2026-12-11）：L1 pensionMonthly / L11-D realPensionSum / L13 行 31 / 行 60 四锚
 * 随个人账户记账利率增值口径改值（note 携新旧推导式）；L13 ΔA₆₀ 两路同 +213,666.28 → 差值
 * 不变（spec 表 −5,565,396.68 勘误，见 closingDelta note）。
 */
export const RECON_CASES: readonly ReconCase[] = [
  {
    id: "L1",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL1",
    inputNote: "30 岁停工、60 岁起领养老金，现有本金 1,706,225.60 元、60 年视野；社平工资按算例口径 10,343 元/月覆写",
    variants: {
      main: {
        accum: { currentAssets: 1706225.6, years: 60 },
        pension: { targetRetireAge: 30, avgMonthlyWage: RECON_WAGE_FIXTURE },
      },
    },
    fields: [
      { id: "pensionMonthly", anchor: 3133.89, note: "月养老金 =（10,343＋10,343×0.6）÷2×30÷100 ＋ 50,000×1.02³⁰÷139（P22-A3 增值：余额×1.02³⁰=90,568.0792，÷139=651.57；旧零增值口径 2,842.03）" },
      { id: "bridgeFundingNeeded", anchor: 1435200.0, note: "桥接备资 = 30 年纯生活费（停工 30 岁、60 岁起领，estimate_pension 桥接口径）" },
      { id: "closingAssets", row: 30, anchor: 3559230.95, note: "第 30 行期末资产 A₃₀（桥接末行闭式）" },
    ],
  },
  {
    id: "L7",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL7",
    inputNote: "现有本金 100 万元；第 5 年（34 岁）购房流出 120 万元基期名义；基线与事件两路对照",
    variants: {
      base: { accum: { currentAssets: 1000000 }, pension: { avgMonthlyWage: RECON_WAGE_FIXTURE } },
      event: {
        accum: { currentAssets: 1000000 },
        pension: { avgMonthlyWage: RECON_WAGE_FIXTURE },
        lifeEvents: [{ id: "recon-l7-home", kind: "homePurchase", age: 34, amount: 1200000 }],
      },
    },
    fields: [
      { id: "fiFirstYear", run: "base", anchor: 7, note: "基线 FI 首达年（无事件路径）" },
      { id: "withdrawal", row: 5, run: "event", anchor: 1324896.96, note: "行 5 支取 = P₅ = 1,200,000×1.02⁵（基期名义 × 行通胀因子，非原值）" },
      { id: "fiFirstYear", run: "event", anchor: 23, note: "事件路径 FI 首达年（推迟 16 行）" },
    ],
  },
  {
    id: "L8",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL8",
    inputNote: "第 3 年（32 岁）育儿事件；每孩成本按算例口径 540,000 元覆写（年成本 30,000 基期，事件体不存金额）；基线与事件两路对照",
    variants: {
      base: { pension: { avgMonthlyWage: RECON_WAGE_FIXTURE } },
      event: {
        base: { costPerChild: 540000 },
        pension: { avgMonthlyWage: RECON_WAGE_FIXTURE },
        lifeEvents: [{ id: "recon-l8-child", kind: "childBirth", age: 32 }],
      },
    },
    fields: [
      { id: "fiFirstYear", run: "base", anchor: 14, note: "基线 FI 首达年（本基线运行与 L10 g=0 同输入去重共享）" },
      { id: "withdrawal", row: 3, run: "event", anchor: 31836.24, note: "行 3 年成本 = 30,000×1.02³（成本首行）" },
      { id: "withdrawal", row: 20, run: "event", anchor: 44578.42, note: "行 20 年成本 = 30,000×1.02²⁰（成本末行、闭区间含入）" },
      { id: "fiFirstYear", run: "event", anchor: 20, note: "事件路径 FI 首达年（18 行成本恰横跨基线首触前最后一段）" },
    ],
  },
  {
    id: "L10",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL10",
    inputNote: "年收入实际增长 4% 与 0% 两路对照（支出不联动口径：收入随 (1+i)(1+g) 上行、支出只随 i）",
    variants: {
      g0: { pension: { avgMonthlyWage: RECON_WAGE_FIXTURE } },
      g4: { pension: { avgMonthlyWage: RECON_WAGE_FIXTURE }, opts: { salaryGrowthPct: 4 } },
    },
    fields: [
      { id: "fiFirstYear", run: "g0", anchor: 14, note: "g=0 关闭分支 FI 首达年（缺省 opts = 显式 0 逐字节一致）" },
      { id: "contribution", row: 1, run: "g4", anchor: 65239.2, note: "行 1 储蓄 = 96,000×1.0608 − 35,880×1.02" },
      { id: "closingAssets", row: 30, run: "g4", anchor: 12767892.35, note: "行 30 期末资产（g=4% 储蓄闭式全链）" },
      { id: "fiFirstYear", run: "g4", anchor: 11, note: "g=4% FI 首达年（提前 3 行）" },
    ],
  },
  {
    id: "L11D",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL11d",
    inputNote: "产品默认输入（社平工资 10,787 元/月不覆写）：30 岁 / 60 岁领、缴费 30 年、指数 0.6、账户 5 万、40 年积累",
    variants: { main: {} },
    fields: [
      { id: "metShare", anchor: 1, note: "领取段计入养老金后达标率 100%（修复前 0%）" },
      { id: "cumulativeGap", anchor: 0, note: "领取段逐行「净支取＋养老金」实际购买力 = 生活费 → 缺口 0" },
      { id: "realPensionSum", anchor: 192833.62, note: "域内养老金实际值合计 = 38,885.40×4.95902（Σ₁.₀₂⁻ᵗ t=31..40 精确值 4.95902369；修复前被误报为缺口。p22a3-spec 手算值 192,836.59 系将因子误圆整为 4.9591 所致，旧锚 175,465.53=35,383.08×4.95902369 同因子反证）" },
    ],
  },
  {
    id: "L11F",
    engine: "timelinePure",
    labelKey: "insights.reconCaseL11f",
    inputNote: "停工后的耗尽计划：资产 10 万、无收入、年生活费 35,880（r=i=2% 实口径线性）；纯函数缝直测、零 wasm",
    variants: {
      main: {
        currentAge: 30, horizon: 40, targetValue: 0, currentAssets: 100000,
        monthlyIncome: 0, monthlyExpense: 2990, rMeanPct: 2, iMeanPct: 2,
        workEnd: 0, yearsToRetire: 0, pensionAnnual: 0,
      },
      pension: {
        currentAge: 30, horizon: 40, targetValue: 0, currentAssets: 100000,
        monthlyIncome: 0, monthlyExpense: 2990, rMeanPct: 2, iMeanPct: 2,
        workEnd: 0, yearsToRetire: 0, pensionAnnual: 20000,
      },
    },
    fields: [
      { id: "metShare", run: "main", anchor: 0.05, note: "达标年数 2/40 = 5%（修复前对任何输入恒 100%）" },
      { id: "cumulativeGap", run: "main", anchor: 1335200, note: "缺口 = 第 2 年 7,640 ＋ 其后 37×35,880 = 1,335,200" },
      { id: "cumulativeGap", run: "pension", anchor: 788090.42, note: "带养老金变体（年领 20,000、第 6 年耗尽）：缺口 788,090.42" },
    ],
  },
  {
    id: "L12",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL12",
    inputNote: "三事件重叠：32 岁育儿、34 岁购房 120 万、39–44 岁医疗每年 3 万（行 5 恰两枚标记合并）；成本口径 540,000 覆写",
    variants: {
      main: {
        base: { costPerChild: 540000 },
        accum: { currentAssets: 1000000 },
        pension: { avgMonthlyWage: RECON_WAGE_FIXTURE },
        lifeEvents: [
          { id: "recon-l12-child", kind: "childBirth", age: 32 },
          { id: "recon-l12-home", kind: "homePurchase", age: 34, amount: 1200000 },
          { id: "recon-l12-health", kind: "healthPhase", age: 39, endAge: 44, annualAmount: 30000 },
        ],
      },
    },
    fields: [
      { id: "withdrawal", row: 5, anchor: 1358019.39, note: "行 5 合并 =（30,000＋1,200,000）×1.02⁵（同一年多事件线性叠加）" },
    ],
  },
  {
    id: "L13",
    engine: "lifecycle",
    labelKey: "insights.reconCaseL13",
    inputNote: "全要素组合 = L1 桥接算例 × 32 岁育儿（成本口径 540,000）；基线五行 = P8 §1 手算表跨文档对表",
    variants: {
      // 基线子运行 = L1 算例输入（无事件路径 costPerChild 不入算——与 L1 运行同输入
      // JSON 去重共享一次 wasm 调用；check-lifecycle L13② 基线五行与 L1 行值逐字同源）
      base: {
        accum: { currentAssets: 1706225.6, years: 60 },
        pension: { targetRetireAge: 30, avgMonthlyWage: RECON_WAGE_FIXTURE },
      },
      event: {
        base: { costPerChild: 540000 },
        accum: { currentAssets: 1706225.6, years: 60 },
        pension: { targetRetireAge: 30, avgMonthlyWage: RECON_WAGE_FIXTURE },
        lifeEvents: [{ id: "recon-l13-child", kind: "childBirth", age: 32 }],
      },
    },
    fields: [
      { id: "closingAssets", row: 1, run: "base", anchor: 1746408.15, note: "基线行 1（P8 §1 跨文档对表）" },
      { id: "closingAssets", row: 2, run: "base", anchor: 1787666.97, note: "基线行 2" },
      { id: "closingAssets", row: 30, run: "base", anchor: 3559230.95, note: "基线行 30（桥接末行 A₃₀）" },
      { id: "closingAssets", row: 31, run: "base", anchor: 3690711.54, note: "基线行 31（养老金首行 A₃₁；P22-A3 旧值 3,687,209.22 + 年金增量 3,502.32）" },
      { id: "closingAssets", row: 60, run: "base", anchor: 10496531.37, note: "基线行 60 终值 A₆₀（递推 = 闭式双路一致；P22-A3 旧值 10,282,865.09 + 213,666.28）" },
      { id: "closingDelta", row: 60, run: "event", anchor: -5779062.96, note: "ΔA₆₀ = 组合路径 − 基线路径（养老金族零触碰；P22-A3 两路 A₆₀ 同 +213,666.28 → 差值不变。p22a3-spec 表 −5,565,396.68 系对差值误加单路增量所致，其自身 ★ 端点对 4,717,468.41−10,496,531.37 = −5,779,062.96 反证）" },
    ],
  },
];
