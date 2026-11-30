/**
 * ============================================================================
 * 零滚动自检脚本（docs/p10-spec.md §9-A1 程序化断言的机读承载；P10fix §10.1 扩维：
 * 语言维入矩阵 + 在册十视口 + ④判定 + 低于下限档单独登记）
 * ============================================================================
 * 判定（A1 三重 + P10 槽裁切探测 + P10fix ④/⑤ + P12 双验收 F-12 hidden 横向补册）：
 *   ① 页根（.atlas-page:not([hidden])）scrollHeight ≤ clientHeight 且
 *      scrollWidth ≤ clientWidth（F-12 补横向轴——页根横向溢出被自身 overflow:hidden
 *      静默裁切原不在册）；
 *   ② 页根全部后代可滚动元素枚举——任一后代 scrollHeight > clientHeight 且
 *      computed overflowY ∈ {auto, scroll} 即挂（禁内滚兜底）；横向轴 overflowX ∈
 *      {auto, scroll} 同拦（F-05）。F-12 增补：overflowX = hidden 且 scrollWidth 超限
 *      时改测「结构内容裁切」——存在元素子级矩形超出自身客户区右缘 +2px 才挂
 *      （豁免纯文本溢出：单行省略＋aria 全文为在册展示机制，ellipsis 载体自身与
 *      其文字不在判定面）；
 *   ②′ 槽裁切探测（P10 扩围，比 A1 更严）：.wf-slot / .wf-reverse-card /
 *      .wf-risk-leaf（overflow:hidden 载体）任一 scrollHeight > clientHeight 或
 *      scrollWidth > clientWidth + 2（F-12 补横向轴）即挂
 *      ——overflow:hidden 不触发 ②，静默裁切必须由本判定显式拦截；
 *   ③ Content（#wf-main）computed overflowY ∈ {visible, hidden}（禁内滚兜底）；
 *   ④ pro 活动面板根在视口内（P10fix §5-4，E5 回归闸）：每个
 *      .wf-adv-tabs-wrap:not([hidden]) 的活动面板根（.arco-tabs-content-item-active
 *      .arco-tabs-pane 首个）getBoundingClientRect() 与视口相交且 left ≥ 0
 *      （E5 修复前 index≥1 标签 innerX −850/−1897/−2943 态由此拦截）；
 *   ⑤ 提示不遮挡（P10fix §4-A4）：活动 Message 容器（.arco-message-wrapper-bottom /
 *      -top 任一存在且非空）与 .atlas-switch rect 不相交；.wf-fallback-banner 在
 *      文档流中与 .atlas-switch rect 不相交。
 *   ⑥ doc 级横溢（P13 §1.1）：document.documentElement.scrollWidth >
 *      window.innerWidth + 2 即挂——body 直挂元素与 .atlas-page 兄弟层撑宽文档不在
 *      ① 页根枚举基（fixed portal 不参与 document.scrollWidth，构造零误杀，覆盖边界
 *      随注释登记）；无 ellipsis 豁免——doc 级测文档几何，省略载体盒越出视口属真溢出，
 *      与 ① 页根口径一致；belowFloor 收窄与 ① 同构（无 wf-fallback-scroll 才挂 P7）。
 *   ⑦ 元素级可见裁切（P13 §1.2）：骑乘 ② 全后代枚举同一体内新增分支（不二次枚举）；
 *      判定序按序短路——1 可见性三重门（rect.width>0 && rect.height>0 &&
 *      offsetParent!==null，display:none/[hidden] 子树按构造出局）→ 2 右缘挂起条件
 *      （rect.left < vw && rect.right > vw + 2；整体离屏 left ≥ vw 不拦、width=0 不拦）
 *      → 3 ellipsis 祖先链豁免（§1.4，构造性豁免零计数）→ 4 ② 计挂容器祖先豁免
 *      （祖先 overflowX ∈ {auto,scroll} 且 scrollWidth > clientWidth + 2 即跳过——防双计、
 *      防可达内容误判静默；hidden 祖先不豁免，C-4）→ 5 HCLIP_WHITELIST 命中（计数
 *      hclipWhitelisted，不判挂）→ 6 挂 P8。整分支在 belowFloor 回退档
 *      （wf-fallback-scroll 在位）跳过。不接幻影盒白名单（其补救对象为不可见 input
 *      自身盒，被第 1 步按构造排除；PHANTOM_WHITELIST 不豁免任何可见元素，§1.5 分册）。
 *
 * 遍历协议（visitedTasks 门控下的前置遍历 + 叶/槽贪心遍历）：
 *   - 先经任务切换逐页首展挂载（App.tsx visitedTasks），再逐页遍历；
 *   - 每页内：贪心点击「可见且未点击过的 SegBar 单选钮」与「启用的 SlotPager 前进钮」
 *     与「pro 组内 Arco 标签头」，每次点击后等待落定（240ms）并断言；状态空间由贪心
 *     深度上限约束；
 *   - 语言注入逐组回读 document.documentElement.lang 确认生效，失效组作废重跑一次
 *     （p10-spec R-4 教训：语言注入失效会产出假阳性全过组）；
 *   - 任一判定失败即记录失败项（不中断遍历，末尾汇总 exit code）。
 *
 * 运行通道：本模块导出 VIEWPORTS / LANGS / THEMES / TASKS / runSweep(driver)，供 GUI
 * 自动化通道（红线 6：不引入测试框架/新依赖）注入 driver 执行；裸 node 直跑仅打印用法
 * （无浏览器驱动时不虚报结果）。
 * driver 接口：{ setViewport(w, h), gotoTask(task), setTheme(theme), setLang(lang),
 * evaluate(expr) } —— evaluate 在应用页面上下文执行表达式并返回其值。
 *
 * 低于下限档（320×568，BELOW_FLOOR_VIEWPORTS）：预期回退横幅出现属登记例外（§10.1
 * 末行口径）——断言收窄为 belowFloor 模式：页根溢出须伴随 .wf-fallback-scroll（放行
 * 滚动，无静默裁切）、横幅 rect 与切换条不相交（文档流单行不遮挡）；不进零滚动 PASS
 * 计数，汇总单独登记。
 */

/** 在册十视口（P10fix §10.1：全部 ≥580 高；1366×620 / 1366×650 / 1280×720 /
 *  1536×864 为 E1 高度降级点名档，1200×800 为 A3 补档边界档不单列矩阵组） */
export const VIEWPORTS = [
  { width: 1366, height: 768 },
  { width: 1366, height: 650 },
  { width: 1366, height: 620 },
  { width: 1280, height: 720 },
  { width: 1536, height: 864 },
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 375, height: 812 },
  { width: 375, height: 667 },
];

/** 低于下限档（物理极限档，H=568 < 580）：不进 PASS 计数，行为登记单独走查 */
export const BELOW_FLOOR_VIEWPORTS = [{ width: 320, height: 568 }];

/** 语言维（P10fix §10.1 扩维；与 src/i18n SUPPORTED_LANGS 同序） */
export const LANGS = ["zh-CN", "zh-Hant", "en"];

export const TASKS = ["freedom", "life", "risk", "principles", "pro"];

export const THEMES = ["light", "dark"];

/** 页内单步状态机（每步一个控制动作 + 断言；供 GUI 通道 ≤3s 预算的 evaluate 逐步驱动）。
 *  游标驻留 window.__zs（页面上下文跨 evaluate 持续）；返回 {done, state, issues, states,
 *  phantomWhitelisted?, hclipWhitelisted?}（P12 §6.1 / P13 §2.2 增列——两白名单命中计数，
 *  返回契约向后兼容增列）。
 *  低于下限档收窄口径由 runSweep 在 gotoTask 后置 window.__zsBelow = true 承载
 *  （本函数经 .toString() 注入页面、闭包不随行——配置只能走 window；页面重载后
 *  默认 undefined = 常规口径）：①放行 wf-fallback-scroll 页根 + 收尾补横幅在位
 *  断言，不产 P1 溢出失败项。
 *
 * P12 §6.1 幻影盒判定（测量口径升级 F-09）：判定② 命中溢出元素为 input[type=radio|
 * checkbox] 且不可见（getBoundingClientRect 宽高 0 或 offsetParent null）时进入
 * 幻影盒路径，判定序固定三步：
 *  ① 选择器匹配对象 = 不可见 input 自身（非命中盒）——PHANTOM_WHITELIST 任一条目
 *    命中才适用命中盒补救；非白名单不可见 input 不补救、照常记 P2 违例（保守默认：
 *    白名单外新增幻影源须先补条目 + 证据注释，防测量口径漂移静默放行）；
 *  ② 白名单 input 改测其组件命中盒（el.closest("label") ?? el.parentElement）几何——
 *    通过 → 计数 +1 不判挂；仍溢出 → 照常记 P2 违例（白名单只豁免「隐藏 input 自身盒」，
 *    不豁免命中盒溢出，更不豁免任何可见元素）；
 *  ③ 计数管道：window.__zs.phantomWhitelisted 跨 evaluate 持续累计，done 分支随 out
 *    返回并清理（runSweep 逐组写 record 后汇总）。
 *
 * P13 §1.5 判定⑦ 豁免白名单（HCLIP_WHITELIST）与幻影盒白名单（PHANTOM_WHITELIST）
 * 分册：匹配对象不同（可见元素自身 vs 不可见 input 自身盒）、豁免机制不同（跳过判定⑦
 * vs 改测命中盒几何）、计数管道独立（hclipWhitelisted / phantomWhitelisted 分列，审计
 * 互不稀释）。豁免三通道区分（审计口径）：可见性门出局 / ellipsis 与 ② 祖先豁免
 * （零计数）/ 白名单豁免（+1，§2.2 管道可查）——静默豁免零容忍。治理沿幻影盒保守
 * 默认先例：空册合入，新增条目先补证据注释再施工。
 */
export function pageStepFn() {
  return async function inPageStep() {
    // P12 §6.1 幻影盒白名单（本函数字符串化注入页面、闭包常量不随行——白名单以
    // 字面量内置函数体）。首条目证据：Arco Radio.Group（type="button" 分段控件）渲染
    // 隐藏 input[type=radio]，其自身几何较组件命中盒（label）Δ3–6px（F-09 实测登记
    // p10fix-spec.md:420）——溢出系「隐藏 input 自身盒」假阳性，非真实可滚容器；
    // 白名单条目须附证据注释，新增幻影源先补条目再施工。
    const PHANTOM_WHITELIST = [".wf-segbar input", ".wf-adv-seg input"];
    // P13 §1.2/§2.1 判定⑦ 视口右缘裁切豁免白名单（本函数字符串化注入页面、闭包常量
    // 不随行——白名单以字面量内置函数体，幻影盒先例同款约束）。与 PHANTOM_WHITELIST
    // 分册（§1.5）：匹配语义 = el.matches(sel) 整元素匹配（非命中盒、非子级）——豁免
    // 粒度 = 元素级；命中 → 跳过判定⑦ 并计数 hclipWhitelisted（+1，审计可查）。
    // 条目格式（三段缺一不可）：
    //   "selector" —— 豁免轴（right；left 预留本轮未启用）｜证据：docs/pXX-spec.md:行
    //   ＋实测几何（视口档/语言、right−vw Δpx、成因一句话）｜豁免范围：仅判定⑦该轴，
    //   ①/②/②′/⑥ 不豁免。保守默认：白名单外命中照挂，先补条目+证据再施工。
    const HCLIP_WHITELIST = [];
    const belowFloor = window.__zsBelow === true;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const rectsIntersect = (a, b) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    // P13 §1.4 判定⑦ ellipsis 意图豁免：el 至页根（stop，防走全文档）逐级查 computed
    // text-overflow:ellipsis，任一命中即「单行省略＋aria 全文兜底」在册机制本体 →
    // 跳过 ⑦（构造性豁免，不计数）。② 既有载体自判（:167 时代口径）零回退。
    const inEllipsisCarrier = (el, stop) => {
      for (let n = el; n && n !== stop; n = n.parentElement) {
        if (getComputedStyle(n).textOverflow === "ellipsis") return true;
      }
      return false;
    };
    const assertNow = () => {
      const issues = [];
      const page = document.querySelector(".atlas-page:not([hidden])");
      if (!page) return ["NO_VISIBLE_PAGE"];
      // ①（belowFloor 收窄：页根溢出须伴随显式回退类——放行滚动，无静默裁切；
      //    F-12：横向轴同口径入册——页根 overflow:hidden 下横向溢出即静默裁切）
      if (page.scrollHeight > page.clientHeight) {
        if (belowFloor) {
          if (!page.classList.contains("wf-fallback-scroll")) {
            issues.push(`P1静默裁切 ${page.scrollHeight}>${page.clientHeight}（无 wf-fallback-scroll）`);
          }
        } else {
          issues.push(`P1页面溢出 ${page.scrollHeight}>${page.clientHeight}`);
        }
      }
      if (page.scrollWidth > page.clientWidth) {
        if (belowFloor) {
          if (!page.classList.contains("wf-fallback-scroll")) {
            issues.push(`P1横向静默裁切 ${page.scrollWidth}>${page.clientWidth}（无 wf-fallback-scroll）`);
          }
        } else {
          issues.push(`P1页面横向溢出 ${page.scrollWidth}>${page.clientWidth}`);
        }
      }
      // ⑥ doc 级横溢（P13 §1.1，与 ① 并列不替代）：document.documentElement 口径——
      //    body 直挂元素与 .atlas-page 兄弟层撑宽文档不在 ① 页根枚举基；fixed portal
      //    不参与 document.scrollWidth（构造零误杀，覆盖边界随注释登记）。无 ellipsis
      //    豁免——doc 级测文档几何，省略载体盒越出视口属真溢出，与 ① 页根口径一致。
      //    belowFloor 收窄与 ① 同构：回退档滚动显式可达，非静默。
      const docEl = document.documentElement;
      if (docEl.scrollWidth > window.innerWidth + 2) {
        if (belowFloor) {
          if (!page.classList.contains("wf-fallback-scroll")) {
            issues.push(`P7文档横向静默裁切 ${docEl.scrollWidth}>${window.innerWidth}（无 wf-fallback-scroll）`);
          }
        } else {
          issues.push(`P7文档横向溢出 ${docEl.scrollWidth}>${window.innerWidth}`);
        }
      }
      // ⑦ 整分支收窄（P13 §1.2）：belowFloor 回退档（wf-fallback-scroll 在位）滚动
      //    显式可达 → 越视口内容滚动可达非静默，整分支跳过（收窄同 §1.1）
      const hclipNarrowed = belowFloor && page.classList.contains("wf-fallback-scroll");
      // ② 后代内滚枚举（第 2 轮验收 F-05：横向 auto/scroll 同族违例一并拦截——
      //    Arco Table 的 .arco-table-content-inner 横向滚动兜底由此显式可见；
      //    P12 §6.1：不可见 radio/checkbox 幻影盒按三步判定序先行分流）
      for (const el of page.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        if (el.scrollHeight > el.clientHeight) {
          if (cs.overflowY === "auto" || cs.overflowY === "scroll") {
            // P12 §6.1 幻影盒路径：input[type=radio|checkbox] 且不可见时三步判定
            if (el.tagName === "INPUT" && (el.type === "radio" || el.type === "checkbox")) {
              const rect = el.getBoundingClientRect();
              const invisible = (rect.width === 0 && rect.height === 0) || el.offsetParent === null;
              if (invisible) {
                // ① 选择器匹配对象 = 不可见 input 自身；白名单未命中 → 不补救、照常记违例
                if (PHANTOM_WHITELIST.some((sel) => el.matches(sel))) {
                  // ② 白名单改测组件命中盒几何：通过 → 计数 +1 不判挂
                  const hit = el.closest("label") ?? el.parentElement;
                  if (hit && hit.scrollHeight <= hit.clientHeight) {
                    window.__zs.phantomWhitelisted = (window.__zs.phantomWhitelisted || 0) + 1;
                    continue;
                  }
                  // 命中盒仍溢出 → 落到下方照常记 P2 违例（白名单不豁免命中盒溢出）
                }
              }
            }
            issues.push(`P2内滚 <${el.tagName.toLowerCase()} class=${(el.className || "").toString().slice(0, 40)}> ${el.scrollHeight}>${el.clientHeight}`);
          }
        }
        if (el.scrollWidth > el.clientWidth + 2 && (cs.overflowX === "auto" || cs.overflowX === "scroll")) {
          issues.push(`P2横向内滚 <${el.tagName.toLowerCase()} class=${(el.className || "").toString().slice(0, 40)}> ${el.scrollWidth}>${el.clientWidth}`);
        } else if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX === "hidden") {
          // F-12（P12 双验收第 1 轮）：hidden 静默裁切入册。判定面 = 结构内容裁切——
          // 存在元素子级矩形超出自身客户区右缘 +2px 才挂（如 .arco-descriptions-body
          // 内超宽表格被静默裁掉数值列）。豁免 = 文字省略载体（computed
          // text-overflow:ellipsis，两层结构 carrier>span 同判）：单行省略＋全文可达
          // （title 属性 / aria 语义）为在册展示机制，其 scrollWidth 溢出即省略本体，
          // 不拦（防文字省略机制假阳性）。
          if (cs.textOverflow !== "ellipsis") {
            const er = el.getBoundingClientRect();
            const clippedChild = [...el.children].some((c) => {
              const cr = c.getBoundingClientRect();
              return cr.width > 0 && cr.right > er.right + 2;
            });
            if (clippedChild) {
              issues.push(`P2横向静默裁切 <${el.tagName.toLowerCase()} class=${(el.className || "").toString().slice(0, 40)}> ${el.scrollWidth}>${el.clientWidth}`);
            }
          }
        }
        // ⑦ 元素级可见裁切（P13 §1.2；骑乘 ② 枚举同一体——不二次枚举；整分支在
        //    belowFloor 回退档跳过，hclipNarrowed 见上）。判定序按序短路（顺序即性能
        //    闸——祖先链 walk 只对已满足挂起条件的稀缺候选执行）：
        //    1 可见性三重门（display:none/[hidden] 子树按构造出局——pro/risk 跨叶常驻
        //      hidden 面板零负担）；2 右缘单轴挂起条件（在册全部横向案例
        //      [13]/[16b]/F1/F4/F7-b/e 的共同受害轴；整体离屏 left ≥ vw 不拦、
        //      width = 0 不拦）；3 ellipsis 祖先链豁免（构造性豁免零计数）；4 ② 计挂
        //      容器祖先豁免（walk 自 el 起含 el 自身、止于页根——防双计、防可达内容
        //      误判静默 C-4；hidden 祖先不豁免——hidden 裁切即静默本体，双旗为证据
        //      冗余非误杀）；5 白名单命中计数不判挂；6 其余挂 P8（文案自带几何读数）。
        //    不接幻影盒白名单：其补救对象（不可见 input 自身盒）被第 1 步按构造排除，
        //    PHANTOM_WHITELIST「只豁免隐藏 input 自身盒、不豁免任何可见元素」语义
        //    原样保持（§1.5 分册）。
        if (!hclipNarrowed) {
          const rect = el.getBoundingClientRect();
          const vw = window.innerWidth;
          if (rect.width > 0 && rect.height > 0 && el.offsetParent !== null && rect.left < vw && rect.right > vw + 2) {
            if (!inEllipsisCarrier(el, page)) {
              let inScrollableAncestor = false;
              for (let n = el; n && n !== page; n = n.parentElement) {
                const ncs = getComputedStyle(n);
                if ((ncs.overflowX === "auto" || ncs.overflowX === "scroll") && n.scrollWidth > n.clientWidth + 2) {
                  inScrollableAncestor = true;
                  break;
                }
              }
              if (!inScrollableAncestor) {
                if (HCLIP_WHITELIST.some((sel) => el.matches(sel))) {
                  window.__zs.hclipWhitelisted = (window.__zs.hclipWhitelisted || 0) + 1;
                } else {
                  issues.push(`P8元素级横向裁切 <${el.tagName.toLowerCase()} class=${(el.className || "").toString().slice(0, 40)}> right=${Math.round(rect.right)}>vw=${vw}`);
                }
              }
            }
          }
        }
      }
      // ②′ 槽裁切显式拦截（belowFloor 档横幅占流后整页可滚，槽仍禁静默裁切；
      //    F-12：横向轴同口径入册——载体 scrollWidth 超限即静默裁切）
      for (const el of page.querySelectorAll(".wf-slot, .wf-reverse-card, .wf-risk-leaf")) {
        if (el.scrollHeight > el.clientHeight) {
          issues.push(`P2槽裁切 <${el.className.split(" ")[0]}> ${el.scrollHeight}>${el.clientHeight}`);
        }
        if (el.scrollWidth > el.clientWidth + 2) {
          issues.push(`P2槽横向裁切 <${el.className.split(" ")[0]}> ${el.scrollWidth}>${el.clientWidth}`);
        }
      }
      // ③ 主区禁内滚兜底
      const main = document.getElementById("wf-main");
      if (main) {
        const oy = getComputedStyle(main).overflowY;
        if (oy !== "visible" && oy !== "hidden") {
          issues.push(`P3主区滚动 ${oy}`);
        }
      }
      // ④ pro 活动面板根在视口内（E5 回归闸）
      for (const wrap of page.querySelectorAll(".wf-adv-tabs-wrap:not([hidden])")) {
        const pane = wrap.querySelector(".arco-tabs-content-item-active .arco-tabs-pane");
        if (!pane) {
          issues.push("P4 pro 活动面板根缺失（.arco-tabs-pane）");
          continue;
        }
        const r = pane.getBoundingClientRect();
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        if (!(r.left >= 0 && r.width > 0 && r.height > 0 && r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0)) {
          issues.push(`P4 pro 面板根出视口 left=${Math.round(r.left)} top=${Math.round(r.top)} w=${Math.round(r.width)}`);
        }
      }
      // ⑤ 提示不遮挡（E2/A4）：活动 Message 容器与回退横幅均不得与切换条相交
      const switchEl = document.querySelector(".atlas-switch");
      if (switchEl) {
        const sw = switchEl.getBoundingClientRect();
        for (const pos of ["top", "bottom"]) {
          const wrapEl = document.querySelector(`.arco-message-wrapper-${pos}`);
          if (!wrapEl) continue;
          const mr = wrapEl.getBoundingClientRect();
          if (mr.width > 0 && mr.height > 0 && rectsIntersect(mr, sw)) {
            issues.push(`P5 ${pos} Message 与切换条相交（E2 回归）`);
          }
        }
        const banner = document.querySelector(".wf-fallback-banner");
        if (banner) {
          const br = banner.getBoundingClientRect();
          if (br.width > 0 && rectsIntersect(br, sw)) {
            issues.push(`P5 回退横幅与切换条相交 left=${Math.round(br.left)} top=${Math.round(br.top)}`);
          }
        }
      }
      return issues;
    };
    const waitSettled = async () => {
      // 纯计时等待：后台/节流环境 rAF 可能停摆（浏览器通道实测），React 提交后
      // 固定 240ms 足以覆盖切换淡入（base 档）与防抖外的受控重渲染
      await sleep(240);
    };
    if (!window.__zs) {
      window.__zs = { radios: new Set(), nexts: new Set(), tabs: new Set(), states: 1, failed: [], phantomWhitelisted: 0, hclipWhitelisted: 0 };
      const issues0 = assertNow();
      if (issues0.length) window.__zs.failed.push({ state: "initial", issues: issues0 });
    }

    const pageEl = document.querySelector(".atlas-page:not([hidden])");
    if (!pageEl) {
      const out = { done: true, state: "no-page", states: window.__zs.states, failed: window.__zs.failed, phantomWhitelisted: window.__zs.phantomWhitelisted || 0, hclipWhitelisted: window.__zs.hclipWhitelisted || 0 };
      window.__zs = undefined;
      return out;
    }
    // 收尾（belowFloor）：遍历结束时机补一次横幅在位断言（回退守卫 280+320ms 防抖后
    // 横幅必现——下方 done 分支执行）
    let target = null;
    let kind = "";
    for (const input of pageEl.querySelectorAll(".wf-segbar input, .wf-adv-seg input")) {
      if (!input.checked && !window.__zs.radios.has(input)) {
        const label = input.closest("label") || input;
        const rect = label.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && !label.closest("[hidden]")) {
          target = input;
          kind = "radio";
          break;
        }
      }
    }
    if (!target) {
      for (const btn of pageEl.querySelectorAll(".wf-slot-pager button")) {
        const label = btn.textContent.trim();
        if (label !== "›" || btn.disabled || window.__zs.nexts.has(btn)) continue;
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && !btn.closest("[hidden]")) {
          target = btn;
          kind = "next";
          break;
        }
      }
    }
    if (!target) {
      for (const t of pageEl.querySelectorAll(".arco-tabs-header-title")) {
        if (t.classList.contains("arco-tabs-header-title-active") || window.__zs.tabs.has(t)) continue;
        const rect = t.getBoundingClientRect();
        if (rect.width > 0 && !t.closest("[hidden]")) {
          target = t;
          kind = "tab";
          break;
        }
      }
    }
    if (!target) {
      const failed = window.__zs.failed.slice();
      if (belowFloor) {
        // 低于下限档收尾断言：显式回退横幅须在文档流中（不遮挡由 ⑤逐态兜底），
        // 页根须已放行滚动（无静默裁切）
        const page = pageEl;
        if (!page.classList.contains("wf-fallback-scroll")) {
          failed.push({ state: "final", issues: ["P6 回退横幅态缺失（320×568 预期显式回退）"] });
        }
        if (!document.querySelector(".wf-fallback-banner")) {
          failed.push({ state: "final", issues: ["P6 回退横幅未渲染（红线 9：须明示不静默）"] });
        }
      }
      // P12 §6.1 ③ / P13 §2.2：两白名单计数随 out 增列返回（向后兼容增列），随后随
      // __zs 清理
      const out = { done: true, state: "done", states: window.__zs.states, failed, phantomWhitelisted: window.__zs.phantomWhitelisted || 0, hclipWhitelisted: window.__zs.hclipWhitelisted || 0 };
      window.__zs = undefined;
      return out;
    }
    (kind === "radio" ? window.__zs.radios : kind === "next" ? window.__zs.nexts : window.__zs.tabs).add(target);
    target.click();
    await waitSettled();
    const issues = assertNow();
    window.__zs.states += 1;
    if (issues.length) window.__zs.failed.push({ state: `${kind}:${window.__zs.states}`, issues });
    return { done: false, state: `${kind}:${window.__zs.states}`, issues, states: window.__zs.states };
  }.toString();
}

/**
 * driver 注入执行入口。driver 接口：
 *   setViewport(width, height) — 视口设定（等宽高语义与 CSS 视口一致）；
 *   gotoTask(task) — 携 ?task= 深链导航并等待 domcontentloaded + wasm 就绪；
 *   setTheme(theme) — 写 localStorage["wf-theme"]（defaults.ts THEME_STORAGE_KEY）；
 *   setLang(lang) — 写 localStorage["wf-lang"]（src/i18n/index.ts:15 STORAGE_KEY，
 *     与 setTheme 同构；下次 gotoTask 重载生效）；
 *   evaluate(expr) — 页面上下文执行表达式并返回其值。
 * 返回汇总 JSON（逐 viewport × lang × theme × task 逐组读数登记；在册 300 组 +
 * 低于下限档单独登记组）。语言注入逐组回读 document.documentElement.lang，失效组
 * 作废重跑一次，再失效按 langInjectFailed 单独登记（不计零滚动判定）。
 */
export async function runSweep(driver, matrix = {}) {
  const all = [];
  const belowFloorResults = [];
  const belowFloor = new Set(BELOW_FLOOR_VIEWPORTS.map((v) => `${v.width}x${v.height}`));
  // P12 §6.2：可选矩阵参数（逐维缺省 = 在册常量全矩阵；①–⑤判定、低于下限档收窄
  // 口径与组记录结构零变化）。--quick 档传 viewports 两视口子集 → 汇总 belowFloor
  // .groups = 0（子集不含 320×568），照常输出不参与判定。
  const viewports = [...(matrix.viewports ?? VIEWPORTS), ...BELOW_FLOOR_VIEWPORTS];
  const langs = matrix.langs ?? LANGS;
  const themes = matrix.themes ?? THEMES;
  const tasks = matrix.tasks ?? TASKS;
  for (const vp of viewports) {
    for (const lang of langs) {
      for (const theme of themes) {
        await driver.setViewport(vp.width, vp.height);
        await driver.setTheme(theme);
        await driver.setLang(lang);
        for (const task of tasks) {
          await driver.gotoTask(task);
          // 语言注入回读确认（R-4 教训：失效组作废重跑；重载一次后仍失效即登记）
          let gotLang = await driver.evaluate("document.documentElement.lang");
          let langInjectFailed = false;
          if (gotLang !== lang) {
            await driver.gotoTask(task);
            gotLang = await driver.evaluate("document.documentElement.lang");
            langInjectFailed = gotLang !== lang;
          }
          const isBelow = belowFloor.has(`${vp.width}x${vp.height}`);
          // 低于下限档口径经 window.__zsBelow 注入页面（pageStepFn 字符串化后闭包不随行）
          await driver.evaluate(`window.__zsBelow = ${isBelow ? "true" : "false"}`);
          const step = await driver.evaluate(`(${pageStepFn()})`);
          const failed = [];
          let states = 0;
          let phantomWhitelisted = 0;
          let hclipWhitelisted = 0;
          for (let i = 0; i < 60; i += 1) {
            const r = await driver.evaluateStep(step);
            states = r.states;
            if (r.issues?.length) failed.push(...r.issues.map((s) => ({ state: r.state, issue: s })));
            if (r.done) {
              if (r.failed?.length) failed.push(...r.failed.map((f) => ({ state: f.state, issue: f.issues.join("；") })));
              // P12 §6.1 ③ / P13 §2.2：done 帧 out 两白名单计数逐组入 record（缺省 0 向后兼容）
              phantomWhitelisted = r.phantomWhitelisted || 0;
              hclipWhitelisted = r.hclipWhitelisted || 0;
              break;
            }
          }
          const record = { task, viewport: vp, lang, theme, states, langInjectFailed, phantomWhitelisted, hclipWhitelisted, failed, ok: !langInjectFailed && failed.length === 0 };
          if (isBelow) belowFloorResults.push(record);
          else all.push(record);
        }
      }
    }
  }
  const failed = all.filter((r) => !r.ok);
  return {
    viewports: matrix.viewports ?? VIEWPORTS,
    langs,
    tasks,
    themes,
    groups: all.length,
    passed: failed.length === 0,
    // P12 §6.2 / P13 §2.2：两白名单计数经 record 逐组聚合汇总（window.__zs → done 帧
    // out → record）；仅在册组聚合，belowFloor 桶逐组 record 携带、汇总不聚合（同口径）
    phantomWhitelisted: all.reduce((acc, r) => acc + (r.phantomWhitelisted || 0), 0),
    hclipWhitelisted: all.reduce((acc, r) => acc + (r.hclipWhitelisted || 0), 0),
    results: all,
    belowFloor: {
      viewports: BELOW_FLOOR_VIEWPORTS,
      groups: belowFloorResults.length,
      results: belowFloorResults,
      passed: belowFloorResults.every((r) => !r.langInjectFailed && r.failed.length === 0),
    },
  };
}

/* ---- 裸 node 直跑：仅打印用法（不虚报任何结果） ---- */
const isMain = process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;
if (isMain) {
  console.log(
    "[zero-scroll-check] 本模块为零滚动 A1 断言承载（在册 10 视口×3 语言×2 主题×5 任务页 = 300 组 + 320×568 低于下限档单独登记；P12 §6.1 幻影盒 / P13 §2.2 横向裁切两白名单计数随组聚合）。" +
      "正式 runner = scripts/check-zero-scroll.mjs（--quick 60 组 / --full 330 组，缺驱动 SKIPPED 退出 0）；" +
      "亦可由 GUI 自动化通道 import { runSweep } 后传入 { setViewport, gotoTask, setTheme, setLang, evaluate, evaluateStep }。" +
      "裸 node 直跑不产生任何断言结果。",
  );
}
