/**
 * 零依赖轻量 SVG 图表组件（P19 ①：替换重型第三方图表依赖，回收 >300KB 产物体积）。
 * 统一承载本应用全部三类图形：
 *   1. SvgLineChart     — 多折线图（蒙特卡洛主图 / 序列命运曲线 / 打工积累 / 情景叠影）
 *   2. SvgTornadoChart  — 横向敏感性龙卷风图（自由刻度，并按实际数据域自适应横轴解决 C8 挤中段）
 *   3. SvgWaterfallChart — 竖向现金流瀑布图（买房收租，直接按 start/end 绘制，零堆叠 hack）
 *
 * 视觉与无障碍纪律：
 * - 全部 SVG 描边与填充色均由调用方经 resolveThemeTokens 解析后传入（不传 CSS 变量串）；
 * - 坐标刻度文字统一挂 .wf-chart-text（等宽数字 + 系统等宽字族）；
 * - 读数气泡复用 .wf-chart-tip；支持鼠标 hover、同 syncKey 跨图按 X 值联动、键盘 ←/→ 逐点查读；
 * - reducedMotion=true 时入场动画完全短路，遵守 prefers-reduced-motion 硬约束。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from "react";

/* ── 通用几何与刻度工具 ────────────────────────────────────────────────────── */

/** 监听容器实宽（ResizeObserver + 同步初测），避免固定宽溢出或首帧跳变 */
function useBoxWidth(ref: RefObject<HTMLDivElement | null>, fallback = 320): number {
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setWidth(w);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref]);
  return width;
}

/** Wilkinson/Heckbert 风格整洁刻度：步长取 {1, 2, 2.5, 5} × 10^k */
function niceScale(rawMin: number, rawMax: number, targetTicks = 5): { min: number; max: number; ticks: number[] } {
  let lo = Number.isFinite(rawMin) ? rawMin : 0;
  let hi = Number.isFinite(rawMax) ? rawMax : 1;
  if (lo > hi) [lo, hi] = [hi, lo];
  if (hi - lo < 1e-9) {
    const pad = Math.abs(hi) > 1e-6 ? Math.abs(hi) * 0.1 : 1;
    lo = lo >= 0 ? Math.max(0, lo - pad) : lo - pad;
    hi = hi + pad;
  }
  const span = hi - lo;
  const rough = span / Math.max(2, targetTicks - 1);
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = mult * mag;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  const count = Math.min(10, Math.round((max - min) / step));
  for (let i = 0; i <= count; i += 1) {
    const v = Number((min + i * step).toFixed(10));
    ticks.push(Object.is(v, -0) ? 0 : v);
  }
  return { min, max: ticks[ticks.length - 1] ?? max, ticks };
}

/** 按可用宽度抽取稀疏 X 轴刻度索引，防标签重叠并尽量保留首尾 */
function pickXIndices(total: number, maxTicks: number): number[] {
  if (total <= 0) return [];
  if (total <= maxTicks) return Array.from({ length: total }, (_, i) => i);
  const step = Math.max(1, Math.ceil((total - 1) / Math.max(1, maxTicks - 1)));
  const out: number[] = [];
  for (let i = 0; i < total; i += step) out.push(i);
  const last = total - 1;
  if (out[out.length - 1] !== last) {
    if (out.length >= 2 && last - out[out.length - 1] < step * 0.45) {
      out[out.length - 1] = last;
    } else {
      out.push(last);
    }
  }
  return out;
}

/* ── 跨图按 X 值悬停同步（替代第三方 syncId="wf-mc"） ──────────────────────── */

type SyncVal = number | string | null;
type SyncListener = (val: SyncVal) => void;
const syncChannels = new Map<string, Set<SyncListener>>();

function subscribeSync(key: string, fn: SyncListener): () => void {
  let set = syncChannels.get(key);
  if (!set) {
    set = new Set();
    syncChannels.set(key, set);
  }
  set.add(fn);
  return () => {
    set?.delete(fn);
    if (set && set.size === 0) syncChannels.delete(key);
  };
}

function publishSync(key: string, val: SyncVal): void {
  syncChannels.get(key)?.forEach((fn) => fn(val));
}

/* ── 1. 多折线图（蒙特卡洛 / 序列命运 / 打工积累 / 情景叠影） ───────────────── */

export interface LineSeriesDef {
  key: string;
  color: string;
  width?: number;
  opacity?: number;
  dash?: string;
  connectNulls?: boolean;
}

export interface SvgLineChartProps<T extends object> {
  data: T[];
  xKey: keyof T & string;
  series: LineSeriesDef[];
  /** 低透明背景抽样路径（如 50 条蒙特卡洛路径），合组渲染减少节点开销 */
  bgKeys?: string[];
  bgColor?: string;
  bgOpacity?: number;
  height: number;
  yAxisWidth?: number;
  gridColor: string;
  tickColor: string;
  cursorColor: string;
  formatY: (v: number) => string;
  compactX?: boolean;
  refY?: {
    value: number;
    color: string;
    label?: string;
    labelColor?: string;
  } | null;
  syncKey?: string;
  reducedMotion?: boolean;
  renderTip?: (row: T, xLabel: string | number) => ReactNode;
}

function numVal(obj: object, key: string): number | null {
  const v = (obj as Record<string, unknown>)[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function buildLinePath<T extends object>(
  data: T[],
  key: string,
  xAt: (i: number) => number,
  yAt: (v: number) => number,
  connectNulls: boolean,
): string {
  let d = "";
  let penDown = false;
  for (let i = 0; i < data.length; i += 1) {
    const v = numVal(data[i], key);
    if (v === null) {
      if (!connectNulls) penDown = false;
      continue;
    }
    const x = xAt(i).toFixed(1);
    const y = yAt(v).toFixed(1);
    d += penDown ? `L${x} ${y}` : `M${x} ${y}`;
    penDown = true;
  }
  return d;
}

export function SvgLineChart<T extends object>(props: SvgLineChartProps<T>) {
  const {
    data,
    xKey,
    series,
    bgKeys,
    bgColor,
    bgOpacity = 0.12,
    height,
    yAxisWidth = 64,
    gridColor,
    tickColor,
    cursorColor,
    formatY,
    compactX = false,
    refY,
    syncKey,
    reducedMotion = false,
    renderTip,
  } = props;

  const boxRef = useRef<HTMLDivElement>(null);
  const width = useBoxWidth(boxRef, 360);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!syncKey) return;
    return subscribeSync(syncKey, (val) => {
      if (val === null) {
        setHoverIdx(null);
        return;
      }
      const idx = data.findIndex((row) => (row as Record<string, unknown>)[xKey] === val);
      setHoverIdx(idx >= 0 ? idx : null);
    });
  }, [syncKey, data, xKey]);

  const padTop = 10;
  const padRight = 14;
  const padBottom = 24;
  const padLeft = Math.max(44, yAxisWidth);
  const plotW = Math.max(40, width - padLeft - padRight);
  const plotH = Math.max(36, height - padTop - padBottom);

  const yDomain = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    const scanKey = (k: string) => {
      for (let i = 0; i < data.length; i += 1) {
        const v = numVal(data[i], k);
        if (v !== null) {
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
    };
    series.forEach((s) => scanKey(s.key));
    bgKeys?.forEach(scanKey);
    if (refY && Number.isFinite(refY.value)) {
      if (refY.value < min) min = refY.value;
      if (refY.value > max) max = refY.value;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) return niceScale(0, 1, 4);
    const floorMin = min >= 0 ? 0 : min;
    return niceScale(floorMin, max, height <= 170 ? 4 : 5);
  }, [data, series, bgKeys, refY, height]);

  const xAt = (i: number) => (data.length <= 1 ? padLeft + plotW / 2 : padLeft + (i / (data.length - 1)) * plotW);
  const ySpan = yDomain.max - yDomain.min || 1;
  const yAt = (v: number) => padTop + (1 - (v - yDomain.min) / ySpan) * plotH;

  const maxXTicks = compactX ? 5 : Math.max(3, Math.min(8, Math.floor(plotW / 54) + 1));
  const xTickIndices = useMemo(() => pickXIndices(data.length, maxXTicks), [data.length, maxXTicks]);

  const bgPaths = useMemo(() => {
    if (!bgKeys?.length || !data.length) return [];
    return bgKeys.map((k) => buildLinePath(data, k, xAt, yAt, true)).filter(Boolean);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgKeys, data, plotW, plotH, yDomain.min, yDomain.max]);

  const setActive = (idx: number | null) => {
    setHoverIdx(idx);
    if (syncKey) {
      const val = idx !== null && data[idx] ? ((data[idx] as Record<string, unknown>)[xKey] as SyncVal) : null;
      publishSync(syncKey, val);
    }
  };

  const handleMouseMove = (e: MouseEvent<SVGSVGElement>) => {
    if (data.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left - padLeft;
    if (relX < -8 || relX > plotW + 8) {
      setActive(null);
      return;
    }
    const ratio = Math.max(0, Math.min(1, relX / plotW));
    const idx = data.length === 1 ? 0 : Math.round(ratio * (data.length - 1));
    setActive(idx);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (data.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActive(hoverIdx === null ? 0 : Math.min(data.length - 1, hoverIdx + 1));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActive(hoverIdx === null ? data.length - 1 : Math.max(0, hoverIdx - 1));
    } else if (e.key === "Escape") {
      setActive(null);
    }
  };

  const activeRow = hoverIdx !== null ? data[hoverIdx] : undefined;
  const activeX = hoverIdx !== null ? xAt(hoverIdx) : 0;
  const activeXLabel = activeRow ? ((activeRow as Record<string, unknown>)[xKey] as string | number) : "";
  const tipNode = activeRow && renderTip ? renderTip(activeRow, activeXLabel) : null;
  const tipOnLeft = activeX > padLeft + plotW * 0.58;

  return (
    <div
      ref={boxRef}
      className="wf-svg-chart-box"
      style={{ height }}
      tabIndex={renderTip ? 0 : undefined}
      onKeyDown={renderTip ? handleKeyDown : undefined}
      onBlur={() => setActive(null)}
    >
      <svg
        width={width}
        height={height}
        className={reducedMotion ? "wf-svg-chart" : "wf-svg-chart wf-chart-enter"}
        onMouseMove={renderTip ? handleMouseMove : undefined}
        onMouseLeave={renderTip ? () => setActive(null) : undefined}
      >
        {/* 水平网格 + Y 轴刻度 */}
        {yDomain.ticks.map((tk) => {
          const y = yAt(tk);
          return (
            <g key={`y-${tk}`}>
              <line x1={padLeft} y1={y} x2={padLeft + plotW} y2={y} stroke={gridColor} strokeWidth={1} />
              <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize={12} fill={tickColor} className="wf-chart-text">
                {formatY(tk)}
              </text>
            </g>
          );
        })}

        {/* X 轴刻度 */}
        {xTickIndices.map((idx) => {
          const x = xAt(idx);
          const lbl = String((data[idx] as Record<string, unknown>)[xKey] ?? "");
          return (
            <text
              key={`x-${idx}`}
              x={x}
              y={height - 6}
              textAnchor={idx === 0 ? "start" : idx === data.length - 1 ? "end" : "middle"}
              fontSize={12}
              fill={tickColor}
              className="wf-chart-text"
            >
              {lbl}
            </text>
          );
        })}

        {/* 背景抽样路径组 */}
        {bgPaths.length > 0 && bgColor ? (
          <g fill="none" stroke={bgColor} strokeWidth={1} strokeOpacity={bgOpacity}>
            {bgPaths.map((d, i) => (
              <path key={`bg-${i}`} d={d} />
            ))}
          </g>
        ) : null}

        {/* 水平参考线 */}
        {refY && Number.isFinite(refY.value) ? (
          <g>
            <line
              x1={padLeft}
              y1={yAt(refY.value)}
              x2={padLeft + plotW}
              y2={yAt(refY.value)}
              stroke={refY.color}
              strokeWidth={1}
            />
            {refY.label ? (
              <text
                x={padLeft + plotW - 2}
                y={Math.max(padTop + 12, yAt(refY.value) - 5)}
                textAnchor="end"
                fontSize={12}
                fill={refY.labelColor ?? tickColor}
                className="wf-chart-text"
              >
                {refY.label}
              </text>
            ) : null}
          </g>
        ) : null}

        {/* 前景主线 */}
        {series.map((s) => {
          const d = buildLinePath(data, s.key, xAt, yAt, Boolean(s.connectNulls));
          if (!d) return null;
          return (
            <path
              key={s.key}
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeOpacity={s.opacity ?? 1}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          );
        })}

        {/* 悬停十字虚线与圆点 */}
        {activeRow ? (
          <g pointerEvents="none">
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke={cursorColor}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            {series.map((s) => {
              const v = numVal(activeRow, s.key);
              if (v === null) return null;
              return <circle key={`dot-${s.key}`} cx={activeX} cy={yAt(v)} r={3.5} fill={s.color} />;
            })}
          </g>
        ) : null}
      </svg>

      {tipNode ? (
        <div
          className="wf-svg-tip-anchor"
          style={{
            top: height <= 150 ? 4 : 8,
            left: tipOnLeft ? undefined : Math.max(4, Math.min(width - 196, activeX + 10)),
            right: tipOnLeft ? Math.max(4, Math.min(width - 196, width - activeX + 10)) : undefined,
          }}
        >
          {tipNode}
        </div>
      ) : null}
    </div>
  );
}

/* ── 2. 横向敏感性龙卷风图（自由刻度） ─────────────────────────────────────── */

export interface TornadoItem {
  name: string;
  base: number;
  delta: number;
  up: boolean;
}

export interface SvgTornadoChartProps {
  rows: TornadoItem[];
  baseline: number;
  baselineLabel: string;
  height: number;
  gridColor: string;
  tickColor: string;
  refColor: string;
  riseColor: string;
  fallColor: string;
  cursorColor: string;
  compact: boolean;
  deep: boolean;
  formatAxis: (v: number) => string;
  formatDelta: (row: TornadoItem) => string;
  reducedMotion?: boolean;
  renderTip?: (row: TornadoItem) => ReactNode;
}

export function SvgTornadoChart(props: SvgTornadoChartProps) {
  const {
    rows,
    baseline,
    baselineLabel,
    height,
    gridColor,
    tickColor,
    refColor,
    riseColor,
    fallColor,
    cursorColor,
    compact,
    deep,
    formatAxis,
    formatDelta,
    reducedMotion = false,
    renderTip,
  } = props;

  const boxRef = useRef<HTMLDivElement>(null);
  const width = useBoxWidth(boxRef, 360);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const padTop = 20;
  const padBottom = 22;
  const padLeft = width < 360 ? 42 : 56;
  const padRight = width < 360 ? 10 : 16;
  const plotW = Math.max(60, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);

  // C8 根治：按数据真实区间（含基准线）左右留足空间供带符号金额标签落位，
  // 柱体不再挤在 0–220 万的狭小中段；窄屏按实测字宽加大留白，确保标签恒在柱体外侧绝不叠柱。
  const xDomain = useMemo(() => {
    let min = baseline;
    let max = baseline;
    for (const r of rows) {
      if (r.base < min) min = r.base;
      if (r.base + r.delta > max) max = r.base + r.delta;
    }
    const span = Math.max(1, max - min);
    const padRatio = width < 340 ? 0.62 : width < 440 ? 0.42 : 0.24;
    const pad = span * padRatio;
    return niceScale(Math.max(0, min - pad), max + pad, width < 380 ? 4 : 5);
  }, [rows, baseline, width]);

  const xSpan = xDomain.max - xDomain.min || 1;
  const xAt = (v: number) => padLeft + ((v - xDomain.min) / xSpan) * plotW;
  const rowStep = rows.length > 0 ? plotH / rows.length : plotH;
  const barH = Math.max(8, Math.min(16, Math.floor(rowStep * 0.62)));
  const yFontSize = deep || compact ? 10 : 12;
  const valFontSize = width < 360 ? 10 : 11;
  const baseX = xAt(baseline);

  const activeRow = hoverIdx !== null ? rows[hoverIdx] : undefined;
  const tipNode = activeRow && renderTip ? renderTip(activeRow) : null;

  return (
    <div ref={boxRef} className="wf-svg-chart-box" style={{ height }}>
      <svg
        width={width}
        height={height}
        className={reducedMotion ? "wf-svg-chart" : "wf-svg-chart wf-chart-enter"}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* 垂直网格 + X 轴刻度 */}
        {xDomain.ticks.map((tk, ti) => {
          const x = xAt(tk);
          const anchor = ti === 0 ? "start" : ti === xDomain.ticks.length - 1 ? "end" : "middle";
          return (
            <g key={`x-${tk}`}>
              <line x1={x} y1={padTop} x2={x} y2={padTop + plotH} stroke={gridColor} strokeWidth={1} />
              <text x={x} y={height - 5} textAnchor={anchor} fontSize={valFontSize} fill={tickColor} className="wf-chart-text">
                {formatAxis(tk)}
              </text>
            </g>
          );
        })}

        {/* 基准虚线与顶部标注 */}
        <g>
          <line
            x1={baseX}
            y1={padTop}
            x2={baseX}
            y2={padTop + plotH}
            stroke={refColor}
            strokeWidth={1}
            strokeDasharray="6 4"
          />
          <text
            x={Math.max(padLeft + 40, Math.min(padLeft + plotW - 40, baseX))}
            y={padTop - 6}
            textAnchor="middle"
            fontSize={valFontSize}
            fill={refColor}
            className="wf-chart-text"
          >
            {baselineLabel}
          </text>
        </g>

        {/* 六档横向条柱 + 行级交互热区 */}
        {rows.map((row, idx) => {
          const cy = padTop + rowStep * (idx + 0.5);
          const y = cy - barH / 2;
          const x1 = xAt(row.base);
          const x2 = xAt(row.base + row.delta);
          const barW = Math.max(2, x2 - x1);
          const label = formatDelta(row);
          const labelX = row.up ? x2 + 4 : x1 - 4;
          const labelAnchor = row.up ? "start" : "end";
          return (
            <g
              key={row.name}
              onMouseEnter={() => setHoverIdx(idx)}
              style={{ cursor: renderTip ? "pointer" : "default" }}
            >
              <rect
                x={padLeft}
                y={padTop + rowStep * idx}
                width={plotW}
                height={rowStep}
                fill={hoverIdx === idx ? cursorColor : "transparent"}
                fillOpacity={hoverIdx === idx ? 0.08 : 0}
              />
              <text
                x={padLeft - 5}
                y={cy + yFontSize * 0.36}
                textAnchor="end"
                fontSize={yFontSize}
                fill={tickColor}
                className="wf-chart-text"
              >
                {row.name}
              </text>
              <rect
                x={x1}
                y={y}
                width={barW}
                height={barH}
                rx={2}
                fill={row.up ? fallColor : riseColor}
              />
              <text
                x={labelX}
                y={cy + valFontSize * 0.36}
                textAnchor={labelAnchor}
                fontSize={valFontSize}
                fill={tickColor}
                className="wf-chart-text"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>

      {tipNode && hoverIdx !== null ? (
        <div
          className="wf-svg-tip-anchor"
          style={{
            top: Math.max(4, Math.min(height - 56, padTop + rowStep * hoverIdx)),
            right: 8,
          }}
        >
          {tipNode}
        </div>
      ) : null}
    </div>
  );
}

/* ── 3. 竖向现金流瀑布图（买房收租） ───────────────────────────────────────── */

export interface WaterfallItem {
  key: string;
  name: string;
  start: number;
  end: number;
  endLevel: number;
  color: string;
  labelSide: "top" | "bottom";
  labelText: string;
}

export interface SvgWaterfallChartProps {
  rows: WaterfallItem[];
  height: number;
  yAxisWidth?: number;
  gridColor: string;
  tickColor: string;
  cursorColor: string;
  formatY: (v: number) => string;
  reducedMotion?: boolean;
  renderTip?: (row: WaterfallItem) => ReactNode;
}

export function SvgWaterfallChart(props: SvgWaterfallChartProps) {
  const {
    rows,
    height,
    yAxisWidth = 72,
    gridColor,
    tickColor,
    cursorColor,
    formatY,
    reducedMotion = false,
    renderTip,
  } = props;

  const boxRef = useRef<HTMLDivElement>(null);
  const width = useBoxWidth(boxRef, 420);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const padTop = 24;
  const padRight = 14;
  const padBottom = 26;
  const padLeft = Math.max(52, yAxisWidth);
  const plotW = Math.max(60, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);

  const yDomain = useMemo(() => {
    let min = 0;
    let max = 0;
    for (const r of rows) {
      if (r.start < min) min = r.start;
      if (r.end < min) min = r.end;
      if (r.start > max) max = r.start;
      if (r.end > max) max = r.end;
    }
    const span = Math.max(1, max - min);
    return niceScale(min < 0 ? min - span * 0.14 : 0, max > 0 ? max + span * 0.14 : 0, 5);
  }, [rows]);

  const ySpan = yDomain.max - yDomain.min || 1;
  const yAt = (v: number) => padTop + (1 - (v - yDomain.min) / ySpan) * plotH;
  const bandW = rows.length > 0 ? plotW / rows.length : plotW;
  const barW = Math.max(12, Math.min(28, Math.floor(bandW * 0.56)));
  const xCenter = (i: number) => padLeft + bandW * (i + 0.5);

  const activeRow = hoverIdx !== null ? rows[hoverIdx] : undefined;
  const tipNode = activeRow && renderTip ? renderTip(activeRow) : null;
  const tipOnLeft = hoverIdx !== null && xCenter(hoverIdx) > padLeft + plotW * 0.55;

  return (
    <div ref={boxRef} className="wf-svg-chart-box" style={{ height }}>
      <svg
        width={width}
        height={height}
        className={reducedMotion ? "wf-svg-chart" : "wf-svg-chart wf-chart-enter"}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* 水平网格 + Y 轴刻度 */}
        {yDomain.ticks.map((tk) => {
          const y = yAt(tk);
          return (
            <g key={`y-${tk}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={padLeft + plotW}
                y2={y}
                stroke={tk === 0 ? tickColor : gridColor}
                strokeOpacity={tk === 0 ? 0.35 : 1}
                strokeWidth={1}
              />
              <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize={11} fill={tickColor} className="wf-chart-text">
                {formatY(tk)}
              </text>
            </g>
          );
        })}

        {/* 连接虚线（4 4 虚线，连接相邻柱累计位） */}
        {rows.slice(0, -1).map((r, i) => {
          const y = yAt(r.endLevel);
          const x1 = xCenter(i) + barW / 2;
          const x2 = xCenter(i + 1) - barW / 2;
          if (x2 <= x1) return null;
          return (
            <line
              key={`conn-${r.key}`}
              x1={x1}
              y1={y}
              x2={x2}
              y2={y}
              stroke={gridColor}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          );
        })}

        {/* 柱体 + 数值标签 + X 轴列名 */}
        {rows.map((r, i) => {
          const cx = xCenter(i);
          const yTop = yAt(Math.max(r.start, r.end));
          const yBot = yAt(Math.min(r.start, r.end));
          const h = Math.max(2, yBot - yTop);
          const lblY = r.labelSide === "top" ? Math.max(12, yTop - 6) : Math.min(padTop + plotH - 2, yBot + 13);
          return (
            <g
              key={r.key}
              onMouseEnter={() => setHoverIdx(i)}
              style={{ cursor: renderTip ? "pointer" : "default" }}
            >
              <rect
                x={padLeft + bandW * i}
                y={padTop}
                width={bandW}
                height={plotH}
                fill={hoverIdx === i ? cursorColor : "transparent"}
                fillOpacity={hoverIdx === i ? 0.08 : 0}
              />
              <rect x={cx - barW / 2} y={yTop} width={barW} height={h} rx={2} fill={r.color} />
              {r.labelText ? (
                <text x={cx} y={lblY} textAnchor="middle" fontSize={11} fill={tickColor} className="wf-chart-text">
                  {r.labelText}
                </text>
              ) : null}
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                fontSize={bandW < 58 ? 10 : 11}
                fill={tickColor}
                className="wf-chart-text"
              >
                {r.name}
              </text>
            </g>
          );
        })}
      </svg>

      {tipNode && hoverIdx !== null ? (
        <div
          className="wf-svg-tip-anchor"
          style={{
            top: 8,
            left: tipOnLeft ? undefined : Math.min(width - 130, xCenter(hoverIdx) + 10),
            right: tipOnLeft ? Math.max(8, width - xCenter(hoverIdx) + 10) : undefined,
          }}
        >
          {tipNode}
        </div>
      ) : null}
    </div>
  );
}
