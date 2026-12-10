/**
 * 假设透镜登记表（P20 ①；docs/p20-spec.md §1.2。批 2 基建——纯数据层，批 3 UI 接线消费，
 * 本轮零 UI）。13 条第一批透镜：每条登记「宿主标签键 + 台账五字段 i18n 键 + 核证等级 +
 * 可选 chainRef」——零文案值、零数值。
 *
 * 台账 value/source/year/scope/limit 文案全部落 insights.lens.<id>.* i18n 键（三语）；
 * zh-CN 台账四字段与 insights.ts 被引用条目（chainRef 指向者）逐字相等，由
 * scripts/check-data.mjs 组 M 断言钉住（防双源漂移硬闸）——润色需求回 insights.ts 改源。
 *
 * 纪律（同 insights.ts:18）：
 * - 本文件为纯展示数据层，不参与任何计算；不得被 src/wasm/** 引用；
 * - 宿主字段标签复用宿主既有 i18n 键（hostLabelKey），登记表不重复存文案。
 */
import type { InsightVerification } from "./insights";

/**
 * 透镜核证等级：official/media/video 复用 insights.ts 三枚举与 insights.tag* 三键；
 * snapshot 为汇率离线快照专属档（FX 快照不属三级核证体系，docs/data-dictionary.md §三
 * 按「工程快照（官方接口实拉）」登记）。对 spec §1.2 草案 `verification: InsightVerification`
 * 的有意扩档——insights.ts 本轮零改动红线，snapshot 值来自 P20 任务书 13 条表第 13 行。
 */
export type LensVerification = InsightVerification | "snapshot";

/** 单条透镜登记（批 3 AssumptionTip 消费） */
export interface LensEntry {
  /** 字段名（复用宿主既有标签键，登记表不重复存） */
  hostLabelKey: string;
  /** 台账四字段 + 局限，全部走 i18n 键（insights.lens.<id>.value / .source / .year / .scope / .limit） */
  valueKey: string;
  sourceKey: string;
  yearKey: string;
  scopeKey: string;
  limitKey: string;
  /** 核证等级（official/media 复用 insights.tag*；video 同；snapshot 快照专属档） */
  verification: LensVerification;
  /** 可选：指向 insights.ts 台账条目的 labelKey（有则页面 E2 同条目可互指；无则空） */
  chainRef?: string;
}

/** 第一批透镜 id（13 条；批 3 宿主接线 lensId prop 的合法值域） */
export type LensId =
  | "lensMonthlyExpense"
  | "lensNominalReturn"
  | "lensInflation"
  | "lensCostPerChild"
  | "lensHealthReserve"
  | "lensMajorInvestment"
  | "lensChildCount"
  | "lensPensionWage"
  | "lensPensionMonths"
  | "lensContribIndex"
  | "lensReturnVol"
  | "lensLoanRate"
  | "lensFxSnapshot";

/**
 * 透镜登记表（键序 = 展示顺序；zh-CN 取值源逐条注释，供 check-data 组 M 对照）。
 */
export const LENS_REGISTRY: Record<LensId, LensEntry> = {
  // 1 月开销 2,990（defaults.ts:39）——zh-CN 取值源 INSIGHT_MARKET_ENTRIES[1]
  lensMonthlyExpense: {
    hostLabelKey: "basic.monthlyExpense",
    valueKey: "insights.lens.lensMonthlyExpense.value",
    sourceKey: "insights.lens.lensMonthlyExpense.source",
    yearKey: "insights.lens.lensMonthlyExpense.year",
    scopeKey: "insights.lens.lensMonthlyExpense.scope",
    limitKey: "insights.lens.lensMonthlyExpense.limit",
    verification: "official",
  },
  // 2 名义回报 4.5%（defaults.ts:45/:130/:206 同源）——zh-CN 取值源 chainNominal（逐字）
  lensNominalReturn: {
    hostLabelKey: "basic.nominalReturn",
    valueKey: "insights.lens.lensNominalReturn.value",
    sourceKey: "insights.lens.lensNominalReturn.source",
    yearKey: "insights.lens.lensNominalReturn.year",
    scopeKey: "insights.lens.lensNominalReturn.scope",
    limitKey: "insights.lens.lensNominalReturn.limit",
    verification: "video",
    chainRef: "insights.chainNominal",
  },
  // 3 通胀 2.0%（defaults.ts:46/:132/:208 同源）——zh-CN 取值源 chainInflation（逐字）
  lensInflation: {
    hostLabelKey: "basic.inflation",
    valueKey: "insights.lens.lensInflation.value",
    sourceKey: "insights.lens.lensInflation.source",
    yearKey: "insights.lens.lensInflation.year",
    scopeKey: "insights.lens.lensInflation.scope",
    limitKey: "insights.lens.lensInflation.limit",
    verification: "video",
    chainRef: "insights.chainInflation",
  },
  // 4 单孩成本 580,000（defaults.ts:42）——zh-CN 取值源 INSIGHT_CHILD_COST_REGIONS[0]
  // （该条目无 labelKey/四字符串字段，chainRef 空；勘误进 limit）
  lensCostPerChild: {
    hostLabelKey: "basic.childCost",
    valueKey: "insights.lens.lensCostPerChild.value",
    sourceKey: "insights.lens.lensCostPerChild.source",
    yearKey: "insights.lens.lensCostPerChild.year",
    scopeKey: "insights.lens.lensCostPerChild.scope",
    limitKey: "insights.lens.lensCostPerChild.limit",
    verification: "media",
  },
  // 5 健康预留 200,000（defaults.ts:43）——zh-CN 取值源 INSIGHT_HEALTH_ENTRIES[1]
  lensHealthReserve: {
    hostLabelKey: "basic.healthReserve",
    valueKey: "insights.lens.lensHealthReserve.value",
    sourceKey: "insights.lens.lensHealthReserve.source",
    yearKey: "insights.lens.lensHealthReserve.year",
    scopeKey: "insights.lens.lensHealthReserve.scope",
    limitKey: "insights.lens.lensHealthReserve.limit",
    verification: "video",
  },
  // 6 重大投入 0（defaults.ts:44）——工程默认，新写（无外部来源）
  lensMajorInvestment: {
    hostLabelKey: "basic.majorInvestment",
    valueKey: "insights.lens.lensMajorInvestment.value",
    sourceKey: "insights.lens.lensMajorInvestment.source",
    yearKey: "insights.lens.lensMajorInvestment.year",
    scopeKey: "insights.lens.lensMajorInvestment.scope",
    limitKey: "insights.lens.lensMajorInvestment.limit",
    verification: "video",
  },
  // 7 孩子数 0（defaults.ts:41）——工程默认，新写（首屏参考线 = 2,990×480+200,000）
  lensChildCount: {
    hostLabelKey: "basic.childCount",
    valueKey: "insights.lens.lensChildCount.value",
    sourceKey: "insights.lens.lensChildCount.source",
    yearKey: "insights.lens.lensChildCount.year",
    scopeKey: "insights.lens.lensChildCount.scope",
    limitKey: "insights.lens.lensChildCount.limit",
    verification: "video",
  },
  // 8 社平工资锚 10,787（pensionParams.ts:63）——zh 取 pensionParams.ts:57-62 注释口径压缩
  lensPensionWage: {
    hostLabelKey: "pension.avgWage",
    valueKey: "insights.lens.lensPensionWage.value",
    sourceKey: "insights.lens.lensPensionWage.source",
    yearKey: "insights.lens.lensPensionWage.year",
    scopeKey: "insights.lens.lensPensionWage.scope",
    limitKey: "insights.lens.lensPensionWage.limit",
    verification: "official",
  },
  // 9 计发月数 139（pensionParams.ts:27，60 岁档）——zh 取 pensionParams.ts:23-26 压缩
  lensPensionMonths: {
    hostLabelKey: "pension.monthsDivisor",
    valueKey: "insights.lens.lensPensionMonths.value",
    sourceKey: "insights.lens.lensPensionMonths.source",
    yearKey: "insights.lens.lensPensionMonths.year",
    scopeKey: "insights.lens.lensPensionMonths.scope",
    limitKey: "insights.lens.lensPensionMonths.limit",
    verification: "official",
  },
  // 10 缴费基数指数 0.6（defaults.ts:193）——zh 取 defaults.ts:193 注释压缩
  lensContribIndex: {
    hostLabelKey: "pension.contribIndex",
    valueKey: "insights.lens.lensContribIndex.value",
    sourceKey: "insights.lens.lensContribIndex.source",
    yearKey: "insights.lens.lensContribIndex.year",
    scopeKey: "insights.lens.lensContribIndex.scope",
    limitKey: "insights.lens.lensContribIndex.limit",
    verification: "media",
  },
  // 11 回报波动 σ 12% / 通胀波动 σ 1%（defaults.ts:131-133/:207-209）——新写规划假设
  lensReturnVol: {
    hostLabelKey: "mc.returnStd",
    valueKey: "insights.lens.lensReturnVol.value",
    sourceKey: "insights.lens.lensReturnVol.source",
    yearKey: "insights.lens.lensReturnVol.year",
    scopeKey: "insights.lens.lensReturnVol.scope",
    limitKey: "insights.lens.lensReturnVol.limit",
    verification: "video",
  },
  // 12 贷款利率 3.9%（defaults.ts:107/:116）——zh 取 defaults.ts:104 注释原文入局限
  lensLoanRate: {
    hostLabelKey: "loan.annualRate",
    valueKey: "insights.lens.lensLoanRate.value",
    sourceKey: "insights.lens.lensLoanRate.source",
    yearKey: "insights.lens.lensLoanRate.year",
    scopeKey: "insights.lens.lensLoanRate.scope",
    limitKey: "insights.lens.lensLoanRate.limit",
    verification: "video",
  },
  // 13 汇率快照（defaults.ts:230-247）——zh 取 defaults.ts:229/:232-246；snapshot 专属档
  lensFxSnapshot: {
    hostLabelKey: "currency.sourceLine",
    valueKey: "insights.lens.lensFxSnapshot.value",
    sourceKey: "insights.lens.lensFxSnapshot.source",
    yearKey: "insights.lens.lensFxSnapshot.year",
    scopeKey: "insights.lens.lensFxSnapshot.scope",
    limitKey: "insights.lens.lensFxSnapshot.limit",
    verification: "snapshot",
  },
};
