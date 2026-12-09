/**
 * P10 零滚动切换树的槽套件（docs/p10-spec.md §1.0/§2.3）：
 * - SegBar：槽切换条 / 分段条统一承载（Radio.Group type="button" 既有语义复用，
 *   零新交互词汇——§10 红线 4；样式挂既有 .wf-adv-seg 语义先例 + .wf-segbar 布局类）；
 * - SlotBox：等高槽容器（高度恒定，内部内容切换等高互换、替换不加高——§1.0 槽定义；
 *   overflow:hidden 防内容溢出加高，页面级零滚动由 A1 三重判定裁决）。
 * 键盘漫游沿用组件库 Radio 原生方向键语义（TaskSwitcher / AdvancedPanel 先例同族）。
 */
import { Button, Radio } from "@arco-design/web-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

export interface SegOption {
  value: string;
  label: string;
  /** M-01 英文移动端短形态（docs/handover.md §9.4 第 6 项）：缺省 = 无短形态。
   *  中文语言下短键值 = 完整中文文案（三语键集一致所需），hasShortForm 判等后
   *  不引入包装 span——zh 两语 DOM 与既有渲染逐字节同形。 */
  shortLabel?: string;
}

/**
 * M-01 短形态判定：短值缺省或与全称同文（中文恒同文）→ false。
 * 同文返回 false 是中文零回归的关键：≤360.9 段条 -webkit-box 两行夹紧容器对子元素
 * 结构敏感，zh 不得出现包装 span。
 */
export function hasShortForm(label: string, short?: string): boolean {
  return short !== undefined && short !== "" && short !== label;
}

/**
 * M-01 双形态段标签（docs/handover.md §6 M-01 / §9.4 第 6 项）：沿用顶栏「色盲 / CB」
 * 双形态先例（App.tsx wf-header-label-full/short + global.css 同名规则）——完整名恒入
 * 可访问名（包装 span aria-label = 全称；短形态显隐由样式层 html[lang="en"] 窄档承载），
 * 段位 value / 键盘漫游 / 交互语义零改动；中文（zh-CN / zh-Hant）恒显完整标签。
 */
export function segDualLabel(label: string, short?: string): ReactNode {
  if (!hasShortForm(label, short)) return label;
  return (
    <span className="wf-lbl" aria-label={label}>
      <span className="wf-lbl-full">{label}</span>
      <span className="wf-lbl-short">{short}</span>
    </span>
  );
}

export function SegBar(props: {
  name: string;
  ariaLabel: string;
  value: string;
  options: SegOption[];
  onChange: (v: string) => void;
  /** 附加宿主类（M-01 短标签窄档按宿主分档：<480 / <640 两组；样式层 global.css） */
  className?: string;
}) {
  return (
    <Radio.Group
      className={`wf-adv-seg wf-segbar${props.className ? ` ${props.className}` : ""}`}
      type="button"
      name={props.name}
      value={props.value}
      aria-label={props.ariaLabel}
      onChange={(v: string) => props.onChange(v)}
      options={props.options.map((o) => ({ value: o.value, label: segDualLabel(o.label, o.shortLabel) }))}
    />
  );
}

/**
 * 等高槽容器（P10 骨架修复轮改版）：槽本体由样式层 `flex: 1 1 0` 填充页内剩余空间——
 * 槽外固定区（切换条/读数区/dock）恒定时槽高恒定，内部内容切换等高互换、替换不加高
 * （§1.0 槽定义）。`height` 语义从「固定高度」改为「下限（min-height）」：内容低于
 * 下限时保底、空间不足时不强撑——页栈超限不再被静默裁切，而是上抛到页级
 * （A1 判定①挂起 + 显式回退横幅，红线 9）；槽内容超限由槽内分页消化（A1 判定②′）。
 * P16 三方验收 R1（高）：下限不再写死内联 min-height——内联值压过样式层深矮档
 * （max-height ≤659.9）`min-height:100px` 收紧，使 life 轨迹槽（1093×508 面板仅余
 * 148）与 pro 分析槽（client 钳 200）在深矮档被下限强撑出页根遭根锁静默裁切（--full
 * 32 失败组主构成）——改经 CSS 变量 `--wf-slot-min-h` 下传，样式层深矮档以
 * `min(100px, var(--wf-slot-min-h, 200px))` 取小，调用方声明的下限在深矮档让位真实
 * 剩余空间；宽档 `var` 直读 = 原内联语义逐值等价。
 */
export function SlotBox(props: { height?: number | string; children: ReactNode }) {
  return (
    <div
      className="wf-slot"
      style={
        props.height !== undefined
          ? ({ "--wf-slot-min-h": props.height } as CSSProperties)
          : undefined
      }
    >
      {props.children}
    </div>
  );
}

/**
 * 槽内分页器（§8.3-3 槽分页控件简化登记）：双 mini 按钮 +「当前/总数」文本，等高互换
 * 的页切换原语。零新 i18n 键（§7 预算锁定）——按钮可访问名用数字目标页（{{n}}/{{total}}
 * 形态），外层 nav aria-label 承载宿主槽名（读屏先闻槽名再闻页序，登记注记）。
 * 相比组件库 Pagination（simple mini）省其按需 CSS 与组件 JS（尺寸门禁实测回写）。
 */
export function SlotPager(props: { label: string; total: number; page: number; onPage: (page0: number) => void }) {
  const first = props.page <= 0;
  const last = props.page >= props.total - 1;
  return (
    <nav className="wf-slot-pager" aria-label={`${props.label} ${props.page + 1}/${props.total}`}>
      <Button
        size="mini"
        type="text"
        className="wf-pressable"
        disabled={first}
        aria-label={`${props.page}/${props.total}`}
        onClick={() => props.onPage(props.page - 1)}
      >
        ‹
      </Button>
      <span aria-hidden="true" className="wf-slot-pager-text">
        {props.page + 1}/{props.total}
      </span>
      <Button
        size="mini"
        type="text"
        className="wf-pressable"
        disabled={last}
        aria-label={`${props.page + 2}/${props.total}`}
        onClick={() => props.onPage(props.page + 1)}
      >
        ›
      </Button>
    </nav>
  );
}

/**
 * 量测分页槽（docs/p16-spec.md §7-2 R1 分页律的执行机构，2026-12-04）：页数 N 必须是
 * 「按该视口实际可用高度」的最小页数——下一块内容放得进本页剩余空白即并页；末页内容
 * 不足可用高 1/3 时把前页尾块前移均衡。静态按断点切页在不同槽高下必然欠页或超页
 * （pro 养老金槽 1093×508 槽 137 三页各 59px / 1920×947 槽 587 三页各 146px 实测），
 * 改为量测装页：
 * - 装页在 useLayoutEffect 内量测并同步回填，测量态不落画（零闪烁）；槽宽/槽高经
 *   ResizeObserver 变更、当前页内容高度偏离装页预算、宿主 remeasureKey 变更时重量测；
 * - 单页（N=1）不渲染分页器；N>1 时分页器自身高度从可用高中扣除；
 * - 块（SlotBlock）整块优先并入；整块放不进剩余空白时，有 parts 的块按拆分单元续排
 *   （无 parts 的块独占新页——单块超页属内容级缺陷，由调用方内容收口）；
 * - 零新 i18n 键、零新视觉令牌（分页器复用 SlotPager；页容器仅继承槽体 gap）。
 */
export interface SlotBlock {
  key: string;
  content: ReactNode;
  /** 整块放不进本页剩余空白时的拆分单元（可选；缺省 = 不可拆） */
  parts?: ReactNode[];
}

interface SlotUnit {
  key: string;
  content: ReactNode;
  h: number;
}

const SLOT_TOL = 0.5;

export function SlotPages(props: { label: string; blocks: SlotBlock[]; remeasureKey?: string }) {
  const { label, blocks, remeasureKey } = props;
  const bodyRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const pagerRef = useRef<HTMLElement>(null);
  /** 最新块与块序号（量测容器子节点按「整块 ×N → 拆分单元依次」排列，与 blocks 同序） */
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const [page, setPage] = useState(0);
  const [plan, setPlan] = useState<{ pages: SlotUnit[][]; bodyW: number; bodyH: number } | null>(null);
  const [measuring, setMeasuring] = useState(true);
  /** 连续重量测熔断：同一尺寸下页内容高度仍偏离预算（外部动画/字体加载）最多再量 4 次 */
  const guardRef = useRef(0);
  /** 装页预算读数（RO 回调比对基）：槽体宽高 + 当前页内容高 */
  const expectRef = useRef<{ bodyW: number; bodyH: number; pageH: number }>({ bodyW: 0, bodyH: 0, pageH: 0 });
  const lastKeyRef = useRef<string | undefined>(undefined);

  useLayoutEffect(() => {
    if (!measuring) return;
    const body = bodyRef.current;
    const m = measureRef.current;
    if (!body || !m) return;
    const rowGap = parseFloat(getComputedStyle(body).rowGap) || 0;
    const pagerH = pagerRef.current ? pagerRef.current.offsetHeight : 0;
    const bodyH = body.clientHeight;
    const list = blocksRef.current;
    const kids = Array.from(m.children) as HTMLElement[];
    const wholeH = kids.slice(0, list.length).map((el) => el.getBoundingClientRect().height);
    let cursor = list.length;
    const partsH: number[][] = list.map((b) => {
      const n = b.parts ? b.parts.length : 0;
      const out = kids.slice(cursor, cursor + n).map((el) => el.getBoundingClientRect().height);
      cursor += n;
      return out;
    });
    const pack = (cap: number): SlotUnit[][] => {
      const pages: Array<SlotUnit[]> = [];
      let cur: SlotUnit[] = [];
      let used = 0;
      const close = () => {
        if (cur.length) {
          pages.push(cur);
          cur = [];
          used = 0;
        }
      };
      list.forEach((b, bi) => {
        const hw = wholeH[bi] ?? 0;
        const fits = cur.length === 0 ? hw <= cap + SLOT_TOL : used + rowGap + hw <= cap + SLOT_TOL;
        if (fits || !b.parts || b.parts.length === 0) {
          // 放不进且无拆分单元：独占新页（单块超页属内容级缺陷，由调用方收口）
          if (!fits && cur.length > 0) close();
          cur.push({ key: b.key, content: b.content, h: hw });
          used += (cur.length > 1 ? rowGap : 0) + hw;
          return;
        }
        // 整块放不进剩余空白：本页已过半满且整块能独占一页 → 换页整放（少碎表）；
        // 本页不足半满（换了会留下大半空页）或整块独占也超页 → 按拆分单元续排
        if (hw <= cap + SLOT_TOL && used >= cap / 2) {
          close();
          cur.push({ key: b.key, content: b.content, h: hw });
          used = hw;
          return;
        }
        b.parts.forEach((p, pi) => {
          const hp = partsH[bi]?.[pi] ?? 0;
          if (cur.length && used + rowGap + hp > cap + SLOT_TOL) close();
          cur.push({ key: `${b.key}|${pi}`, content: p, h: hp });
          used += (cur.length > 1 ? rowGap : 0) + hp;
        });
      });
      close();
      return pages;
    };
    /** R1 末页条款：末页内容不足可用高 1/3 时，把前页尾块逐个前移（前页清空则撤页） */
    const rebalance = (pages: SlotUnit[][], cap: number) => {
      const sum = (pg: SlotUnit[]) => pg.reduce((acc, u, i) => acc + u.h + (i > 0 ? rowGap : 0), 0);
      let guard = 64;
      while (pages.length >= 2 && guard-- > 0) {
        const prev = pages[pages.length - 2];
        const last = pages[pages.length - 1];
        const lastH = sum(last);
        if (prev.length === 0) {
          pages.splice(pages.length - 2, 1);
          continue;
        }
        if (lastH >= cap / 3 || prev.length === 1) break;
        const tail = prev[prev.length - 1];
        const nextH = tail.h + (last.length ? rowGap : 0) + lastH;
        if (nextH > cap + SLOT_TOL) break;
        // 前页让出尾块后须仍 ≥60% 满（不让末页均衡反手制造非末页 >40% 空白）
        if (sum(prev) - tail.h - rowGap < cap * 0.6) break;
        prev.pop();
        last.unshift(tail);
      }
      return pages.filter((pg) => pg.length > 0);
    };
    let pages = pack(bodyH);
    if (pages.length > 1) {
      const cap = bodyH - pagerH - rowGap;
      pages = rebalance(pack(cap), cap);
    }
    const pageH = (pg: SlotUnit[]) => pg.reduce((acc, u, i) => acc + u.h + (i > 0 ? rowGap : 0), 0);
    expectRef.current = {
      bodyW: body.clientWidth,
      bodyH,
      pageH: pages.length ? pageH(pages[Math.min(page, pages.length - 1)]) : 0,
    };
    setPlan({ pages, bodyW: body.clientWidth, bodyH });
    setMeasuring(false);
  });

  // 槽体尺寸变更 / 当前页内容高度偏离装页预算 → 重量测（RO 回调内同步读数比对，
  // 仅在真实偏离时触发——首帧观察回调与装页后同尺寸回调不打环；连续偏离熔断 4 次）
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body || measuring || typeof ResizeObserver === "undefined" || !plan) return;
    // 翻页后当前页内容高随之变更：比对基同步到当前页（翻页本身不触发重量测）
    const cur = plan.pages[Math.min(page, plan.pages.length - 1)];
    const rowGap = parseFloat(getComputedStyle(body).rowGap) || 0;
    expectRef.current.pageH = cur ? cur.reduce((acc, u, i) => acc + u.h + (i > 0 ? rowGap : 0), 0) : 0;
    const check = () => {
      if (guardRef.current > 4) return;
      const p = bodyRef.current;
      const pg = pageRef.current;
      const exp = expectRef.current;
      if (!p || !pg || !exp) return;
      const bodyChanged = Math.abs(p.clientWidth - exp.bodyW) > 0.5 || Math.abs(p.clientHeight - exp.bodyH) > 0.5;
      const pageChanged = Math.abs(pg.getBoundingClientRect().height - exp.pageH) > 1.5;
      if (!bodyChanged && !pageChanged) return;
      if (bodyChanged) guardRef.current = 0;
      guardRef.current += 1;
      setMeasuring(true);
    };
    const ro = new ResizeObserver(check);
    ro.observe(body);
    if (pageRef.current) ro.observe(pageRef.current);
    return () => ro.disconnect();
  }, [measuring, plan, page]);

  // 宿主显式重量测（数据/语言/币种切换——内容高度变更在绘制前同步回填；首挂载跳过）
  useLayoutEffect(() => {
    if (lastKeyRef.current === remeasureKey) return;
    lastKeyRef.current = remeasureKey;
    setMeasuring(true);
  }, [remeasureKey]);

  // 块数变更（宿主数据未就绪 → 就绪时块由 0 变 N）必重量测
  const lenRef = useRef(blocks.length);
  useLayoutEffect(() => {
    if (lenRef.current === blocks.length) return;
    lenRef.current = blocks.length;
    setMeasuring(true);
  });

  const pages = plan?.pages ?? [];
  const safePage = Math.min(page, Math.max(pages.length - 1, 0));
  const pagerVisible = !measuring && !!plan && pages.length > 1;
  // 单页终态分页器离场；测量态保留排版以取其高度（不落画）
  const pagerOff = !!plan && !measuring && pages.length <= 1;
  return (
    <div className="wf-slot-body" ref={bodyRef}>
      {measuring || !plan ? (
        <div className="wf-slot-measure" ref={measureRef} aria-hidden="true">
          {blocks.map((b) => (
            <div key={b.key} className="wf-slot-measure-block">
              {b.content}
            </div>
          ))}
          {blocks.flatMap((b) =>
            (b.parts ?? []).map((p, i) => (
              <div key={`${b.key}|${i}`} className="wf-slot-measure-block">
                {p}
              </div>
            )),
          )}
        </div>
      ) : (
        <div className="wf-slot-page" ref={pageRef} data-page={safePage} data-wf-pages={pages.length}>
          {pages[safePage]?.map((u) => (
            <div key={u.key} className="wf-slot-unit">
              {u.content}
            </div>
          ))}
        </div>
      )}
      <nav
        className={pagerOff ? "wf-slot-pager wf-slot-pager-off" : "wf-slot-pager"}
        aria-label={`${label} ${safePage + 1}/${Math.max(pages.length, 1)}`}
        aria-hidden={!pagerVisible || undefined}
        ref={pagerRef}
      >
        <Button
          size="mini"
          type="text"
          className="wf-pressable"
          disabled={!pagerVisible || safePage <= 0}
          aria-label={`${safePage}/${pages.length}`}
          tabIndex={pagerVisible ? 0 : -1}
          onClick={() => setPage(Math.max(safePage - 1, 0))}
        >
          ‹
        </Button>
        <span aria-hidden="true" className="wf-slot-pager-text">
          {safePage + 1}/{Math.max(pages.length, 1)}
        </span>
        <Button
          size="mini"
          type="text"
          className="wf-pressable"
          disabled={!pagerVisible || safePage >= pages.length - 1}
          aria-label={`${safePage + 2}/${pages.length}`}
          tabIndex={pagerVisible ? 0 : -1}
          onClick={() => setPage(Math.min(safePage + 1, Math.max(pages.length - 1, 0)))}
        >
          ›
        </Button>
      </nav>
    </div>
  );
}
