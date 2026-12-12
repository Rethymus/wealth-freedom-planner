/**
 * 个人养老金账户层参数（第三支柱，人社部发〔2024〕87号全国口径——结束 36 城试点
 * 全面实施 2024-12-15；财政部、税务总局公告 2024年第21号 EET 税制）。
 * 独立显示层裁定（p22b-spec §3.5 裁定 A）：不进 estimate_pension、不进
 * assembleTimeline、不进 TimelineArgs 契约——个人养老金与社保养老金是两个制度口径
 * （税制/确定性/封闭期全不同），并入 pensionMonthly 会混 coverageRatio 语义；
 * P23「多支柱时间线」如需入缝，以 pensionAnnual 显式输入同构扩展另立 spec。
 * 界面文案在 i18n pp.* 键空间；本文件注释为数据口径（不入 i18n）。
 * 累积利率为独立假设字段 returnPct（§3.4 裁定）：不复用 accountRatePct——记账利率是
 * 社保个人账户的官方计息语义（人社部、财政部年度通知），个人养老金账户是持有人自主
 * 投资的养老理财/基金/储蓄/保险产品组合，复用会把「官方计息」语义错误投射；
 * 取值与 PENSION_DEFAULT_ACCOUNT_RATE_PCT 同值带属巧合 ≠ 语义同源，两常量各自独立登记。
 */
import { TAX_TABLES } from "./taxTables";

/** 年缴税优上限（元/年）。
 * @data-meta
 *   YEAR: 2024               // 87号文全面实施年度（2024-12-15），限额口径自此全国统一
 *   CHECKED_AT: 2026-12-11   // 21号公告原文直读采值轮
 *   NEXT_DUE: 2027-06        // 人社部/财政部年度政策发布窗口滚动盯防（限额调整即 hard）
 *   SOURCE_TYPE: official
 *   EXPIRY: L2（法规税优限额，修法即 hard——判据类别见 research-p11-data-audit §3）
 *   SOURCE:
 *     - 财政部、税务总局公告 2024年第21号一（fgk.chinatax.gov.cn/zcfgk/c102416/
 *       c5237110/content.html，2026-12-11 直读）：「缴费环节：个人缴费按照
 *       12000元/年的限额标准，在综合所得或经营所得中据实扣除」
 *     - 人社部发〔2024〕87号（全面实施个人养老金制度，2024-12-15 全国口径）
 */
export const PERSONAL_PENSION_ANNUAL_CAP_CNY = 12000;

/** 领取环节税率（百分点）。
 * @data-meta
 *   YEAR: 2024               // 与 21号公告同源（EET 第三环节）
 *   CHECKED_AT: 2026-12-11   // 同上限常量采值轮（同一原文直读）
 *   NEXT_DUE: 2027-06        // 年度政策发布窗口滚动盯防（领取税率调整即 hard）
 *   SOURCE_TYPE: official
 *   EXPIRY: L2（法规税率，修法即 hard）
 *   SOURCE:
 *     - 财政部、税务总局公告 2024年第21号三（同上直读）：「个人领取的个人养老金，
 *       不并入综合所得，单独按照3%的税率计算缴纳个人所得税，其缴纳的税款计入
 *       『工资、薪金所得』项目」——领取税率恒 3% 与领取方式无关（按月/分次/一次性
 *       同率，只是时点不同）；计税基数为全额（含投资收益段——EET 的 T 环节）
 *     - 人社部发〔2025〕39号（领取情形 3→6 种逐字在案 + 资产可继承 + 按月/分次/
 *       一次性可变更；2025-09-01 实施——本工具只建模主情形①「达到领取基本养老金
 *       年龄」，其余情形入 FieldTip 三语说明不进算路）
 */
export const PERSONAL_PENSION_WITHDRAWAL_TAX_PCT = 3;

/** 边际税率七档单选（百分点，升序）。税率族单源 = taxTables.ts T1 CN 表 bands 派生
 *  （rate 小数 × 100 → 百分点；禁第三处硬编码税率——T1 修表本选项族自动跟随）。 */
export const MARGINAL_RATE_OPTIONS: readonly number[] = (() => {
  const cn = TAX_TABLES.find((tbl) => tbl.countryCode === "CN");
  return cn ? cn.bands.map((band) => Math.round(band.rate * 100)) : [];
})();

/** 年度综合所得税额 T(x)（元；应纳税所得额 x 非负钳制，负值与 0 同归 0）。
 *  T1 bands 等效分段累进（taxTables.ts 头注：与官方「全额累进 − 速算扣除数」完全一致）；
 *  跨档节税精确算法（§3.3）的税额基座——派生自 T1，无独立税率字面量。
 *  域外（非有限数 / T1 表缺失）→ NaN 契约（rateAt/lifeExpectancy 判性先例同族）。 */
export function annualTaxAt(taxableIncome: number): number {
  const cn = TAX_TABLES.find((tbl) => tbl.countryCode === "CN");
  if (!cn || !Number.isFinite(taxableIncome)) return NaN;
  const x = Math.max(0, taxableIncome);
  let tax = 0;
  for (let i = 0; i < cn.bands.length; i++) {
    const lower = cn.bands[i].lower;
    const upper = i + 1 < cn.bands.length ? cn.bands[i + 1].lower : Number.POSITIVE_INFINITY;
    tax += Math.max(0, Math.min(x, upper) - lower) * cn.bands[i].rate;
  }
  return tax;
}

/** 缴费当期节税——跨档精确式（§3.3，组 S 断言载体与 P23「按年收入推算」模式预留缝）：
 *  当期节税 = T(t) − T(t − C)，t = 扣除前应纳税所得额、C = 缴费额。
 *  任务书简式 C × (边际税率 − 3%) 仅在 t 与 t − C 同档时成立（跨档高估——勘误算例
 *  t = 40,000、C = 12,000：精确 640 = 8,000×3% + 4,000×10% vs 简式 840，高估 560；
 *  p22b-spec §3.3 三方一致）。UI 档位选择模式无 t 输入无法判同档 → 本批展示层走
 *  档内简式（estimatePersonalPension.annualSaving）+ FieldTip Caveat，本精确式不入 UI。 */
export function annualTaxSavingExact(taxableBefore: number, contribution: number): number {
  const before = annualTaxAt(taxableBefore);
  const after = annualTaxAt(taxableBefore - contribution);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return NaN;
  return round2(before - after);
}

/** 个人养老金面板输入（业务切片，分享链接可携带——share v10 personalPension 四键；
 *  独立显示层，不进任何引擎契约）。 */
export interface PersonalPensionInputs {
  /** 是否启用本层显示（默认 false = 块隐藏、全链零漂移——「缺省 = 现状」家族纪律，
   *  targetRetireAge 先例同款；3% 档人群本就不该被默认推荐） */
  enabled: boolean;
  /** 年缴金额（元/年，[0, 12,000]；12,000 = PERSONAL_PENSION_ANNUAL_CAP_CNY 顶格） */
  annualContribution: number;
  /** 边际税率档（百分点枚举 3/10/20/25/30/35/45 = MARGINAL_RATE_OPTIONS——档位选择
   *  而非收入推算；推算需「综合所得 − 专项扣除」全建模且 T1 简化表未含扣除面，
   *  推算即失真，归 P23 候选） */
  marginalTaxRatePct: number;
  /** 账户累积利率假设（百分点 [0,10]，默认 2；独立字段不复用 accountRatePct——§3.4） */
  returnPct: number;
}

/** 个人养老金累积与领取测算结果（全部为退休时点名义值，元；展示层——不入主链路）。 */
export interface PersonalPensionEstimate {
  /** 缴费年数 n（= yearsToRetire 钳制后值，整数 ≥ 1——pension.rs:197 retire > current
   *  硬约束同源保证；非法输入回落 1） */
  years: number;
  /** 退休时点账户余额 FV（年末缴惯例闭式：FV = C × ((1+r)ⁿ − 1) ÷ r；r = 0 退化
   *  FV = C × n） */
  balanceAtRetire: number;
  /** 领取税 = round2(FV × 3%)（21号公告三：全额计税基数，含投资收益段） */
  withdrawalTax: number;
  /** 税后可领净额 = round2(FV − tax) */
  netAmount: number;
  /** 缴费期年节税（档内简式 = 年缴 × 边际税率，名义不折现；跨档边界 Caveat 入
   *  marginalRateTooltip——「12,000 元内跨档者以汇算清缴实际为准」，精确算法见
   *  annualTaxSavingExact / §3.3） */
  annualSaving: number;
  /** 缴费期节税合计 = 年节税 × n（名义合计，不折现） */
  totalSaving: number;
  /** 净优势（名义合计）= 节税合计 − 领取税；3% 档人群 = 年节税 − 领取税 < 0
   *  （纯锁流动性——FieldTip 显式声明不划算，memo §5 结论） */
  netAdvantage: number;
}

/**
 * 个人养老金累积与领取闭式测算（纯函数；永不抛出纪律照抄 calcPension 输入钳制先例——
 * 非法输入一律回落安全值，不抛异常、不产 NaN 进 UI）。
 *
 * 手算算例（产品默认 + enabled，组 S 实跑逐位核对，容差 0.01；p22b-spec §3.2）：
 *   n = 30、C = 12,000、r = 2% → FV = 12,000 × (1.02³⁰ − 1) ÷ 0.02
 *     = 12,000 × 40.568079205 = 486,816.95；
 *   领取税 = round2(486,816.95 × 3%) = 14,604.51；净额 = 472,212.44；
 *   边际 10%（档内）年节税 = 12,000 × 10% = 1,200、合计 = 36,000、
 *   净优势 = 36,000 − 14,604.51 = 21,395.49。
 */
export function estimatePersonalPension(
  inputs: PersonalPensionInputs,
  yearsToRetire: number,
): PersonalPensionEstimate {
  // 年缴钳 [0, cap]（非法 → 0）；利率钳 [0,10] 百分点转小数（非法 → 0）；
  // 年数钳整数 ≥ 1（非法 → 1——n ≥ 1 由 pension.rs:197 retire > current 同源保证）
  const c = Number.isFinite(inputs.annualContribution)
    ? Math.min(Math.max(0, inputs.annualContribution), PERSONAL_PENSION_ANNUAL_CAP_CNY)
    : 0;
  const r = Number.isFinite(inputs.returnPct)
    ? Math.min(Math.max(0, inputs.returnPct), 10) / 100
    : 0;
  const n = Number.isFinite(yearsToRetire) && yearsToRetire >= 1 ? Math.floor(yearsToRetire) : 1;
  const rate = MARGINAL_RATE_OPTIONS.includes(inputs.marginalTaxRatePct) ? inputs.marginalTaxRatePct : 0;
  // 年末缴惯例：第 k 年年末缴第 k 笔、第 n 笔恰在退休时点不增值（与社保账户增值
  // 窗口「锚年+1 … 锚年+n」同一时点语义）→ FV = C × ((1+r)ⁿ − 1) ÷ r；r = 0 退化 C × n
  const fv = round2(c * (r > 0 ? (Math.pow(1 + r, n) - 1) / r : n));
  const tax = round2((fv * PERSONAL_PENSION_WITHDRAWAL_TAX_PCT) / 100);
  const net = round2(fv - tax);
  const annualSaving = round2((c * rate) / 100);
  const totalSaving = round2(annualSaving * n);
  return {
    years: n,
    balanceAtRetire: fv,
    withdrawalTax: tax,
    netAmount: net,
    annualSaving,
    totalSaving,
    netAdvantage: round2(totalSaving - tax),
  };
}

/** 分位取整（两位小数；金额展示口径——本函数规格即 §3.2 式中的 round2）。
 *  模块内私有：数据层不导出工具函数，防消费点绕过 estimatePersonalPension 直用。 */
function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
