/**
 * ④ 可打印计划报告（P20 批 4；docs/p20-spec.md §3.2/§3.4）：
 * - 纯只读报告文档（role="document"，可访问名 report.openAria）：无输入控件、零交互；
 * - 屏幕态零 DOM：报告根只在打印触发帧由 App.tsx 挂载（flushSync 同步提交），
 *   afterprint 统一卸载；本组件自身不读 store、不调 calc*——「禁止 mount 即算」红线
 *   （组装只发生在打印触发帧，组件只吃 assemblePlanReport 的 props 数据）；
 * - M-15 防分叉（spec §3.7）：浏览器菜单打印（App.tsx beforeprint → preparePlanReport）
 *   与自由刻度页打印按钮（PlanFileActions → printPlanReport）两触发点共用同一
 *   assembleAndMount 组装核心——单组装函数 + 两入口，行为（含回退语义）必然一致；
 * - 计算策略（spec §3.2 实测裁定）：全量一次现算（calcBaseline + calcLifecycle +
 *   ≤13 列 computeColumn，全部毫秒级确定性调用，预期 < 200ms——实测值经
 *   data-assemble-ms 属性登记在报告根上，探针读取裁决一次现算 vs 分区现算）；
 * - 情景对比区复用 ScenarioPanel computeColumn 同口径（八指标算式单源，spec §3.7）；
 *   列序 = 基准列（当前参数）+ 存档情景列，与屏显 shownCols 同构；情景列顺序现算
 *   （不并发——handover §3 wasm 纪律）。
 * - 偏离登记（风险实验室区）：MC 运行结果是 MonteCarloPanel 组件局部态（不入 store、
 *   面板文件本轮禁改），报告无法跨组件读取「已运行」读数——该区落 MC 支取策略行
 *   （store 同步读）+ report.mcNotRun 显式占位，不静默；MC 数值参数已并入参数汇总表。
 */
import { Message } from "@arco-design/web-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { calcBaseline, calcLifecycle } from "../services/finance";
import { listScenarios } from "../services/scenarios";
import type { ScenarioEntry } from "../services/scenarios";
import { encodeShareState } from "../services/share";
import { computeColumn } from "./advanced/ScenarioPanel";
import { currencySymbol, formatMoney, formatMoneyFixed, formatNumber, formatTimestamp } from "../services/format";
import { cnyToDisplay, pickRate } from "../services/currency";
import { getRates } from "../services/rates";
import { effectiveAccumulationSim, effectiveMonteCarlo, resolveMcAssets } from "../store/effectiveInputs";
import { useCalculatorStore } from "../store/useCalculatorStore";
import { effectiveMonthsDivisor } from "../data/pensionParams";
import { LENS_REGISTRY } from "../data/assumptions";
import type { LensVerification } from "../data/assumptions";

/** 报告行：标签 + 已格式化值（全部为屏显同源字符串，报告层零第二套格式化） */
export interface ReportRow {
  label: string;
  value: string;
}

/** 参数汇总表分组（组题复用宿主面板标题键） */
export interface ReportParamGroup {
  title: string;
  rows: ReportRow[];
}

/** 情景对比表（与屏显 tableData 同源同序：档案行 + 8 指标行，列 = 基准 + 存档） */
export interface ReportScenarioTable {
  header: string[];
  rows: Array<{ label: string; cells: string[] }>;
}

/** 报告数据（assemblePlanReport 输出；组装耗时实测随数据走，落在报告根 data-assemble-ms） */
export interface PlanReportData {
  assembleMs: number;
  title: string;
  meta: string;
  params: ReportParamGroup[];
  /** 自由刻度区：ok=false 时 message 为占位/错误文案（wasm 未就绪 → report.lifeNotReady） */
  freedom: { ok: boolean; rows: ReportRow[]; message: string };
  /** 人生轨迹区（calcLifecycle 现算）：同上；空读数 → report.secLifeEmpty */
  life: { ok: boolean; rows: ReportRow[]; message: string };
  /** 风险实验室区：MC 支取策略（store 同步读）+ mcNotRun 占位注（偏离登记见文件头） */
  risk: { rows: ReportRow[]; note: string };
  /** 情景对比区：空库 → table=null，empty 承载 report.noScenarios */
  scenarios: { table: ReportScenarioTable | null; empty: string };
  /** 关键假设区：透镜台账 13 条（assumptions.ts 登记表直读，核证档并入来源格） */
  assumptions: Array<{ name: string; value: string; source: string; year: string }>;
  /** 声明区：dataNote + app.footerDisclaimer / app.footerPrivacy 键复用 */
  notice: string[];
}

type Translate = TFunction<"translation", undefined>;

/** 情景对比 8 指标行序（= ScenarioPanel METRIC_KEYS 同序——computeColumn values[] 行序；
 *  标签键复用屏显同名键；算式本体经 computeColumn 单源复用，此处只列标签行序、禁重排） */
const REPORT_METRIC_KEYS = [
  "scenario.metricCritical",
  "scenario.metricRentalNet",
  "scenario.metricPayback",
  "scenario.metricPension",
  "scenario.metricCoverage",
  "scenario.metricNetIncome",
  "scenario.metricSustainable",
  "scenario.metricSaving",
] as const;

/** 核证等级 → i18n 键（fields.tsx VERIFICATION 同款静态映射，禁模板串拼键） */
const VERIFICATION_KEY: Record<LensVerification, string> = {
  official: "insights.tagOfficial",
  media: "insights.tagMedia",
  video: "insights.tagVideo",
  snapshot: "insights.tagSnapshot",
};

/** MC 支取策略枚举 → i18n 键（缺省 fixed 与面板同口径，禁模板串拼键） */
const STRATEGY_KEY: Record<string, string> = {
  fixed: "mc.strategyFixed",
  threshold: "mc.strategyThreshold",
  percent: "mc.strategyPercent",
};

/** P9 基准列伪条目 id（ScenarioPanel BASE_COL_ID 同值；不入 entries、不入情景库） */
const REPORT_BASE_COL_ID = "__base__";

/** 金额展示换算与 useMoney 同源（p4-spec §3.4）：getRates 模块级缓存去重（CNY canonical
 *  直通不请求）；rate null = 符号-only 回退（与面板同口径） */
async function moneyFormatters(displayCode: string): Promise<{
  money: (v: number) => string;
  moneyFixed: (v: number) => string;
}> {
  const rate = displayCode === "CNY" ? 1 : pickRate((await getRates()).rates, displayCode);
  const symbol = currencySymbol(displayCode);
  return {
    money: (v: number) => formatMoney(rate !== null ? cnyToDisplay(v, rate) : v, symbol),
    moneyFixed: (v: number) => formatMoneyFixed(rate !== null ? cnyToDisplay(v, rate) : v, symbol),
  };
}

/** 报告数据组装（打印触发帧一次性现算；spec §3.2 全量 < 200ms 裁定路径——实测值由
 *  调用方经 data-assemble-ms 登记，超线时改分区现算须回本函数拆分，禁在组件内补算）。
 *  wasm 未就绪（notReady）显式占位 report.lifeNotReady，不静默。 */
export async function assemblePlanReport(t: Translate): Promise<PlanReportData> {
  const t0 = performance.now();
  const s = useCalculatorStore.getState();
  const { money, moneyFixed } = await moneyFormatters(s.currency.display);
  const pct = (v: number) => `${formatNumber(v, 1)}%`;
  const int = (v: number) => formatNumber(v, 0);
  const years = (v: number) => `${int(v)} ${t("units.yearUnit")}`;
  const ages = (v: number) => `${int(v)} ${t("units.ageUnit")}`;
  const dash = "—";
  const baseline = s.baselineInputs;
  // 有效输入与面板同口径（H-06 单源纪律：锁态键取 baseline 派生值，禁直读切片原值）
  const accEff = effectiveAccumulationSim(s.accumulationInputs, baseline, {
    expense: s.accExpenseSynced,
    means: s.accMeansSynced,
  });
  // 自由刻度参考线一次现算、三处消费：自由刻度区 / 积累目标值联动（accTargetSynced）/
  // MC 资产联动解析（resolveMcAssets ②态取 criticalValue）
  const baselineRes = await calcBaseline(baseline);
  const criticalValue = baselineRes.ok ? baselineRes.data.criticalValue : null;
  const accTarget = s.accumulationTargetSynced && criticalValue !== null ? criticalValue : accEff.targetValue;
  const mcEff = effectiveMonteCarlo(s.monteCarloInputs, baseline, {
    means: s.mcMeansSynced,
    spend: s.mcSpendSynced,
    assets: s.mcAssetsSynced
      ? resolveMcAssets(s.progressInputs.currentAssets, criticalValue, s.monteCarloInputs.currentAssets)
      : undefined,
  });
  const strategyLabel = t(STRATEGY_KEY[mcEff.strategy ?? "fixed"] ?? "mc.strategyFixed");

  // —— 参数汇总表（基线 + 养老金 + 积累 + MC + 税务 + 贷款 + 收租；组题复用宿主标题键） ——
  const params: ReportParamGroup[] = [
    {
      title: t("basic.inputTitle"),
      rows: [
        { label: t("basic.monthlyExpense"), value: money(baseline.monthlyExpense) },
        { label: t("basic.nominalReturn"), value: pct(baseline.nominalReturnPct) },
        { label: t("basic.inflation"), value: pct(baseline.inflationPct) },
        { label: t("basic.childCount"), value: int(baseline.childCount) },
        { label: t("basic.childCost"), value: money(baseline.costPerChild) },
        { label: t("basic.healthReserve"), value: money(baseline.healthReserve) },
        { label: t("basic.majorInvestment"), value: money(baseline.majorInvestment) },
        {
          label: t("progress.assetsLabel"),
          value: s.progressInputs.currentAssets > 0 ? money(s.progressInputs.currentAssets) : dash,
        },
      ],
    },
    {
      title: t("advanced.pensionTitle"),
      rows: [
        { label: t("pension.currentAge"), value: ages(s.pensionInputs.currentAge) },
        { label: t("pension.retireAge"), value: ages(s.pensionInputs.retireAge) },
        { label: t("pension.targetRetireAge"), value: ages(s.pensionInputs.targetRetireAge) },
        { label: t("pension.contribYears"), value: years(s.pensionInputs.contribYears) },
        { label: t("pension.contribIndex"), value: formatNumber(s.pensionInputs.contribIndex, 2) },
        { label: t("pension.accountBalance"), value: money(s.pensionInputs.accountBalance) },
        // P22-A3：未来记账利率（百分点，默认 2）——数值经 spread 随 pension 切片自动
        // 进入 calcLifecycle 现算（snapshot 读取面，无独立依赖登记项）
        { label: t("pension.accountRate"), value: pct(s.pensionInputs.accountRatePct) },
        { label: t("pension.avgWage"), value: money(s.pensionInputs.avgMonthlyWage) },
        {
          label: t("pension.monthsDivisor"),
          value: `${int(effectiveMonthsDivisor(s.pensionInputs.monthsDivisor, s.pensionInputs.retireAge, s.pensionMonthsSynced))} ${t("pension.monthsUnit")}`,
        },
      ],
    },
    {
      title: t("advanced.accumulationTitle"),
      rows: [
        { label: t("accumulation.currentAssets"), value: money(accEff.currentAssets) },
        { label: t("accumulation.monthlyIncome"), value: money(accEff.monthlyIncome) },
        { label: t("accumulation.monthlyExpense"), value: money(accEff.monthlyExpense) },
        { label: t("accumulation.targetValue"), value: money(accTarget) },
      ],
    },
    {
      title: t("advanced.mcTitle"),
      rows: [
        { label: t("mc.currentAssets"), value: money(mcEff.currentAssets) },
        { label: t("mc.annualSpend"), value: money(mcEff.annualSpend) },
        { label: t("mc.returnMean"), value: pct(mcEff.nominalReturnMeanPct) },
        { label: t("mc.returnStd"), value: pct(mcEff.nominalReturnStdPct) },
        { label: t("mc.inflationMean"), value: pct(mcEff.inflationMeanPct) },
        { label: t("mc.inflationStd"), value: pct(mcEff.inflationStdPct) },
        { label: t("mc.years"), value: int(mcEff.years) },
        { label: t("mc.paths"), value: int(mcEff.paths) },
        { label: t("mc.seed"), value: int(mcEff.seed) },
      ],
    },
    {
      title: t("advanced.taxTitle"),
      rows: [{ label: t("tax.grossIncome"), value: money(s.taxInputs.grossAnnualIncome) }],
    },
    {
      title: t("advanced.loanTitle"),
      rows: [
        { label: t("loan.principal"), value: money(s.loanInputs.principal) },
        { label: t("loan.annualRate"), value: pct(s.loanInputs.annualRatePct) },
        { label: t("loan.years"), value: years(s.loanInputs.years) },
        {
          label: t("loan.repayMethod"),
          value: t(s.loanInputs.method === "equal_principal" ? "loan.equalPrincipal" : "loan.equalPayment"),
        },
      ],
    },
    {
      title: t("advanced.rentalTitle"),
      rows: [
        { label: t("rental.price"), value: money(s.rentalInputs.price) },
        { label: t("rental.downPayment"), value: pct(s.rentalInputs.downPaymentPct) },
        { label: t("rental.loanRate"), value: pct(s.rentalInputs.loanAnnualRatePct) },
        { label: t("rental.loanYears"), value: years(s.rentalInputs.loanYears) },
        { label: t("rental.monthlyRent"), value: money(s.rentalInputs.monthlyRent) },
        { label: t("rental.vacancy"), value: pct(s.rentalInputs.vacancyRatePct) },
        { label: t("rental.maintenance"), value: pct(s.rentalInputs.maintenanceAnnualRatePct) },
        { label: t("rental.propertyFee"), value: money(s.rentalInputs.propertyFeeMonthly) },
        { label: t("rental.otherCost"), value: money(s.rentalInputs.otherAnnualCost) },
        { label: t("rental.rentTax"), value: pct(s.rentalInputs.rentTaxRatePct) },
      ],
    },
  ];

  // —— 自由刻度区（calcBaseline 现算读数 + 构成明细；错误分支显式占位不静默——
  //    ok=true 恒 error=""，业务错误（如实际回报 ≤ 0）走 ok:false 分支显示引擎错误句） ——
  const freedomRows: ReportRow[] = baselineRes.ok
    ? [
        { label: t("scenario.metricCritical"), value: money(baselineRes.data.criticalValue) },
        { label: t("basic.criticalExactLabel"), value: money(baselineRes.data.criticalValueExact) },
        { label: t("basic.multiplierExactLabel"), value: formatNumber(baselineRes.data.multiplierExact, 1) },
        { label: t("basic.rowMultiplier"), value: money(baseline.monthlyExpense * baselineRes.data.multiplier) },
        {
          label: t("basic.rowChildren", { children: int(baseline.childCount) }),
          value: money(baseline.childCount * baseline.costPerChild),
        },
        { label: t("basic.rowHealth"), value: money(baseline.healthReserve) },
        { label: t("basic.rowMajor"), value: money(baseline.majorInvestment) },
      ]
    : [];
  const freedom = {
    ok: baselineRes.ok,
    rows: freedomRows,
    message: baselineRes.ok ? "" : baselineRes.notReady ? t("report.lifeNotReady") : baselineRes.error,
  };

  // —— 人生轨迹区（calcLifecycle 现算，finance.ts:1090；入参与 LifeTrajectoryCard 同构：
  //    monthsDivisor 联动 + 目标值联动 + 事件切片，禁两处内联重推） ——
  const effMonths = effectiveMonthsDivisor(
    s.pensionInputs.monthsDivisor,
    s.pensionInputs.retireAge,
    s.pensionMonthsSynced,
  );
  const lifeRes = await calcLifecycle({
    base: s.baselineInputs,
    accum: { ...accEff, targetValue: accTarget },
    pension: { ...s.pensionInputs, monthsDivisor: effMonths },
    loan: s.loanInputs,
    rental: s.rentalInputs,
    lifeEvents: s.lifeEvents,
  });
  let lifeRows: ReportRow[] = [];
  let lifeOk = lifeRes.ok;
  let lifeMessage = "";
  if (lifeRes.ok) {
    const summary = lifeRes.data.summary;
    const timeline = lifeRes.data.timeline;
    const lastRow = timeline.length > 0 ? timeline[timeline.length - 1] : null;
    const fiRow = summary.fiFirstYear >= 1 ? timeline[summary.fiFirstYear - 1] : null;
    const fiValue =
      summary.fiFirstYear < 0
        ? t("life.fiNotReached")
        : summary.fiFirstYear === 0
          ? t("life.fiAtStart")
          : `${int(summary.fiFirstYear)} ${t("units.yearUnit")} · ${fiRow ? ages(fiRow.age) : dash}`;
    lifeRows = [
      { label: t("life.fiFirstYear"), value: fiValue },
      { label: t("life.bridgeYears"), value: years(summary.bridgeYears) },
      { label: t("life.bridgeFunding"), value: money(summary.bridgeFundingNeeded) },
      { label: t("life.pensionMonthly"), value: money(summary.pensionMonthly) },
      {
        label: t("life.finalAssets"),
        value: `${lastRow ? money(lastRow.closingAssets) : dash} · ${
          summary.depletedYear >= 1 ? t("life.depletedAt", { year: summary.depletedYear }) : t("life.survived")
        }`,
      },
    ];
    if (lifeRows.length === 0 || timeline.length === 0) lifeMessage = t("report.secLifeEmpty");
  } else {
    lifeMessage = lifeRes.notReady ? t("report.lifeNotReady") : lifeRes.error;
    lifeOk = false;
  }
  const life = { ok: lifeOk, rows: lifeRows, message: lifeMessage };

  // —— 风险实验室区（偏离登记见文件头：MC 结果为面板局部态不可跨组件读取——策略行 +
  //    mcNotRun 显式占位；MC 数值参数已入参数汇总表，此处不重复） ——
  const risk = {
    rows: [{ label: t("mc.strategy"), value: strategyLabel }],
    note: t("report.mcNotRun"),
  };

  // —— 情景对比区（computeColumn 单源复用；基准列 + 存档列顺序现算，禁并发 wasm） ——
  const entries = listScenarios();
  let table: ReportScenarioTable | null = null;
  if (entries.length > 0) {
    const pseudo: ScenarioEntry = {
      id: REPORT_BASE_COL_ID,
      name: t("scenario.baseColName"),
      payload: encodeShareState(s.buildShareState()),
      createdAt: 0,
    };
    const cols = [];
    for (const entry of [pseudo, ...entries]) {
      cols.push(await computeColumn(entry, money, moneyFixed, t("units.yearUnit")));
    }
    const usable = cols.filter((c) => c.valid);
    if (usable.length > 0) {
      table = {
        header: [t("report.thParam"), ...usable.map((c) => c.name)],
        rows: [
          { label: t("mc.annualSpend"), cells: usable.map((c) => (c.failed ? dash : c.spend)) },
          ...REPORT_METRIC_KEYS.map((key, rowIdx) => ({
            label: t(key),
            cells: usable.map((c) => (c.failed ? dash : c.values[rowIdx] ?? dash)),
          })),
        ],
      };
    }
  }
  const scenarios = { table, empty: t("report.noScenarios") };

  // —— 关键假设区：透镜台账 13 条（assumptions.ts 登记表直读；核证档并入来源格——
  //    18 键预算内无表头新键，tag 键静态映射与 fields.tsx VERIFICATION 同源） ——
  const assumptions = Object.values(LENS_REGISTRY).map((entry) => ({
    name: t(entry.hostLabelKey),
    value: t(entry.valueKey),
    source: `${t(VERIFICATION_KEY[entry.verification])} · ${t(entry.sourceKey)}`,
    year: t(entry.yearKey),
  }));

  // —— 声明区（footer 两键复用 + 打印管线说明） ——
  const notice = [t("report.dataNote"), t("app.footerDisclaimer"), t("app.footerPrivacy")];

  const title = t("report.title");
  const meta = t("report.meta", { time: formatTimestamp(new Date().toISOString(), "") });
  const assembleMs = Math.round(performance.now() - t0);
  return { assembleMs, title, meta, params, freedom, life, risk, scenarios, assumptions, notice };
}

// ---------------------------------------------------------------------------
// 挂载 / 打印编排（M-15 防分叉核心；App.tsx 与 PlanFileActions 两触发点共用）
// ---------------------------------------------------------------------------

/** 报告根挂载桥：App.tsx 经 wirePlanReportMount 注入（flushSync setState + data-wf-print
 *  门闩置撤）；data=null = 卸载（afterprint 统一走 unmountPlanReport） */
type ReportMountBridge = ((data: PlanReportData | null) => void) | null;
let mountBridge: ReportMountBridge = null;

/** App.tsx 挂载时注册（cleanup 传 null 摘除）；唯一挂载通道，禁旁路 setState */
export function wirePlanReportMount(bridge: ReportMountBridge): void {
  mountBridge = bridge;
}

/** 门闩判定：报告根在位（beforeprint 防双组装；按钮路径先挂载后 print，Chromium 在
 *  window.print() 内同步触发 beforeprint——门闩已置位即跳过） */
export function isPlanReportMounted(): boolean {
  return document.documentElement.hasAttribute("data-wf-print");
}

/** 卸载报告根 + 撤门闩（App.tsx afterprint 监听统一调用；报告根挂载点与门闩在 App.tsx） */
export function unmountPlanReport(): void {
  mountBridge?.(null);
}

/** 组装 + 挂载核心（单函数两触发点——M-15 温床防分叉登记）：组装失败 → Message 提示
 *  且不挂载、门闩不置位 → 打印自然走屏显快照旧规则（report.genFailed 回退语义） */
async function assembleAndMount(t: Translate): Promise<void> {
  try {
    const data = await assemblePlanReport(t);
    mountBridge?.(data);
  } catch {
    Message.error(t("report.genFailed"));
  }
}

/** 打印按钮路径（PlanFileActions 消费）：挂载报告根 → window.print()（浏览器此后自触发
 *  beforeprint/afterprint——挂载与卸载均由 App 侧桥与监听统一承载） */
export function printPlanReport(t: Translate): Promise<void> {
  return assembleAndMount(t).then(() => {
    window.print();
  });
}

/** beforeprint 路径（App.tsx 消费）：浏览器已进入打印流程，只组装 + 挂载报告根，
 *  不得再调 window.print()（重入打印请求）。确定性调用在核心就绪后微秒级，组装于
 *  快照前完成（实测值见报告根 data-assemble-ms，探针登记）。 */
export function preparePlanReport(t: Translate): Promise<void> {
  return assembleAndMount(t);
}

// ---------------------------------------------------------------------------
// 报告文档组件（纯只读、零交互、无输入控件；只吃 props 数据）
// ---------------------------------------------------------------------------

interface PlanReportProps {
  data: PlanReportData;
}

/** 两列读表（参数/数值） */
function ReportRowTable({ rows }: { rows: ReportRow[] }) {
  return (
    <table className="wf-report-table">
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td>{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PlanReport({ data }: PlanReportProps) {
  const { t } = useTranslation();
  return (
    <div className="wf-report" role="document" aria-label={t("report.openAria")} data-assemble-ms={data.assembleMs}>
      <h1>{data.title}</h1>
      <p className="wf-report-meta">{data.meta}</p>

      <section className="wf-report-sec">
        <h2>{t("report.secParams")}</h2>
        <div className="wf-report-params">
          {data.params.map((group) => (
            <table key={group.title} className="wf-report-table">
              <caption>{group.title}</caption>
              <tbody>
                {group.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      </section>

      <section className="wf-report-sec">
        <h2>{t("report.secFreedom")}</h2>
        {data.freedom.rows.length > 0 ? (
          <ReportRowTable rows={data.freedom.rows} />
        ) : (
          <p className="wf-report-note">{data.freedom.message}</p>
        )}
      </section>

      <section className="wf-report-sec">
        <h2>{t("report.secLife")}</h2>
        {data.life.rows.length > 0 ? (
          <ReportRowTable rows={data.life.rows} />
        ) : (
          <p className="wf-report-note">{data.life.message}</p>
        )}
      </section>

      <section className="wf-report-sec">
        <h2>{t("report.secRisk")}</h2>
        <ReportRowTable rows={data.risk.rows} />
        <p className="wf-report-note">{data.risk.note}</p>
      </section>

      <section className="wf-report-sec">
        <h2>{t("report.secScenarios")}</h2>
        {data.scenarios.table ? (
          <table className="wf-report-table wf-report-scen">
            <thead>
              <tr>
                {data.scenarios.table.header.map((head, idx) => (
                  <th key={`${idx}-${head}`} scope={idx === 0 ? "row" : "col"}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.scenarios.table.rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {row.cells.map((cell, idx) => (
                    <td key={idx}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="wf-report-note">{data.scenarios.empty}</p>
        )}
      </section>

      <section className="wf-report-sec">
        <h2>{t("report.secAssumptions")}</h2>
        <table className="wf-report-table wf-report-assump">
          <thead>
            <tr>
              <th scope="col">{t("report.thParam")}</th>
              <th scope="col">{t("report.thValue")}</th>
              <th scope="col">{t("insights.lens.sourceLabel")}</th>
              <th scope="col">{t("insights.lens.yearLabel")}</th>
            </tr>
          </thead>
          <tbody>
            {data.assumptions.map((a) => (
              <tr key={a.name}>
                <th scope="row">{a.name}</th>
                <td>{a.value}</td>
                <td>{a.source}</td>
                <td>{a.year}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="wf-report-sec">
        <h2>{t("report.secNotice")}</h2>
        {data.notice.map((line) => (
          <p key={line.slice(0, 12)} className="wf-report-note">
            {line}
          </p>
        ))}
      </section>
    </div>
  );
}

export default PlanReport;
