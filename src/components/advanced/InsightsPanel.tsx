/**
 * ⑨ 公式原理与数据依据（P10 §1.4 P1–P3 条目化重构）：8 节 → 5 条目（≤5 纪律）；
 * E5 声明 = Footer 两行迁入（app.footerDisclaimer / app.footerPrivacy 键复用不改名
 * ——T11 信息先迁移后删元素）。
 * - P1 条目切换条：5 条目（insights.entry* 五新键，§7）；<1200 分段条形态、≥1200
 *   左轨竖排（样式层承载，高度不变）。
 * - 骨架修复轮（F5，红线 10 路线 (b) 条目内两级切换的落地形态）：条目内分节改
 *   SlotPager 翻页等高互换——原「分节栈同屏」静态底稿在 320–1200×800 各档实测超预算
 *   （chain 809>502@320、E3 551>489@320 等），两级切换为全视口统一形态；分节内容
 *   零丢失（一次翻页可达），条目切换复位页码。
 * - 渲染压缩（红线 10 路线 (a)）：阅读段降 caption 档 12px/18px（.wf-entry-reading，
 *   样式层）、来源行/勘误注全文下沉 FieldTip（compact 恒启用）——数据层 insights.ts
 *   零改动；E2 链条行 ≤480 档 3 行/页、其余 4 行/页。
 * - P5 §5 冗长治理既有口径保留：FieldTip 全文下沉、核证 Tag 三色、S4 行 hover 原样；
 *   数据行挂 T4 行级 hover 读数。
 * 纯展示面板（无输入控件；计算调用仅 P20 批 5 ⑤ 对账段「复算本机引擎」——显式点击后
 * 串行确定性复算，挂载零计算）；数据来自 src/data/insights.ts 与 src/data/reconciliation.ts
 * （对账锚点单一事实来源），环节标签走 i18n。
 */
import { Button, Divider, Tag, Typography } from "@arco-design/web-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  INSIGHT_CHAIN_STEPS,
  INSIGHT_CHILD_COST_REGIONS,
  INSIGHT_HEALTH_ENTRIES,
  INSIGHT_MARKET_ENTRIES,
} from "../../data/insights";
import type { InsightEntry, InsightVerification } from "../../data/insights";
import { FILE_FRESHNESS, INSIGHT_FRESHNESS } from "../../data/freshness";
import type { InsightFreshness } from "../../data/freshness";
import { buildLifecycleInput, RECON_CASES } from "../../data/reconciliation";
import type { ReconAnchor, ReconAnchorId, ReconCase, ReconCaseLifecycle } from "../../data/reconciliation";
import { assembleTimeline, calcLifecycle, derivePurchasingPower } from "../../services/finance";
import type { LifecycleInput, LifecycleOutput, PurchasingPowerSummary } from "../../services/finance";
import { FieldTip } from "../fields";
import { SegBar, SlotPager } from "../slots";
import { useIsCompactViewport, useIsNarrowViewport, useIsWorkbenchViewport, useShortViewport, useUltraShortViewport, useVeryShortViewport } from "../hooks";

const { Text } = Typography;

/** 核证等级 → i18n 键与 Tag 色（静态映射，禁用模板串拼键；色语义：绿=官方 / 蓝=媒体 / 橙=视频口径） */
const VERIFICATION: Record<InsightVerification, { key: string; color: string }> = {
  official: { key: "insights.tagOfficial", color: "green" },
  media: { key: "insights.tagMedia", color: "blue" },
  video: { key: "insights.tagVideo", color: "orange" },
};

/** 直观换算锚点四行键（字面量静态映射，禁用模板串拼键；排列顺序即展示顺序） */
const INSIGHT_ANCHOR_KEYS: readonly string[] = [
  "insights.anchorExpense1",
  "insights.anchorExpense2",
  "insights.anchorAsset1",
  "insights.anchorAsset2",
];

/** P20 批 1-B ② 模型卡 v0.2 七节键（字面量静态映射，禁用模板串拼键；排列顺序即展示
 *  顺序：用途/方法/输入输出/边界/已知限制/不做/数据时点；各键值自带节名前缀） */
const MODEL_CARD_KEYS: readonly string[] = [
  "insights.modelPurpose",
  "insights.modelMethod",
  "insights.modelIo",
  "insights.modelBoundaries",
  "insights.modelKnownLimits",
  "insights.modelNotDo",
  "insights.modelDataNote",
];

/** P20 批 5 ⑤ 对账段（E1 page 变体尾页）：复算态（idle → running → done；wasm 未就绪 /
 * 引擎失败 → notReady/failed 终态——按钮禁用 + report.lifeNotReady 占位，不静默） */
type ReconPhase = "idle" | "running" | "done" | "notReady" | "failed";
/** notReady 失败标记（computeReconRows 以带此 message 的 Error 上抛，runRecon 捕获分流） */
const RECON_NOT_READY = "wf-recon-not-ready";
/** 单条锚点的引擎对照（engine = 本机实测全精度值；match = |差| ≤ 0.01，断言容差同值） */
interface ReconLine {
  engine: number;
  match: boolean;
}
/** 单算例对照结果（lines 顺序 = RECON_CASES[i].fields 顺序） */
interface ReconCaseResult {
  caseId: string;
  lines: ReconLine[];
}

/** P20 批 5 ⑤：锚点/引擎双列展示口径——金额 round2 到分（千分位）、达标率百分比、
 *  FI 首达年整数（round2 与 check-lifecycle.mjs:120 同名函数同式） */
const reconRound2 = (x: number): number => Math.round(x * 100) / 100;
function reconValueLabel(id: ReconAnchorId, value: number): string {
  if (id === "fiFirstYear") return String(value);
  if (id === "metShare") return `${Math.round(value * 100)}%`;
  return reconRound2(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 生命周期锚点取引擎实测值（closingDelta = 事件路径行值 − 本算例 base 路径同行值） */
function reconEngineValue(
  c: ReconCaseLifecycle,
  out: LifecycleOutput,
  outputs: Map<string, LifecycleOutput>,
  keyByCase: Map<string, string>,
  f: ReconAnchor,
): number {
  const row = f.row !== undefined ? out.timeline[f.row - 1] : undefined;
  switch (f.id) {
    case "pensionMonthly":
      return out.summary.pensionMonthly;
    case "bridgeFundingNeeded":
      return out.summary.bridgeFundingNeeded;
    case "closingAssets":
    case "withdrawal":
    case "contribution": {
      if (!row) throw new Error(`recon: ${c.id}/${f.id}@r${f.row} 缺行（timeline ${out.timeline.length} 行）`);
      if (f.id === "closingAssets") return row.closingAssets;
      return f.id === "withdrawal" ? row.withdrawal : row.contribution;
    }
    case "fiFirstYear":
      return out.summary.fiFirstYear;
    case "metShare":
      return out.summary.purchasingPower.metShare;
    case "cumulativeGap":
      return out.summary.purchasingPower.cumulativeGap;
    case "realPensionSum":
      // 非领取段 realPension 恒 0（check-lifecycle L11-D 断言在册）→ 全行求和 = 领取段合计
      return out.timeline.reduce((s, r) => s + r.realPension, 0);
    case "closingDelta": {
      const baseKey = keyByCase.get(`${c.id}\u0000base`);
      const baseOut = baseKey ? outputs.get(baseKey) : undefined;
      if (!row || !baseOut) throw new Error(`recon: ${c.id}/closingDelta@r${f.row} 缺事件或基线结果（base timeline ${baseOut ? baseOut.timeline.length : "无"} 行）`);
      if (!baseOut.timeline[(f.row ?? 1) - 1]) throw new Error(`recon: ${c.id}/closingDelta@r${f.row} 基线时间线越界（${baseOut.timeline.length} 行）`);
      return row.closingAssets - baseOut.timeline[(f.row ?? 1) - 1].closingAssets;
    }
  }
}

/**
 * 对账复算（显式点击后才调用——挂载零计算；确定性调用、不碰 MonteCarlo）：
 * ① 生命周期子运行按输入 JSON 去重（L1.main ≡ L13.base、L8.base ≡ L10.g0 同输入共享调用，
 *   实际 wasm 调用 9 次）；② 串行 await 执行；③ L11-F 纯函数缝直测（assembleTimeline +
 *   derivePurchasingPower，零 wasm）；④ 逐锚点判差（|差| ≤ 0.01 = 一致）。
 */
async function computeReconRows(): Promise<ReconCaseResult[]> {
  const inputKeys = new Map<string, LifecycleInput>();
  const keyByCase = new Map<string, string>();
  for (const c of RECON_CASES) {
    if (c.engine !== "lifecycle") continue;
    for (const run of Object.keys(c.variants)) {
      const input = buildLifecycleInput(c, run);
      const key = JSON.stringify(input);
      keyByCase.set(`${c.id}\u0000${run}`, key);
      if (!inputKeys.has(key)) inputKeys.set(key, input);
    }
  }
  const outputs = new Map<string, LifecycleOutput>();
  for (const [key, input] of inputKeys) {
    const res = await calcLifecycle(input);
    if (!res.ok) {
      throw new Error(res.notReady ? RECON_NOT_READY : res.error);
    }
    outputs.set(key, res.data);
  }
  const pureByCase = new Map<string, Map<string, PurchasingPowerSummary>>();
  for (const c of RECON_CASES) {
    if (c.engine !== "timelinePure") continue;
    const byRun = new Map<string, PurchasingPowerSummary>();
    for (const [run, args] of Object.entries(c.variants)) {
      // minLivingAnnual = 月开销 × 12（= 35,880，check-lifecycle L11-F 的 E 同值）；
      // workEnd 0 = 已停工（统计域 = 整个停工后窗口）
      byRun.set(run, derivePurchasingPower(assembleTimeline(args), args.monthlyExpense * 12, 0));
    }
    pureByCase.set(c.id, byRun);
  }
  return RECON_CASES.map((c) => {
    const lines = c.fields.map((f) => {
      let engine: number;
      if (c.engine === "timelinePure") {
        const pp = pureByCase.get(c.id)?.get(f.run ?? "main");
        if (!pp) throw new Error(`recon: ${c.id}/${f.run ?? "main"} 纯函数结果缺失`);
        engine = f.id === "metShare" ? pp.metShare : pp.cumulativeGap;
      } else {
        const key = keyByCase.get(`${c.id}\u0000${f.run ?? "main"}`);
        const out = key ? outputs.get(key) : undefined;
        if (!out) throw new Error(`recon: ${c.id}/${f.run ?? "main"} 引擎结果缺失`);
        engine = reconEngineValue(c, out, outputs, keyByCase, f);
      }
      return { engine, match: Math.abs(engine - f.anchor) <= 0.01 };
    });
    return { caseId: c.id, lines };
  });
}

/** P10 §1.4 条目定义（id → 分节渲染；顺序 = 条目切换条展示序） */
const ENTRY_KEYS: { id: string; labelKey: string }[] = [
  { id: "formula", labelKey: "insights.entryFormula" },
  { id: "chain", labelKey: "insights.entryChain" },
  { id: "data", labelKey: "insights.entryData" },
  { id: "evidence", labelKey: "insights.entryEvidence" },
  { id: "notice", labelKey: "insights.entryNotice" },
];

/** M-01 ② 短形态键（docs/handover.md §9.4 第 6 项；evidence 段 en 全称已短，不设短键） */
const SHORT_KEYS: Record<string, string | undefined> = {
  formula: "insights.entryFormulaShort",
  chain: "insights.entryChainShort",
  data: "insights.entryDataShort",
  evidence: undefined,
  notice: "insights.entryNoticeShort",
};

/** P5 §5：全文提示按「≤1 行内联短句 + 全文 tooltip」双通道下沉。原文全文键为满足
 *  「zh-CN ≥140 字符界面串 0 条」门禁（§8 #19）按句界拆为 2–3 段拼接键，全文无损、
 *  三语同构；拼接以空格相连（CJK 句读自身承载分隔，en 词界由空格承载） */
function joinParts(...parts: string[]): string {
  return parts.join(" ");
}

/** P5 T7 小节头：左标线 + 小节名（组件库 Divider orientation=left，发丝线分组隐喻落版面） */
function SectionTitle({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <Divider orientation="left" className="wf-group-line">
      {t(titleKey)}
    </Divider>
  );
}

/** 行级时效角标（P11 §3：ok 零渲染；soft=灰 Tag / hard=红 Tag；详情句并入行 FieldTip
 *  尾部——零新布局高度。hard 详情句 {{newValue}} 仅在数据层显式携带已核证新值时填充
 *  （三值齐备才走 hard 键，待证路径不出现数字占位——否则按 soft 展示在案口径） */
function freshnessTagAndDetail(
  fresh: InsightFreshness | undefined,
  t: TFunction<"translation", undefined>,
): { tag: ReactNode; detail: string } {
  if (!fresh) return { tag: null, detail: "" };
  const hard =
    fresh.level === "hard" && fresh.newValue != null && fresh.newDate != null && fresh.oldValue != null;
  return {
    tag: (
      <Tag size="small" color={hard ? "red" : "gray"}>
        {t(hard ? "insights.freshnessHard" : "insights.freshnessSoft", { year: fresh.year })}
      </Tag>
    ),
    detail: hard
      ? t("insights.freshnessHardDetail", {
          date: fresh.newDate,
          newValue: fresh.newValue,
          oldValue: fresh.oldValue,
          year: fresh.year,
        })
      : t("insights.freshnessSoftDetail", {
          year: fresh.year,
          due: fresh.due ?? "—",
          checked: fresh.checked,
        }),
  };
}

/** 通用数据行（链条 / 市场平均 / 医疗共用同一渲染；行挂 S4 hover 读数）。
 *  P10 compact（<768 压缩路线 (a)）：来源行全文下沉 FieldTip（图标零布局高度），
 *  行主体单行化——桌面（≥768）来源行可见不变。
 *  P11：行级时效角标按 labelKey 命中 INSIGHT_FRESHNESS（仅非 ok 项在案），详情句
 *  并入本行 FieldTip 尾部（compact 通道既有，零新布局高度） */
function EntryRows({ entries, compact }: { entries: (InsightEntry & { labelKey?: string })[]; compact: boolean }) {
  const { t } = useTranslation();
  return (
    <ol className="wf-insight-list">
      {entries.map((entry) => {
        const fresh = entry.labelKey ? INSIGHT_FRESHNESS[entry.labelKey] : undefined;
        const { tag, detail } = freshnessTagAndDetail(fresh, t);
        const tipText = `${entry.source}；${entry.year}；${entry.scope}${detail ? `；${detail}` : ""}`;
        return (
          <li key={entry.labelKey ?? entry.value} className="wf-insight-row">
            <div className="wf-insight-main">
              {entry.labelKey ? <Text>{t(entry.labelKey)}</Text> : null}
              <Text bold className="wf-nowrap">{entry.value}</Text>
              <Tag size="small" color={VERIFICATION[entry.verification].color}>
                {t(VERIFICATION[entry.verification].key)}
              </Tag>
              {tag}
              {compact ? <FieldTip text={tipText} /> : null}
            </div>
            {compact ? null : (
              <Text type="secondary" className="wf-insight-source">
                {tipText}
              </Text>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function InsightsPanel({ page = false }: { page?: boolean }) {
  const { t, i18n } = useTranslation();
  /** P1 条目切换（默认首条目；App visitedTasks 门控下本面板首展挂载） */
  const [entryId, setEntryId] = useState<string>(ENTRY_KEYS[0].id);
  const [secPage, setSecPage] = useState(0);
  /** P20 批 5 ⑤ 对账段复算态（显式点击后才跑——挂载零计算、50ms 串行纪律不受影响） */
  const [reconPhase, setReconPhase] = useState<ReconPhase>("idle");
  const [reconRows, setReconRows] = useState<ReconCaseResult[]>([]);
  const runRecon = () => {
    setReconPhase("running");
    computeReconRows().then(
      (rows) => {
        setReconRows(rows);
        setReconPhase("done");
      },
      (e: unknown) => {
        (window as unknown as { __reconErr?: string }).__reconErr = String(e); // 诊断临时行（主会话 2026-12-10；terser 剥 console，定案后移除）
        setReconPhase(e instanceof Error && e.message === RECON_NOT_READY ? "notReady" : "failed");
      },
    );
  };
  const isCompact = useIsCompactViewport();
  const isShort = useShortViewport();
  const isVeryShort = useVeryShortViewport();
  const isUltraShort = useUltraShortViewport();
  const isEn = i18n.language.startsWith("en");
  /** P20 批 1-B 验收补丁（2026-12-10，逐页实测 + 全量矩阵两轮定档）：模型卡 v0.2
   *  七节内容量 ≈2× v0.1 且块级化后桌面矮档也超——档案页按档拆页：compact en 每
   *  1 节一页（en 320 实测 2 节/页仍超 73px，~32 字符/行）/ compact CJK 每 2 节 /
   *  桌面矮档 en 按 ultra（≤599.9 高）2 节、其余 3 节（矩阵实测 4 节 530>522 超
   *  8px；3 节在 1093×508 ultra 又超 27px——可用高 522 vs 395 两档并存在册）、
   *  CJK 统一 4 节（zh_1366 7 节超 36px、zh ultra 4 节矩阵绿）/ 高桌面单页七节；
   *  noticeBase 同步 1 + 页数，freshness 页偏移经既有 noticePage − noticeBase
   *  机制自然承接（E5 内自包含，其余条目零变化）。 */
  const modelKeysPerPage = isCompact
    ? isEn ? 1 : 2
    : isShort ? (isEn ? (isUltraShort ? 2 : 3) : 4) : 7;
  const modelCardChunks: string[][] = [];
  for (let i = 0; i < MODEL_CARD_KEYS.length; i += modelKeysPerPage) {
    modelCardChunks.push([...MODEL_CARD_KEYS].slice(i, i + modelKeysPerPage));
  }
  /** P16 主会话裁决 2026-12-02（§7-2 R1 分页律 + §8-C6）：原理档案页（page=true）
   *  全部 5 条目按各视口实际可用高度取最小页数（1 页装得下时退役分页器，卡片随内容
   *  自然增长至可用高度、不拉伸）；pro 页签槽变体（page=false）保持原槽预算零改动。 */
  const compactEnFormula = page && isCompact && isEn;
  /** P20 批 5 ⑤：对账段追加为 E1 尾页组（仅 page 变体；pro 槽 formulaTotal 恒 2 零改动）。
   *  formulaBase = 内容页判定族；formulaTotal = 内容页 + 对账尾页数；对账尾页按算例分块
   *  （高桌面非矮档单页承载 8 条；其余 2 条/页、compact en 1 条/页——L-22）。
   *  L-24（批 5 验收，2026-12-10）：桌面矮档 CJK 内容由 1 页改 2 页——对账尾页组使
   *  分页器在原「单页退役」档回归（+28px），zh/繁 E1 单页 421+28 恰超 522/518 预算
   *  5px（1280×631/1366×635 全量矩阵四态在案）；拆页后页 0 = 公式推导（318px）、
   *  页 1 = 其余节，均含分页器裕量。en 档同族：高桌面（1920×947）内容单页 863+分页器
   *  29px 超预算（矩阵二轮四态在案）→ en 高桌面亦拆 2 页；CJK 高桌面单页 449 ≤ 834
   *  零变化。 */
  const formulaBase = !page
    ? 2
    : compactEnFormula
      ? 3
      : !isShort
        ? isEn ? 2 : 1
        : isEn && (isUltraShort || (isCompact && isVeryShort))
          ? 3
          : 2;
  /** L-22（批 5 验收定档，2026-12-10）：对账卡 en 文本长（每卡实测 ~260px），compact 档
   *  2 卡/页溢出 216–358px（320×568 en 探针实测）——compact en 1 卡/页、compact CJK
   *  2 卡/页、桌面矮档 2 卡/页、高桌面单页 8 条；intro/复算钮仅在首块页（既有）。 */
  const reconCasesPerPage = !page
    ? RECON_CASES.length
    : isCompact
      ? isEn ? 1 : 2
      : isShort ? 2 : RECON_CASES.length;
  const reconChunks: (readonly ReconCase[])[] = [];
  for (let i = 0; i < RECON_CASES.length; i += reconCasesPerPage) {
    reconChunks.push(RECON_CASES.slice(i, i + reconCasesPerPage));
  }
  const formulaTotal = formulaBase + (page ? reconChunks.length : 0);
  const formulaPage = Math.min(secPage, formulaTotal - 1);
  const isNarrow = true;
  void useIsNarrowViewport;
  void useIsWorkbenchViewport;
  const chainPerPage = page
    ? !isShort
      ? 10
      : !isCompact
        ? isUltraShort
          ? 4
          : 5
        : isUltraShort
          ? 2
          : 3
    : isCompact
      ? 2
      : isShort
        ? 3
        : 4;
  const chainPages = Math.ceil(INSIGHT_CHAIN_STEPS.length / chainPerPage);
  const chainTotal = chainPages + 1;
  const safeSecPage = Math.min(secPage, chainTotal - 1);
  const chainRows = INSIGHT_CHAIN_STEPS.slice(
    safeSecPage * chainPerPage,
    safeSecPage * chainPerPage + chainPerPage,
  );
  const dataTotal = !page ? 3 : !isCompact && !isUltraShort && !(isVeryShort && isEn) ? 1 : 2;
  const dataPage = Math.min(secPage, dataTotal - 1);
  const evidenceTotal = !page ? 2 : isCompact && isUltraShort ? 2 : 1;
  const evidencePage = Math.min(secPage, evidenceTotal - 1);
  const noticeOnePage = !page && (!isShort || (!isCompact && isVeryShort && !isUltraShort));
  const noticeSplitCompact = !page && isCompact;
  /** L-20（批 1 验收发现 2026-12-10，线上 fcc4c5e 同态 pageOver=103 实证为批前潜伏）：
   *  桌面极矮档（≤599.9 高，在册 1093×508）freshness 9 行/页静默裁切 43–103px——
   *  矩阵 P1 量文档级、容器 overflow hidden 吞掉、哨兵不进矩阵断言，三门禁皆盲。
   *  ultra 6 行/页（实测预算 266px ≥ 6×40px 行高）；其余档零变化。 */
  const noticeListPerPage = page ? (isCompact ? (isUltraShort ? 4 : 5) : isUltraShort ? 6 : 9) : chainPerPage;
  const listPages = Math.ceil(FILE_FRESHNESS.length / noticeListPerPage);
  const noticeBase = noticeSplitCompact ? 2 : page ? 1 + modelCardChunks.length : 1;
  const noticeTotal = noticeOnePage ? 1 : noticeBase + listPages;
  const noticePage = Math.min(secPage, noticeTotal - 1);
  const listRows = noticeOnePage
    ? FILE_FRESHNESS
    : FILE_FRESHNESS.slice(
        Math.max(0, noticePage - noticeBase) * noticeListPerPage,
        Math.max(0, noticePage - noticeBase) * noticeListPerPage + noticeListPerPage,
      );

  const strictSection = (
    <div className="wf-entry-sec">
      <SectionTitle titleKey="insights.strictTitle" />
      <div className={isNarrow ? "wf-entry-reading" : undefined}>
        <Text type="secondary" className="wf-insights-body">{t("insights.strictBody")}</Text>
        <Text type="secondary" className="wf-insights-body">{t("insights.looseBody")}</Text>
      </div>
    </div>
  );
  const marketSection = (
    <div className="wf-entry-sec">
      <SectionTitle titleKey="insights.marketTitle" />
      <EntryRows entries={INSIGHT_MARKET_ENTRIES} compact={isNarrow} />
      {page ? (
        <Text type="secondary" className={isNarrow ? "wf-insight-note wf-entry-reading" : "wf-insight-note"}>
          {t("insights.marketNote")}
        </Text>
      ) : null}
    </div>
  );
  const childSection = (
    <div className="wf-entry-sec">
      <SectionTitle titleKey="insights.childTitle" />
      <div className="wf-insight-list">
        {INSIGHT_CHILD_COST_REGIONS.map((row) => (
          <div key={row.region} className="wf-insight-row">
            <div className="wf-insight-main">
              <Text>{row.region}</Text>
              <Text bold className="wf-nowrap">{row.costWan} 万元</Text>
              {row.note ? (
                isNarrow ? <FieldTip text={row.note} /> : (
                  <Text type="secondary" className="wf-insight-source">{row.note}</Text>
                )
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <div className={isNarrow ? "wf-insights-body wf-entry-reading" : "wf-insights-body"}>
        <Text type="secondary">{t("insights.childShort")}</Text>
        <FieldTip
          text={joinParts(
            t("insights.childNote1"),
            t("insights.childNote2"),
            t("insights.childVideoNote1"),
            t("insights.childVideoNote2"),
          )}
        />
      </div>
    </div>
  );
  const evidenceSection = (
    <div className="wf-entry-sec">
      <SectionTitle titleKey="insights.evidenceTitle" />
      <div className={isNarrow ? "wf-insights-body wf-entry-reading" : "wf-insights-body"}>
        <Text type="secondary">{t("insights.evidenceShort")}</Text>
        <FieldTip text={joinParts(t("insights.evidenceNote1"), t("insights.evidenceNote2"))} />
      </div>
    </div>
  );
  const healthSection = (
    <div className="wf-entry-sec">
      <SectionTitle titleKey="insights.healthTitle" />
      <EntryRows entries={INSIGHT_HEALTH_ENTRIES} compact={isNarrow} />
      <div className={isNarrow ? "wf-insights-body wf-entry-reading" : "wf-insights-body"}>
        <Text type="secondary">{t("insights.healthShort")}</Text>
        <FieldTip text={joinParts(t("insights.healthNote1"), t("insights.healthNote2"))} />
      </div>
    </div>
  );
  /** P20 批 1-B ②：模型卡 v0.2 七节结构化（渲染位与分页页数常量零改动——内容增长由
   *  R1 最小页数自适应判定族承接；七节顺序 = MODEL_CARD_KEYS） */
  const modelCardChunk = (keys: readonly string[]) => (
    <div className="wf-model-card">
      <SectionTitle titleKey="insights.modelTitle" />
      <div className="wf-entry-reading">
        {keys.map((key) => (
          <Text key={key} type="secondary">{t(key)}</Text>
        ))}
      </div>
    </div>
  );
  const freshnessSection = (
    <div className="wf-entry-sec">
      <SectionTitle titleKey="insights.freshnessListTitle" />
      <div className={isNarrow ? "wf-entry-reading" : undefined}>
        {listRows.map((row) => (
          <div key={row[0]} className="wf-insight-row">
            <div className="wf-insight-main">
              <Text bold className="wf-nowrap">{row[0]}</Text>
              <Text type="secondary" className="wf-nowrap">{row[1]} · {row[2]}</Text>
              <Text type="secondary" className="wf-nowrap">{row[3]}</Text>
              {row[4] ? (
                <Tag size="small" color="gray">{t("insights.freshnessRestricted")}</Tag>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  /** P20 批 5 ⑤：E1「独立推导对账」页（page 变体尾页组；chunk 0 = 标题 + 导语 + 复算按钮
   *  + 首批算例，其后块续排算例）。复算按钮 on-demand：idle 态引擎列显 —、done 后逐字段
   *  写入实测值；一致判定 = |引擎 − 锚点| ≤ 0.01（round2 到分展示），徽标挂算例级（全字段
   *  通过 = 一致）；wasm 未就绪（notReady）→ 按钮禁用 + report.lifeNotReady 占位（批 4 键
   *  复用零新键）。锚点/引擎双列自描述（列名内联前缀）+ 推导口径注全文下沉 FieldTip——
   *  同一 DOM 随 wf-insight-main 折行，320 档自然纵排（四列栅格样式待收口轮实测定档）。 */
  const reconChunkSection = (chunk: readonly ReconCase[] | undefined, chunkIdx: number) => {
    if (!chunk) return null;
    return (
      <>
        <div className="wf-entry-sec">
          <SectionTitle titleKey="insights.reconTitle" />
          <div className="wf-entry-reading">
            {chunkIdx === 0 ? (
              <>
                <Text type="secondary" className="wf-insights-body">{t("insights.reconIntro")}</Text>
                <div className="wf-insight-row">
                  <div className="wf-insight-main">
                    <Button
                      size="small"
                      disabled={reconPhase === "running" || reconPhase === "notReady"}
                      loading={reconPhase === "running"}
                      onClick={runRecon}
                    >
                      {reconPhase === "running" ? t("insights.reconRunning") : t("insights.reconRun")}
                    </Button>
                    {reconPhase === "notReady" || reconPhase === "failed" ? (
                      <Text type="secondary" role="alert">{t("report.lifeNotReady")}</Text>
                    ) : null}
                  </div>
                </div>
              </>
            ) : null}
            <div className="wf-insight-list">
              {chunk.map((c) => {
                const caseLines = reconPhase === "done" ? reconRows.find((r) => r.caseId === c.id)?.lines ?? [] : [];
                const caseMatch = caseLines.length > 0 && caseLines.every((l) => l.match);
                return (
                  <div key={c.id} className="wf-insight-row">
                    <div className="wf-insight-main">
                      <Text bold className="wf-nowrap">{t(c.labelKey)}</Text>
                      <FieldTip text={`${t("insights.reconInput")}：${c.inputNote}`} />
                      {reconPhase === "done" ? (
                        <Tag size="small" color={caseMatch ? "green" : "red"}>
                          {t(caseMatch ? "insights.reconMatch" : "insights.reconMismatch")}
                        </Tag>
                      ) : null}
                    </div>
                    {c.fields.map((f, fi) => {
                      const line = caseLines[fi];
                      return (
                        <div key={`${f.id}-${f.run ?? "main"}-${f.row ?? 0}`} className="wf-insight-main">
                          {/* L-23（批 5 验收，2026-12-10）：compact 档锚点行下沉 FieldTip
                              （值随 tip 走，reconAnchor 键复用零新键）——L13 六字段卡在
                              en 320 实测 218px 静默裁切，单行化后收进槽预算；≥640 档
                              双行全量零变化 */}
                          <FieldTip text={isCompact ? `${f.note}；${t("insights.reconAnchor")} ${reconValueLabel(f.id, f.anchor)}` : f.note} />
                          {!isCompact ? (
                            <Text type="secondary" className="wf-nowrap">
                              {t("insights.reconAnchor")} {reconValueLabel(f.id, f.anchor)}
                            </Text>
                          ) : null}
                          <Text className="wf-nowrap">
                            {`${t("insights.reconEngine")} ${line ? reconValueLabel(f.id, line.engine) : "—"}`}
                          </Text>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="wf-insights">
      {/* P1 条目切换条（5 条目；≥1200 左轨竖排由样式层承载，高度不变）。
          M-01 ②（handover §9.4 第 6 项）：<640 en 短形态（Formula/Basis/Data/Notice；
          E4 段 en 全称 "Evidence" 8 字符在其余四段短形态让位后 flex 内容宽恒可容，
          零省略不再单列短键），完整名恒入可访问名，中文零变化 */}
      <SegBar
        name="wf-insights-entry"
        className="wf-insights-entrybar"
        ariaLabel={t("atlas.nav.principles")}
        value={entryId}
        onChange={(v: string) => {
          setEntryId(v);
          setSecPage(0);
        }}
        options={ENTRY_KEYS.map((e) => {
          const shortKey = SHORT_KEYS[e.id];
          return { value: e.id, label: t(e.labelKey), shortLabel: shortKey ? t(shortKey) : undefined };
        })}
      />

      {/* —— E1 公式与口径（pro 页签槽变体：2 页；原理档案页：内容页 1/2/3 最小页数，§7-2 R1
          ＋ P20 批 5 ⑤ 对账尾页组追加（chunk 0 = 导语/按钮/首批算例、chunk 1+ 续排——
          formulaBase = 内容页判定族逐字节保留、formulaTotal = formulaBase + 对账块数，
          仅 page 变体生效）；内容页 2 页态两页均衡分配：页 0 = 导语+body1+body2（375 en 留
          body3 于页 0 防页 1 溢出），页 1 = 余段+严格/宽松口径，消除 R3 中优先级 p2 尾空
          41.9–50.8%） —— */}
      <div className="wf-entry" hidden={entryId !== "formula"}>
        {formulaPage === 0 ? (
          <>
            <div className="wf-entry-sec">
              <SectionTitle titleKey="insights.formulaTitle" />
              <div className={isNarrow ? "wf-insights-body wf-entry-reading" : "wf-insights-body"}>
                <Text type="secondary">{t(page ? "insights.formulaLead" : "insights.formulaShort")}</Text>
                {page ? (
                  <>
                    <Text type="secondary" className="wf-insights-body">{t("insights.formulaBody1")}</Text>
                    {!compactEnFormula ? (
                      <Text type="secondary" className="wf-insights-body">{t("insights.formulaBody2")}</Text>
                    ) : null}
                    {formulaBase === 1 || (formulaBase === 2 && isCompact && isEn) ? (
                      <Text type="secondary" className="wf-insights-body">{t("insights.formulaBody3")}</Text>
                    ) : null}
                    {formulaBase === 1 ? (
                      <Text type="secondary" className="wf-insights-body">{t("insights.fisherNote")}</Text>
                    ) : null}
                  </>
                ) : (
                  <FieldTip
                    text={joinParts(
                      t("insights.formulaBody1"),
                      t("insights.formulaBody2"),
                      t("insights.formulaBody3"),
                      t("insights.fisherNote"),
                    )}
                  />
                )}
              </div>
            </div>
            {page && formulaBase === 1 ? strictSection : null}
          </>
        ) : page && formulaBase === 3 && formulaPage === 1 ? (
          <div className="wf-entry-sec">
            <SectionTitle titleKey="insights.formulaTitle" />
            <div className="wf-entry-reading">
              <Text type="secondary" className="wf-insights-body">{t("insights.formulaBody2")}</Text>
              <Text type="secondary" className="wf-insights-body">{t("insights.formulaBody3")}</Text>
            </div>
          </div>
        ) : page && formulaBase === 3 && formulaPage === 2 ? (
          <>
            <div className="wf-entry-sec">
              <SectionTitle titleKey="insights.formulaTitle" />
              <div className="wf-entry-reading">
                <Text type="secondary" className="wf-insights-body">{t("insights.fisherNote")}</Text>
              </div>
            </div>
            {strictSection}
          </>
        ) : page && formulaBase === 2 && formulaPage === 1 ? (
          /* L-24 页码守卫（批 5 验收 2026-12-10）：formulaBase===2 原隐含「末页」，对账
             尾页组加入后不再成立——无 formulaPage 守卫会把 recon 页全部截胡到本内容页
             （zh 桌面矮档复算钮不可达，全量矩阵 zh/繁 principles 八态在案） */

          <>
            <div className="wf-entry-sec">
              <SectionTitle titleKey="insights.formulaTitle" />
              <div className="wf-entry-reading">
                {!(isCompact && isEn) ? (
                  <Text type="secondary" className="wf-insights-body">{t("insights.formulaBody3")}</Text>
                ) : null}
                <Text type="secondary" className="wf-insights-body">{t("insights.fisherNote")}</Text>
              </div>
            </div>
            {strictSection}
          </>
        ) : page && formulaPage >= formulaBase ? (
          /* P20 批 5 ⑤：对账尾页组（formulaPage ∈ [formulaBase, formulaTotal)——追加分页
             最后一页的挂法先例 strictSection 同构；pro 槽变体 page=false 不进入本分支） */
          reconChunkSection(reconChunks[formulaPage - formulaBase], formulaPage - formulaBase)
        ) : (
          strictSection
        )}
        {formulaTotal > 1 ? (
          <SlotPager label={t("insights.entryFormula")} total={formulaTotal} page={formulaPage} onPage={setSecPage} />
        ) : null}
      </div>

      {/* —— E2 假设链条（前 N 页 = 推导链[分页] / 末页 = 直观锚点） —— */}
      <div className="wf-entry" hidden={entryId !== "chain"}>
        {safeSecPage < chainPages ? (
          <div className="wf-entry-sec">
            <SectionTitle titleKey="insights.chainTitle" />
            <Text type="secondary" className={isNarrow ? "wf-insights-body wf-entry-reading" : "wf-insights-body"}>
              {t("insights.chainIntro")}
            </Text>
            <EntryRows entries={chainRows} compact={isNarrow} />
          </div>
        ) : (
          <div className="wf-entry-sec">
            <SectionTitle titleKey="insights.anchorTitle" />
            <Text type="secondary" className={isNarrow ? "wf-insights-body wf-entry-reading" : "wf-insights-body"}>
              {t("insights.anchorNote")}
            </Text>
            <div className="wf-insight-list">
              {INSIGHT_ANCHOR_KEYS.map((k) => (
                <div key={k} className="wf-insight-row">
                  <Text>{t(k)}</Text>
                </div>
              ))}
            </div>
          </div>
        )}
        <SlotPager label={t("insights.entryChain")} total={chainTotal} page={safeSecPage} onPage={setSecPage} />
      </div>

      {/* —— E3 数据与来源（pro 槽 3 页；档案页 1/2 最小页数） —— */}
      <div className="wf-entry" hidden={entryId !== "data"}>
        {page ? (
          dataTotal === 1 ? (
            <>
              {marketSection}
              {childSection}
            </>
          ) : dataPage === 0 ? (
            marketSection
          ) : (
            childSection
          )
        ) : dataPage === 0 ? (
          marketSection
        ) : dataPage === 1 ? (
          <div className="wf-entry-sec">
            <SectionTitle titleKey="insights.marketTitle" />
            <Text type="secondary" className={isNarrow ? "wf-insight-note wf-entry-reading" : "wf-insight-note"}>
              {t("insights.marketNote")}
            </Text>
          </div>
        ) : (
          childSection
        )}
        {dataTotal > 1 ? (
          <SlotPager label={t("insights.entryData")} total={dataTotal} page={dataPage} onPage={setSecPage} />
        ) : null}
      </div>

      {/* —— E4 医疗与证据（pro 槽 2 页；档案页 1 页，320 档 2 页） —— */}
      <div className="wf-entry" hidden={entryId !== "evidence"}>
        {evidenceTotal === 1 ? (
          <>
            {evidenceSection}
            {healthSection}
          </>
        ) : evidencePage === 0 ? (
          evidenceSection
        ) : (
          healthSection
        )}
        {evidenceTotal > 1 ? (
          <SlotPager label={t("insights.entryEvidence")} total={evidenceTotal} page={evidencePage} onPage={setSecPage} />
        ) : null}
      </div>

      {/* —— E5 声明 + 数据时效清单（档案页按可用高取最小页数；pro 槽不变） —— */}
      <div className="wf-entry" hidden={entryId !== "notice"}>
        {noticeOnePage ? (
          <>
            <div className="wf-entry-sec">
              <SectionTitle titleKey="insights.entryNotice" />
              <div className={isNarrow ? "wf-entry-reading" : undefined} role="contentinfo">
                <Text type="secondary" className="wf-insights-body">{t("app.footerDisclaimer")}</Text>
                <Text type="secondary" className="wf-insights-body">{t("app.footerPrivacy")}</Text>
              </div>
            </div>
            {freshnessSection}
          </>
        ) : noticePage === 0 ? (
          <div className="wf-entry-sec">
            <SectionTitle titleKey="insights.entryNotice" />
            <div className={isNarrow ? "wf-entry-reading" : undefined} role="contentinfo">
              <Text type="secondary" className="wf-insights-body">{t("app.footerDisclaimer")}</Text>
              {!noticeSplitCompact ? (
                <Text type="secondary" className="wf-insights-body">{t("app.footerPrivacy")}</Text>
              ) : null}
            </div>
          </div>
        ) : page && noticePage >= 1 && noticePage <= modelCardChunks.length ? (
          modelCardChunk(modelCardChunks[noticePage - 1])
        ) : noticeSplitCompact && noticePage === 1 ? (
          <div className="wf-entry-sec">
            <SectionTitle titleKey="insights.entryNotice" />
            <div className={isNarrow ? "wf-entry-reading" : undefined} role="contentinfo">
              <Text type="secondary" className="wf-insights-body">{t("app.footerPrivacy")}</Text>
            </div>
          </div>
        ) : (
          freshnessSection
        )}
        {noticeTotal > 1 ? (
          <SlotPager label={t("insights.entryNotice")} total={noticeTotal} page={noticePage} onPage={setSecPage} />
        ) : null}
      </div>
    </div>
  );
}
