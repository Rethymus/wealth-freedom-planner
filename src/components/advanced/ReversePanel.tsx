/**
 * ① 反向估算：已有资产 → 扣除各项预留 → 反推每月可放心花费与可维持年数。
 * 文案经 react-i18next 三语化。
 */
import { Alert, Button, Descriptions, Message, Tooltip, Typography } from "@arco-design/web-react";
import { Fragment, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { calcReverse } from "../../services/finance";
import { formatNumber } from "../../services/format";
import type { ReverseEstimateInput } from "../../wasm/bridge";
import { useCalculatorStore } from "../../store/useCalculatorStore";
import { effectiveReverse, reverseUnlockPatch } from "../../store/effectiveInputs";
import { AmountField, FieldRow, FieldTip, PercentField } from "../fields";
import { SegBar, SlotBox, SlotPages, SlotPager } from "../slots";
import type { SlotBlock } from "../slots";
import { useAnimatedNumber, useFinanceCall, useIsCompactViewport, useIsNarrowViewport, useMoney, useShortViewport, useUltraShortViewport } from "../hooks";

const { Text } = Typography;

/**
 * 演示算例（视频推演口径，docs/p3-spec.md §4）：两段静态输入一键填入。
 * 定性：数据研究条目 8——算例为视频自建推演、非官方文件；只采纳其算术框架。
 * 期望断言（填入后，回报假设同步为 4.5 / 2.0，实际 2.5%）：
 * - investableAssets = 4,800,000.00；sustainableMonthly = 10,000.00（±0.01）；yearsSupported = 4.8；
 * - 算例 B 视频称 ≈0.9 万/月，含约 10% 不可复算折让——本工具如实给出 10,000.00，不修正。
 */
const REVERSE_EXAMPLES: { id: "A" | "B"; nameKey: string; inputs: ReverseEstimateInput }[] = [
  {
    id: "A",
    nameKey: "reverse.exampleA",
    inputs: {
      totalAssets: 6_000_000, childReserve: 700_000, healthReserve: 500_000,
      majorInvestment: 0, nominalReturnPct: 4.5, inflationPct: 2.0,
    },
  },
  {
    id: "B",
    nameKey: "reverse.exampleB",
    inputs: {
      totalAssets: 6_000_000, childReserve: 0, healthReserve: 0,
      majorInvestment: 1_200_000, nominalReturnPct: 4.5, inflationPct: 2.0,
    },
  },
];

/**
 * 反向估算六字段（P10 §8 尺寸回收：pro 完整面板与 F8 反向卡共用同一字段组，
 * 两列栅格由 twoUp 统一承载——pro 叶槽化后同为两列紧凑口径，单列旧形态退役登记）。
 * 须置于 FieldRow / .wf-slot-fields 内渲染（子元素为 Col）。
 * 骨架修复轮：分页切片双形态——`half`（旧 3+3 两页）与 `page/perPage`（编辑态分页
 * 粒度档位化：矮视口档 2 字段/页 × 3 页，使反向卡 190 档内可达，F2 修复轮）。
 */
function ReverseFields({ twoUp, half, page, perPage = 2 }: { twoUp: boolean; half?: 0 | 1; page?: number; perPage?: 2 | 3 }) {
  const { t } = useTranslation();
  const inputs = useCalculatorStore((s) => s.reverseInputs);
  const setInputs = useCalculatorStore((s) => s.setReverseInputs);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  const { symbol, display } = useMoney(displayCode);
  const rate = display.rate;
  /** P10fix §3.2 普查 #1–#5：reverseSynced 锁态（默认 true）五字段取 baseline 派生直显
   *  （childReserve = 子女数 × 单孩成本，childCount=0 → 0 恒显示不隐藏；其余四字段直取
   *  同名值）——disabled + 尾部锁标（mcMeansSynced 模板）；解锁 = 显式动作同时把当刻
   *  核心值落入切片（reverseUnlockPatch 快照，消除「解锁即见旧值」错位）。totalAssets
   *  非重复字段恒可编。预设联动口径（§3.3）：applyPreset 只写 baseline，锁态显示层
   *  即时跟随派生值——预设后任何宿主不再出现与预设矛盾的「子女预留 ¥580000.00」残留 */
  const reverseSynced = useCalculatorStore((s) => s.reverseSynced);
  const baseline = useCalculatorStore((s) => s.baselineInputs);
  const moneySuffix = displayCode === "CNY" ? t("units.yuan") : undefined;
  const disp = effectiveReverse(inputs, baseline, reverseSynced);
  /** 锁态后缀只保留单位；同步状态在卡头聚合展示，解除同步走明确文字按钮。 */
  const moneySuffixLocked = moneySuffix;
  const pctSuffix = "%";
  const span = twoUp ? { xs: 12, md: 12 } : { md: 24 };
  const all = [
    <AmountField
      key="ta"
      {...span}
      label={t("reverse.totalAssets")}
      tooltip={t("reverse.totalAssetsTooltip")}
      value={inputs.totalAssets}
      onChange={(v) => setInputs({ totalAssets: v })}
      prefix={symbol}
      suffix={moneySuffix}
      convertRate={rate}
    />,
    <AmountField
      key="cr"
      {...span}
      label={t("reverse.childReserve")}
      tooltip={t("reverse.childReserveTooltip")}
      value={disp.childReserve}
      onChange={(v) => setInputs({ childReserve: v })}
      disabled={reverseSynced}
      prefix={symbol}
      suffix={moneySuffixLocked}
      convertRate={rate}
      readOnly={reverseSynced}
      thousands
    />,
    <AmountField
      key="hr"
      {...span}
      label={t("common.healthReserve")}
      tooltip={t("common.healthReserveTooltip")}
      /* P20 ①：反向卡同名字段与基线卡同源共用同一透镜（spec §1.2「复用同一 lensId」）；
         totalAssets / childReserve 在 LENS_REGISTRY 无同源条目，不接线 */
      lensId="lensHealthReserve"
      value={disp.healthReserve}
      onChange={(v) => setInputs({ healthReserve: v })}
      disabled={reverseSynced}
      prefix={symbol}
      suffix={moneySuffixLocked}
      convertRate={rate}
      readOnly={reverseSynced}
      thousands
    />,
    <AmountField
      key="mi"
      {...span}
      label={t("common.majorInvestment")}
      tooltip={t("common.majorInvestmentTooltip")}
      lensId="lensMajorInvestment"
      value={disp.majorInvestment}
      onChange={(v) => setInputs({ majorInvestment: v })}
      disabled={reverseSynced}
      prefix={symbol}
      suffix={moneySuffixLocked}
      convertRate={rate}
      readOnly={reverseSynced}
      thousands
    />,
    <PercentField
      key="nr"
      {...span}
      label={t("common.nominalReturn")}
      tooltip={t("common.nominalReturnTooltip")}
      lensId="lensNominalReturn"
      value={disp.nominalReturnPct}
      onChange={(v) => setInputs({ nominalReturnPct: v })}
      readOnly={reverseSynced}
      suffix={pctSuffix}
    />,
    <PercentField
      key="if"
      {...span}
      label={t("common.inflation")}
      tooltip={t("common.inflationTooltip")}
      lensId="lensInflation"
      value={disp.inflationPct}
      onChange={(v) => setInputs({ inflationPct: v })}
      readOnly={reverseSynced}
      suffix={pctSuffix}
    />,
  ];
  if (half !== undefined) return <>{all.slice(half * 3, half * 3 + 3)}</>;
  if (page !== undefined) return <>{all.slice(page * perPage, page * perPage + perPage)}</>;
  return <>{all}</>;
}

export default function ReversePanel() {
  const { t, i18n } = useTranslation();
  /** S18 可见性闸宿主（hooks.ts useAnimatedNumber）：hidden/视口外暂停 rAF（§6 红线 2） */
  const hostRef = useRef<HTMLDivElement>(null);
  const inputs = useCalculatorStore((s) => s.reverseInputs);
  const setInputs = useCalculatorStore((s) => s.setReverseInputs);
  const baseline = useCalculatorStore((s) => s.baselineInputs);
  /** P10fix §3.2：reverseSynced 口径标志（显示层与计算调用统一消费 effectiveInputs.ts
   *  派生——单一真源，锁态五字段 = baseline 派生值） */
  const reverseSynced = useCalculatorStore((s) => s.reverseSynced);
  const setSyncFlag = useCalculatorStore((s) => s.setSyncFlag);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  /** ⑤ 金额展示绑定（p4-spec §3.4）：展示币种符号 + 换算率；rate null = 符号-only */
  const { symbol, money, display } = useMoney(displayCode);
  const rate = display.rate;

  /** P10fix §3.2：calcReverse 调用点统一消费 effectiveReverse 派生（锁态五字段 = 核心参数
   *  派生，运行即所显示值——「同一值、同一帧」先例同构）；解锁态 = 切片原值。
   *  deps 用切片对象与原始值（锁态派生对象每渲染新建，不得入 deps——useFinanceCall
   *  effect 依赖数组要求稳定标识，runner 内派生保证提交帧取当刻 baseline 现值） */
  const { loading, result } = useFinanceCall(
    () => calcReverse(effectiveReverse(inputs, baseline, reverseSynced)),
    [inputs, baseline, reverseSynced],
  );
  const isNarrow = useIsNarrowViewport();
  /** P16 三方验收 R3（高 §7-2 R1）：≥768 且 H≥600（1920/1536/1366/1280，pane 366–680px）
   *  全量单页可容（六字段+算例+同步+md:3 单行结果+注 ≈275–315px），彻底消除 1536 p2
   *  78.5% / 1366 p2-p3 60–71% 尾页空洞；仅 1093×508（isUltraShort，pane 243）与窄档
   *  （<768）走量测装页（SlotPages，见下方分支注记）。 */
  const isUltraShort = useUltraShortViewport();

  const data = result?.ok === true ? result.data : null;
  const error = result && !result.ok ? result.error : null;
  /** S18 面板主数渐近滚动（p6-spec §2）：防抖落定值经渐近收敛呈现；rAF 中间帧只进
   *  显示值、永不进 store（§6 红线 2）；reduced-motion / 首值 / 非有限数由 hook 内建短路 */
  const animatedSustainable = useAnimatedNumber(data?.sustainableMonthly ?? 0, 0, hostRef);

  /** 与基础模式同步预留与回报假设（数值全部来自 store，不写死） */
  const syncFromBaseline = () => {
    setInputs({
      childReserve: baseline.childCount * baseline.costPerChild,
      healthReserve: baseline.healthReserve,
      majorInvestment: baseline.majorInvestment,
      nominalReturnPct: baseline.nominalReturnPct,
      inflationPct: baseline.inflationPct,
    });
  };
  const unlockSync = () => {
    setSyncFlag("reverseSynced", false);
    setInputs(reverseUnlockPatch(baseline));
  };

  /** 共享渲染块（F-02 窄档分页与桌面整叶两分支复用，同源单一实现）：
   *  ① 算例行（P5 §5：两条算例口径注全文下沉 FieldTip，键零增删）；
   *  ② 同步钮（F-4 配套：下距 12→6，深矮档 pro pane 5–24px 裁切的面板内构成行收敛）；
   *  ③ 恢复联动钮（P10fix §3.2：解锁态渲染，置回锁态字段即回派生显示）；
   *  ④ 读数块（loading/读数/错误/口径注——P7/D 永续警示全文归 tooltip，§8.2 模板句）。 */
  const exampleBar = (
    <div className="wf-example-bar">
      <Text type="secondary">
        {t("reverse.exampleLegend")}
        <FieldTip text={`${t("reverse.exampleNote")} ${t("reverse.exampleBNote")}`} />
      </Text>
      {REVERSE_EXAMPLES.map((example) => (
        <Button
          key={example.id}
          size="small"
          className="wf-pressable"
          onClick={() => {
            setInputs(example.inputs);
            Message.success(t("reverse.exampleApplied", { name: t(example.nameKey) }));
          }}
        >
          {t(example.nameKey)}
        </Button>
      ))}
    </div>
  );
  const syncButton = (
    <Button size="small" style={{ marginBottom: 6 }} onClick={syncFromBaseline} className="wf-pressable">
      {t("reverse.syncButton")}
    </Button>
  );
  const restoreButton = !reverseSynced ? (
    <Button size="small" style={{ marginBottom: 6 }} onClick={() => setSyncFlag("reverseSynced", true)} className="wf-pressable">
      {t("mc.meanSyncRestore")}
    </Button>
  ) : null;
  const syncSummary = (
    <span className="wf-sync-summary-row">
      <Text type="secondary" className="wf-sync-summary">
        {reverseSynced
          ? t("advanced.syncSummarySynced", { count: 5 })
          : t("advanced.syncSummaryEditable", { count: 5 })}
      </Text>
      {reverseSynced ? (
        <Button size="mini" onClick={unlockSync} className="wf-pressable">
          {t("advanced.syncUnlock")}
        </Button>
      ) : null}
    </span>
  );
  /** ④a 读数表（loading/读数/错误）——量测装页时与口径注 ④b 分属可拆单元 */
  const resultsTable = (
    <>
      {loading ? <Text type="secondary">{t("common.computing")}</Text> : null}
      {data ? (
        <Descriptions
          border
          size="small"
          /* F7-e（P12 双验收 --full 新暴露）：md:3 统计表挂专类（global.css ≥768 档
             fixed 17.5/16 + 内边距 4px——6 格行值列金额文本域 ≥104px；裸表原 auto
             nowrap 布局在 en 768 档 min-content 804 > 700 被 body 静默裁切） */
          className="wf-desc-md3"
          layout={isNarrow ? "vertical" : "horizontal"}
          /* 量测装页前置：断点对象 { xs: 1, md: 3 } 改等值数值（首帧 xs 量测失真，
             PensionPanel 同注）；md 断点 768 与 isNarrow 同界 */
          column={isNarrow ? 1 : 3}
          data={[
            { label: t("reverse.investable"), value: money(data.investableAssets) },
            {
              label: t("reverse.sustainableMonthly"),
              value: (
                <Text bold className="wf-nowrap">{money(animatedSustainable)}</Text>
              ),
            },
            {
              label: t("reverse.leverageYears"),
              value: (
                <Tooltip content={t("reverse.leverageTooltip")}>
                  <span>{formatNumber(data.yearsSupported, 1)} {t("units.yearUnit")}</span>
                </Tooltip>
              ),
            },
          ]}
        />
      ) : null}
      {error ? <Alert type="error" style={{ marginTop: 8 }} content={error} /> : null}
    </>
  );
  /** ④b 口径注（P7/D 永续警示全文归 tooltip，§8.2 模板句） */
  const resultsNote = (
    <Text type="secondary" className="wf-panel-note">
      {t("reverse.note")}
      <FieldTip text={t("reverse.perpetuityWarning")} />
    </Text>
  );
  const resultsBlock = (
    <>
      {resultsTable}
      {resultsNote}
    </>
  );

  /** 第 1 轮验收 F-02：窄档（<768）整叶承载退役，改槽内分页（§2.5-8 路线）——375 宽
   *  整叶内容 689（zh）/821+（en）实测超活动面板根 199/476 被组件库 overflow:hidden
   *  静默裁切（60/60 在册格 pro:init / pro:radio:人生规划 逐格复现）。四页等高互换：
   *  页 0/1 = 六字段 2 页×3（两列，ReverseFields page/perPage 既有切片）、页 2 = 算例
   *  与同步/恢复、页 3 = 读数与口径注——信息路径零丢失。≥768 整叶承载不变（桌面预算
   *  在册：1366×650 en 337 ≤ pane 343）。 */
  if (isNarrow || isUltraShort) {
    /* P16 §7-2 R1 分页律（2026-12-04）：退役「1093 两页 / 375 三页 / 360·320 四页」静态
       切页，改量测装页（SlotPages）——按该视口实际可用高度贪心并页（N 最小）。
       - 窄档（<768）：六字段整组（放不进时按两组三字段拆分）→ 读数（表 + 口径注可拆）
         → 算例 → 同步钮 → 恢复钮（解锁态）：375×667 三页（字段 282 / 读数 249–298 /
         算例 + 同步 156–210），360×640 由四页各 ~180px（槽 380）收为三页；
       - 1093×508（槽 243，两组字段 220 > 可用 215 无法并页）块序：前三字段 → 读数 →
         后三字段 → 算例 → 同步（两页均衡，语义与原静态两页一致）。
       walk 探针实测的裁切（375×667 en 同步钮横溢 383>321、320×568 en 读数页 324>308）
       由装页与 .wf-reverse-action 折行钮共同收口。 */
    const ultraTwo = !isNarrow;
    const fieldBlock = (k: 0 | 1): SlotBlock => ({
      key: `f${k}`,
      content: (
        <FieldRow className="wf-slot-row">
          <ReverseFields twoUp page={k} perPage={3} />
        </FieldRow>
      ),
    });
    /* 六字段整组（两列三行，zh/en 同为 282px）：整组放得进即整放——拆成两组三字段时
       en 后组标签折行 240px，375×667 en 首页只剩 168/347（52% 空白）实测 */
    const fieldsBlock: SlotBlock = {
      key: "fields",
      content: (
        <FieldRow className="wf-slot-row">
          <ReverseFields twoUp />
        </FieldRow>
      ),
      parts: [fieldBlock(0).content, fieldBlock(1).content],
    };
    const resultBlock: SlotBlock = {
      key: "res",
      content: resultsBlock,
      parts: [
        <Fragment key="rt">{resultsTable}</Fragment>,
        <Fragment key="rn">{resultsNote}</Fragment>,
      ],
    };
    const exampleBlock: SlotBlock = { key: "ex", content: exampleBar };
    const actionBlock = (key: string, node: ReactNode): SlotBlock => ({
      key,
      content: <div className="wf-reverse-action">{node}</div>,
    });
    /* 块序：字段组 → 读数 → 算例 → 同步（→ 恢复）：读数整块（表 + 注）后算例与同步
       同页收尾——375×667 zh 实测字段 282 / 读数 249 / 算例 + 同步 156（末页 42% ≥ 1/3）；
       同步钮若前置并进字段页，算例将独占末页（110/373 = 29.5% < 1/3，R1 末页条款） */
    const narrowBlocks: SlotBlock[] = [
      fieldsBlock,
      resultBlock,
      exampleBlock,
      actionBlock("sync", syncButton),
      ...(reverseSynced ? [] : [actionBlock("restore", restoreButton)]),
    ];
    const ultraBlocks: SlotBlock[] = [
      fieldBlock(0),
      resultBlock,
      fieldBlock(1),
      exampleBlock,
      actionBlock("sync", syncButton),
      ...(reverseSynced ? [] : [actionBlock("restore", restoreButton)]),
    ];
    return (
      <div ref={hostRef} className="wf-reverse-paged wf-reverse-paged-2">
        {syncSummary}
        <SlotBox height={ultraTwo ? 0 : 200}>
          <SlotPages
            label={t("advanced.reverseTitle")}
            remeasureKey={`${loading ? 1 : 0}${data ? 1 : 0}${error ? 1 : 0}|${i18n.language}|${reverseSynced ? 1 : 0}|${animatedSustainable}`}
            blocks={ultraTwo ? ultraBlocks : narrowBlocks}
          />
        </SlotBox>
      </div>
    );
  }

  return (
    <div ref={hostRef}>
      {syncSummary}
      <FieldRow>
        {/* P10 §8：字段组共享（pro 叶槽化后同为两列紧凑口径，单列旧形态退役登记） */}
        <ReverseFields twoUp />
      </FieldRow>
      {exampleBar}
      {syncButton}
      {restoreButton}
      {resultsBlock}
    </div>
  );
}

/**
 * P10 §1.1 F8 反向估算卡（卡内双态「估算结果 ⇄ 编辑参数」：结果态恒高 228，编辑态
 * min-height 228 起步可生长——第 3 轮验收 F-02，修订对照轮二⑧：
 * 整卡实高 ≈540/558 不可容于 F8 槽 280 与右列，故改卡内双态等高互换，信息路径零丢失：
 * 读数 / 编辑 / 算例 / 同步全量可达，一次卡内切换）。宿主为 freedom 叶B F8 槽（<1200）
 * 与桌面右列（≥1200）；pro 页仍用上方完整 ReversePanel（整叶承载，不加槽）。
 * S18 可见性闸宿主随卡容器重挂（p10-spec §6-S18 迁移落点）。
 * 编辑态字段分页两页（每页 3 字段两列 = 2 行）＋末页同步钮与算例按钮（算例图例全文下沉
 * FieldTip——P5 冗长治理口径）；页码切换复用组件库 Pagination mini（零新交互词汇）。
 */
const REVERSE_CARD_HEIGHT = 228;
/** 矮视口档（高度 <850）卡高：170 = 双栏右列在 1200×800（可用 656）内页栈回预算并
 *  给主槽留 ≥200 图位（F2 修复轮档位压缩登记：结果态 148 / 编辑态 3 页×2 字段
 *  138 ≤ 170；口径注 sr-only 零布局高度） */
const REVERSE_CARD_HEIGHT_SHORT = 170;

export function ReverseCard() {
  const { t } = useTranslation();
  /** S18 可见性闸宿主（hooks.ts useAnimatedNumber）：hidden/视口外暂停 rAF（§6 红线 2） */
  const hostRef = useRef<HTMLDivElement>(null);
  const inputs = useCalculatorStore((s) => s.reverseInputs);
  const setInputs = useCalculatorStore((s) => s.setReverseInputs);
  const baseline = useCalculatorStore((s) => s.baselineInputs);
  /** P10fix §3.2：reverseSynced 口径标志（读数与编辑两态同源——calcReverse 消费
   *  effectiveReverse 派生；叶B F8 槽与桌面右列两宿主共用） */
  const reverseSynced = useCalculatorStore((s) => s.reverseSynced);
  const setSyncFlag = useCalculatorStore((s) => s.setSyncFlag);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  const { symbol, money, display } = useMoney(displayCode);
  const rate = display.rate;
  // P10fix §3.2：calcReverse 消费 effectiveReverse 派生（读数态即锁态派生值；deps 切片
  // 对象 + 原始标志——派生对象每渲染新建不得入 deps，runner 内取当刻 baseline 现值）
  const { loading, result } = useFinanceCall(
    () => calcReverse(effectiveReverse(inputs, baseline, reverseSynced)),
    [inputs, baseline, reverseSynced],
  );
  const data = result?.ok === true ? result.data : null;
  const error = result && !result.ok ? result.error : null;
  const animatedSustainable = useAnimatedNumber(data?.sustainableMonthly ?? 0, 0, hostRef);
  const [view, setView] = useState<"result" | "edit">("result");
  const [editPage, setEditPage] = useState(0);
  /** ≤480 紧档：口径注全文下沉 FieldTip（P5 口径；槽 260 内与 Descriptions 共存） */
  const isCompact = useIsCompactViewport();
  /** 矮视口档（hooks useShortViewport）：口径注视觉隐藏（sr-only，读屏可达）。
   *  P16 三方验收 R2（高 §7-2）：编辑分页 2 字段/页 × 3 页使固定高卡下半留白 63-66%
   *  （1536×758/1366×635 实测）——改 3 字段/页 × 2 页（两列栅格 2 行 ≈108 + 切换条
   *  44 = 152，编辑态 minHeight 170 语义卡随内容生长至 ~196 含算例行，仍 ≤ 228 桌面
   *  定值；A-9「3 行省 60px」同族收口），页数 3→2、单页密度翻倍 */
  const isShort = useShortViewport();
  /** 编辑分页总数恒 2（3 字段/页 × 2 页），页码越界钳制（跨档停留不悬空） */
  const editTotal = 2;
  const safeEditPage = Math.min(editPage, editTotal - 1);

  const syncFromBaseline = () => {
    setInputs({
      childReserve: baseline.childCount * baseline.costPerChild,
      healthReserve: baseline.healthReserve,
      majorInvestment: baseline.majorInvestment,
      nominalReturnPct: baseline.nominalReturnPct,
      inflationPct: baseline.inflationPct,
    });
  };
  const unlockSync = () => {
    setSyncFlag("reverseSynced", false);
    setInputs(reverseUnlockPatch(baseline));
  };

  return (
    <div
      ref={hostRef}
      className="wf-reverse-card"
      style={
        view === "edit"
          ? /* 第 3 轮验收 F-02：编辑态 min-height 替代固定 height——en 双行字段标签
             * 等内容增高时卡随之生长（sh==ch 恒成立，杜绝溢出裁切；结果态仍固定高
             * ——读数内容定高确定性强） */
            { minHeight: isShort ? REVERSE_CARD_HEIGHT_SHORT : REVERSE_CARD_HEIGHT }
          : { height: isShort ? REVERSE_CARD_HEIGHT_SHORT : REVERSE_CARD_HEIGHT }
      }
    >
      <div className="wf-reverse-head">
        <SegBar
          name="wf-reverse-card-view"
          ariaLabel={t("advanced.reverseTitle")}
          value={view}
          onChange={(v: string) => setView(v as "result" | "edit")}
          options={[
            { value: "result", label: t("reverse.viewResult") },
            { value: "edit", label: t("reverse.editParams") },
          ]}
        />
        <Text type="secondary" className="wf-sync-summary">
          {reverseSynced
            ? t("advanced.syncSummarySynced", { count: 5 })
            : t("advanced.syncSummaryEditable", { count: 5 })}
        </Text>
        {reverseSynced ? (
          <Button size="mini" onClick={unlockSync} className="wf-pressable">
            {t("advanced.syncUnlock")}
          </Button>
        ) : null}
      </div>
      {view === "result" ? (
        <div className="wf-reverse-card-body">
          {/* P16 三方验收 R1（高）：结果态首帧空窗收口——useFinanceCall 防抖 300ms 内
              loading/data/error 三空使结果卡全白（1093×508 翻页即读实测登记）——
              「无数据且无错误」也按计算中呈现，占位语义真实（调用在册待 resolve） */}
          {loading || (!data && !error) ? <Text type="secondary">{t("common.computing")}</Text> : null}
          {data ? (
            <Descriptions
              border
              size="small"
              column={1}
              tableLayout="fixed"
              data={[
                { label: t("reverse.investable"), value: money(data.investableAssets) },
                {
                  label: t("reverse.sustainableMonthly"),
                  value: (
                    <Text bold className="wf-nowrap">{money(animatedSustainable)}</Text>
                  ),
                },
                { label: t("reverse.leverageYears"), value: `${formatNumber(data.yearsSupported, 1)} ${t("units.yearUnit")}` },
              ]}
            />
          ) : null}
          {error ? <Alert type="error" style={{ marginTop: 4 }} content={error} /> : null}
          {/* 第 2 轮验收 F-02：口径注全档 sr-only（读屏可达、零布局高度——ReverseCard
              固定高 228/170 容不下 en 两行注，1440×900 实测裁 39/111px；全文含永续
              警示由 sr-only 文本承载，FieldTip 触发点随注一并隐去避免不可见聚焦靶） */}
          <Text type="secondary" className="wf-panel-note wf-sr-only">
            {t("reverse.note")} {t("reverse.perpetuityWarning")}
          </Text>
        </div>
      ) : (
        <div className="wf-reverse-card-body">
          <div className="wf-slot-fields">
            {/* 编辑态字段分页（档位化：常规 2 页×3 字段 / 矮视口档 3 页×2 字段——
                F2 修复轮；切片语义见 ReverseFields page/perPage） */}
            <ReverseFields twoUp page={safeEditPage} perPage={3} />
            {safeEditPage === editTotal - 1 ? (
              <div className="wf-reverse-card-actions">
                {/* 算例两钮 + 同步钮（图例全文下沉 FieldTip——P5 冗长治理口径） */}
                {REVERSE_EXAMPLES.map((example) => (
                  <Button
                    key={example.id}
                    size="mini"
                    className="wf-pressable"
                    onClick={() => {
                      setInputs(example.inputs);
                      Message.success(t("reverse.exampleApplied", { name: t(example.nameKey) }));
                    }}
                  >
                    {t(example.nameKey)}
                  </Button>
                ))}
                <Button size="mini" type="primary" onClick={syncFromBaseline} className="wf-pressable">
                  {t("reverse.syncButton")}
                </Button>
                {/* P10fix §3.2：一键恢复联动（reverseSynced 解锁态渲染；叶B 卡内页末同位） */}
                {!reverseSynced ? (
                  <Button size="mini" onClick={() => setSyncFlag("reverseSynced", true)} className="wf-pressable">
                    {t("mc.meanSyncRestore")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
          {/* 编辑态字段分页（2 页×3 字段 / 矮档 3 页×2 字段）；槽内分页器零新交互词汇 */}
          <SlotPager label={t("reverse.editParams")} total={editTotal} page={safeEditPage} onPage={setEditPage} />
        </div>
      )}
    </div>
  );
}
