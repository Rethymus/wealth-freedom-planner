/**
 * 情景叠影图卡（WF-04 T3；P19 ① 迁至零依赖 SvgLineChart）：
 * 基准 vs 情景资产路径双线同图。基准实线挂 resolveThemeTokens primary、情景虚线
 * （strokeDasharray "6 4"）按差异方向挂 rise/fall（线型差异独立于颜色通道，▲▼ 字形冗余写入图例）。
 * 坐标纪律：X 轴 = YearRow.age，以 age 对齐各成序列、短序列尾部 null 不连线（connectNulls=false）；
 * 情景耗尽后线落 0 水平延续；图高 D5 三档 + 紧档 160。
 * 数据恒 CNY 规范值入 props，图内经 convert 换算一次（与既有图表同口径，不二次换算）。
 */
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { YearRow } from "../../services/finance";
import { formatCompactAxis, formatMoney } from "../../services/format";
import type { ThemeTokens } from "../../data/types";
import { SvgLineChart } from "../charts/SvgCharts";
import { useChartMetrics, useShortViewport, useVeryShortViewport } from "../hooks";

/** 叠影行：age 对齐合并行（短序列一侧 null → 该行该线断开，无假延伸） */
interface OvRow {
  age: number;
  base: number | null;
  scen: number | null;
}

export default function ScenarioOverlayChart(props: {
  /** 基准路径（当前 store 六切片 calcLifecycle 输出的 timeline 引用） */
  base: YearRow[];
  /** 情景路径（decodeShareState 切片映射 calcLifecycle 输出的 timeline 引用） */
  scen: YearRow[];
  /** 情景名（图 aria 与图例冗余） */
  scenName: string;
  /** 情景路径耗尽年（≥1 时图例行加 life.depletedAt 复用标注，零新增键） */
  depletedYear: number;
  tokens: ThemeTokens;
  /** 展示币种符号（与对比表同源 useMoney().symbol） */
  symbol: string;
  /** CNY → 展示币种数值换算（rate 不可用时恒等；图数据与轴同源一次换算） */
  convert: (v: number) => number;
  reducedMotion: boolean;
}) {
  const { t } = useTranslation();
  const { base, scen, scenName, depletedYear, tokens, symbol, convert, reducedMotion } = props;
  const { chartHeight, yAxisWidth, isCompact } = useChartMetrics();
  const isShort = useShortViewport();
  const isVeryShort = useVeryShortViewport();
  const capHeight = isCompact ? 160 : isVeryShort ? 150 : isShort ? 200 : chartHeight;
  const rootRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDivElement>(null);
  const [fitHeight, setFitHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const parent = root.parentElement;
      const cs = getComputedStyle(root);
      const parentFlex = parent ? getComputedStyle(parent).display.includes("flex") : false;
      if (!parentFlex || cs.flexGrow === "0") {
        setFitHeight(null);
        return;
      }
      const rootH = root.clientHeight;
      if (rootH <= 0) return;
      const legend = legendRef.current;
      const legendMt = legend ? parseFloat(getComputedStyle(legend).marginTop) || 0 : 0;
      const legendH = legend ? Math.ceil(legend.getBoundingClientRect().height + legendMt) : 0;
      const avail = Math.floor(rootH - legendH);
      if (avail > 0) setFitHeight(Math.max(84, avail));
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(root);
      if (legendRef.current) ro.observe(legendRef.current);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [depletedYear, scenName]);

  const overlayHeight = fitHeight !== null ? Math.min(capHeight, fitHeight) : capHeight;

  const rows: OvRow[] = [];
  const map = new Map<number, OvRow>();
  const put = (r: YearRow, k: "base" | "scen") => {
    const e = map.get(r.age) ?? { age: r.age, base: null, scen: null };
    e[k] = convert(r.closingAssets);
    map.set(r.age, e);
  };
  base.forEach((r) => put(r, "base"));
  scen.forEach((r) => put(r, "scen"));
  map.forEach((e) => rows.push(e));
  rows.sort((a, b) => a.age - b.age);

  let dirRise = true;
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const r = rows[i];
    if (r.base !== null && r.scen !== null) {
      dirRise = r.scen - r.base >= 0;
      break;
    }
  }
  const scenColor = dirRise ? tokens.rise : tokens.fall;
  const fmt = (v: number | null) => (v === null ? "—" : formatMoney(v, symbol));

  return (
    <div ref={rootRef} className="wf-ov-root">
      <div role="img" aria-label={t("scenario.overlayChartAria", { name: scenName })}>
        <SvgLineChart
          data={rows}
          xKey="age"
          series={[
            { key: "base", color: tokens.primary, width: 2, connectNulls: false },
            { key: "scen", color: scenColor, width: 2, dash: "6 4", connectNulls: false },
          ]}
          height={overlayHeight}
          yAxisWidth={yAxisWidth}
          gridColor={tokens.chartGrid}
          tickColor={tokens.chartTick}
          cursorColor={tokens.textTertiary}
          formatY={formatCompactAxis}
          compactX={isCompact}
          reducedMotion={reducedMotion}
          renderTip={(row) => {
            if (row.base === null && row.scen === null) return null;
            const d = row.base !== null && row.scen !== null ? row.scen - row.base : null;
            return (
              <div className="wf-chart-tip">
                <div className="wf-chart-tip-label">{row.age}</div>
                <div className="wf-chart-tip-row">
                  <span>{t("scenario.overlayLegendBase")}</span>
                  <span className="wf-chart-tip-value">{fmt(row.base)}</span>
                </div>
                <div className="wf-chart-tip-row">
                  <span>{t("scenario.overlayLegendScenario")}</span>
                  <span className="wf-chart-tip-value">{fmt(row.scen)}</span>
                </div>
                <div className="wf-chart-tip-row">
                  <span>{d === null ? "—" : d >= 0 ? "▲" : "▼"}</span>
                  <span className="wf-chart-tip-value">{d === null ? "—" : fmt(Math.abs(d))}</span>
                </div>
              </div>
            );
          }}
        />
      </div>
      <div ref={legendRef} className="wf-ov-legend">
        <span className="wf-lens-cap">
          <span className="wf-ov-swatch" style={{ background: tokens.primary }} />
          {t("scenario.overlayLegendBase")}
        </span>
        <span className="wf-lens-cap">
          <span className="wf-ov-swatch wf-ov-dash" style={{ borderColor: scenColor }} />
          {t("scenario.overlayLegendScenario")} {dirRise ? "▲" : "▼"}
        </span>
        {depletedYear >= 1 ? <span className="wf-lens-cap">{t("life.depletedAt", { year: depletedYear })}</span> : null}
      </div>
    </div>
  );
}
