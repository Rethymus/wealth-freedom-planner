/**
 * 基础模式（480 法则基线）＝ freedom 任务页零滚动结构（P16 §1 重构；docs/p16-spec.md §1）：
 * - ≥1200 双栏同屏（P16 §1-1-1：WORKBENCH 判定撤高度维，hooks.ts 同源）：左列输入卡
 *   （首屏参数 ≥3：每月开销 / 已有资产 / 名义回报率 + 育儿开关；P16 §1-1-5）+ F8 式等高
 *   槽（通胀与实时区 ⇄ 预留组，F9 折叠头承载）+ 解构行 + 分享行；右列输出卡 + 反向卡
 *   （:1375-1383 骨架保留；深矮档 H<660 反向卡让位入输出 F4 槽第三态——P16 冲突裁决：
 *   右列 522px 装不下 402+170+12，零滚动红线 4 优先于「骨架不变」偏好，登记）；
 * - <1200 上下堆叠（P16 §1-1-2 有意变更：互斥双叶 F0 叶条与 leaf state 退役）：
 *   输出卡恒挂载置顶（hero 带 = hero + 关键读数两行 + 入口 SegBar），hero 宿主任何
 *   形态/切换不卸载（§1-1-4 红线）；内容区经入口行三态：基础参数（输入页组：首屏参数 /
 *   通胀与实时 + 开关 / 预留组 / 反向卡 / 解构与分享，SlotPager 分页承载）⇄ 构成明细
 *   （页级槽，2 行/页）⇄ 月开销敏感性（页级槽，2 页）——槽页态与输入区互斥让位，
 *   状态在 store 零丢失；
 * - 槽等高互换契约延续（p10-spec §2.3）：敏感性页内两页（图 / S25 兜底行）；明细
 *   分页条件从 <768 扩为「堆叠态 ∪ <768」（P16 §2.2-3，堆叠态驱动而非仅宽度驱动）。
 * S1–S26 语义零回退（§6）：S1/S2/S6 宿主输出卡 hero 恒驻区（两形态一致）；S9 徽标
 * 宿主卡头（<1200 卡头退役，反馈路径由 hero Spin + 卡类 wf-computing 承载——登记注记）；
 * S14/S16 触发链不变；S18 可见性闸宿主 = 输出卡容器（P16 §1-1-4：恒挂载 + 回调 ref
 * 重绑，hooks.ts hostEpoch 换绑——原「叶A 卡容器重挂语义保留」注记随本条勘误退役）；
 * S25 敏感性触屏兜底行保留（槽内分页第二页，两形态可达）。
 * §3 联动矩阵：childCount=0 谓词折叠「子女预留未启用（预设/）」+「启用」显式按钮
 * （不清 costPerChild、不写死 disabled、不改 applyPreset/clearPreset 写入集）。
 * 输出区置顶恒可见（sticky 退役——「恒可见」由 flex 槽保证，T2 退役登记）；
 * 文案经 react-i18next 三语化；fisherNote 渲染点随 §5 移出核心页（principles 承载）。
 */
import { Alert, Button, Card, Divider, Grid, Message, Spin, Switch, Tag, Typography } from "@arco-design/web-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { calcBaseline } from "../services/finance";
import { buildShareUrl, copyShareUrl, encodeShareState } from "../services/share";
import { formatMultiplier, formatNumber, formatPercent, formatCompactAxis, toWan } from "../services/format";
import { cnyToDisplay } from "../services/currency";
import { BASELINE_DEFAULTS, MOTION_DURATIONS, resolveThemeTokens } from "../data/defaults";
import { PRESET_PROFILES } from "../data/presets";
import type { PresetBreakdown, PresetId } from "../data/presets";
import type { ThemeTokens } from "../data/types";
import { useCalculatorStore } from "../store/useCalculatorStore";
import { AmountField, FieldRow, FieldTip, IntField, PercentField } from "./fields";
import FormulaAnatomyRow from "./FormulaAnatomyRow";
import PlanFileActions from "./PlanFileActions";
import type { AnatomyVar } from "./FormulaAnatomyRow";
import { EmptyRulerArt } from "./EmptyRuler";
import { SegBar, SlotBox, SlotPager } from "./slots";
import { ReverseCard } from "./advanced/ReversePanel";
import { useAnimatedNumber, useFinanceCall, useFlashOnChange, useIsCompactViewport, useIsNarrowViewport, useIsWorkbenchViewport, useMoney, usePrefersReducedMotion, useShortViewport, useUltraShortViewport, useVeryShortViewport } from "./hooks";

const { Text, Title } = Typography;
const { Col } = Grid;

const DEBOUNCE_MS = 300;

/** 「480 法则」名称来源示例（数值全部取自数据层 BASELINE_DEFAULTS） */
const RULE_REAL_PCT = BASELINE_DEFAULTS.nominalReturnPct - BASELINE_DEFAULTS.inflationPct;
const RULE_MULTIPLIER = RULE_REAL_PCT > 0 ? 1200 / RULE_REAL_PCT : 0;

/** 画像预设 id → i18n 名称键的静态映射（禁用模板串拼键） */
const PRESET_NAME_KEY: Record<PresetId, string> = {
  single_renter: "presets.names.singleRenter",
  couple_no_kids: "presets.names.coupleNoKids",
  family_one_kid: "presets.names.familyOneKid",
  zen_frugal: "presets.names.zenFrugal",
};

/** 消费构成固定键集 → i18n 键的静态映射（禁用模板串拼键；排列顺序即展示顺序） */
const PRESET_BREAKDOWN_ORDER: { key: keyof PresetBreakdown; i18nKey: string }[] = [
  { key: "food", i18nKey: "presets.breakdown.food" },
  { key: "housing", i18nKey: "presets.breakdown.housing" },
  { key: "transport", i18nKey: "presets.breakdown.transport" },
  { key: "communication", i18nKey: "presets.breakdown.communication" },
  { key: "other", i18nKey: "presets.breakdown.other" },
];

/** 自由刻度进度环几何常量（docs/p0-spec.md §3.2 逐字规格；P5 T1 修订：viewBox 扩为 80） */
const RING_RADIUS = 30;
const RING_C = 2 * Math.PI * RING_RADIUS; // ≈ 188.496
/** S1 刻度环几何（p5-spec §3 T1 修订 #2：viewBox 0 0 80 80、圆心 40；刻度点显式 r=38，
 *  38 + 1.2 = 39.2 < 40 出界安全余量 0.8px；环本体几何不变，带域 [26,34]、刻度点在带外沿） */
const RING_CENTER = 40;
const TICK_RADIUS = 38;
const TICK_DOT_R = 1.2;
/** S1 档位宽（百分比）：25/50/75/100 四档刻度 */
const TICK_LEVEL_PCT = 25;
/** S1 档位数（pct 为真实值不封顶，档位封顶 4 = 100% 刻度） */
const TICK_LEVEL_MAX = 4;
/** S2 闩锁滞回带：比率跌破 1 − 0.02 才清达成态——阈值附近来回（1→0.99→1）不重放，
 *  真回落（< 0.98）清位后才可再次庆祝（p5-spec §3 T2 修订 #8） */
const GOAL_LATCH_RELEASE = 0.98;

/** 月开销敏感性档位（百分比振幅，正 = 调高月开销；展示顺序 +30 → −30） */
const SENS_STEPS = [30, 20, 10, -10, -20, -30] as const;

/** P10 §1.1 F4 槽下限（明细 ⇄ 敏感性（⇄ 深矮档反向卡）等高互换；敏感性第二页承载
 *  S25 触屏兜底行）。
 *  骨架修复轮：语义从固定高改为 min-height 下限（槽本体 flex 填充页内剩余空间）。
 *  200 = §1.0a 图槽硬底线。P16 §6.1 预算表「输出槽 ≥200（F4 下限既有）」沿用本常量；
 *  输入侧槽（双栏折叠槽 / 堆叠输入页组槽）不设下限（height={0}——内容随档编排，
 *  槽随页高伸展，多余空间以负空间呈现，P14 定格语义）。 */
const F4_SLOT_HEIGHT = 200;

interface SensitivityRow {
  pct: number;
  /** 该档临界值（元；档位计算失败为 null） */
  critical: number | null;
}

/** 龙卷风图数据行：档位标签 + 透明底段长度 + 偏离段长度与方向（docs/p2-spec.md §6.1 C1） */
interface TornadoRow {
  /** 档位标签（复用 sensitivity.plusRow / minusRow 键） */
  name: string;
  /** 透明底段长度 = min(档位临界值, 基准临界值) */
  base: number;
  /** 彩色段长度 = |档位临界值 − 基准临界值| */
  delta: number;
  /** 临界值高于基准（更难，跌色）；低于为 false（更易，涨色） */
  up: boolean;
}

/** LabelList content 回调的形状（recharts 未导出精确类型，此处窄化已知字段） */
interface BarLabelShape {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
}

/** C1 ⑧ 敏感性数值兜底行两列网格（S25 触屏通道）：六档 ±10/20/30% 临界值，正向前置 ▲ /
 *  负向前置 ▼（T10 方向冗余编码，形状通道独立于颜色）。P16 三方验收 R2（高 §7-2）：
 *  自 SensitivitySlotContent 提取为独立渲染块——堆叠态「构成明细」卡同时承载明细表 +
 *  本网格（两者同为「头条的构成」：明细解释基准值、敏感性展示基准随月开销 ±档位的
 *  变化），明细卡内容带由 52px 升至 ≈130px（1093×508 实测空白 75–78% 收口）；龙卷风
 *  图页与数值行页的既有承载零变化。 */
function SensitivityRowsGrid({ rows, money }: { rows: SensitivityRow[]; money: (v: number) => string }) {
  const { t } = useTranslation();
  const plusRows = rows.filter((r) => r.pct > 0);
  const minusRows = rows.filter((r) => r.pct < 0);
  return (
    <div className="wf-sens-rows-grid">
      {plusRows.map((row) => (
        <div key={row.pct} className="wf-sens-row">
          <Text type="secondary">{t("sensitivity.plusRow", { pct: Math.abs(row.pct) })}</Text>
          <Text bold>
            <span style={{ fontSize: "var(--wf-text-caption)" }}>▲</span>{" "}
            {row.critical === null ? "—" : money(row.critical)}
          </Text>
        </div>
      ))}
      {minusRows.map((row) => (
        <div key={row.pct} className="wf-sens-row">
          <Text type="secondary">{t("sensitivity.minusRow", { pct: Math.abs(row.pct) })}</Text>
          <Text bold>
            <span style={{ fontSize: "var(--wf-text-caption)" }}>▼</span>{" "}
            {row.critical === null ? "—" : money(row.critical)}
          </Text>
        </div>
      ))}
    </div>
  );
}

/**
 * 输出卡敏感性槽内容（docs/p1-spec.md §5 + docs/p2-spec.md §6.1/§6.2；P10 槽化重构）：
 * 加性展开开关退役（F3 槽条承载切换），本组件只渲染槽内容两页——页 1 = 龙卷风图 +
 * 方向图例；页 2 = S25 触屏兜底数值行（六档两列）+ 说明行。页切换经 Pagination mini
 * （等高互换，零新交互词汇）。
 */
function SensitivitySlotContent(props: {
  page: number;
  /** P10 ≤480 紧档：龙卷风图 240→200（D5 320 紧档登记）；骨架修复轮再登记：
   *  矮视口档（高度 <850，1200×800 双栏右列）200→180——图槽本体仍 ≥200 硬底线
   *  （§1.0a），槽内 svg 档位压缩，图例移槽内第二页（方向语义随 ▲▼ 行在位） */
  compact: boolean;
  /** 矮视口档（hooks useShortViewport）：图 180 档 */
  short: boolean;
  /** 深矮档（P16 §2.2；hooks useVeryShortViewport）：图 150 档 + 说明行独立第 3 页
   *  （第 1 轮门禁 en 320 实测：兜底行+说明行同页 385>192——说明句 en 折行主构成；
   *  分页由宿主 total=3 承载，页映射 0 图 / 1 兜底行 / 2 说明行） */
  deep: boolean;
  loading: boolean;
  rows: SensitivityRow[];
  unavailable: boolean;
  /** 说明行用变动值：父组件按「月开销 × 10% × 乘数」算好经 props 传入（字符串，展示币种口径） */
  delta: string;
  /** 金额展示绑定（展示币种符号 + 换算；p4-spec §3.4） */
  money: (v: number) => string;
  /** CNY → 展示币种数值换算（rate 不可用时为恒等；图表数据与轴同源换算） */
  convert: (v: number) => number;
  /** 基准临界值（主输出 criticalValue；null = 主输出未就绪，不渲染龙卷风图） */
  baseline: number | null;
  /** 主题解析值（resolveThemeTokens 输出） */
  tokens: ThemeTokens;
  reducedMotion: boolean;
  /** 可选图高覆盖（主会话裁决 §8-C7：双栏明细默认内联龙卷风图复用同组件） */
  chartHeight?: number;
}) {
  const { t } = useTranslation();
  const { page, compact, short, deep, loading, rows, unavailable, delta, money, convert, baseline, tokens, reducedMotion, chartHeight } = props;
  const plusRows = rows.filter((r) => r.pct > 0);
  const minusRows = rows.filter((r) => r.pct < 0);
  // P6 S17 已按 §8 降档顺序裁撤（docs/p6-spec.md §8；dist 原始字节门禁实测回写）

  /** C1 ②：按 |档位临界值 − 基准临界值| 降序（layout="vertical" 下数据首行渲染在顶部，
   *  降序数组即「最大在顶」）；档位临界值 null（该档计算失败）不渲染该行。
   *  图表数据换算到展示币种（rate > 0 为线性缩放，方向判定不变；p4-spec §3.5） */
  const tornadoRows: TornadoRow[] =
    baseline === null || !Number.isFinite(baseline)
      ? []
      : rows
          .filter((r): r is SensitivityRow & { critical: number } => r.critical !== null)
          .map((r) => {
            const criticalDisp = convert(r.critical);
            const baselineDisp = convert(baseline);
            return {
              name:
                r.pct > 0
                  ? t("sensitivity.plusRow", { pct: Math.abs(r.pct) })
                  : t("sensitivity.minusRow", { pct: Math.abs(r.pct) }),
              base: Math.min(criticalDisp, baselineDisp),
              delta: Math.abs(criticalDisp - baselineDisp),
              up: criticalDisp > baselineDisp,
            };
          })
          .sort((a, b) => b.delta - a.delta);

  /** C1 ⑨：入场动画三参数与两既有折线图同口径 */
  const barAnimationProps = {
    isAnimationActive: !reducedMotion,
    animationDuration: MOTION_DURATIONS.slow,
    animationEasing: "ease-out",
  } as const;

  /** S25 图表 hover 读数（p6-spec §2）：十字虚线 + 读数气泡（读数窗隐喻延伸到图形）。
   *  cursor 描边取 resolveThemeTokens 解析值；系列名复用既有方向图例键；
   *  触屏无 hover 无气泡，数值信息由 F4 槽第二页兜底行承载（页内可达） */
  const renderTornadoTip = (): ReactElement => (
    <Tooltip
      cursor={{ stroke: tokens.textTertiary, strokeDasharray: "3 3" }}
      content={({ active, payload }) => {
        if (!active || !payload?.length) return null;
        const row = payload[0]?.payload as TornadoRow | undefined;
        if (!row) return null;
        return (
          <div className="wf-chart-tip">
            <div className="wf-chart-tip-label">{row.name}</div>
            <div className="wf-chart-tip-row">
              <span>{row.up ? t("sensitivity.legendHigher") : t("sensitivity.legendLower")}</span>
              <span className="wf-chart-tip-value">{`${row.up ? "+" : "−"}${money(row.delta)}`}</span>
            </div>
          </div>
        );
      }}
    />
  );

  /** C1 ⑦：数值标签带符号金额（正 + / 负 −），up 标在段右、down 标在段左（12px chartTick 色） */
  const renderTornadoLabel = (shape: unknown): ReactElement => {
    const p = shape as BarLabelShape;
    const row = tornadoRows[p.index ?? -1];
    if (!row || typeof p.x !== "number" || typeof p.y !== "number" || typeof p.width !== "number" || typeof p.height !== "number") {
      return <g />;
    }
    return (
      <text
        x={row.up ? p.x + p.width + 4 : p.x - 4}
        y={p.y + p.height / 2 + 4}
        textAnchor={row.up ? "start" : "end"}
        fontSize={12}
        fill={tokens.chartTick}
      >
        {`${row.up ? "+" : "−"}${money(row.delta)}`}
      </text>
    );
  };

  if (unavailable) {
    return <Alert type="info" content={t("sensitivity.unavailable")} />;
  }
  if (rows.length === 0) {
    /* C2 加载态（docs/p2-spec.md §6.2）：空 rows 期间（含防抖窗口）渲染指示器；
     *  已有 rows 时保持旧图原地不闪烁（超集判定，历史偏差登记保留） */
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
        <Spin size={14} />
        <Text type="secondary">{t("common.computing")}</Text>
      </div>
    );
  }
  return (
    <div className="wf-sens-block">
      {page === 0 ? (
        <>
          {tornadoRows.length > 0 && baseline !== null ? (
            <div className="wf-sens-chart" role="img" aria-label={t("sensitivity.chartAria")}>
              <ResponsiveContainer width="100%" height={chartHeight ?? (deep ? 150 : compact ? 200 : short ? 180 : 240)}>
{/* C1 ①：layout="vertical" + 类目 Y 轴（档位标签）+ 数值 X 轴；高 240（≤480 紧档 200） */}
                <BarChart data={tornadoRows} layout="vertical" margin={{ top: 16, right: 56, bottom: 0, left: 0 }} barSize={16}>
                  {/* §6 图表质感：1px 实线网格挂图表网格令牌；横向条形图保持 horizontal={false} */}
                  <CartesianGrid stroke={tokens.chartGrid} horizontal={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={56}
                    tickLine={false}
                    axisLine={false}
                    /* P16 三方验收 R1：紧矮档图高 150/180 时组件库自动跳号隐藏正向档标签，
                       红柱涨幅不可直读（1536/1093 实测仅剩 −30/−20/−10）——档位轴恒显
                       全部 6 档（interval=0）+ 标签降 10px 保行距 */
                    interval={0}
                    tick={{ fontSize: deep || compact ? 10 : 12, fill: tokens.chartTick }}
                  />
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: tokens.chartTick }}
                    tickFormatter={(v: number) => formatCompactAxis(v)}
                  />
                  {/* C1 ④：基准参考线（6 4 虚线同打工模拟目标虚线口径），线顶标注基准值 */}
                  <ReferenceLine
                    x={convert(baseline)}
                    strokeDasharray="6 4"
                    stroke={tokens.textTertiary}
                    label={{
                      value: `${t("sensitivity.baseRefLabel")} ${money(baseline)}`,
                      position: "top",
                      fontSize: 12,
                      fill: tokens.textTertiary,
                    }}
                  />
                  {/* S25 读数气泡 */}
                  {renderTornadoTip()}
                  {/* C1 ③：每档两段堆叠——透明底段 + 彩色偏离段（Cell 按方向取色） */}
                  <Bar dataKey="base" stackId="tornado" fill="transparent" isAnimationActive={false} />
                  <Bar dataKey="delta" stackId="tornado" {...barAnimationProps}>
                    {tornadoRows.map((row) => (
                      <Cell key={row.name} fill={row.up ? tokens.fall : tokens.rise} />
                    ))}
                    <LabelList content={renderTornadoLabel} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : null}
        </>
      ) : deep && page >= 2 ? (
        /* P16 §2.2 深矮档第 3 页：说明行独立承载（en 折行主构成行，385>192 收口） */
        <Text type="secondary" className="wf-sens-note">
          {t("sensitivity.note", { pct: 10, delta })}
        </Text>
      ) : (
        <>
          {/* C1 ⑧ 方向图例（骨架修复轮：随数值兜底行移槽内第二页——紧档下与图同页
              折行加高超槽；方向语义同时由兜底行 ▲▼ 字形承载，色盲友好档自动替换） */}
          <div className="wf-sens-legend wf-sens-legend-inline">
            <span className="wf-sens-legend-row">
              <span className="wf-sens-legend-dot" style={{ background: tokens.fall }} />
              {t("sensitivity.legendHigher")}
            </span>
            <span className="wf-sens-legend-row">
              <span className="wf-sens-legend-dot" style={{ background: tokens.rise }} />
              {t("sensitivity.legendLower")}
            </span>
          </div>
          {/* C1 ⑧：数值兜底行两列网格（S25 触屏通道，槽内可达）+ 分组标题并入行首 */}
          <SensitivityRowsGrid rows={rows} money={money} />
          {!deep ? (
            /* P16 §2.2-1 紧矮档（≤640）：说明句可见文案转视觉隐藏（en 折行 194px 使
               敏感槽兜底行页 340>193 静默裁切，375×667 en dark 实测登记；读屏可达零丢失，
               判定⑧⑨ sr 载体豁免在册；本文件 isCompact wf-sr-only 先例同款） */
            <Text type="secondary" className={compact ? "wf-sens-note wf-sr-only" : "wf-sens-note"}>
              {t("sensitivity.note", { pct: 10, delta })}
            </Text>
          ) : null}
        </>
      )}
    </div>
  );
}

interface FreedomGaugeProps {
  /** 资产 ÷ 临界值（> 0） */
  ratio: number;
  /** 展示百分比（真实值，不封顶），如 12.3 */
  pct: number;
  /** 主题解析值（resolveThemeTokens 输出） */
  tokens: ThemeTokens;
  /** 无障碍标签 */
  ariaLabel: string;
  /** 环直径（默认 72；紧凑档 56——viewBox 与内部几何不变，等比缩放，docs/p3-spec.md §6.8 D9） */
  size?: number;
  /** 分享回落 / 参数重置序号：递增即清达成闩锁与刻度档位记录（回落 / 重置后才可再次庆祝） */
  resetEpoch: number;
  /** 系统「减弱动态效果」偏好：命中时不挂动画类（S1 放大 / S2 脉冲停用，变色保留——CSS 兜底块双闸） */
  reducedMotion: boolean;
}

/**
 * 自由刻度进度环（内联 SVG，无新依赖；环面文字属装饰重复，读屏以 aria-label 为准）。
 * P5 签名元素：S1 四档里程碑刻度环（25/50/75/100 四个刻度点，跨档单次放大回落、
 * 每档一次）、S2 达成一次脉冲（全站唯一庆祝动效，闩锁 + 滞回一次性语义）、
 * S11 深色环线抬升（halo 描边环恒渲染，显隐由 CSS [data-theme] 承载）。
 */
function FreedomGauge({ ratio, pct, tokens, ariaLabel, size = 72, resetEpoch, reducedMotion }: FreedomGaugeProps) {
  const clamped = Math.min(Math.max(ratio, 0), 1);
  /** 当前档位（0–4；防抖落定帧纯展示层派生，无数据流改动） */
  const tickLevel = Math.min(TICK_LEVEL_MAX, Math.max(0, Math.floor(pct / TICK_LEVEL_PCT)));
  /** S1 单次放大：档位单调抬升时对当次跨入的刻度点播一次（每档一次；回落不降档、
   *  阈值附近来回不重播） */
  const [popTick, setPopTick] = useState<number | null>(null);
  const maxTickRef = useRef(-1);
  /** S2 达成态（环心文字涨色信息路径）+ 闩锁 ref（滞回：跌破 0.98 才清位） */
  const [reached, setReached] = useState(false);
  const reachedRef = useRef(false);
  /** S2 单次脉冲类挂载态（播完即摘类） */
  const [pulseOn, setPulseOn] = useState(false);

  // resetEpoch 递增（分享回落 / 参数重置）：清刻度档位记录与达成闩锁
  useEffect(() => {
    maxTickRef.current = -1;
    setPopTick(null);
    reachedRef.current = false;
    setReached(false);
    setPulseOn(false);
  }, [resetEpoch]);

  // S1 跨档判定：档位抬升 → 对新档刻度点单次放大（reduced-motion 命中不挂动画类，变色保留）
  useEffect(() => {
    if (tickLevel > maxTickRef.current) {
      maxTickRef.current = tickLevel;
      if (!reducedMotion && tickLevel >= 1) setPopTick(tickLevel);
    }
  }, [tickLevel, reducedMotion]);

  // S2 达成判定：ratio ≥ 1 且未闩锁 → 庆祝一次；跌破滞回带清闩锁（回落清位后可再次触发）
  useEffect(() => {
    if (ratio >= 1 && !reachedRef.current) {
      reachedRef.current = true;
      setReached(true);
      if (!reducedMotion) setPulseOn(true);
    } else if (ratio < GOAL_LATCH_RELEASE && reachedRef.current) {
      reachedRef.current = false;
      setReached(false);
      setPulseOn(false);
    }
  }, [ratio, reducedMotion]);

  // 单次动画播完即摘类（基础档计时）：类摘除后同档不重播（maxTickRef / 闩锁仍置位）
  useEffect(() => {
    if (popTick === null) return;
    const timer = window.setTimeout(() => setPopTick(null), MOTION_DURATIONS.base);
    return () => window.clearTimeout(timer);
  }, [popTick]);

  /** 刻度点位置：进度自顶部（−90°）顺时针，每档 90°——25%→3 点钟、50%→6 点、
   *  75%→9 点、100%→12 点钟方向；r = 38 显式数值与 viewBox 80 联动 */
  const ticks = [1, 2, 3, 4].map((i) => {
    const angle = ((-90 + 90 * i) * Math.PI) / 180;
    return {
      level: i,
      cx: RING_CENTER + TICK_RADIUS * Math.cos(angle),
      cy: RING_CENTER + TICK_RADIUS * Math.sin(angle),
      lit: tickLevel >= i,
    };
  });

  return (
    <svg
      className="wf-progress-ring"
      width={size}
      height={size}
      viewBox="0 0 80 80"
      role="img"
      aria-label={ariaLabel}
    >
      {/* S2 脉冲作用域：环线三件（轨 + halo + 进度）整体 scale，环心文字不参与 */}
      <g className={pulseOn ? "wf-ring-pulse wf-goal-pulse-on" : "wf-ring-pulse"}>
        <circle cx={RING_CENTER} cy={RING_CENTER} r={RING_RADIUS} fill="none" stroke={tokens.chartGrid} strokeWidth={8} />
        {/* S11 深色环线抬升：r = 34 = 环带外沿 1px 提亮描边；浅色由 CSS display:none 隐藏 */}
        <circle className="wf-ring-halo" cx={RING_CENTER} cy={RING_CENTER} r={34} fill="none" stroke={tokens.ringHalo} strokeWidth={1} />
        <circle
          cx={RING_CENTER}
          cy={RING_CENTER}
          r={RING_RADIUS}
          fill="none"
          stroke={tokens.primary}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - clamped)}
          transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
          style={{ transition: "stroke-dashoffset var(--wf-dur-base) var(--wf-ease-standard)" }}
        />
      </g>
      {/* S1 四档刻度点：r = 1.2，跨档变色（主色）+ 单次放大回落 */}
      {ticks.map((tick) => (
        <circle
          key={tick.level}
          className={
            ["wf-ring-tick", tick.lit ? "wf-ring-tick-on" : "", popTick === tick.level ? "wf-ring-tick-pop" : ""]
              .filter(Boolean)
              .join(" ")
          }
          cx={tick.cx}
          cy={tick.cy}
          r={TICK_DOT_R}
          fill={tick.lit ? tokens.primary : tokens.chartGrid}
        />
      ))}
      {/* 环心百分比文字：达成态涨色（S2 信息路径，reduced-motion 下保留） */}
      <text
        x={RING_CENTER}
        y={RING_CENTER}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={13}
        fontWeight="bold"
        fill={reached ? tokens.rise : tokens.primary}
      >
        {formatNumber(pct, 1)}%
      </text>
    </svg>
  );
}

/**
 * 输出卡构成明细（§4 结构化，p5-spec §4）。
 * P16 §4-1 重排（有意变更）：弃 Descriptions 多列表格，改自绘栅格——
 * 行 = 标签（定宽 ≤9em、nowrap）+ 值（flex-1 右对齐、min-width:96px）；内容宽 ≥640
 * （freedom 容器档）两参一行 repeat(2, minmax(0,1fr))，窄档单列。病灶（p16-audit §5
 * 实测）：3 列挤 640px 卡时值单元格 70px、¥1,663,904 溢出 23px 被卡缘裁切。
 * P16 §2.2-3：分页条件从 <768 扩为「堆叠态 ∪ <768」（堆叠态驱动而非仅宽度驱动）；
 * 分页机制保留（SlotPager 等高互换）。P16 三方验收 R1：页密度 2→4 行（页数减半，
 * 见函数内登记）。
 */
function BreakdownTable(props: {
  /** 堆叠态（P16 §2.2-3：堆叠态强制 2 行/页分页，与 <768 同口径） */
  stacked: boolean;
  expense: string;
  multiplier: string;
  /** P7/E 精确乘数（费雪口径，两位小数——并行展示，无口径切换控件） */
  exactMultiplier: string;
  /** P7/E 精确口径参考线（元，经 money() 币种换算） */
  exactCritical: string;
  children: number;
  childTotal: string;
  health: string;
  major: string;
  total: string;
}) {
  const { t } = useTranslation();
  const isNarrow = useIsNarrowViewport();
  const [bdPage, setBdPage] = useState(0);
  const rows = [
    { label: t("basic.rowMultiplier"), value: `${props.expense} × ${props.multiplier}` },
    // P7/E 费雪双口径并列两行（480 教学口径仍为主输出；research §4.2 并行展示、
    // 无口径切换控件；数值全部来自 wasm 输出，前端零复算——单一事实来源）
    { label: t("basic.multiplierExactLabel"), value: props.exactMultiplier },
    ...(props.children > 0
      ? [{ label: t("basic.rowChildren", { children: props.children }), value: props.childTotal }]
      : []),
    { label: t("basic.rowHealth"), value: props.health },
    { label: t("basic.rowMajor"), value: props.major },
    { label: t("basic.rowTotal"), value: props.total },
    { label: t("basic.criticalExactLabel"), value: props.exactCritical },
  ];
  const paged = props.stacked || isNarrow;
  /* P16 三方验收 R1（高）：2 行/页使 6-7 行明细强拆 3-4 页（1093×508 实测每页 1-2 行 +
     卡内 78-81% 空白带，核对头条需多付 2-3 步翻页）——行体实高 22px（caption 18 +
     baseline 行距），4 行/页 = 94px + 分页器 28 ≤ 最紧槽 143（320×568 实测）仍有余，
     页数减半、单页密度翻倍；分页机制与等高互换语义零变化。
     P16 三方验收 R2（高 §7-2 + 旅程 medium）：堆叠态 ≤6 行一页全显（默认态 6 行——
     双列 3 行 ≈52px（1093）/单列 6 行 ≈132px（375）均可容纳，分页器退役；合计行与
     首行同屏，核对头条零翻页）；>6 行（启用育儿 7 行）落 4 行/页分页（320×568 槽
     143 容不下 7×22=154，R1 实测口径）。 */
  const bdPerPage = 4;
  const onePage = rows.length <= 6;
  const bdTotal = paged && !onePage ? Math.ceil(rows.length / bdPerPage) : 1;
  const safeBdPage = Math.min(bdPage, bdTotal - 1);
  const shown = paged && !onePage ? rows.slice(safeBdPage * bdPerPage, safeBdPage * bdPerPage + bdPerPage) : rows;
  return (
    <>
      <div className="wf-breakdown-grid">
        {shown.map((row) => (
          <div key={row.label} className="wf-breakdown-row">
            <span className="wf-breakdown-label">{row.label}</span>
            <span className="wf-breakdown-value">{row.value}</span>
          </div>
        ))}
      </div>
      {paged && !onePage ? (
        <SlotPager label={t("basic.breakdownTitle")} total={bdTotal} page={safeBdPage} onPage={setBdPage} />
      ) : null}
    </>
  );
}

export default function BasicCalculator() {
  const { t, i18n } = useTranslation();
  const baseline = useCalculatorStore((s) => s.baselineInputs);
  const setBaseline = useCalculatorStore((s) => s.setBaselineInputs);
  const activePresetId = useCalculatorStore((s) => s.activePresetId);
  const applyPreset = useCalculatorStore((s) => s.applyPreset);
  const clearPreset = useCalculatorStore((s) => s.clearPreset);
  const progressInputs = useCalculatorStore((s) => s.progressInputs);
  const setProgressInputs = useCalculatorStore((s) => s.setProgressInputs);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  const colorBlindFriendly = useCalculatorStore((s) => s.colorBlindFriendly);
  const resetEpoch = useCalculatorStore((s) => s.resetEpoch);
  const theme = useCalculatorStore((s) => s.theme);
  /** 损坏分享链接回落默认时递增：作为基础输入字段的 key 之一，强制重挂载
   *  以刷新 Arco InputNumber 在用户编辑后不跟随受控值的内部态（验收 Q3-2） */
  const resetKey = "r" + resetEpoch;
  const [assetsTouched, setAssetsTouched] = useState(false);
  useEffect(() => setAssetsTouched(false), [resetEpoch]);

  /** P16 §1 形态：≥1200 双栏同屏（WORKBENCH 判定撤高度维，hooks.ts 同源），
   *  <1200 上下堆叠（输出带恒挂顶部——§1-1-4 hero 恒挂载） */
  const isWorkbench = useIsWorkbenchViewport();
  /** P16 §1-1-2 槽页态（堆叠档）：input = 输入页组与输出带同页；breakdown / sens =
   *  明细/敏感性页级槽（与输入区互斥让位——状态在 store 零丢失，输入卡让位卸载）。
   *  原 F0 叶切换条与 leaf state 随互斥双叶形态一并退役（有意变更登记）。 */
  const [pageSlot, setPageSlot] = useState<"input" | "breakdown" | "sens">("input");
  /** F4 槽态（双栏输出卡）：明细 ⇄ 敏感性（⇄ 反向卡——仅深矮档双栏，见下）。
   *  堆叠档同族内容由 pageSlot 页级承载，本态不参与。 */
  const [outSlot, setOutSlot] = useState<"breakdown" | "sens">("breakdown");
  /** F4/F8 敏感性态内分页（页 1 图 / 页 2 S25 兜底行——等高互换） */
  const [sensPage, setSensPage] = useState(0);
  /** P16 §1-1-2 输入页组分页（堆叠档 SlotPager 五页等高互换）：0 首屏参数 /
   *  1 通胀与实时 / 2 预留组 / 3 反向卡 / 4 解构与分享。原 F7 槽切换条随堆叠化
   *  退役（分页承载，段标签信息由分页器 nav aria-label 承载）。 */
  const [inPage, setInPage] = useState(0);
  /** F9 左卡等高槽态（主会话裁决 2026-12-03 #3，替代原语义混淆的 .wf-core-toggle 折叠钮）：
   *  显式两段分段条（SegBar，与右卡同族）切换「回报与通胀」⇄「子女·健康·买房」；
   *  高视口（leftShowBoth）两组同屏时分段条不渲染（零孤态），其余双栏档置于等高槽正上方。 */
  const [leftSlot, setLeftSlot] = useState<"core" | "reserve">("core");
  /** 深矮档（H<660，hooks useVeryShortViewport）：双栏右列反向卡让位入输出 F4 槽
   *  第三态（P16 冲突裁决：右列 522/518px 装不下输出槽 402 + 反向卡 170 + gap 12，
   *  零滚动红线 4 优先于 §1-1-3「右列骨架不变」偏好；1536×758 / 1600×767 及以上
   *  反向卡仍在右列——骨架在这些档零改动）。 */
  const isVeryShort = useVeryShortViewport();
  /** 极矮档（H<600，hooks useUltraShortViewport）：堆叠档输入页组按槽高重排（R1 分页律，
   *  320×568 槽 218/197：见 stackedInputPages 紧凑分支注记） */
  const isUltraShort = useUltraShortViewport();

  /** 响应式档位（docs/p3-spec.md §6.8 D9）：紧凑档 <640 进度环 56px（保留） */
  const isCompact = useIsCompactViewport();
  /** 矮视口档（高度 <850，hooks useShortViewport）。P10fix 勘误（§1.1 连带登记）：
   *  注释原文「双栏 1200×800 档环 56」中 190/56 陈旧值勘误见 hooks.ts；
   *  P16 §1-1-1 后「双栏 ∧ 矮档」不再空集（1536×758 / 1366×635 等在册双栏档落本
   *  判定）——S1 环档阶梯 72/56/48、龙卷风图 180 档、反向卡矮档 170、消费构成注行
   *  矮档收纳（P16 §1.4 输入列预算）继续生效。 */
  const isShort = useShortViewport();
  /** P10fix §2.5-3：S1 环档阶梯（72 默认 / 56 紧凑 / 48 深矮档）；图形宿主（空态刻度尺）同档 */
  const gaugeSize = isShort ? 48 : isCompact ? 56 : 72;

  /** ⑤ 金额展示绑定（p4-spec §3.4）：展示币种符号 + 换算率；rate null = 换算不可用，
   *  全部金额按 CNY 值直出（符号-only 模式），图表数据经 convert 同源换算 */
  const { symbol, money, display } = useMoney(displayCode);
  const rate = display.rate;
  /** CNY 规范值 → 展示币种数值（图表数据换算；rate 不可用时恒等） */
  const convert = (v: number): number => (rate !== null ? cnyToDisplay(v, rate) : v);
  /** §3.1 现状派生保留：计划育儿开关谓词（单一派生源，§3.4 折叠态与之互斥共用） */
  const planChildren = baseline.childCount > 0;

  // 实时预览（与计算核心公式一致：12 ÷ 实际回报率）
  const realReturnPct = baseline.nominalReturnPct - baseline.inflationPct;
  const multiplierPreview = realReturnPct > 0 ? 1200 / realReturnPct : 0;
  const localInvalid = realReturnPct <= 0;

  const { loading, result } = useFinanceCall(() => calcBaseline(baseline), [baseline], { debounceMs: DEBOUNCE_MS });

  /** T9 = S9 输出卡计算徽标（p5-spec §3 T9）：防抖静默窗口期呼吸。P10 登记注记：
   *  宿主卡头 <1200 退役（F0 承载标题），呼吸视觉仅 ≥1200 双栏呈现；<1200 反馈路径 =
   *  hero 大数字位 Spin（loading）+ 输入卡字段即时回显——语义链（pending 置位/清位）
   *  原样保留，卡片恒挂 .wf-computing 供样式层扩展。 */
  const [computingPending, setComputingPending] = useState(false);
  const prevResultRef = useRef<typeof result>(null);
  useEffect(() => {
    setComputingPending(true);
  }, [baseline]);
  useEffect(() => {
    if (loading || result !== prevResultRef.current) {
      setComputingPending(false);
      prevResultRef.current = result;
    }
  }, [loading, result]);

  /** T5 = S5 轻确认「已复制」：复制成功回调后按钮内文案换「已复制 ✓」、基础档计时后还原
   *  （p5-spec §3 T5：restore 计时 = MOTION_DURATIONS.base）；既有 Message.success 保留为兜底 */
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  /** T14 = S14 乘数段位徽标：段位判定 = 乘数 ≥ 2 时的整数位（×2 / ×3.33 …）；跨档瞬间
   *  单次涨色——仅「从既有段位跨入新段位」时递增 flash 序号重挂 Tag 触发一次动画
   *  （首挂载不涨色；reduced-motion 下由 CSS 兜底块停动画、Tag 常驻信息不丢） */
  const [multFlashEpoch, setMultFlashEpoch] = useState(0);
  const prevMultSegmentRef = useRef<number | null>(null);
  /** S14 × S16 共存闸：涨色类按「刚跨档」布尔承载（基础档计时摘类，先例 = S1 popTick） */
  const [multFlashOn, setMultFlashOn] = useState(false);

  /** WF-04 T2 公式解构（docs/wf04-spec.md §1-T2）：锁定/预览为纯展示态（组件局部 state，
   *  零 store 写入、零参数修改——§4 条 8）；hover 300ms 预览态与锁定态分离 */
  const [anatomyLocked, setAnatomyLocked] = useState<AnatomyVar | null>(null);
  const [anatomyPreview, setAnatomyPreview] = useState<AnatomyVar | null>(null);
  const anatomyActive = anatomyPreview ?? anatomyLocked;

  const data = result?.ok === true ? result.data : null;
  const serviceError = result && !result.ok ? result.error : null;
  // 大数字与语义色经主题解析函数取值（规范 6.2 #9）：组件不感知主题，
  // 深浅选组与色盲友好替换均由解析函数完成，深色下自动取提亮变体
  const themeTokens = resolveThemeTokens(theme, colorBlindFriendly);
  const semanticRise = themeTokens.rise;
  const semanticFall = themeTokens.fall;

  /** 临界值大数字：防抖结果经数值渐近滚动呈现（hook 内部处理首值落值与减弱动效降级）。
   *  P16 §1-1-4：hero 宿主 = 输出卡容器，在任何形态、任何切换下不卸载（堆叠档输出带
   *  恒挂顶部、双栏右列恒驻）——S1/S2/S6/S16 宿主链随卡常驻。
   *  P16 §1.2 条 1-6：宿主绑定改回调 ref——元素实例变化经 hostEpoch 驱动 observer
   *  换绑（hooks.ts useAnimatedNumber）；条 1-7 可见性闸语义反转（不可见即落值，
   *  裁决 p16-spec §8-C2——原 p6-spec §6 红线 2「不可见暂停 rAF」随本反转退役，
   *  p6-spec 登记处补注记义务随实现轮登记）。原 P10「原根 ref 同位保留」注记
   *  与文件头 S18「重挂，语义保留」措辞一并勘误退役：重挂链路已由恒挂载 + 换绑
   *  双保险替代，注释声称的「重挂后语义保持」在旧实现下不成立（p16-audit §0 根因链）。 */
  const rootRef = useRef<HTMLElement | null>(null);
  const [hostEpoch, setHostEpoch] = useState(0);
  const bindHost = useCallback((el: HTMLElement | null) => {
    if (rootRef.current === el) return;
    rootRef.current = el;
    setHostEpoch((e) => e + 1);
  }, []);
  const animatedCritical = useAnimatedNumber(data?.criticalValue ?? 0, undefined, rootRef, hostEpoch);
  /** 系统「减弱动态效果」偏好：命中时龙卷风图入场动画停用（C1 ⑨，与既有折线图同口径） */
  const reducedMotion = usePrefersReducedMotion();

  /** S16 输出卡因果闪亮（p6-spec §2）：epoch 由落定值派生（首值不闪，零计算触发）——
   *  ① 汇总/乘数两行经 key={flashEpoch} 重挂承载；② 明细区经 flashOn 类承载
   *  （P5 同落点裁定：明细区禁重挂——展开开关焦点不因落定丢失；
   *  摘类先例 = S1 popTick，slow 档计时后移除） */
  const flashEpoch = useFlashOnChange(data?.criticalValue ?? 0);
  const [breakdownFlashOn, setBreakdownFlashOn] = useState(false);
  useEffect(() => {
    if (flashEpoch === 0) return;
    setBreakdownFlashOn(true);
    const timer = window.setTimeout(() => setBreakdownFlashOn(false), MOTION_DURATIONS.slow);
    return () => window.clearTimeout(timer);
  }, [flashEpoch]);

  /** T14 段位判定：乘数取防抖结果（未就绪退回本地预览）；≥ 2 才有段位（整数位） */
  const multiplierValue = data ? data.multiplier : multiplierPreview;
  const multSegment =
    Number.isFinite(multiplierValue) && multiplierValue >= 2 ? Math.floor(multiplierValue) : null;
  useEffect(() => {
    if (multSegment !== null && prevMultSegmentRef.current !== multSegment) {
      if (prevMultSegmentRef.current !== null) {
        setMultFlashEpoch((e) => e + 1);
        setMultFlashOn(true);
      }
      prevMultSegmentRef.current = multSegment;
    } else if (multSegment === null) {
      prevMultSegmentRef.current = null;
    }
  }, [multSegment]);

  // 涨色单发摘类：基础档计时后移除动画类（类摘除后同段位不重播）
  useEffect(() => {
    if (!multFlashOn) return;
    const timer = window.setTimeout(() => setMultFlashOn(false), MOTION_DURATIONS.base);
    return () => window.clearTimeout(timer);
  }, [multFlashOn]);

  /** 当前生效画像（"custom" 时为 null；Tag 行仅在有画像时渲染） */
  const activeProfile =
    activePresetId === "custom"
      ? null
      : (PRESET_PROFILES.find((p) => p.id === activePresetId) ?? null);

  /** 自由刻度进度环：资产已填 + 防抖结果就绪 + 参数合法（三者全满足才渲染，任一不满足不占位） */
  const gaugeVisible = progressInputs.currentAssets > 0 && data !== null && !localInvalid;
  /** 口径（docs/p0-spec.md §3.2）：ratio = 资产 ÷ 临界值，pct = ratio × 100（真实值，不封顶） */
  const gaugeRatio = data !== null ? progressInputs.currentAssets / data.criticalValue : 0;
  const gaugePct = gaugeRatio * 100;
  const gaugePctText = formatNumber(gaugePct, 1);

  /** ③ 欲望敏感性（docs/p1-spec.md §5）：槽化后防抖逐档复算随「敏感性」态激活；
   *  槽内容未激活时零计算（保持既有折叠态零开销口径）。P16：激活判据随形态分叉——
   *  双栏 = F4 槽态 outSlot；堆叠 = 页级槽页态 pageSlot。
   *  P16 三方验收 R2：明细态同步激活——明细卡并带敏感性数值兜底行（§7-2 密度收口，
   *  见 breakdown 槽页注记），六档复算与敏感性页同一防抖口径、同一结果缓存。 */
  const sensActive = isWorkbench ? outSlot === "sens" || outSlot === "breakdown" : pageSlot === "sens" || pageSlot === "breakdown";
  const [sensState, setSensState] = useState<{ loading: boolean; rows: SensitivityRow[] }>({
    loading: false,
    rows: [],
  });

  useEffect(() => {
    if (!sensActive || localInvalid) return;
    if (sensState.rows.length > 0) {
      // 已有行时仍需随 baseline 重算——走下方 timer；此处不短路
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSensState((s) => ({ ...s, loading: true }));
      const results = await Promise.all(
        SENS_STEPS.map(async (pct) => {
          const r = await calcBaseline({
            ...baseline,
            monthlyExpense: Math.round(baseline.monthlyExpense * (1 + pct / 100)),
          });
          return { pct, critical: r.ok && r.data.error === "" ? r.data.criticalValue : null };
        }),
      );
      if (!cancelled) setSensState({ loading: false, rows: results });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sensActive, baseline, localInvalid]);

  /** 敏感性说明行变动值：月开销 × 10% × 乘数（乘数取核心回显值，未就绪时退回本地预览） */
  const sensDelta = money(baseline.monthlyExpense * 0.1 * (data ? data.multiplier : multiplierPreview));
  /** F6（WF-06 P2）：摘要括注按实际预留动态生成——未开启的预留不再写「含」，
      消除「未计划育儿却显示含育儿预留」的误导（走查 F6）；全未开启则句号收尾 */
  const summaryParts = [
    baseline.childCount > 0 ? t("basic.summaryPartChild") : null,
    baseline.healthReserve > 0 ? t("basic.summaryPartHealth") : null,
    baseline.majorInvestment > 0 ? t("basic.summaryPartMajor") : null,
  ].filter((p): p is string => p !== null);
  const summarySuffix =
    summaryParts.length > 0
      ? i18n.language.startsWith("en")
        ? ` (${summaryParts.join(", ")}).`
        : `（${summaryParts.join("、")}）。`
      : t("basic.summarySuffixNone");

  /** 复制分享（docs/p3-spec.md §6.7 D8）：原 wf-share-row 按钮逻辑提取为局部函数，
   *  分享行与 C3 dock 静态行共用同一入口（DRY）；P5 T5 轻确认：成功回调即换
   *  「已复制 ✓」文案、基础档计时还原（Message.success 兜底链路不变） */
  const handleCopyShare = () => {
    const payload = encodeShareState(useCalculatorStore.getState().buildShareState());
    void copyShareUrl(buildShareUrl(payload)).then((ok) => {
      if (ok) {
        setCopied(true);
        if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = window.setTimeout(() => setCopied(false), MOTION_DURATIONS.base);
        Message.success(t("share.copied"));
      } else {
        Message.error(t("share.copyFailed"));
      }
    });
  };
  /** 不可用判定：实际回报率 ≤ 0（与主输出同因）或已计算的档位全部失败；
   * rows 尚未算出（首次展开防抖窗口）不算不可用——沿用空 rows 等待，不显示误导性提示 */
  const sensUnavailable =
    localInvalid || (sensState.rows.length > 0 && sensState.rows.every((r) => r.critical === null));

  /** ⑦ 欲望敏感性数据（槽内复算结果）。P16 §4-1：明细表改自绘栅格（stacked 驱动
   *  堆叠态分页）；§5-移：fisherNote 渲染点随本轮出核心页（principles E1 承载） */
  const breakdownTable = data ? (
    <BreakdownTable
      stacked={!isWorkbench}
      expense={money(baseline.monthlyExpense)}
      multiplier={formatMultiplier(data.multiplier)}
      exactMultiplier={formatMultiplier(data.multiplierExact)}
      exactCritical={money(data.criticalValueExact)}
      children={baseline.childCount}
      childTotal={money(baseline.childCount * baseline.costPerChild)}
      health={money(baseline.healthReserve)}
      major={money(baseline.majorInvestment)}
      total={money(data.criticalValue)}
    />
  ) : null;

  /** —— 共用块：预设画像行（F6） —— */
  const presetBar = (
    <div className="wf-preset-bar">
      {PRESET_PROFILES.map((profile) => (
        <Button
          key={profile.id}
          size="small"
          className="wf-preset-btn wf-pressable"
          type={activePresetId === profile.id ? "primary" : "default"}
          aria-pressed={activePresetId === profile.id}
          title={activePresetId === profile.id ? t("presets.cancelHint") : undefined}
          onClick={() => {
            if (activePresetId === profile.id) {
              // 再次点击已激活画像即取消（toggle 语义）：5 字段回落默认、Tag 回「自定义」
              clearPreset();
              Message.success(t("presets.cancelled", { name: t(PRESET_NAME_KEY[profile.id]) }));
            } else {
              applyPreset(profile.id);
              Message.success(t("presets.appliedHint", { name: t(PRESET_NAME_KEY[profile.id]) }));
            }
          }}
        >
          {t(PRESET_NAME_KEY[profile.id])}
        </Button>
      ))}
      {/* 「自定义」态徽标：非按钮不可点击，高亮由 Tag color 承载（栅格第 5 格，防换行加高） */}
      <Tag className="wf-preset-custom" color={activePresetId === "custom" ? "arcoblue" : "gray"}>
        {t("presets.custom")}
      </Tag>
    </div>
  );

  /** —— 共用块：消费构成 Tag 行（预设生效时渲染；槽态紧凑 = 口径注下沉 FieldTip，
   *  桌面全量 = 注文可见——P5 反冗长 caption 口径与信息路径两全）。
   *  P16 §1.4：矮档（H<850）双栏/堆叠输入区预算收敛——注行随矮档收纳（isShort 门），
   *  口径注 FieldTip 路径恒在，信息零丢失。 —— */
  const presetTagsRow = activeProfile ? (
    <div className="wf-preset-tags">
      <div className="wf-field-label">
        <Text>
          {t("presets.tagTitle", {
            total: money(activeProfile.baseline.monthlyExpense),
          })}
        </Text>
        {/* P10 槽态：两条口径注（画像 note + presets.note）下沉 FieldTip（<1200）；桌面保留注行。
            P16 §4-3：FieldTip 随标题行承载（不与构成 chip 同基线同行——chip 行分行纪律） */}
        {isWorkbench ? null : <FieldTip text={`${activeProfile.note}；${t("presets.note")}`} />}
      </div>
      <div>
        {PRESET_BREAKDOWN_ORDER.map(({ key, i18nKey }) => (
          <Tag key={key}>
            {t(i18nKey)} {money(activeProfile.breakdown[key])}
          </Tag>
        ))}
      </div>
      {isWorkbench ? (
        /* P16 三方验收 R1（高）：工作台注行转视觉隐藏——activeProfile.note（数据层文案）
           在左卡内折 ~10 行（216px 实测），预设应用态（判定⑩气泡载体）把核心参数槽
           挤至 121 而内容 265 静默裁切（1920×947 en radio:3-6 全灭实测登记；首轮条件
           !isShort 漏 1536×854——H≥850 不落矮档、注行 216px 同样挤槽，全矩阵复测
           en dark/light 5 态在案）——读屏可达零丢失（<1200 宿主既有 FieldTip 下沉
           同语义），判定⑧⑨ sr 载体豁免在册 */
        <Text type="secondary" className="wf-preset-note wf-sr-only">
          {activeProfile.note}；{t("presets.note")}
        </Text>
      ) : null}
    </div>
  ) : null;

  /** —— 共用块：首屏三参数字段（P16 §1-1-5：每月开销 / 已有资产 / 名义回报率，
   *  两列栅格 + 名义回报率独占一行——标签 §5 去术语改写后较长，独占行防两列挤压） —— */
  const expenseField = (
    <AmountField
      xs={12}
      md={12}
      key={"me-" + resetKey}
      label={t("basic.monthlyExpense")}
      tooltip={t("basic.monthlyExpenseTooltip")}
      highlighted={anatomyActive === "X"}
      value={baseline.monthlyExpense}
      onChange={(v) => setBaseline({ monthlyExpense: v })}
      prefix={symbol}
      suffix={displayCode === "CNY" ? t("units.yuanPerMonth") : undefined}
      convertRate={rate}
    />
  );
  const assetsField = (
    <AmountField
      xs={12}
      md={12}
      label={t("progress.assetsLabel")}
      tooltip={t("progress.assetsTooltip")}
      value={progressInputs.currentAssets}
      onChange={(v) => {
        setAssetsTouched(true);
        setProgressInputs({ currentAssets: v });
      }}
      placeholder={t("progress.assetsPlaceholder")}
      emptyWhenZero={!assetsTouched}
      prefix={symbol}
      suffix={displayCode === "CNY" ? t("units.yuan") : undefined}
      convertRate={rate}
    />
  );
  const nominalField = (
    <PercentField
      xs={24}
      md={24}
      /* P16 §2.2 紧矮档与双栏左列 400px 整行跨度（防 en 标签折行）；非紧堆叠（1093×508
         每列 510px）放回两列与 inflationField 同行，收口首屏空白（§7-2 R1） */
      className={isCompact || isWorkbench ? "wf-col-full" : undefined}
      label={t("basic.nominalReturn")}
      tooltip={t("basic.nominalReturnTooltip")}
      value={baseline.nominalReturnPct}
      onChange={(v) => setBaseline({ nominalReturnPct: v })}
      suffix="%"
    />
  );
  /** P16 §8-C7：高视口双栏（H≥860，槽 462/423）默认态同时展示核心参数 + 预留组；
   *  预设展开（含 tagsRow）或育儿开启（新增两输入行）超 380/341 槽高时自动切回互斥。 */
  const leftShowBoth = isWorkbench && !isShort && !planChildren && !activeProfile;
  /** 育儿开关列（span 全行；折叠态归因行随 childFields 同栅格承载） */
  const childrenSwitchCol = (
    <Col className="wf-field" xs={24} md={24}>
      <div className="wf-field-label">
        <Text>{t("basic.planChildren")}</Text>
        {/* 提示文案下沉 FieldTip（槽态紧凑；键盘可达，A5 先例） */}
        <FieldTip text={t("basic.planChildrenHint")} />
      </div>
      {/* 点击区扩展包装：本体视觉尺寸不变，命中区扩至触控目标档；
          A3：开关补可访问名称（复用标签文案） */}
      <span className="wf-touch-target">
        <Switch
          className="wf-pressable"
          checked={planChildren}
          aria-label={t("basic.planChildren")}
          onChange={(checked) => {
            setBaseline({ childCount: checked ? 1 : 0 });
            if (checked && leftShowBoth) setLeftSlot("reserve");
          }}
        />
      </span>
    </Col>
  );

  /** —— 共用块：通胀与实时区（P16：名义回报率出组入首屏，通胀率 + 实时区 = 折叠组
   *  内容——双栏占 F9 折叠头对应槽、堆叠占输入页组第 1 页） —— */
  const inflationField = (
    <PercentField
      xs={24}
      md={24}
      label={t("basic.inflation")}
      tooltip={t("basic.inflationTooltip")}
      value={baseline.inflationPct}
      onChange={(v) => setBaseline({ inflationPct: v })}
      suffix="%"
    />
  );
  const realtimeBlock = (
    <div className="wf-realtime">
      <Text>
        {t("basic.realReturn")}
        {/* T10 = S10 方向冗余编码：▲/▼ 字形独立于颜色通道（WCAG 1.4.1），
            字形走 caption 档字号，语义色仍由涨跌令牌承载 */}
        <Text bold style={{ color: realReturnPct > 0 ? semanticRise : semanticFall }}>
          <span style={{ fontSize: "var(--wf-text-caption)" }}>{realReturnPct > 0 ? "▲" : "▼"}</span>{" "}
          {formatPercent(realReturnPct)}
        </Text>
      </Text>
      <Text>
        {t("basic.multiplierLine")}
        <Text bold className="wf-num">{realReturnPct > 0 ? formatMultiplier(multiplierPreview) : "—"}</Text>
      </Text>
      {/* 第 2 轮验收 F-03（freedom F9 展开态 375×667 dy=33）：口径来源注紧档转 sr-only
          （读屏可达、零布局高度——ReverseCard 口径注同款先例；L3 前置行已有同源简化
          公式行，视觉路径零丢失。桌面 ≥768 原样） */}
      <Text type="secondary" className={isCompact || isVeryShort ? "wf-panel-note wf-sr-only" : undefined}>
        {t("basic.ruleOrigin", {
          nominal: formatPercent(BASELINE_DEFAULTS.nominalReturnPct, 1),
          inflation: formatPercent(BASELINE_DEFAULTS.inflationPct, 1),
        })}
      </Text>
    </div>
  );

  /** —— 共用块：子女预留字段组（§3.4：childCount=0 谓词折叠态，预设归因 + 显式启用） —— */
  const childFields = planChildren ? (
    <>
      <IntField
        xs={12}
        md={12}
        key={"cc-" + resetKey}
        label={t("basic.childCount")}
        tooltip={t("basic.childCountTooltip")}
        highlighted={anatomyActive === "N"}
        value={baseline.childCount}
        onChange={(v) => setBaseline({ childCount: v })}
        hint={t("basic.childCountHint")}
      />
      <AmountField
        xs={12}
        md={12}
        key={"kc-" + resetKey}
        label={t("basic.childCost")}
        tooltip={t("basic.childCostTooltip")}
        highlighted={anatomyActive === "K"}
        value={baseline.costPerChild}
        onChange={(v) => setBaseline({ costPerChild: v })}
        prefix={symbol}
        suffix={displayCode === "CNY" ? t("units.yuanPerChild") : undefined}
        hint={t("basic.childCostHint")}
        convertRate={rate}
      />
    </>
  ) : (
    /* §3.4 折叠态：显式归因（预设 / custom 两文案）+「启用」文字按钮（= 置开开关，
        setBaseline({ childCount: 1 }) 回场即 costPerChild 现值——预设下 58 万；
        aria 用同一文案，禁 title-only；不清 costPerChild、不写死 disabled） */
    <div className="wf-child-folded">
      <Text type="secondary">
        {activePresetId !== "custom" ? t("presets.childFoldedPreset") : t("presets.childFolded")}
      </Text>
      <Button
        type="text"
        size="mini"
        /* P16 三方验收 R1（低）：深色主题文字钮提亮（global.css .wf-dark-text-btn
           块——深灰卡底 5.2:1，F3 深色 SegBar 选中档 #a6c0e4 同族令牌） */
        className="wf-pressable wf-dark-text-btn"
        aria-label={
          activePresetId !== "custom" ? t("presets.childFoldedPreset") : t("presets.childFolded")
        }
        onClick={() => {
          setBaseline({ childCount: 1 });
          if (leftShowBoth) setLeftSlot("reserve");
        }}
      >
        {t("presets.childEnable")}
      </Button>
    </div>
  );

  /** —— 共用块：预留组字段（P16：健康 / 重大投入两列；原 F7 步骤①②栅格拆解为
   *  首屏三参数 + 预留组两处。≤480 紧档 hint 下沉 FieldTip 既有口径保留） —— */
  const healthField = (
    <AmountField
      xs={12}
      md={12}
      key={"hr-" + resetKey}
      label={t("basic.healthReserve")}
      tooltip={t("basic.healthReserveTooltip")}
      highlighted={anatomyActive === "H"}
      value={baseline.healthReserve}
      onChange={(v) => setBaseline({ healthReserve: v })}
      prefix={symbol}
      suffix={displayCode === "CNY" ? t("units.yuan") : undefined}
      convertRate={rate}
    />
  );
  const majorHintInTip = isCompact || (isWorkbench && !isShort);
  const majorField = (
    <AmountField
      xs={12}
      md={12}
      key={"mi-" + resetKey}
      label={t("basic.majorInvestment")}
      tooltip={
        majorHintInTip
          ? `${t("basic.majorInvestmentTooltip")} ${t("basic.majorInvestmentHint")}`
          : t("basic.majorInvestmentTooltip")
      }
      highlighted={anatomyActive === "M"}
      value={baseline.majorInvestment}
      onChange={(v) => setBaseline({ majorInvestment: v })}
      prefix={symbol}
      suffix={displayCode === "CNY" ? t("units.yuan") : undefined}
      hint={majorHintInTip ? undefined : t("basic.majorInvestmentHint")}
      convertRate={rate}
    />
  );

  /** —— 叶A：输出卡（F1 hero / F2 关键读数两行 / F3 槽条 / F4 等高槽） —— */
  const outputCard = (
    <section ref={bindHost} aria-label={t("basic.outputTitle")}>
      <div>
        <Card
          className={
            [
              "wf-output-card",
              // T9 计算徽标：pending（防抖静默窗口）时呼吸；计算开始 Spin 接管不并存；
              // reduced-motion 命中 JS 侧不挂类（CSS 兜底块双闸）
              computingPending && !loading && !reducedMotion ? "wf-computing" : "",
            ]
              .filter(Boolean)
              .join(" ")
          }
          title={isWorkbench ? t("basic.outputTitle") : undefined}
          extra={
            isWorkbench ? (
              loading ? (
                <Spin size={14} />
              ) : (
                <Text type="secondary">{t("basic.liveUpdate")}</Text>
              )
            ) : undefined
          }
        >
          {/* A8 实时区域（p4-spec §7）：视觉隐藏 live 节点常驻 DOM、内容替换式更新——
              只绑落定值，polite + atomic 整句播报，防抖窗口与键入期间零逐键播报 */}
          <span className="wf-sr-only" aria-live="polite" aria-atomic="true">
            {data
              ? gaugeVisible
                ? `${t("a11y.resultAnnouncement", { value: money(data.criticalValue) })}；${t("a11y.resultAnnouncementAssets", { pct: gaugePctText })}`
                : t("a11y.resultAnnouncement", { value: money(data.criticalValue) })
              : ""}
          </span>
          {localInvalid ? (
            <Alert
              type="error"
              content={t("basic.invalidRealReturn", { pct: formatPercent(realReturnPct) })}
            />
          ) : (
            <>
              {/* F1 读数窗区：大字号 + 进度环并排（环在右）；<1200 卡头退役，
                  basic.liveUpdate 并入进度说明 caption（信息迁移登记 §1.1） */}
              <div className="wf-output-hero">
                <Title
                  heading={3}
                  className="wf-big-number"
                  style={{ color: themeTokens.primary, fontSize: "var(--wf-text-display)" }}
                >
                  {data
                    ? money(Number.isInteger(data.criticalValue) ? Math.round(animatedCritical) : animatedCritical)
                    : loading
                      ? <Spin size={24} />
                      : "—"}
                </Title>
                {gaugeVisible ? (
                  <FreedomGauge
                    ratio={gaugeRatio}
                    pct={gaugePct}
                    tokens={themeTokens}
                    ariaLabel={t("progress.ariaLabel", { pct: gaugePctText })}
                    size={gaugeSize}
                    resetEpoch={resetEpoch}
                    reducedMotion={reducedMotion}
                  />
                ) : progressInputs.currentAssets === 0 && data !== null ? (
                  /* T6 = S6 进度环缺席位（修订 #5 扩围）：资产未填时渲染「未上弦的刻度尺」
                      占位图形（装饰性 aria-hidden，信息由引导句承载——引导句经 P10fix
                      §2.5-4 并入 F4 槽首行 caption） */
                  <span className="wf-progress-ring" aria-hidden="true">
                    <EmptyRulerArt size={gaugeSize} />
                  </span>
                ) : null}
              </div>
              {/* P10fix §2.5-4：进度说明行/空态引导行并入 F4 槽内容（槽内首行 caption，
                  省 22px 常驻行——渲染点移至下方 SlotBox 首子；内容与条件零变化，
                  basic.liveUpdate ≥1200 双栏仍由卡头 extra 承载） */}
              {/* F2 关键读数两行：S16 ① 重挂承载（key={flashEpoch}；hero 与槽条严禁进入
                  重挂范围——S1/S2 闩锁与键盘焦点不受扰）。段位 Tag 涨色经 multFlashOn 类闸 */}
              <div key={flashEpoch} className={flashEpoch > 0 ? "wf-flash" : undefined}>
                <div className="wf-output-line">
                  <Text>
                    {t("basic.summaryPrefix")}{" "}
                    <Text bold className="wf-nowrap wf-num">
                      {data ? (
                        displayCode === "CNY" ? (
                          i18n.language.startsWith("en") ? (
                            // 英文语境用惯用百万读法（163.5 万 → 1.635 million），避免「×10k」被误读为算式
                            `${formatNumber(animatedCritical / 1_000_000, 3)} ${t("units.wanUnit")}`
                          ) : (
                            `${formatNumber(toWan(animatedCritical), 1)} ${t("units.wanUnit")}`
                          )
                        ) : (
                          // ⑤ 非 CNY 展示币种：与 money 同源换算但取数值路径（money 返回已格式化
                          // 字符串不可作 compact 入参），走 Intl compact 统一口径
                          formatCompactAxis(convert(animatedCritical))
                        )
                      ) : (
                        "—"
                      )}
                    </Text>
                    {summarySuffix}
                  </Text>
                </div>
                {/* T14 = S14 段位徽标：乘数 ≥ 2 时行尾段位 Tag（key 含 flash 序号） */}
                <div className="wf-output-line">
                  <Text>
                    {t("basic.savePrefix")}{" "}
                    <Text bold className="wf-nowrap wf-num">
                      {formatMultiplier(multiplierValue)}
                    </Text>{" "}
                    {t("basic.saveSuffix")}
                    {multSegment !== null ? (
                      <Tag
                        size="small"
                        className={multFlashOn ? "wf-mult-tag" : undefined}
                        key={`${multSegment}-${multFlashEpoch}`}
                        aria-label={t("basic.multTagAria", { mult: formatMultiplier(multiplierValue), n: multSegment })}
                        style={{ marginLeft: 8 }}
                      >
                        {t("basic.multTag", { n: multSegment })}
                      </Tag>
                    ) : null}
                  </Text>
                </div>
              </div>
              {/* P16 §1-1-2 槽条/槽分叉：双栏 = F3 槽条（明细 ⇄ 敏感性 ⇄ 反向卡·仅深矮档）
                  + F4 等高槽；堆叠 = hero 带入口行（基础参数 ⇄ 构成明细 ⇄ 敏感性），
                  槽内容经 pageSlot 渲染于输出带之下的页级槽（输入区互斥让位）。
                  进度说明行：双栏保持槽内首行 caption；堆叠并入 hero 带（读数两行与
                  入口行之间——§1.4 hero 带预算行）。 */}
              {isWorkbench ? (
                <>
                  <SegBar
                    name="wf-f3-outslot"
                    ariaLabel={t("basic.breakdownTitle")}
                    value={outSlot}
                    onChange={(v: string) => setOutSlot(v as "breakdown" | "sens")}
                    options={[
                      { value: "breakdown", label: t("basic.breakdownTitle") },
                      { value: "sens", label: t("sensitivity.title") },
                      // P16 深矮档双栏：反向卡让位入 F4 槽第三态（右列装不下，见 isVeryShort 注）
                      ...(isVeryShort
                        ? [{ value: "reverse", label: t("advanced.reverseTitle") }]
                        : []),
                    ]}
                  />
                  <SlotBox height={F4_SLOT_HEIGHT}>
                    {gaugeVisible ? null : (
                      <div className="wf-progress-caption">
                        <Text type="secondary">
                          {progressInputs.currentAssets === 0 && data !== null ? t("progress.emptyHint") : ""}
                        </Text>
                      </div>
                    )}
                    {outSlot === "breakdown" ? (
                      <>
                        <div className={breakdownFlashOn ? "wf-output-breakdown wf-flash-single" : "wf-output-breakdown"}>
                          {breakdownTable}
                        </div>
                        {/* P16 主会话裁决 2026-12-02（§8-C7）：双栏明细态凡槽高实测可容龙卷风图
                            （!isShort 槽 355–454 / isVeryShort 反向卡让位后槽 324–328）默认直显
                            龙卷风图，不再被 F3 入口行遮蔽；中矮档（1536×758 槽 255 / 1600×767
                            槽 264）装不下明细+图，保持明细 + 敏感性数值兜底行（右卡空白 38.3%） */}
                        {sensState.rows.length > 0 ? (
                          <div className="wf-breakdown-sens">
                            <Divider className="wf-group-line" orientation="left">
                              {t("sensitivity.title")}
                            </Divider>
                            {!isShort || isVeryShort ? (
                              <SensitivitySlotContent
                                page={0}
                                compact={isCompact}
                                short={isShort}
                                deep={isVeryShort}
                                chartHeight={isVeryShort ? 150 : 185}
                                loading={sensState.loading}
                                rows={sensState.rows}
                                unavailable={sensUnavailable}
                                delta={sensDelta}
                                money={money}
                                convert={convert}
                                baseline={data ? data.criticalValue : null}
                                tokens={themeTokens}
                                reducedMotion={reducedMotion}
                              />
                            ) : (
                              <SensitivityRowsGrid rows={sensState.rows} money={money} />
                            )}
                          </div>
                        ) : null}
                      </>
                    ) : outSlot === "sens" ? (
                      <>
                        <SensitivitySlotContent
                          page={sensPage}
                          compact={isCompact}
                          short={isShort}
                          deep={isVeryShort}
                          loading={sensState.loading}
                          rows={sensState.rows}
                          unavailable={sensUnavailable}
                          delta={sensDelta}
                          money={money}
                          convert={convert}
                          baseline={data ? data.criticalValue : null}
                          tokens={themeTokens}
                          reducedMotion={reducedMotion}
                        />
                        <SlotPager label={t("sensitivity.title")} total={isVeryShort ? 3 : 2} page={sensPage} onPage={setSensPage} />
                      </>
                    ) : (
                      <ReverseCard />
                    )}
                  </SlotBox>
                </>
              ) : (
                <>
                  {gaugeVisible ? null : (
                    <div className="wf-progress-caption">
                      <Text type="secondary">
                        {progressInputs.currentAssets === 0 && data !== null ? t("progress.emptyHint") : ""}
                        {` · ${t("basic.liveUpdate")}`}
                      </Text>
                    </div>
                  )}
                  {/* P16 堆叠入口行（复用既有键零新键；Radio 语义 = §10 红线 4）：
                      基础参数（默认）/ 构成明细 / 月开销敏感性——后两者进入页级槽态，
                      输入区让位卸载；再点「基础参数」回默认态（状态 store 零丢失） */}
                  <SegBar
                    name="wf-f3-outslot"
                    ariaLabel={t("basic.inputTitle")}
                    value={pageSlot}
                    onChange={(v: string) => setPageSlot(v as "input" | "breakdown" | "sens")}
                    options={[
                      { value: "input", label: t("basic.inputTitle") },
                      { value: "breakdown", label: t("basic.breakdownTitle") },
                      { value: "sens", label: t("sensitivity.title") },
                    ]}
                  />
                </>
              )}
            </>
          )}
          {!localInvalid && serviceError ? (
            <Alert type="error" style={{ marginTop: 8 }} content={serviceError} />
          ) : null}
        </Card>
      </div>
    </section>
  );

  /** —— 共用块：公式解构行（S16 ③落点互斥既有口径；两形态同源） —— */
  const anatomyRow = (
    <FormulaAnatomyRow
      locked={anatomyLocked}
      planChildren={planChildren}
      onLock={setAnatomyLocked}
      onPreview={setAnatomyPreview}
    />
  );

  /** —— 共用块：场景分享行（④；dock 单实例另行承载） —— */
  const copyLabel = copied ? `${t("share.copiedShort")} ✓` : t("share.copy");

  /** —— P16 §1-1-2 输入页组（堆叠档 SlotPager 五页等高互换；每页内容按最紧档
   *  320×568 槽 245−分页器 44 ≈ 200 预算编排）：
   *  页 0 首屏参数（§1-1-5 三参数）；
   *  页 1 通胀与实时区（F9 折叠组内容同源）；
   *  页 2 预留组（育儿开关 + 子女字段/折叠归因 + 健康 + 重大投入）；
   *  页 3 反向卡（F8 第三态等高互换既有机制）；
   *  页 4（深矮档 5-6 页）：解构行 / 分享行 / 预设行——预设行与注行统一收末页
   *  （第 1 轮门禁实测回写：375×667 槽 215 装不下预设 44 + 注行 78 + 字段 174，
   *  230/316>215；判定⑩触发载体仍全档可达——zero-scroll-check ⑩ 步经输入分页器
   *  翻页取载）。
   *  原 F7 槽切换条/F8 槽/F9 折叠头随堆叠化退役（F9 语义由双栏保留，见下）。 —— */
  const stackedShareAndPresets = (
    <>
      {presetBar}
      {presetTagsRow}
      {/* ④ 场景分享：把全部业务输入编码进 URL hash（界面偏好不携带，docs/p1-spec.md §6）。
          说明长句沉降 FieldTip（P5 口径）；copyLabel 已复制轻确认（T5）随钮承载。
          堆叠档分享入口由本行承载（原 F0 复合行随双叶退役，P16 §1-1-2）。 */}
      <div className="wf-share-row">
        <Button size="small" className="wf-pressable" onClick={handleCopyShare}>
          {copyLabel}
        </Button>
        <PlanFileActions />
        <FieldTip text={t("share.copyTooltip")} />
      </div>
    </>
  );
  const stackedInputPages: ReactElement[] = !isCompact
    ? [
        /* P16 主会话裁决 2026-12-02（§7-2 R1 分页律）：宽堆叠档（1093×508，槽 203）
           合并 p0+p1（四核心参数两行 + 实时预览 ≈165px ≤ 203）与 p4+p5（解构+预设+
           分享 ≈104px ≤ 203）——6→4 最小页数，首屏空白 45.6% 收口，无不足 1/3 小尾页 */
        <Fragment key="p0">
          <FieldRow className="wf-slot-row">
            {expenseField}
            {assetsField}
            {nominalField}
            {inflationField}
          </FieldRow>
          {realtimeBlock}
        </Fragment>,
        /* 2026-12-03 裁决 #2（R1 复核）：预留页原 106/203（48% 非末页空白）违 R1——解构行
           （≈44px）自末页前移并页（150/203 ≈ 26%），末页仅余预设+分享（末页不计 R1；
           反向卡 170 + 预设分享 80 = 250 > 203 无法再并，4 页为最小页数） */
        <Fragment key="p1">
          <FieldRow className="wf-slot-row">
            {childrenSwitchCol}
            {childFields}
            {healthField}
            {majorField}
          </FieldRow>
          {anatomyRow}
        </Fragment>,
        <Fragment key="p2">
          <ReverseCard />
        </Fragment>,
        <Fragment key="p3">{stackedShareAndPresets}</Fragment>,
      ]
    : [
        <Fragment key="p0">
          <FieldRow className="wf-slot-row">
            {expenseField}
            {assetsField}
            {nominalField}
          </FieldRow>
        </Fragment>,
        <Fragment key="p1">
          {/* P16 三方验收 R1（高）：Col-24 直挂 .wf-slot-body（flex column）时 arco 栅格
              flex:0 0 100% 被主轴解析为整槽高——realtimeBlock 被百分之百挤出槽外遭
              overflow:hidden 静默硬切（全 5 档实测登记）——包 FieldRow 使 Col-24 回归
              行内 100% 宽、自然高 */}
          <FieldRow>{inflationField}</FieldRow>
          {realtimeBlock}
        </Fragment>,
        <Fragment key="p2">
          <FieldRow className="wf-slot-row">
            {childrenSwitchCol}
            {childFields}
            {healthField}
            {majorField}
          </FieldRow>
        </Fragment>,
        <Fragment key="p3">
          <ReverseCard />
        </Fragment>,
        ...(isVeryShort || i18n.language.startsWith("en")
          ? [
              // P16 §2.2-3 紧档拆页（320 档及 375 en 槽 169 装不下解构+预设+分享 204px）
              <Fragment key="p4">{anatomyRow}</Fragment>,
              <Fragment key="p5">{stackedShareAndPresets}</Fragment>,
            ]
          : [
              <Fragment key="p4">
                {anatomyRow}
                {stackedShareAndPresets}
              </Fragment>,
            ]),
      ];

  /** 堆叠档内容区：输入页组 ⇄ 明细页级槽 ⇄ 敏感性页级槽（pageSlot 互斥让位） */
  const stackedBody =
    pageSlot === "input" ? (
      <Card className="wf-input-card" aria-label={t("basic.inputTitle")}>
        <SlotBox height={0}>
          {stackedInputPages[Math.min(inPage, stackedInputPages.length - 1)]}
        </SlotBox>
        <SlotPager label={t("basic.inputTitle")} total={stackedInputPages.length} page={Math.min(inPage, stackedInputPages.length - 1)} onPage={setInPage} />
      </Card>
    ) : pageSlot === "breakdown" ? (
      /* P16 三方验收 R2（高 §7-2）：堆叠态明细卡 = 明细表（≤6 行一页全显）+ 敏感性数值
         兜底行（S25 六档两列）——两者同为「头条的构成」，并页使明细卡内容带由 52px 升至
         ≈130px；龙卷风图仍由「月开销敏感性」页承载，敏感性行只读（无重复交互） */
      <Card className="wf-input-card" aria-label={t("basic.breakdownTitle")}>
        <SlotBox height={0}>
          <div className={breakdownFlashOn ? "wf-output-breakdown wf-flash-single" : "wf-output-breakdown"}>
            {breakdownTable}
          </div>
          {!isWorkbench && sensState.rows.length > 0 ? (
            <div className="wf-breakdown-sens">
              <Divider className="wf-group-line" orientation="left">
                {t("sensitivity.title")}
              </Divider>
              <SensitivityRowsGrid rows={sensState.rows} money={money} />
            </div>
          ) : null}
        </SlotBox>
      </Card>
    ) : (
      <Card className="wf-input-card" aria-label={t("sensitivity.title")}>
        <SlotBox height={0}>
          <SensitivitySlotContent
            page={sensPage}
            compact={isCompact}
            short={isShort}
            deep={isVeryShort}
            loading={sensState.loading}
            rows={sensState.rows}
            unavailable={sensUnavailable}
            delta={sensDelta}
            money={money}
            convert={convert}
            baseline={data ? data.criticalValue : null}
            tokens={themeTokens}
            reducedMotion={reducedMotion}
          />
          <SlotPager label={t("sensitivity.title")} total={3} page={sensPage} onPage={setSensPage} />
        </SlotBox>
      </Card>
    );

  /** —— 双栏左列输入卡（P16 §1-1-3/§1-1-5 + 主会话裁决 2026-12-03 #3）：预设行 +
   *  （非矮档）注行 + 首屏三参数栅格 + 显式两段分段条（回报与通胀 ⇄ 子女·健康·买房；
   *  高视口 leftShowBoth 两组同屏时不渲染，零孤态）+ 等高槽 + 解构行 + 分享行。 —— */
  const inputCardFull = (
    <Card className="wf-input-card" aria-label={t("basic.inputTitle")}>
      {presetBar}
      {!isShort ? presetTagsRow : null}
      <FieldRow className="wf-slot-row">
        {expenseField}
        {assetsField}
        {nominalField}
      </FieldRow>
      {!leftShowBoth ? (
        <div className="wf-core-seg">
          <SegBar
            name="wf-f9-core"
            ariaLabel={t("basic.coreParams")}
            value={leftSlot}
            onChange={(v: string) => setLeftSlot(v as "core" | "reserve")}
            options={[
              { value: "core", label: t("basic.coreTab") },
              { value: "reserve", label: t("basic.reserveTab") },
            ]}
          />
        </div>
      ) : null}
      <SlotBox height={0}>
        {leftSlot === "core" || leftShowBoth ? (
          <>
            <FieldRow>{inflationField}</FieldRow>
            {realtimeBlock}
            {leftShowBoth ? (
              <FieldRow className="wf-slot-row wf-core-reserve-row">
                {childrenSwitchCol}
                {childFields}
                {healthField}
                {majorField}
              </FieldRow>
            ) : null}
          </>
        ) : (
          <FieldRow className="wf-slot-row">
            {childrenSwitchCol}
            {childFields}
            {healthField}
            {majorField}
          </FieldRow>
        )}
      </SlotBox>
      {anatomyRow}
      <div className="wf-share-row">
        <Button size="small" className="wf-pressable" onClick={handleCopyShare}>
          {copyLabel}
        </Button>
        <PlanFileActions />
        <FieldTip text={t("share.copyTooltip")} />
      </div>
    </Card>
  );

  /** —— 堆叠形态渲染（<1200，P16 §1-1-2）：输出卡恒挂载置顶（hero 带不卸载——
   *  §1-1-4 红线对象）+ 内容区（pageSlot 互斥让位）。原 F0 叶切换条复合行随互斥
   *  双叶退役；叶切换即改值后 hero 永分歧的根因链（p16-audit §0）由「输出卡恒
   *  挂载 + 回调 ref 换绑 + 不可见即落值」三重修复替代。 —— */
  if (!isWorkbench) {
    return (
      <div className="wf-freedom-tree">
        {outputCard}
        {stackedBody}
      </div>
    );
  }

  /** —— 双栏形态渲染（≥1200）：左列输入重构卡 / 右列输出 + 反向卡（:1375-1383
   *  骨架保留；反向卡仅深矮档让位入 F4 槽第三态——见 isVeryShort 注记登记） —— */
  return (
    <div className="wf-freedom-split">
      <div className="wf-freedom-col wf-freedom-left">{inputCardFull}</div>
      <div className="wf-freedom-col wf-freedom-right">
        {outputCard}
        {isVeryShort ? null : <ReverseCard />}
      </div>
    </div>
  );
}
