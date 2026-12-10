/**
 * 应用骨架（P10 §2 100dvh 锁定 + flex 区域）：顶栏（币种切换 + 色盲友好配色开关 + 语言切换 +
 * 主题切换）、任务切换条、五任务页（freedom / life / risk / principles / pro）。
 * P10 骨架变更登记（§2.1/§2.2）：Layout height 100vh→100dvh 覆写（CSS .wf-layout）；
 * Header sticky 退役（T1，静态 flex 行）；Content flex:1 + min-height:0 + overflow:hidden
 * （内滚兜底禁断）；Footer 元素退役（T11，声明全文迁 principles E5 条目——信息先迁移后删）；
 * 任务切换 scrollIntoView 复位退役（T8，focus preventScroll 保留）；迁移提示 Alert →
 * Message 气泡（覆盖层零布局高度）；换算提示 Alert → 顶栏币种 Select 旁 info 触发器
 * （tooltip 承载汇率+时点全文）；wasm 引导失败 Alert 保留（异常态横幅，A1 例外路径）；
 * 页头 h2 标题退役（信息由 C2 活动任务标签承载，键值不变——登记注记）。
 * 全部界面文案经 react-i18next 三语化。
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Alert, Button, Layout, Message, Select, Switch, Typography } from "@arco-design/web-react";
import { IconMoonFill, IconSunFill, IconThunderbolt } from "@arco-design/web-react/icon";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { CURRENCIES, MOTION_DURATIONS, THEME, THEME_DARK, resolveThemeTokens } from "./data/defaults";
import type { ThemeMode } from "./data/defaults";
import { persistLanguage, SUPPORTED_LANGS } from "./i18n";
import type { SupportedLang } from "./i18n";
import { formatNumber, formatTimestamp } from "./services/format";
import { persistRoute, replaceUrlRoute, resolveInitialRoute } from "./services/routeState";
import type { AtlasRoute, AtlasTaskId } from "./services/routeState";
import { useCalculatorStore } from "./store/useCalculatorStore";
import { useDisplayRate, usePrefersReducedMotion } from "./components/hooks";
import { FieldTip } from "./components/fields";
import BasicCalculator from "./components/BasicCalculator";
import ErrorBoundary from "./components/ErrorBoundary";
import AdvancedPanel from "./components/AdvancedPanel";
import PlanReport, {
  isPlanReportMounted,
  preparePlanReport,
  unmountPlanReport,
  wirePlanReportMount,
} from "./components/PlanReport";
import type { PlanReportData } from "./components/PlanReport";
import TaskSwitcher from "./components/TaskSwitcher";
import LifeTaskPage from "./components/TaskPages";
import RiskPage from "./components/RiskPage";
import InsightsPanel from "./components/advanced/InsightsPanel";

const { Header, Content } = Layout;
const { Text, Title } = Typography;

/** 数字键分域（wf03-spec §2.4）：1–4 → 四任务；5 → 专业模式。task=pro 时任务键整组
 *  不绑定——pro 内 1/2/3 仍归 S21 组切换（AdvancedPanel 原样）、5 为当前页无操作、
 *  4 无绑定，既有键盘习惯零变化（发布阻断级口径）。 */
const DIGIT_TASKS: Record<string, AtlasTaskId> = {
  "1": "freedom",
  "2": "life",
  "3": "risk",
  "4": "principles",
};

/** View Transitions 造型的最小结构类型（lib.dom 尚未收录 startViewTransition 的
 *  运行环境兼容写法；仅本函数使用，不污染全局） */
interface ViewTransitionLike {
  ready: Promise<void>;
}
type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

/**
 * S22 主题切换圆形揭示（p6-spec §2 S22；research-ui-trends §1 S1 定案版）：
 * 新主题自触发点坐标 clip-path 圆形揭示铺满全屏。双降级链——无
 * startViewTransition API 或系统「减弱动效」命中 → 直接 apply()（=现状令牌直换）；
 * vt.ready 被拒即静默放弃（换肤已完成，无视觉残留）。
 * apply 必须经 flushSync 包裹后再传入：React 18 的 setState 在
 * startViewTransition 回调内非同步提交 DOM，不包 flushSync 则浏览器快照「新状态」
 * 时 DOM 仍是旧主题，揭示的是旧皮随后硬切。360ms 与 cubic-bezier(0.2,0,0,1) 为
 * --wf-dur-slow / --wf-ease-standard 的字面值对齐（View Transitions 内联动画不走
 * CSS 令牌）；键盘激活（e.detail === 0）坐标回退按钮几何中心。
 * 低频纪律：仅主题切换按钮一处调用，不得用于高频动作。
 */
function revealTheme(x: number, y: number, apply: () => void, reduced: boolean): void {
  const doc = document as DocumentWithViewTransition;
  if (reduced) {
    apply();
    return;
  }
  if (typeof doc.startViewTransition !== "function") {
    flushSync(apply);
    return;
  }
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const transition = doc.startViewTransition(() => flushSync(apply)); // 同步提交防 React 批处理漏帧
  void transition.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: MOTION_DURATIONS.slow, easing: THEME.easeStandard, pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {
      /* ready 不决时静默放弃：主题已切换完成，无视觉残留 */
    });
}

/** WASM 计算核心引导状态（由 main.tsx 的异步 bootstrap 提供） */
export type WasmBootstrapStatus =
  | { phase: "pending" }
  | { phase: "ready" }
  | { phase: "failed"; message: string };

interface AppProps {
  /** 缺省按 pending 处理（不显示 bootstrap 提示） */
  wasmBootstrap?: WasmBootstrapStatus;
}

/**
 * A1 显式回退守卫（p10-spec §1.0a / 红线 9；骨架修复轮新增；第 1 轮验收 F-06 扩面；
 * P16 §2.1 双模语义改写——「<580 例外档」撤销，裁决 p16-spec §8-C4）：
 * 双模口径（阈值 580→508，条 2-1——580 阈值偏高正是 320×568（H=568）被误划入例外档
 * 的根源；508 阈值下在册矩阵最低档 1093×508 数学不可能触发回退态）：
 * - **≥508（在册矩阵全域）= 泄漏哨兵**：检出任一溢出（页根、槽、documentElement
 *   维度条 2-5）→ console.error 上报（泄漏哨兵命中即 finding，门禁判定挂起）；
 *   **回退横幅 + .wf-fallback-scroll 放行通道对在册矩阵恒不触发**——矩阵内命中即
 *   finding，矩阵内不存在「放行 + 明示」合法形态；
 * - **H<508 清单外档**（IME 深收缩、env>0 机型，App.tsx 既有登记用途）= 通道承接
 *   「放行滚动 + 明示横幅、禁静默裁切」原语义（样式层回退态块保留为 H<508 专用，
 *   global.css:634-693 作用域收窄登记）。
 * 检出维度：
 * ① 页根 scrollHeight > clientHeight（横幅占流修正：仅 H<508 档启用——防横幅插入
 *   自持；哨兵档按裸溢出判）；
 * ② 槽级静默裁切——.wf-slot / .wf-reverse-card / .wf-risk-leaf / pro 活动面板根任一
 *   scrollHeight > clientHeight（回退态样式放宽链路随通道保留）；
 * ③ documentElement 维度（P16 条 2-5）：documentElement.scrollHeight > clientHeight + 1
 *   ∨ documentElement.scrollWidth > innerWidth + 2（与门禁判定⑥ doc 级口径对齐；
 *   根锁 overflow:hidden 后 scrollHeight 仍上报溢出内容尺寸，判定不受影响，条 2-4）。
 * 轮询口径：定时器 + resize + 任务切换重排（单次检查开销可忽略）。返回横幅挂载态
 * （仅 H<508 通道可能为 true）。哨兵上报带 600ms 上升沿锁存（持续溢出只报首帧，
 * 不刷屏；退溢出即复位）。
 */
function useZeroScrollFallback(activeTask: string, wasmReady: boolean): boolean {
  /** 首帧即回退（F-06② 收口；P16 条 2-1 阈值收窄）：innerHeight < 508 = 清单外物理
   *  极限档——横幅 + 放行是该档登记预期形态，自首帧直置；≥508 在册矩阵恒 false。 */
  const [fallback, setFallback] = useState(() => window.innerHeight < 508);
  /** wasm 就绪门槛（第 3 轮验收 F-06）：ref 供 check 同步读取（effect 重跑不重置） */
  const wasmReadyRef = useRef(wasmReady);
  wasmReadyRef.current = wasmReady;
  useEffect(() => {
    /** 物理极限档即检即回退（不进为挂载稳态设计的双确认）；effect 期取值一次，
     *  变高视口由 resize 链路重评 */
    const belowFloorViewport = window.innerHeight < 508;
    let timer2 = 0;
    /** 双确认防抖（第 2 轮验收 F-06）：挂载瞬态（wasm 引导/首帧布局未定）可能短暂
     *  超框——首检只置候选并 320ms 后复检，复检仍溢出才挂类/渲染横幅（确认期内不挂，
     *  截图冻结环境复检不得时零溢出不卡横幅）；退避即时：一测非溢出立即撤。物理极限
     *  档例外：随 initializer 首帧即挂且不因「暂未见溢出」撤防。 */
    let awaitingConfirm = false;
    let engaged = belowFloorViewport;
    /** 泄漏哨兵上升沿锁存（P16 条 2-2）：持续溢出只 console.error 首帧，不刷屏 */
    let leakReported = false;
    const check = () => {
      const page = document.querySelector<HTMLElement>(".atlas-page:not([hidden])");
      if (!page) {
        awaitingConfirm = false;
        engaged = false;
        setFallback(false);
        return;
      }
      // wasm 就绪门槛（第 3 轮验收 F-06）：≥508 档在计算核心就绪前不判定——核心完成
      // 引发结果填充重排，布局未定帧的溢出判定会挂出假阳性；物理极限档不受门槛
      // （横幅+放行自首帧在位，class 维持不中断）。
      if (!belowFloorViewport && !wasmReadyRef.current) return;
      // 物理极限档按「当前」视口重评（第 3 轮验收复现修复）：挂载期快照跨档后失效
      const belowFloorNow = window.innerHeight < 508;
      const banner = document.querySelector<HTMLElement>(".wf-fallback-banner");
      const bannerH = banner?.getBoundingClientRect().height ?? 0;
      const slotOver = Array.from(
        page.querySelectorAll(".wf-slot, .wf-reverse-card, .wf-risk-leaf, .arco-tabs-content-item-active"),
        (el) => el.scrollHeight > el.clientHeight + 1,
      ).some(Boolean);
      const docEl = document.documentElement;
      // P16 条 2-5：documentElement 维度入检出集（与门禁判定⑥ doc 级口径对齐；
      // 条 2-4 根锁 overflow:hidden 不影响 scrollHeight 上报溢出内容尺寸）
      const docOver =
        docEl.scrollHeight > docEl.clientHeight + 1 || docEl.scrollWidth > window.innerWidth + 2;
      // 槽级检出经回退态放宽后槽随内容加高 → 页根溢出接棒自持（H<508 通道）。
      // bannerH 占流修正仅 H<508 档启用（防横幅插入自持）；哨兵档按裸溢出判。
      const pageOver = page.scrollHeight > page.clientHeight + (belowFloorNow ? 1 : bannerH + 1);
      const over = slotOver || pageOver || docOver;
      // M-16（2026-12-05）：可观测信号。生产构建的 terser 配了 drop_console，下面那条
      // console.error 在线上与所有基于 dist 的门禁里都不存在——哨兵等于没有。检出与否
      // 同步写到 <html data-wf-leak>，探针 / 门禁 / 用户反馈的 DOM 快照都读得到。
      docEl.toggleAttribute("data-wf-leak", over);
      if (belowFloorNow) {
        // H<508 清单外通道：即检即回退（横幅 + 放行滚动，禁静默裁切原语义）
        engaged = true;
      } else if (over) {
        // ≥508 在册矩阵 = 泄漏哨兵（P16 条 2-2）：不挂回退态（矩阵内不存在「放行 +
        // 明示」合法形态），console.error 上报即 finding；上升沿锁存防刷屏
        if (!leakReported) {
          leakReported = true;
          console.error(
            `[zero-scroll-leak] 在册矩阵内检出溢出（≥508 视口零滚动红线）：page ${page.scrollHeight}>${page.clientHeight} / doc ${docEl.scrollHeight}>${docEl.clientHeight} — 命中即 finding，禁止以回退态放行`,
          );
        }
        engaged = false;
        awaitingConfirm = false;
      } else {
        awaitingConfirm = false;
        engaged = false;
        leakReported = false;
      }
      page.classList.toggle("wf-fallback-scroll", engaged);
      setFallback(engaged);
    };
    const onResize = () => check(); // resize = 新布局重评（check 开销 = 一次 querySelectorAll，可同步直跑）
    // 提交帧同步首检（物理极限档：engaged 随 initializer 已 true——类必须随横幅同帧在位，
    // 否则「横幅已渲染但释列类未挂」窗口内采样 = 静默裁切（457>353 复现））
    check();
    window.addEventListener("resize", onResize);
    const periodic = window.setInterval(check, 600);
    return () => {
      window.clearInterval(periodic);
      window.clearTimeout(timer2);
      window.removeEventListener("resize", onResize);
      document
        .querySelectorAll(".atlas-page.wf-fallback-scroll")
        .forEach((el) => el.classList.remove("wf-fallback-scroll"));
    };
  }, [activeTask, wasmReady]);
  return fallback;
}

export default function App({ wasmBootstrap }: AppProps = {}) {
  const { t, i18n } = useTranslation();
  const colorBlindFriendly = useCalculatorStore((s) => s.colorBlindFriendly);
  const toggleColorBlindFriendly = useCalculatorStore((s) => s.toggleColorBlindFriendly);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  const setCurrency = useCalculatorStore((s) => s.setCurrency);
  const theme = useCalculatorStore((s) => s.theme);
  const toggleTheme = useCalculatorStore((s) => s.toggleTheme);
  /** S22 减弱动效判定：复用既有 usePrefersReducedMotion（hooks.ts:162 为唯一来源） */
  const reducedMotion = usePrefersReducedMotion();
  /** S22 主题按钮接入：键盘激活（Enter/Space，detail === 0 无指针坐标）回退按钮
   *  几何中心为揭示原点；指针激活取点击坐标。组件库 Button 的 onClick 形参类型为
   *  Event（es/Button/interface.d.ts:82），运行时为 DOM MouseEvent，此处窄化取用 */
  const handleThemeToggle = (e: Event) => {
    const mouseEvent = e as MouseEvent;
    const rect = (mouseEvent.currentTarget as HTMLButtonElement | null)?.getBoundingClientRect();
    const x = mouseEvent.detail === 0 ? (rect ? rect.left + rect.width / 2 : 0) : mouseEvent.clientX;
    const y = mouseEvent.detail === 0 ? (rect ? rect.top + rect.height / 2 : 0) : mouseEvent.clientY;
    revealTheme(x, y, toggleTheme, reducedMotion);
  };
  const applyShareState = useCalculatorStore((s) => s.applyShareState);
  const resetBusinessInputs = useCalculatorStore((s) => s.resetBusinessInputs);
  const shareHandledRef = useRef(false);
  /** P20 批 4 ④ 可打印报告（docs/p20-spec.md §3.2）：报告根挂载态——只在打印触发帧有值
   *  （屏幕态零 DOM）；挂载点在 .wf-layout 之外（见 return 处）、data-wf-print 门闩随
   *  挂载/卸载置撤（打印 CSS 以它切换「报告文档独占 / 屏显快照回退」两形态）。 */
  const [reportData, setReportData] = useState<PlanReportData | null>(null);
  useEffect(() => {
    /** M-15 防分叉（spec §3.7）：浏览器菜单打印（beforeprint）与自由刻度页打印按钮
     *  （PlanFileActions → printPlanReport）共用 PlanReport 同一组装核心——本桥是唯一
     *  挂载通道，flushSync 同步提交保证 window.print() 快照前报告 DOM 完成布局；
     *  门闩置撤集中于此（挂载置 html[data-wf-print]、卸载撤闩）。 */
    wirePlanReportMount((data) => {
      flushSync(() => setReportData(data));
      if (data === null) document.documentElement.removeAttribute("data-wf-print");
      else document.documentElement.setAttribute("data-wf-print", "");
    });
    /** beforeprint：门闩已在位 = 按钮路径已挂载（window.print() 内触发的 beforeprint，
     *  防双组装）；否则仅组装 + 挂载——浏览器已进入打印流程，本路径不得再调
     *  window.print()（重入打印请求）。App 级一次注册防重复（spec §3.7）。 */
    const onBeforePrint = () => {
      if (isPlanReportMounted()) return;
      void preparePlanReport(t);
    };
    const onAfterPrint = () => unmountPlanReport();
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      wirePlanReportMount(null);
    };
  }, [t]);
  /** ⑤ App 级换算提示（p4-spec §3.7）：分三态——loading 态不渲染横幅（静默过渡，
   *  getRates 超时上限 8s，字段已按符号-only 渲染，横幅闪变比误报更伤）；
   *  落定后 rate 可用 → 换算说明（含汇率时点）；rate null（离线 / 缺币种）→ 符号-only 回退说明 */
  const rateInfo = useDisplayRate(displayCode);
  useEffect(() => {
    /** 分享 hash 处理：首挂载与同文档 hashchange 共用同一口径——合法载荷恢复并提示成功；
     * 损坏 / 版本不符业务参数回落默认并提示一次。同文档导航（地址栏改 hash / 粘贴仅差
     * hash 的链接，App 不重挂载）此前只在首挂载解析，损坏时静默且参数保持原值，与
     * 「新标签打开损坏链接」行为不一致（验收 Q3-2） */
    const handleHash = () => {
      const hash = window.location.hash;
      if (!hash.startsWith("#s=")) return;
      if (applyShareState(hash)) {
        Message.success(t("share.restored"));
      } else {
        // 损坏 / 版本不符：业务参数回落默认（与新标签打开终态一致；界面偏好不动）+ 一次提示
        resetBusinessInputs();
        Message.warning(t("share.restoreIgnored"));
      }
    };
    if (!shareHandledRef.current) {
      shareHandledRef.current = true;
      handleHash(); // 仅首挂载解析现有 hash；hash 保留在地址栏，刷新可复现同一套参数
    }
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, [applyShareState, resetBusinessInputs, t]);

  /** WF-03 任务路由（§2.2/§2.3/§4.3）：首渲染前解析（useState 初始化器，禁 effect 后
   *  解析——防任务闪变，readInitialTheme 先例）；显式切换动作统一走 selectTask——
   *  wf-route 写盘与 replaceState 同文档改写均只在此发生，深链落地不写盘（URL 是
   *  事实来源，§2.3）；lastTaskRef 记录进入 pro 前的任务供 Esc 返回（无历史回 freedom）。
   *  分享 hash 与 query 路由两条通道互不触碰：本块不读写 location.hash（§2.2）。 */
  const [route, setRoute] = useState<AtlasRoute & { explicit: boolean; canonical: boolean }>(
    resolveInitialRoute,
  );
  const lastTaskRef = useRef<AtlasTaskId>("freedom");
  /** 首展挂载集合（§5.5 lazyload 先例 AdvancedPanel.tsx:161）：任务页根（tabpanel 语义
   *  载体）恒挂载，页内面板内容首次展现才挂载、此后常驻（hidden 非卸载——切走不卸载，
   *  已运行模拟结果 / 表单输入零丢失） */
  const [visitedTasks, setVisitedTasks] = useState<ReadonlySet<AtlasTaskId>>(
    () => new Set([route.task]),
  );
  const selectTask = (task: AtlasTaskId) => {
    if (route.task === task) return;
    if (route.task !== "pro" && task === "pro") lastTaskRef.current = route.task;
    const next: AtlasRoute = { task, panel: task === "pro" ? route.panel : null };
    persistRoute(next); // 仅显式切换写盘（§2.3）
    replaceUrlRoute(next); // 同文档改写不 pushState；hash 通道透传（§4.3）
    setVisitedTasks((prev) => {
      if (prev.has(task)) return prev;
      const visited = new Set(prev);
      visited.add(task);
      return visited;
    });
    setRoute({ ...next, explicit: true, canonical: true });
  };

  /** A1 显式回退守卫（useZeroScrollFallback，本文件上方）：随活动任务重排 + wasm
   *  就绪门槛（第 3 轮验收 F-06：wasm 计算完成引发布局跳变，≥580 档在布局未定帧
   *  判定溢出会挂出「横幅+放行→自愈→撤」的闪现——ready 前不判定）。 */
  const zeroScrollFallback = useZeroScrollFallback(
    route.task,
    wasmBootstrap?.phase === "ready",
  );

  /** 深链规范化：URL 显式携带参数但非 canonical 形态（越界值 / 冗余写法 / 多余参数序）
   *  → 挂载即 replaceState 规范化，静默无提示（路由无数据损失，§4.3 与分享损坏警示分级）；
   *  状态已在初始化器按同一解析链落位，本效果只修 URL 表现层，仅挂载跑一次。 */
  useEffect(() => {
    if (route.explicit && !route.canonical) {
      replaceUrlRoute({ task: route.task, panel: route.panel });
    }
  }, []); // 仅挂载规范化一次（深链落地修 URL；切换动作已实时同步）

  /** 切换反馈（P10 §2.1 修订）：滚动复位 scrollIntoView 退役（T8——零滚动骨架下无滚动
   *  可复位），焦点迁移保留——焦点移至新页根（tabpanel tabIndex=0 可聚焦，routing §1.3）；
   *  首挂载不动作（prev 空哨兵）。 */
  const prevTaskRef = useRef<AtlasTaskId | null>(null);
  useEffect(() => {
    const prev = prevTaskRef.current;
    prevTaskRef.current = route.task;
    if (prev === null || prev === route.task) return;
    document.getElementById(`atlas-${route.task}`)?.focus({ preventScroll: true });
  }, [route.task]);

  /** 数字键 1–4/5 分域 + Esc（§2.4）：S21 式显式输入豁免逐字沿用（INPUT/TEXTAREA/
   *  SELECT/contenteditable 不派发，AdvancedPanel.tsx:100-107 判定原文）；WF-04 T1
   *  豁免扩展（wf04-spec §2-S21 裁定 a，透镜硬前置）：role="slider"[tabIndex=0] 的
   *  target.tagName 为 DIV 不在既有集合内，焦点落于时间透镜刻度轨时按 1–5 不得跳任务；
   *  修饰键组合不劫持；task=pro 时任务键整组不绑定（冲突消解见 DIGIT_TASKS 注）；
   *  Esc 仅 pro 消费——返回最近所在任务，组件库弹层容器内不消费（弹层自身 Esc 语义
   *  优先）。makeTabsKeyDown 判定原文同款不联动——透镜不在 pro 页零改动；未来 slider
   *  落 pro 页须同款扩展（wf04-spec §2-S21 登记注记）。 */
  const handleAtlasKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    const typing =
      target?.tagName === "INPUT" ||
      target?.tagName === "TEXTAREA" ||
      target?.tagName === "SELECT" ||
      target?.isContentEditable === true ||
      target?.getAttribute("role") === "slider";
    if (typing) return;
    if (e.key === "Escape") {
      if (route.task !== "pro" || e.defaultPrevented) return;
      if (target?.closest(".arco-select-popup, .arco-trigger-popup, .arco-modal, .arco-drawer")) return;
      selectTask(lastTaskRef.current);
      return;
    }
    if (route.task === "pro") return;
    const digitTask = DIGIT_TASKS[e.key];
    if (digitTask) {
      selectTask(digitTask);
    } else if (e.key === "5") {
      selectTask("pro");
    }
  };

  /** P16 §3-1 有意变更：一次性迁移说明气泡整块删除（App.tsx 原 :356-360
   *  Message.info effect 退役）——C2 页签副行已自解释（p16-audit §7-C），
   *  atlas.migrate.notice 键三语退役（locales 同步删除）；P10 §2.1 迁移登记注记
   *  随修勘误。全站瞬态气泡治理见 global.css pointer-events 块（§3-2）与
   *  zero-scroll-check 判定⑩穿透采样（§6.1）。 */

  /** 动态层令牌注入 + 主题属性联动：取色统一经 resolveThemeTokens（按主题选组 + 涨跌语义色
   * 随「色盲友好」开关替换，全应用唯一主题取色入口）；写入 documentElement（组件库弹层挂在
   * body 下、位于页面骨架之外，注入点必须在 documentElement 才对其全局生效）。键名与
   * global.css :root 浅色块、:root[data-theme="dark"] 深色块一一对应且值一致，防首帧闪变。
   * 属性联动双载体：data-theme 恒置 documentElement（供读屏/测试环境探测），组件库深色载体
   * arco-theme 恒置 body（其样式表深色规则的唯一挂点；ConfigProvider 的 theme 属性是令牌
   * 覆写记录、不是明暗开关，见设计规范 2.11）。 */
  useEffect(() => {
    const tokens = resolveThemeTokens(theme, colorBlindFriendly);
    const vars: ReadonlyArray<readonly [name: string, value: string]> = [
      ["--wf-primary", tokens.primary],
      ["--wf-text", tokens.textPrimary],
      ["--wf-text-secondary", tokens.textSecondary],
      ["--wf-text-tertiary", tokens.textTertiary],
      ["--wf-rise", tokens.rise],
      ["--wf-fall", tokens.fall],
      ["--wf-accent-teal", tokens.accentTeal],
      ["--wf-accent-copper", tokens.accentCopper],
      ["--wf-accent-copper-graphic", tokens.accentCopperGraphic],
      ["--wf-accent-slate", tokens.accentSlate],
      ["--wf-accent-slate-graphic", tokens.accentSlateGraphic],
      ["--wf-bg-mint", tokens.bgMint],
      ["--wf-bg-sunken", tokens.bgPage],
      ["--wf-bg-inset", tokens.bgInset],
      ["--wf-bg-surface", tokens.bgSurface],
      ["--wf-bg-tint", tokens.tintBg],
      ["--wf-chart-grid", tokens.chartGrid],
      ["--wf-chart-tick", tokens.chartTick],
      ["--wf-ring-halo", tokens.ringHalo],
      ["--wf-surface-topbar-bg", tokens.surfaceTopbarBg],
      ["--wf-surface-topbar-blur", tokens.surfaceTopbarBlur],
      ["--wf-surface-card-bg", tokens.surfaceCardBg],
      ["--wf-surface-card-blur", tokens.surfaceCardBlur],
      ["--wf-surface-overlay-bg", tokens.surfaceOverlayBg],
      ["--wf-surface-overlay-blur", tokens.surfaceOverlayBlur],
      ["--wf-surface-tooltip-bg", tokens.surfaceTooltipBg],
      ["--wf-surface-tooltip-blur", tokens.surfaceTooltipBlur],
      ["--wf-hairline-topbar", tokens.hairlineTopbar],
      ["--wf-hairline-card", tokens.hairlineCard],
      ["--wf-hairline-overlay", tokens.hairlineOverlay],
      ["--wf-shadow-1", tokens.shadow1],
      ["--wf-shadow-2", tokens.shadow2],
      ["--wf-shadow-3", tokens.shadow3],
      ["--wf-dur-fast", tokens.durationFast],
      ["--wf-dur-base", tokens.durationBase],
      ["--wf-dur-slow", tokens.durationSlow],
      ["--wf-ease-standard", tokens.easeStandard],
      ["--wf-ease-emphasis", tokens.easeEmphasis],
      ["--wf-ease-asymptotic", tokens.easeAsymptotic],
      ["--wf-focus-ring", tokens.focusRing],
      ["--wf-focus-ring-dark", tokens.focusRingDark],
    ];
    const rootStyle = document.documentElement.style;
    for (const [name, value] of vars) {
      rootStyle.setProperty(name, value);
    }
    document.documentElement.setAttribute("data-theme", theme);
    document.body.setAttribute("arco-theme", theme);
    // 浏览器地址栏颜色（meta theme-color）：深色置深色页面底，浅色恢复品牌主色
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", theme === "dark" ? THEME_DARK.bgPage : THEME.primary);
    }
  }, [theme, colorBlindFriendly]);

  /** D2 aria-label（docs/p3-spec.md §6.2）：Select 的 combobox 根元素不接受 aria-* prop
   * （组件库 select-view.js 白名单过滤，aria-label 不经 prop 到达 DOM），以 id 定位补写
   * 可访问名称；Switch 的 aria-label 经组件库 omit(rest,...) 透传直写（见上方 JSX）。
   * 语言切换时 t 变化重跑，名称随语言更新。 */
  useEffect(() => {
    document.getElementById("wf-select-currency")?.setAttribute("aria-label", t("app.currencyLabel"));
    document.getElementById("wf-select-lang")?.setAttribute("aria-label", t("app.languageLabel"));
  }, [t]);

  /** L-15（2026-12-09）：浏览器标签页标题本地化——i18n 初始化语言与切换语言两路都经
   *  本 effect 覆写 document.title（i18n.language 变化 → t 引用更新，依赖双写显式表意）。
   *  index.html 静态 <title> 保持简中不动（JS 生效前的默认，与 PWA manifest 一致）；
   *  纯前端应用，无 SSR 分支。 */
  useEffect(() => {
    document.title = t("app.docTitle");
  }, [t, i18n.language]);

  /** 币种选项：代码 + 符号（币种代码与符号跨语言通用，避免界面文案里夹带数据层名称）。
   *  S3-2（验收）：标签为双形态节点——全称（桌面）与短形态（收纳档），由样式层按
   *  ≤789.9px 切换显隐（.wf-select-label-full / .wf-select-label-short），避免收纳档
   *  104/96px 窄档下当前值被 ellipsis 截断（「CNY（¥…」）。value 不随形态变化。 */
  const currencyOptions = CURRENCIES.map((c) => ({
    label: (
      <>
        <span className="wf-select-label-full">{`${c.code}（${c.symbol}）`}</span>
        <span className="wf-select-label-short">{c.code}</span>
      </>
    ),
    value: c.code,
  }));

  /** 语言选项：标签永远用该语言的自身文字（不随界面语言翻译，用户在任何语言下都能认出）。
   *  S3-2：同币种选项的双形态方案——收纳档短形态「中文 / 繁體 / EN」仍各自可认（自身文字
   *  或通行缩写），避免 88/96px 窄档下「简体…」截断。 */
  const langOptions: Array<{ label: ReactNode; value: SupportedLang }> = [
    {
      label: (
        <>
          <span className="wf-select-label-full">简体中文</span>
          <span className="wf-select-label-short">中文</span>
        </>
      ),
      value: "zh-CN",
    },
    {
      label: (
        <>
          <span className="wf-select-label-full">繁體中文</span>
          <span className="wf-select-label-short">繁體</span>
        </>
      ),
      value: "zh-Hant",
    },
    {
      label: (
        <>
          <span className="wf-select-label-full">English</span>
          <span className="wf-select-label-short">EN</span>
        </>
      ),
      value: "en",
    },
  ];
  const currentLang = (SUPPORTED_LANGS as readonly string[]).includes(i18n.language)
    ? (i18n.language as SupportedLang)
    : "zh-CN";
  const changeLanguage = (lng: SupportedLang) => {
    void i18n.changeLanguage(lng);
    persistLanguage(lng);
  };

  return (
    <>
      <Layout className="wf-layout">
      {/* A1 跳过链接（p4-spec §7）：置 Layout 首个子元素（Header 之前）——须先于重复块成为
          首 Tab 停留点方有效；Enter 后焦点落 #wf-main（Content tabIndex={-1}） */}
      <a className="wf-skip-link" href="#wf-main">
        {t("a11y.skipToContent")}
      </a>
      <Header
        role="banner"
        className="wf-header wf-surface-topbar"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div className="wf-header-inner">
        <div className="wf-header-brand" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconThunderbolt style={{ color: "#fff", fontSize: 20 }} />
          <Title heading={5} style={{ color: "#fff", margin: 0 }}>
            {t("app.title")}
          </Title>
        </div>
        <div className="wf-header-tools">
          <Text className="wf-header-label">{t("app.currencyLabel")}</Text>
          <Select
            className="wf-select-currency"
            id="wf-select-currency"
            size="small"
            value={displayCode}
            options={currencyOptions}
            onChange={(v: string) => setCurrency({ base: v, display: v })}
          />
          {/* P10 §2.1 换算提示迁移（原内容区 Alert → 顶栏 info 触发器，覆盖层零布局高度）：
              非 CNY 且 loading 不渲染（防先撒谎后翻转）；落定可用 → tooltip 承载汇率+时点
              全文；落定不可用 → 符号-only 回退说明全文。FieldTip 键盘可达（A5 先例） */}
          {displayCode !== "CNY" && !rateInfo.loading ? (
            <FieldTip
              text={
                rateInfo.rate !== null
                  ? t("app.currencyNotice", {
                      rate: formatNumber(rateInfo.rate, 4),
                      code: rateInfo.code,
                      time: formatTimestamp(rateInfo.updatedAt, t("currency.noTimestamp")),
                    })
                  : t("app.currencyFallback")
              }
            />
          ) : null}
          <Text className="wf-header-label wf-header-label-cb">
            <span className="wf-header-label-full">{t("app.colorBlindLabel")}</span>
            <span className="wf-header-label-short">{t("app.colorBlindShort")}</span>
          </Text>
          {/* 点击区扩展包装：small 档开关本体 16px，+28px 命中区扩展达 44px 触控目标（无条件包装） */}
          <span className="wf-touch-target-sm">
            <Switch
              size="small"
              checked={colorBlindFriendly}
              aria-label={t("app.colorBlindLabel")}
              onChange={toggleColorBlindFriendly}
            />
          </span>
          <Text className="wf-header-label">{t("app.languageLabel")}</Text>
          <Select
            className="wf-select-lang"
            id="wf-select-lang"
            size="small"
            value={currentLang}
            options={langOptions}
            onChange={(v: SupportedLang) => changeLanguage(v)}
          />
          {/* 主题切换按钮（设计规范 3.7）：图标即「点击后到达的状态」——深色态显示日形图标
              （点击转浅色）、浅色态显示月形图标（点击转深色）；图标切换不做动画，状态语义
              由图标形状承载。aria-label 与 title 随状态描述目标主题。图标颜色与顶栏纯白
              文字规则一致；外包触控区扩展（28px 本体 + 20px = 48px ≥ 44px 命中目标，本体
              经样式层豁免保持 28×28 圆形）；挂 .wf-pressable 作按压反馈与顶栏焦点环挂载点。 */}
          <span className="wf-touch-target">
            <Button
              className="wf-pressable"
              size="small"
              shape="circle"
              aria-label={theme === "dark" ? t("app.themeToLight") : t("app.themeToDark")}
              title={theme === "dark" ? t("app.themeToLight") : t("app.themeToDark")}
              icon={
                theme === "dark" ? (
                  <IconSunFill style={{ color: "#fff" }} />
                ) : (
                  <IconMoonFill style={{ color: "#fff" }} />
                )
              }
              onClick={handleThemeToggle}
            />
          </span>
        </div>
        </div>
      </Header>

      {/* P10 §2.1：Content = flex:1 + min-height:0 + overflow:hidden（.wf-main，样式层承载）；
          box-sizing 必须显式声明（组件库无全局 border-box 重置，375px 实测 scrollWidth 392
          历史缺陷注记保留）；maxWidth 1112 保留（padding 同步 +32）。padding 8/16（<768）
          与 16/16（≥768）由样式层按 §1.0a 内容栈预算承载。 */}
      <Content role="main" id="wf-main" tabIndex={-1} className="wf-main">
        {wasmBootstrap?.phase === "failed" ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            content={t("app.wasmFailed", { message: wasmBootstrap.message })}
          />
        ) : null}
        {/* WF-03 Atlas 任务区（§2.2）+ P10 零滚动骨架：任务切换条 → 五个任务页容器。
            任务页 hidden 非卸载（§5.5 红线 7：已运行模拟结果 / 表单输入切换零丢失）；
            页头 h2 退役（信息由 C2 活动标签承载——登记注记）。
            第 3 轮验收 ZS-04：渲染树外接 ErrorBoundary——面板渲染路径抛错时降级为
            错误提示 + 重新加载（React 根整树卸载白屏的兜底，堆栈经 console.error 上报）。 */}
        <ErrorBoundary>
        <div className="atlas-region" onKeyDown={handleAtlasKeyDown}>
          <div className="atlas-switch-anchor">
            <TaskSwitcher active={route.task} onSelect={selectTask} />
          </div>
          {/* A1 显式回退横幅（红线 9：不静默裁切；P10fix E2 常规流化——渲染位置从
              .wf-main 顶层移入 .atlas-region、置于切换条之后的 flex:none 行，文档流
              天然保证不遮挡切换条；横幅只渲染于已回退页面（占其已放行的可滚高度），
              零滚动页恒不渲染、§2 预算不受影响；aria 默认 alert 语义随组件库 Alert 承载） */}
          {zeroScrollFallback ? (
            <Alert
              type="warning"
              className="wf-fallback-banner"
              style={{ marginBottom: 8 }}
              content={t("atlas.scrollFallback")}
            />
          ) : null}
          {/* —— 自由刻度（默认落点）：P10 §1.1 切换树整壳（BasicCalculator 自持 F0–F9，
              反向卡随叶B F8 槽 / 桌面右列——原 wf-workbench-secondary 承载退役） —— */}
          <div
            id="atlas-freedom"
            role="tabpanel"
            aria-labelledby="atlas-tab-freedom"
            tabIndex={0}
            hidden={route.task !== "freedom"}
            className="atlas-page atlas-freedom"
          >
            {visitedTasks.has("freedom") ? <BasicCalculator /> : null}
          </div>
          {/* —— 人生轨迹：P10 §1.2 五组切换树（7 组 → 5 组收敛，TaskPages 承载） —— */}
          <div
            id="atlas-life"
            role="tabpanel"
            aria-labelledby="atlas-tab-life"
            tabIndex={0}
            hidden={route.task !== "life"}
            className="atlas-page atlas-life"
          >
            {visitedTasks.has("life") ? <LifeTaskPage /> : null}
          </div>
          {/* —— 风险实验室：P10 §1.3 两叶切换树（RiskPage：模拟 ⇄ 情景） —— */}
          <div
            id="atlas-risk"
            role="tabpanel"
            aria-labelledby="atlas-tab-risk"
            tabIndex={0}
            hidden={route.task !== "risk"}
            className="atlas-page atlas-risk"
          >
            {visitedTasks.has("risk") ? <RiskPage /> : null}
          </div>
          {/* —— 原理档案：P10 §1.4 条目切换（InsightsPanel 5 条目 E1–E5 + E5 声明迁入） —— */}
          <div
            id="atlas-principles"
            role="tabpanel"
            aria-labelledby="atlas-tab-principles"
            tabIndex={0}
            hidden={route.task !== "principles"}
            className="atlas-page atlas-principles"
          >
            {visitedTasks.has("principles") ? (
              <section className="atlas-principles-body">
                {/* P16 三方验收 R1（高 §7-2）：原理档案页宿主传 page 变体——默认条目页
                    公式叙述全文显式排版（pro 页签宿主维持 tooltip 紧凑承载） */}
                <InsightsPanel page />
              </section>
            ) : null}
          </div>
          {/* —— 专业模式：R1/R2 分段+标签两层树原样保留（AdvancedPanel 仅卡头退役登记；
              `?task=pro&panel=<key>` 深链落位不变，§4.1/§4.3） —— */}
          <div
            id="atlas-pro"
            role="tabpanel"
            aria-labelledby="atlas-tab-pro"
            tabIndex={0}
            hidden={route.task !== "pro"}
            className="atlas-page atlas-pro"
          >
            {visitedTasks.has("pro") ? <AdvancedPanel initialPanelKey={route.panel} onBack={() => selectTask(lastTaskRef.current)} /> : null}
          </div>
        </div>
        </ErrorBoundary>
      </Content>
      </Layout>
      {/* P20 批 4 ④：报告根挂载点——.wf-layout 的兄弟节点（门闩形态打印 CSS 隐藏 .wf-layout
          整树后报告子树独占；若挂在 Layout 内部，隐藏父容器会连带隐藏报告，故必须在外）。
          屏幕态双保险：非打印帧不挂载（reportData=null）+ .wf-report display:none。 */}
      {reportData ? <PlanReport data={reportData} /> : null}
    </>
  );
}
