/**
 * ⑦ 社保养老金：简化两层公式（基础养老金 + 个人账户）估算退休后月养老金，
 * 并给出「调整后参考线」——月开销中被养老金覆盖的部分不再需要本金支撑。
 * 口径（契约 estimate_pension，见 src/wasm/bridge.ts）：输入复用基础参数卡当前值
 * 组合调用；社平工资与缴费指数不做增长假设；账户余额按未来记账利率
 * （pension.accountRatePct 字段，默认 2%/年、可改）复利至退休（P22-A3）。
 * 简化估算，不构成社保咨询（面板内固定免责文案）。
 * 文案经 react-i18next 三语化。
 */
import { Alert, Button, Descriptions, Grid, Spin, Switch, Typography } from "@arco-design/web-react";
import { Fragment, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { calcPension } from "../../services/finance";
import { formatNumber } from "../../services/format";
import { LIMITS, resolveThemeTokens } from "../../data/defaults";
import {
  effectiveMonthsDivisor,
  GENDER_GROUPS,
  legalRetirementAge,
  LIFE_TABLE_READY,
  lifeExpectancy,
  lifeTableSexOf,
  PENSION_MONTHS_TABLE,
  PENSION_WAGE_SOURCE_NOTE,
} from "../../data/pensionParams";
import type { PensionGenderGroup } from "../../data/pensionParams";
import {
  estimatePersonalPension,
  MARGINAL_RATE_OPTIONS,
} from "../../data/personalPensionParams";
import { useCalculatorStore } from "../../store/useCalculatorStore";
import { AmountField, FieldRow, FieldTip, IntField, NumberField } from "../fields";
import { SegBar, SlotBox, SlotPages, SlotPager } from "../slots";
import type { SlotBlock } from "../slots";
import { useAnimatedNumber, useFinanceCall, useIsCompactViewport, useIsNarrowViewport, useIsTightViewport, useIsWorkbenchViewport, useMoney, useShortViewport } from "../hooks";

const { Text } = Typography;
const { Col } = Grid;

export default function PensionPanel() {
  const { t, i18n } = useTranslation();
  /** S18 可见性闸宿主（hooks.ts useAnimatedNumber）：hidden/视口外暂停 rAF（§6 红线 2） */
  const hostRef = useRef<HTMLDivElement>(null);
  const pensionInputs = useCalculatorStore((s) => s.pensionInputs);
  const setPensionInputs = useCalculatorStore((s) => s.setPensionInputs);
  /** P22-B B2：个人养老金切片（独立显示层——本面板唯一消费点，不进任何引擎入参） */
  const personalPension = useCalculatorStore((s) => s.personalPensionInputs);
  const setPersonalPension = useCalculatorStore((s) => s.setPersonalPensionInputs);
  const monthsSynced = useCalculatorStore((s) => s.pensionMonthsSynced);
  const setPensionMonthsSynced = useCalculatorStore((s) => s.setPensionMonthsSynced);
  const baseline = useCalculatorStore((s) => s.baselineInputs);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  const colorBlindFriendly = useCalculatorStore((s) => s.colorBlindFriendly);
  const theme = useCalculatorStore((s) => s.theme);
  /** ⑤ 金额展示绑定（p4-spec §3.4）：两层养老金与调整后参考线经展示币种换算；rate null = 符号-only */
  const { symbol, money, display } = useMoney(displayCode);
  const rate = display.rate;
  /** 窄视口下结果 Descriptions 切纵向堆叠（标签上/值下） */
  const isNarrow = useIsNarrowViewport();
  /** V-V3（P7.1 视觉验收）：双栏右栏容器 ~618px 装不下 md:2 表宽（实测 757px 裁切、
   *  个人账户养老金与覆盖率两格不可见）——workbench 形态三张结果表切单列 + fixed
   *  布局（P5 BreakdownTable 同款先例），窄视口维持纵向堆叠既有口径 */
  const isWorkbench = useIsWorkbenchViewport();
  /** 覆盖率满额行的涨色：经主题解析函数取解析值（不感知主题，见设计规范第 8 节口径） */
  const themeTokens = resolveThemeTokens(theme, colorBlindFriendly);

  /**
   * 计发月数联动：联动中按退休年龄查数据层对照表；对照表未收录的退休年龄回落用户手填值。
   * 同步按钮点击序号作为计发月数字段的 key（epoch 重挂载方案，模式同 AccumulationPanel
   * 的目标值联动）：Arco InputNumber 键入后不再跟随外部受控值重绘输入框，恢复联动时
   * 须重挂载重置其内部态才能回填表值。
   */
  const [monthsSyncEpoch, setMonthsSyncEpoch] = useState(0);
  const effectiveMonths = effectiveMonthsDivisor(
    pensionInputs.monthsDivisor,
    pensionInputs.retireAge,
    monthsSynced,
  );

  /** P22-A2 法定退休年龄推演行——出生年月/性别组为组件本地态（隐私裁定：出生日期属
   * 敏感信息，不入 store、不入分享载荷、不入计划文件，卸载即忘；1970-01/男为示例
   * 初值非用户数据）。推演只产「建议 + 填入领取」：填入领取取整岁下限（floor）写
   * retireAge（法定领取年龄=计发月数联动真源，联动中计发月数自动回表值），非整岁
   * 计发月数属政策真空由 FieldTip 声明；targetRetireAge（想停止工作的年龄）手填
   * 值零触碰（wasm 零改动）。 */
  const [birthYear, setBirthYear] = useState(1970);
  const [birthMonth, setBirthMonth] = useState(1);
  const [genderGroup, setGenderGroup] = useState<PensionGenderGroup>("male");
  const legalAge = legalRetirementAge(birthYear, birthMonth, genderGroup);

  /** P22-B B1 档 a「预期余命展示」（INFO 级，p22b-spec §2.4）：性别组→表键映射
   *  （lifeTableSexOf：female55/female50 共用女性表）+ pensionInputs.currentAge →
   *  生命表参考行——只读展示零算路（不进 estimate_pension / assembleTimeline）；
   *  余命只按当前年龄算，不用出生年反推 cohort（表为 2025 时点截面口径，cohort 外推
   *  无据——过度建模否决登记 §2.5）。表置空态（补采前）LIFE_TABLE_READY = false →
   *  lifeExpectancy 返回 NaN → 零渲染（结构先行可合入，组 R 显式 skip）。 */
  const lifeLeRaw = lifeExpectancy(lifeTableSexOf(genderGroup), pensionInputs.currentAge);
  const lifeLeRow =
    LIFE_TABLE_READY && Number.isFinite(lifeLeRaw) ? (
      <div>
        <Text type="secondary" className="wf-nowrap">
          {t("pension.lifeExpectancyRef", {
            sexLabel: t(GENDER_GROUPS[genderGroup].labelKey),
            age: pensionInputs.currentAge,
            le: formatNumber(lifeLeRaw, 1),
            toAge: pensionInputs.currentAge + Math.round(lifeLeRaw),
          })}
          {/* 口径注全文 tooltip（FieldTip 折行档不入预算——legalAgeFloorTip 先例同形态） */}
          <FieldTip text={t("pension.lifeTableNote")} />
        </Text>
      </div>
    ) : null;

  /** P22-C（提前退 vs 延迟退，2026-12-11）：三领取年龄卡对比——弹性窗口两端 + 法定，
   *  各自 calcPension 现算（retireAge=卡年龄、月数查全表、记账利率经 future_rate_pct
   *  随 years_to_retire 自动生效——弹性延迟卡会额外体现更长的账户增值窗口）；点击
   *  触发（确定性、串行、不碰 MC——runRecon 同款纪律）。展示层零锚点漂移；birth/
   *  gender 读 A2 推演行本地态（隐私裁定同源：不入 store）。失败/未就绪可重试
   *  （failed 相位保持可点——A2 同款）；诊断经 window.__compareErr（terser 不剥）。 */
  const [comparePhase, setComparePhase] = useState<"idle" | "running" | "done" | "failed" | "notReady">("idle");
  const [compareCards, setCompareCards] = useState<Array<{ label: string; age: number; months: number; monthly: number }>>([]);
  const runClaimCompare = () => {
    if (!legalAge) return;
    setComparePhase("running");
    const ages = [...new Set([legalAge.elasticMin, legalAge.ageYears, legalAge.elasticMax])]
      .filter((a) => a >= 40 && a <= 70)
      .sort((a, b) => a - b);
    const labelOf = (age: number) =>
      age === legalAge.ageYears ? t("pension.compareLegal") : age < legalAge.ageYears ? t("pension.compareEarliest") : t("pension.compareLatest");
    (async () => {
      try {
        const cards: Array<{ label: string; age: number; months: number; monthly: number }> = [];
        for (const age of ages) {
          const months = PENSION_MONTHS_TABLE[age] ?? pensionInputs.monthsDivisor;
          const res = await calcPension({ ...baseline, ...pensionInputs, retireAge: age, monthsDivisor: months });
          if (!res.ok) throw new Error(res.notReady ? "WASM_NOT_READY" : res.error);
          cards.push({ label: labelOf(age), age, months, monthly: Number(res.data.pensionMonthly) });
        }
        setCompareCards(cards);
        setComparePhase("done");
      } catch (e) {
        (window as unknown as { __compareErr?: string }).__compareErr = String(e);
        setComparePhase(e instanceof Error && e.message === "WASM_NOT_READY" ? "notReady" : "failed");
      }
    })();
  };

  /** 组合调用：调整后参考线跟随基础参数卡当前值（单一事实来源）；计发月数必须传当刻
   * 联动值 effectiveMonths（不得直传 store 旧值，否则「恢复联动」后展示表值、计算仍按
   * 旧值，出现展示与计算口径漂移——先例即 AccumulationPanel 运行时取当刻联动目标值提交） */
  const { loading, result } = useFinanceCall(
    () => calcPension({ ...baseline, ...pensionInputs, monthsDivisor: effectiveMonths }),
    [baseline, pensionInputs, effectiveMonths],
    { debounceMs: 300 },
  );

  const data = result?.ok === true ? result.data : null;
  const serviceError = result && !result.ok ? result.error : null;
  /** P22-B B2 个人养老金闭式测算（展示层纯函数，永不抛出）：缴费年数取产品真值
   *  data.yearsToRetire（与社保账户增值窗口同一 n——retire > current 硬约束同源），
   *  结果未就绪时按面板输入差值回落（estimatePersonalPension 内部钳 n ≥ 1）。 */
  const ppYears = data
    ? data.yearsToRetire
    : Math.max(1, pensionInputs.retireAge - pensionInputs.currentAge);
  const ppEstimate = estimatePersonalPension(personalPension, ppYears);
  /** 六读数行（净额加粗为主读数；净优势为负 = 3% 档人群纯锁流动性——跌色语义承载） */
  const ppRows = [
    { label: t("pp.balanceAtRetire"), value: <span className="wf-nowrap">{money(ppEstimate.balanceAtRetire)}</span> },
    { label: t("pp.withdrawalTax"), value: <span className="wf-nowrap">{money(ppEstimate.withdrawalTax)}</span> },
    {
      label: t("pp.netAmount"),
      value: (
        <Text bold className="wf-nowrap">
          {money(ppEstimate.netAmount)}
        </Text>
      ),
    },
    { label: t("pp.annualSaving"), value: <span className="wf-nowrap">{money(ppEstimate.annualSaving)}</span> },
    { label: t("pp.totalSaving"), value: <span className="wf-nowrap">{money(ppEstimate.totalSaving)}</span> },
    {
      label: t("pp.netAdvantage"),
      value: (
        <Text bold className="wf-nowrap" style={ppEstimate.netAdvantage < 0 ? { color: themeTokens.fall } : undefined}>
          {money(ppEstimate.netAdvantage)}
        </Text>
      ),
    },
  ];
  /** P22-B B2 收口（2026-12-11）：读数表形态入参（原流式块口径随迁——V-V3 桌面单列
   *  fixed / 窄档纵排）+ 三字段元素单源（content 与 parts 拆分单元共用同一元素描述，
   *  避免内联组件身份漂移致 InputNumber 键入期重挂失焦） */
  const ppTbl = {
    border: true,
    size: "small",
    layout: (isNarrow ? "vertical" : "horizontal") as "vertical" | "horizontal",
    column: (isWorkbench || isNarrow ? 1 : 2) as 1 | 2,
    tableLayout: (isWorkbench ? "fixed" : "auto") as "fixed" | "auto",
  } as const;
  const ppAnnualField = (
    <NumberField
      xs={12}
      md={12}
      thousands
      label={t("pp.annualContribution")}
      tooltip={t("pp.annualContributionTooltip")}
      value={personalPension.annualContribution}
      onChange={(v) => setPersonalPension({ annualContribution: v })}
      prefix={symbol}
      suffix={displayCode === "CNY" ? t("units.yuan") : undefined}
      convertRate={rate}
      limit={LIMITS.annualContribution}
    />
  );
  const ppMarginalField = (
    <Col xs={24} md={24}>
      <div className="wf-field">
        <div className="wf-field-label">
          <Text bold>{t("pp.marginalRate")}</Text>
          <FieldTip text={t("pp.marginalRateTooltip")} />
        </div>
        <SegBar
          name="wf-pp-marginal-rate"
          ariaLabel={t("pp.marginalRate")}
          value={String(personalPension.marginalTaxRatePct)}
          onChange={(v: string) => setPersonalPension({ marginalTaxRatePct: Number(v) })}
          options={MARGINAL_RATE_OPTIONS.map((r) => ({ value: String(r), label: `${r}%` }))}
        />
      </div>
    </Col>
  );
  const ppReturnField = (
    <NumberField
      xs={12}
      md={12}
      label={t("pp.returnPct")}
      tooltip={t("pp.returnPctTooltip")}
      value={personalPension.returnPct}
      onChange={(v) => setPersonalPension({ returnPct: v })}
      limit={LIMITS.returnPct}
      suffix="%"
    />
  );
  /** 开态读数拆分单元（单行 Descriptions 逐行可拆——SlotPages 深矮/紧档按实际槽高续排；
   *  末行并挂口径注，注不孤页） */
  const ppReadingParts: React.ReactNode[] = ppRows.map((_, i) => (
    <Descriptions key={`ppr${i}`} {...ppTbl} data={ppRows.slice(i, i + 1)} />
  ));
  ppReadingParts[ppReadingParts.length - 1] = (
    <Fragment key="ppr-note">
      <Descriptions {...ppTbl} data={ppRows.slice(ppRows.length - 1)} />
      <Text type="secondary" className="wf-panel-note">
        {t("pp.caliberNote")}
      </Text>
    </Fragment>
  );
  /** 开态结果槽块集（P22-B B2 收口——见 outBlocks 尾注记）：命名单源，
   *  outBlocks 尾部经 personalPension.enabled ? ( 三元闸条件并入（check-data S6-1
   *  静态锚逐字匹配代码行——注释承载不算数） */
  const ppSlotBlocks: SlotBlock[] = [
    {
      key: "pp-inputs",
      content: (
        <div className="wf-slot-fields wf-pp-inputs">
          {ppAnnualField}
          {ppMarginalField}
          {ppReturnField}
        </div>
      ),
      parts: [
        <div key="ppi0" className="wf-slot-fields wf-pp-inputs">
          {ppAnnualField}
        </div>,
        <div key="ppi1" className="wf-slot-fields wf-pp-inputs">
          {ppMarginalField}
        </div>,
        <div key="ppi2" className="wf-slot-fields wf-pp-inputs">
          {ppReturnField}
        </div>,
      ],
    },
    {
      key: "pp-reading",
      content: (
        <>
          <Descriptions {...ppTbl} data={ppRows} />
          <Text type="secondary" className="wf-panel-note">
            {t("pp.caliberNote")}
          </Text>
        </>
      ),
      parts: ppReadingParts,
    },
  ];
  /** S18 面板主数渐近滚动（p6-spec §2）：rAF 中间帧只进显示值、永不进 store（§6 红线 2） */
  const animatedPensionMonthly = useAnimatedNumber(data?.pensionMonthly ?? 0, undefined, hostRef);
  /** P10 槽契约（§1.2 L4/L5；life 与 pro 两宿主共用）：结果 ⇄ 参数两态等高互换，
   *  超行走槽内分页（§9 对比表槽分页先例同款） */
  const [slot, setSlot] = useState<"out" | "params" | "compare">("out");
  const [paramPage, setParamPage] = useState(0);
  /** P22-B 收口（2026-12-11）：紧档（≤479.9 = global.css「≤480 压缩套件」媒体界同界）
   *  参数分页折叠——320×568 实测两页装配的页 1 内容 301 > 槽 221（标签+tip 双行 67/68、
   *  触屏分页器 44 满高；P22-A2 注记「紧凑档随既有分页折叠」的本块承载）。紧档六页装配
   *  后各页 110–180px 全数入槽；>480 两页既有口径零变化（组页条件回读同值，桌面 DOM
   *  与既有逐字节同构）。paramPage 跨档钳制（缩窗不落空页）。 */
  const isTight = useIsTightViewport();
  const paramsTotal = isTight ? 6 : 2;
  const paramPageSafe = Math.min(paramPage, paramsTotal - 1);
  /** 第 2 轮验收 F-03：窄宽/矮高档（≤480 紧档 ∨ H<850 深矮档）结果表横向布局的标签/值
   *  争宽致行高 57–109px，375×812 主表页 dy=119、调整表页 dy=153。该档改纵排
   *  （layout vertical：label 上、value 下，整行宽承载）+ 结果分页加深（主表 5 行拆
   *  2+2+1，调整/桥接/覆盖文本各自成页）——页数随档收敛、页码钳制。桌面三页不变。 */
  const stackedTier = useIsCompactViewport() || useShortViewport();
  /** 纵排（标签行 / 值行交替，每对 58px）仅用于窄宽档与双栏右列（容器 ~350–618px，
   *  V-V3 口径）；宽堆叠档（1093×508：pane 1027 宽、槽 137）改横排（标签|值同行，每行
   *  29px）——量测装页实测纵排使主表整表 175px、两字段 59px 即满页（8 页 × 59px） */
  const verticalTier = useIsCompactViewport() || (useShortViewport() && isWorkbench);

  const resultOpacity = { opacity: loading ? 0.45 : 1 } as const;
  /** P10 §8 尺寸回收：三张结果表共用同一形态入参（展开注入；防抖降透明随表） */
  const tbl = {
    border: true,
    size: "small",
    style: resultOpacity,
    layout: (verticalTier ? "vertical" : "horizontal") as "vertical" | "horizontal",
    /* 量测装页前置（2026-12-04）：断点对象 { xs: 1, md: 2 } 改等值数值——组件库响应式
       列数在挂载首帧按 xs 渲染、effect 后才切 md，槽内量测（layout effect）落在首帧
       会把整表量成单列高（1093×508 实测 6 页 × 59px）；md 断点 768 与 isNarrow 同界 */
    column: (isWorkbench || isNarrow ? 1 : 2) as 1 | 2,
    tableLayout: (isWorkbench ? "fixed" : "auto") as "fixed" | "auto",
  } as const;
  /** 第 2 轮验收 F-03：结果行数据化（三表行元素单源），供分档分页切片。
   *  行类型按 arco DescriptionsItem 渲染口径（label/value 均为 ReactNode）。 */
  const mainData: Array<{ label: React.ReactNode; value: React.ReactNode }> = data
    ? [
        {
          label: t("pension.monthlyPension"),
          value: (
            <Text bold className="wf-nowrap">
              {money(animatedPensionMonthly)}
            </Text>
          ),
        },
        { label: t("pension.basicPart"), value: <span className="wf-nowrap">{money(data.basicPensionMonthly)}</span> },
        { label: t("pension.accountPart"), value: <span className="wf-nowrap">{money(data.accountPensionMonthly)}</span> },
        { label: t("pension.yearsToRetire"), value: `${data.yearsToRetire} ${t("units.yearUnit")}` },
        { label: t("pension.monthsUsed"), value: `${effectiveMonths} ${t("pension.monthsUnit")}` },
      ]
    : [];
  /** P16 §7-2 R1 分页律（2026-12-04）：结果槽改量测装页（SlotPages）——三张结果表作为
   *  顺序内容块按该视口实际可用高度贪心并页（N = 最小页数，末页不足 1/3 时均衡重分配）；
   *  整表放不进剩余空白时按行拆分续排（表题恒随首行）。退役原「窄宽/深矮档固定 5 页 /
   *  桌面 3 页」静态切页（walk 探针实测：1093×508 槽 137 三页各 59px、1920×947 槽 587
   *  三页各 146px、375×667 调整表页 206>164 / 320×568 全页 121>95 静默裁切——断点
   *  静态切页在不同槽高下必然欠页或超页）。数据未就绪不渲染（防分页落空页）。 */
  const adjData = data
    ? [
        {
          label: t("pension.adjustedExpense"),
          value: <span className="wf-nowrap">{money(data.adjustedMonthlyExpense)}</span>,
        },
        {
          label: t("pension.adjustedCritical"),
          value: (
            <Text bold className="wf-nowrap">
              {money(data.adjustedCriticalValue)}
            </Text>
          ),
        },
        {
          // 覆盖率是倍率不是百分点：× 100 后按一位小数渲染（如 0.95 → 95%）
          label: t("pension.coverage"),
          value: <span className="wf-nowrap">{`${formatNumber(data.coverageRatio * 100, 1)}%`}</span>,
        },
      ]
    : [];
  const coverageFull =
    data && data.coverageRatio >= 1 ? (
      <Text bold style={{ color: themeTokens.rise }}>
        {t("pension.coverageFull")}
      </Text>
    ) : null;
  // P5 §5 冗长治理：coverageHint + resultNote 合并键，估算口径一句话内联。
  // 紧档（stackedTier）口径注 sr-only——调整表 en 纵排页在 375×667 槽边界收口的
  // 既有口径；注转 sr-only 后零布局高度（读屏可达）
  const coverageNote = (
    <Text type="secondary" className={stackedTier ? "wf-panel-note wf-sr-only" : "wf-panel-note"}>
      {t("pension.coverageNote")}
    </Text>
  );
  const hasBridge = !!data && data.bridgeYears > 0;
  const bridgeData = data
    ? [
        { label: t("pension.bridgeYearsLabel"), value: `${data.bridgeYears} ${t("units.yearUnit")}` },
        {
          label: t("pension.bridgeFundingLabel"),
          value: (
            <Text bold className="wf-nowrap">
              {money(data.bridgeFundingNeeded)}
            </Text>
          ),
        },
      ]
    : [];
  const bridgeNoteText = hasBridge ? t("pension.bridgeNote") : t("pension.coverageNote");
  const outBlocks: SlotBlock[] = data
    ? [
        {
          key: "main",
          content: <Descriptions {...tbl} data={mainData} />,
          parts: mainData.map((_, i) => (
            <Descriptions key={i} {...tbl} data={mainData.slice(i, i + 1)} />
          )),
        },
        {
          key: "adj",
          content: (
            <>
              <Descriptions {...tbl} title={t("pension.adjustedTitle")} data={adjData} />
              {coverageFull}
              {coverageNote}
            </>
          ),
          parts: [
            <Descriptions key="a0" {...tbl} title={t("pension.adjustedTitle")} data={adjData.slice(0, 1)} />,
            <Descriptions key="a1" {...tbl} data={adjData.slice(1, 2)} />,
            <Fragment key="a2">
              <Descriptions {...tbl} data={adjData.slice(2, 3)} />
              {coverageFull}
              {coverageNote}
            </Fragment>,
          ],
        },
        hasBridge
          ? {
              key: "bridge",
              content: (
                <>
                  {/* P7/P0-1 桥接块（§4.2）：bridgeYears > 0 才渲染（缺省 = 0 不占位） */}
                  <Descriptions {...tbl} title={t("pension.bridgeTitle")} data={bridgeData} />
                  <Text type="secondary" className="wf-panel-note">
                    {bridgeNoteText}
                  </Text>
                </>
              ),
              parts: [
                <Descriptions key="b0" {...tbl} title={t("pension.bridgeTitle")} data={bridgeData.slice(0, 1)} />,
                <Fragment key="b1">
                  <Descriptions {...tbl} data={bridgeData.slice(1, 2)} />
                  <Text type="secondary" className="wf-panel-note">
                    {bridgeNoteText}
                  </Text>
                </Fragment>,
              ],
            }
          : {
              key: "tail",
              content: (
                <Text type="secondary" className="wf-panel-note">
                  {bridgeNoteText}
                </Text>
              ),
            },
        /* P22-B B2 收口（2026-12-11）：开态 3 字段 + 6 读数 + 口径注回归结果槽
           （p22b-spec §3.5 原设计「结果槽新块（enabled 才渲染）SlotPages 分页消化」）
           ——原「流式布局承载」登记撤销：1366×635 深矮档面板宿主仅 398px、流式开态块
           387px 几何不可容（.wf-slot 被 flex 压至 0、哨兵必挂）。关态零漂移语义不变
           （默认关 = 块集零新增）。personalPension.enabled ? ( 静态锚 = check-data S6-1，
           代码行逐字匹配） */
        ...(personalPension.enabled ? (ppSlotBlocks) : []),
      ]
    : [];


  return (
    <div ref={hostRef} className="wf-pension-panel">
      {/* 说明行：两层公式 + 简化口径（固定读数区，P10 L3 前置行） */}
      <Text type="secondary" className="wf-panel-head-note">
        {t("pension.formulaNote")}
      </Text>
      {loading ? <Spin size={14} /> : null}
      {serviceError ? <Alert type="error" style={{ marginTop: 4 }} content={serviceError} /> : null}

      {/* L4 槽切换条（复用 atlas.slotChart / atlas.slotParams，零新键） */}
      <SegBar
        name="wf-pension-slot"
        ariaLabel={t("advanced.pensionTitle")}
        value={slot}
        onChange={(v: string) => setSlot(v as "out" | "params" | "compare")}
        options={[
          { value: "out", label: t("atlas.slotChart") },
          { value: "params", label: t("atlas.slotParams") },
          { value: "compare", label: t("pension.claimCompareTitle") },
        ]}
      />
      <SlotBox height={200}>
        {slot === "out" ? (
          /* 防抖窗口内金额来自上一轮 wasm 结果；loading 期间整表降透明度（既有口径）。
             量测装页（SlotPages）：块与拆分单元见 outBlocks 注记 */
          data ? (
            <SlotPages
              label={t("advanced.pensionTitle")}
              remeasureKey={`${loading ? 1 : 0}${data ? 1 : 0}|${displayCode}|${i18n.language}|${personalPension.enabled ? 1 : 0}`}
              blocks={outBlocks}
            />
          ) : null
        ) : slot === "compare" ? (
          /* P22-C 提前 vs 延迟三卡对比：按 A2 推演弹性窗口 [最早, 法定, 最晚] 各自
             calcPension 现算（retireAge=卡年龄、月数查全表、记账利率随 years_to_retire
             自动生效）；on-demand 点击触发（确定性、串行、不碰 MC）。行 = 卡标签（含
             领取年龄）→ 月养老金（money 币种换算同主读数）+ 计发月数括注。 */
          <div className="wf-slot-body">
            <div className="wf-entry-sec">
              <div className="wf-entry-reading">
                <Text type="secondary" className="wf-insights-body">{t("pension.claimCompareIntro")}</Text>
              </div>
            </div>
            {comparePhase === "notReady" ? (
              <Text type="secondary" role="alert">{t("report.lifeNotReady")}</Text>
            ) : null}
            {compareCards.length > 0 ? (
              <Descriptions
                {...tbl}
                column={1}
                data={compareCards.map((c) => ({
                  label: `${c.label} · ${c.age}${t("units.ageUnit")}`,
                  value: `${t("pension.monthlyPension")} ${money(c.monthly)}（${c.months} ${t("pension.monthsUnit")}）`,
                }))}
              />
            ) : null}
            <Button
              size="small"
              className="wf-pressable"
              loading={comparePhase === "running"}
              disabled={comparePhase === "running" || comparePhase === "notReady" || !legalAge}
              onClick={runClaimCompare}
            >
              {t("pension.claimCompareRun")}
            </Button>
          </div>
        ) : (
          <div className="wf-slot-body">
            {/* 参数槽分页：桌面两页 / 紧档（≤479.9）六页折叠（见 paramsTotal 注记）——
                9 字段两列紧凑栅格（xs=12 与视口断点解耦——§1.1 F8 槽内口径） */}
            <div className="wf-slot-fields">
              {paramPageSafe === 0 ? (
                <>
                  <IntField
                    xs={12}
                    md={12}
                    label={t("pension.currentAge")}
                    tooltip={t("pension.currentAgeTooltip")}
                    value={pensionInputs.currentAge}
                    onChange={(v) => setPensionInputs({ currentAge: v })}
                    suffix={t("units.yearUnit")}
                  />
                  <IntField
                    xs={12}
                    md={12}
                    label={
                      <span>
                        {t("pension.retireAge")}
                        {/* P10 槽态：延迟退休口径长 hint 下沉 FieldTip（信息路径零丢失） */}
                        <FieldTip text={t("pension.retireAgeDelayNote")} />
                      </span>
                    }
                    tooltip={t("pension.retireAgeTooltip")}
                    value={pensionInputs.retireAge}
                    onChange={(v) => setPensionInputs({ retireAge: v })}
                    suffix={t("units.yearUnit")}
                  />
                </>
              ) : null}
              {paramPageSafe === (isTight ? 4 : 1) ? (
                <>
                  <NumberField
                    xs={12}
                    md={12}
                    label={t("pension.contribIndex")}
                    tooltip={t("pension.contribIndexTooltip")}
                    lensId="lensContribIndex"
                    value={pensionInputs.contribIndex}
                    onChange={(v) => setPensionInputs({ contribIndex: v })}
                    limit={LIMITS.contribIndex}
                  />
                  <AmountField
                    xs={12}
                    md={12}
                    label={t("pension.accountBalance")}
                    tooltip={t("pension.accountBalanceTooltip")}
                    value={pensionInputs.accountBalance}
                    onChange={(v) => setPensionInputs({ accountBalance: v })}
                    prefix={symbol}
                    suffix={displayCode === "CNY" ? t("units.yuan") : undefined}
                    convertRate={rate}
                  />
                  {/* P22-A3 个人账户记账利率：未来年份按此假设复利（百分点，默认 2）；
                      提交帧经 spread 自动携带（calcPension → estimate_pension），历史
                      官方利率摘要随 FieldTip 携带（当前锚下历史段不进算路，见数据层注） */}
                  <NumberField
                    xs={12}
                    md={12}
                    label={t("pension.accountRate")}
                    tooltip={t("pension.accountRateTooltip")}
                    value={pensionInputs.accountRatePct}
                    onChange={(v) => setPensionInputs({ accountRatePct: v })}
                    limit={LIMITS.accountRatePct}
                    suffix="%"
                  />
                </>
              ) : null}
              {paramPageSafe === (isTight ? 1 : 0) ? (
                <>
                  {/* P7/P0-1：想停止工作的年龄（时间口径）——只驱动桥接两字段，不影响任何
                      养老金金额（金额仍全部由 retireAge 经计发月数联动承载，验收锚点 ①） */}
                  <IntField
                    xs={12}
                    md={12}
                    label={t("pension.targetRetireAge")}
                    tooltip={t("pension.targetRetireAgeTooltip")}
                    value={pensionInputs.targetRetireAge}
                    onChange={(v) => setPensionInputs({ targetRetireAge: v })}
                    min={LIMITS.targetRetireAge.min}
                    max={LIMITS.targetRetireAge.max}
                    suffix={t("units.yearUnit")}
                  />
                  <IntField
                    xs={12}
                    md={12}
                    label={t("pension.contribYears")}
                    tooltip={t("pension.contribYearsTooltip")}
                    value={pensionInputs.contribYears}
                    onChange={(v) => setPensionInputs({ contribYears: v })}
                    suffix={t("units.yearUnit")}
                  />
                </>
              ) : null}
              {paramPageSafe === (isTight ? 2 : 0) ? (
                <>
                  {/* P22-A2 法定退休年龄推演行（出生年/月两窄字段 + 整宽性别组三选 +
                      只读推演结果 + 填入领取钮；紧档折出独立页——P22-B 收口，见
                      paramsTotal 注记；wf-pension-gender-field 为本块槽内间距回收
                      作用域，见 global.css） */}
                  <IntField
                    xs={12}
                    md={12}
                    label={t("pension.birthYear")}
                    value={birthYear}
                    onChange={(v) => setBirthYear(v)}
                    min={1900}
                    max={2099}
                    thousands={false}
                  />
                  <IntField
                    xs={12}
                    md={12}
                    label={t("pension.birthMonth")}
                    value={birthMonth}
                    onChange={(v) => setBirthMonth(v)}
                    min={1}
                    max={12}
                    thousands={false}
                  />
                </>
              ) : null}
              {paramPageSafe === (isTight ? 3 : 0) ? (
                <Col xs={24} md={24}>
                  <div className="wf-field wf-pension-gender-field">
                    <div className="wf-field-label">
                      <Text bold>{t("pension.genderGroup")}</Text>
                    </div>
                    <SegBar
                      name="wf-pension-gender"
                      ariaLabel={t("pension.genderGroup")}
                      value={genderGroup}
                      onChange={(v: string) => setGenderGroup(v as PensionGenderGroup)}
                      options={Object.values(GENDER_GROUPS).map((g) => ({
                        value: g.key,
                        label: t(g.labelKey),
                      }))}
                    />
                    <div className="wf-field-hint">
                      {legalAge ? (
                        <>
                          <Text type="secondary">
                            {t("pension.legalAgeResult", {
                              years: legalAge.ageYears,
                              months: legalAge.ageMonths,
                              min: legalAge.elasticMin,
                              max: legalAge.elasticMax,
                            })}
                          </Text>
                          {/* 填入领取：整岁下限（floor）写 retireAge——计发月数联动真源
                              （联动中计发月数自动回表值）；targetRetireAge（停工年龄）
                              零触碰；非整岁（ageMonths > 0）挂 FieldTip 声明政策真空与
                              整岁下限查表口径 */}
                          <span style={{ display: "inline-flex", alignItems: "center" }}>
                            <Button
                              type="text"
                              size="small"
                              className="wf-pressable"
                              onClick={() => setPensionInputs({ retireAge: legalAge.ageYears })}
                            >
                              {t("pension.fillLegalAge")}
                            </Button>
                            {legalAge.ageMonths > 0 ? (
                              <FieldTip text={t("pension.legalAgeFloorTip")} />
                            ) : null}
                          </span>
                        </>
                      ) : (
                        <Text type="warning">{t("pension.notInRange")}</Text>
                      )}
                      {/* P22-B B1 档 a 生命表参考行（INFO 级只读——零算路零锚点波及）：
                          表置空态（补采前）零渲染，补采后本行在册（为零滚动矩阵新增
                          触面——届时 --full 复跑登记在册） */}
                      {lifeLeRow}
                    </div>
                  </div>
                </Col>
              ) : null}
              {paramPageSafe === (isTight ? 5 : 1) ? (
                <>
                  <AmountField
                    xs={12}
                    md={12}
                    label={t("pension.avgWage")}
                    lensId="lensPensionWage"
                    /* P5 §5 冗长治理：原「来源行」整段（wf-panel-note）删除——数据口径全文
                       并入本字段提示（一句话出处由 tooltip 值内联承载） */
                    tooltip={`${t("pension.avgWageTooltip")}；${PENSION_WAGE_SOURCE_NOTE}`}
                    value={pensionInputs.avgMonthlyWage}
                    onChange={(v) => setPensionInputs({ avgMonthlyWage: v })}
                    prefix={symbol}
                    suffix={displayCode === "CNY" ? t("units.yuanPerMonth") : undefined}
                    convertRate={rate}
                  />
                  <IntField
                    xs={12}
                    md={12}
                    key={`months-sync-${monthsSyncEpoch}`}
                    label={t("pension.monthsDivisor")}
                    tooltip={t("pension.monthsDivisorTooltip")}
                    lensId="lensPensionMonths"
                    value={effectiveMonths}
                    onChange={(v) => {
                      setPensionInputs({ monthsDivisor: v });
                      setPensionMonthsSynced(false); // 手动修改计发月数即解除联动
                    }}
                    min={1}
                    max={600}
                    suffix={t("pension.monthsUnit")}
                    hint={monthsSynced ? t("pension.monthsSyncedHint") : undefined}
                  />
                </>
              ) : null}
            </div>
            {/* 联动恢复按钮：点击递增重挂载序号，让计发月数输入框回填当刻表值。
                P22-A2 验收裁定：仅计发月数所在页渲染（桌面参数页 2 / 紧档末页）——
                功能宿主是计发月数字段，其余页渲染属死重（1366×635 档页 1 尾部 +24px
                致 .wf-slot 284>274 哨兵判挂） */}
            {paramPageSafe === paramsTotal - 1 ? (
              <Button
                type="text"
                size="small"
                className="wf-pressable"
                onClick={() => {
                  setMonthsSyncEpoch((c) => c + 1);
                  setPensionMonthsSynced(true);
                }}
              >
                {t("pension.monthsResync")}
              </Button>
            ) : null}
            <SlotPager label={t("atlas.slotParams")} total={paramsTotal} page={paramPageSafe} onPage={setParamPage} />
          </div>
        )}
      </SlotBox>

      {/* P22-B B2 个人养老金独立显示块（第三支柱，87号文全国口径 / 21号公告 EET 税制）：
          独立层裁定 A（p22b-spec §3.5）——不进 estimate_pension / assembleTimeline /
          TimelineArgs 契约（check-lifecycle / wasm / cargo / param-sync 全部零受影响），
          只消费 store personalPensionInputs 切片。收口（2026-12-11 零滚动验收）：入口行
          改单行 flex（标题+口径 tip 左、开关短句+Switch 右；短句 min-width:0 单行省略 +
          aria 全文 = M-01 段条在册展示机制），高度 45→26px；开态 3 字段 + 6 读数 + 口径注
          回归 spec §3.5 原设计「结果槽新块（enabled 才渲染）SlotPages 分页消化」
          （见 outBlocks 尾注记——流式承载在 1366×635 深矮档几何不可容，登记撤销）。
          enabled 关（默认）只渲染入口行：开关必须可见方可开启——零漂移语义 = 锚点零漂移
          + 默认不渲染任何字段与读数（参数槽不加页——面板参数页 9 字段两页满载） */}
      <div className="wf-pp-entry">
        <Text bold className="wf-pp-entry-title">
          {t("pp.title")}
        </Text>
        {/* 领取情形与继承说明（39号文六情形 + 资产可继承——只建模主情形①
            「达基本养老金年龄」，其余情形说明不进算路） */}
        <FieldTip text={t("pp.sixConditionsTip")} />
        <Text type="secondary" className="wf-pp-entry-enable" aria-label={t("pp.enable")}>
          {t("pp.enable")}
        </Text>
        <Switch
          size="small"
          checked={personalPension.enabled}
          onChange={(v) => setPersonalPension({ enabled: v })}
          aria-label={t("pp.enable")}
        />
      </div>

      {/* 免责文案：固定渲染，不参与折叠、不随结果就绪与否变化 */}
      <Text type="secondary" className="wf-panel-note">
        {t("pension.disclaimer")}
      </Text>
      {/* P22-A1「估算≠社保核定」声明（pension.estimateNotCertified）：读数区固定只读
          提示，复用上方 wf-panel-note 既有形态（免责语境双注并置，均不参与折叠） */}
      <Text type="secondary" className="wf-panel-note">
        {t("pension.estimateNotCertified")}
      </Text>
      {/* P22 收尾「过渡性口径提示」：机关事业单位中人（2014-10 前参加工作/视同缴费年限）
          的过渡性养老金不在简化公式内——该人群估算偏低，诚实标注（P22 路线图行） */}
      <Text type="secondary" className="wf-panel-note">
        {t("pension.transitionalNote")}
      </Text>
    </div>
  );
}
