/**
 * ============================================================================
 * 零滚动自检脚本（docs/p10-spec.md §9-A1 程序化断言的机读承载；P16 §6.1 升维：
 * 11 真实有效视口 + 判定⑧⑨⑩ + 低于下限档撤销——320×568 移入正式矩阵）
 * ============================================================================
 * 判定（A1 三重 + P10 槽裁切探测 + P10fix ④/⑤ + P13 ⑥/⑦ + P16 ⑧/⑨/⑩）：
 *   ① 页根（.atlas-page:not([hidden])）scrollHeight ≤ clientHeight 且
 *      scrollWidth ≤ clientWidth（P16 §2.3：320×568 与其它视口同口径，无收窄分支）；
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
 *      文档流中与 .atlas-switch rect 不相交（P16 §2.1 后横幅仅 H<508 清单外档可能
 *      出现，矩阵内命中即 finding）。
 *   ⑥ doc 级横溢（P13 §1.1）：document.documentElement.scrollWidth >
 *      window.innerWidth + 2 即挂——body 直挂元素与 .atlas-page 兄弟层撑宽文档不在
 *      ① 页根枚举基（fixed portal 不参与 document.scrollWidth，构造零误杀，覆盖边界
 *      随注释登记）；无 ellipsis 豁免——doc 级测文档几何，省略载体盒越出视口属真溢出，
 *      与 ① 页根口径一致（P16 §2-4 根锁 overflow:hidden 不影响 scrollWidth 上报）。
 *   ⑦ 元素级可见裁切（P13 §1.2）：骑乘 ② 全后代枚举同一体内新增分支（不二次枚举）；
 *      判定序按序短路——1 可见性三重门（rect.width>0 && rect.height>0 &&
 *      offsetParent!==null，display:none/[hidden] 子树按构造出局）→ 2 右缘挂起条件
 *      （rect.left < vw && rect.right > vw + 2；整体离屏 left ≥ vw 不拦、width=0 不拦）
 *      → 3 ellipsis 祖先链豁免（§1.4，构造性豁免零计数）→ 4 ② 计挂容器祖先豁免
 *      （祖先 overflowX ∈ {auto,scroll} 且 scrollWidth > clientWidth + 2 即跳过——防双计、
 *      防可达内容误判静默；hidden 祖先不豁免，C-4）→ 5 HCLIP_WHITELIST 命中（计数
 *      hclipWhitelisted，不判挂）→ 6 挂 P8。（P16 §2.3：belowFloor 回退档收窄分支撤销
 *      ——矩阵内不存在回退态。）
 *   ⑧ 文本矩形两两相交（P16 §6.1-6-2）：同页内可见叶级文本 rect（Range.getClientRects
 *      采样，归属元素 = rect 所在文本的直接文本宿主元素）两两测交；豁免——祖先-后代
 *      包含关系、≤1px 贴邻容差、aria-hidden 装饰、ellipsis 载体豁免链（⑦步 3 同款，
 *      沿文本归属元素祖先链上溯）、视觉隐藏载体豁免（inVisualHiddenCarrier：祖先链上
 *      computed clip-path 全裁 inset(50%) ∪ client 面积 ≤2px 且 overflow 含 hidden
 *      ——.wf-sr-only 在册 9 处渲染点的文本 rect 漂浮于布局流，无此豁免被排布随机
 *      误杀，§0.3 实测 170.4×18 vs 客户区 1×1）；命中即挂 P9。
 *   ⑨ 文本矩形溢出任一 overflow:hidden 祖先（P16 §6.1-6-3）：文本 rect 超出任一
 *      overflow/overflow-x/overflow-y ∈ hidden 祖先客户区 >2px 即挂；豁免链复用 ⑦
 *      步 3（ellipsis 祖先）与步 4（②已挂容器）+ ⑧同款视觉隐藏载体豁免；判定的对象
 *      从「视口右缘」扩到「任意 hidden 盒」，覆盖审计盲区 3（明细值被卡缘裁切类）；
 *      命中即挂 P10。
 *   ⑩ 气泡期穿透采样（P16 §6.1-6-4）：贪心遍历中触发一次瞬态气泡（freedom 预设
 *      chip → presets.appliedHint——迁移气泡删除后在册触发载体，C3 裁决保留）；气泡
 *      在位期内断言：① 气泡全链（wrapper、.arco-message 及其后代）computed
 *      pointer-events === "none"（§3-2 静态样式硬底生效后经继承全链 none）；② 穿透
 *      采样：气泡 rect 带内每个可见交互元素（§3-4 选择器集 button, input, select,
 *      a[href], [role=tab], [role=slider], [role=switch]）中心点 document.
 *      elementsFromPoint，顶层命中为气泡链节点即挂（= 气泡拦得住指针 = 覆盖交互
 *      成立）；几何相交计数 bubbleIntersections 为观测项照记不判挂（arco 仅 top/
 *      bottom 两挂点，任何视口气泡带内恒有交互元素，几何零相交不可达，§0.3-③）。
 *
 * 遍历协议（visitedTasks 门控下的前置遍历 + 叶/槽贪心遍历）：
 *   - 先经任务切换逐页首展挂载（App.tsx visitedTasks），再逐页遍历；
 *   - 每页内：贪心点击「可见且未点击过的 SegBar 单选钮」与「启用的 SlotPager 前进钮」
 *     与「pro 组内 Arco 标签头」；freedom 页遍历开始时先触发一次 ⑩ 气泡步；每次点击
 *     后等待落定（240ms）并断言；状态空间由贪心深度上限约束；
 *   - 语言注入逐组回读 document.documentElement.lang 确认生效，失效组作废重跑一次
 *     （p10-spec R-4 教训：语言注入失效会产出假阳性全过组）；
 *   - 任一判定失败即记录失败项（不中断遍历，末尾汇总 exit code）。
 *
 * 运行通道：本模块导出 VIEWPORTS / LANGS / THEMES / TASKS / runSweep(driver)，供 GUI
 * 自动化通道（红线 6：不引入测试框架/新依赖）注入 driver 执行；裸 node 直跑仅打印用法
 * （无浏览器驱动时不虚报结果）。
 * driver 接口：{ setViewport(w, h), gotoTask(task), setTheme(theme), setLang(lang),
 * evaluate(expr) } —— evaluate 在应用页面上下文执行表达式并返回其值。
 */

/** 在册十一视口（P16 §6.1-6-1 有意变更：11 项真实有效视口整表替换——物理分辨率 ÷
 *  DPI 缩放 − 浏览器 UI ≈85px − 任务栏 ≈48px 口径，p16-spec §1.3；1093×508 与
 *  320×568 为双栏/堆叠紧凑档验收下限；原 P10fix 十视口表与 BELOW_FLOOR_VIEWPORTS
 *  一并退役） */
export const VIEWPORTS = [
  { width: 1920, height: 947 },
  { width: 2048, height: 1046 },
  { width: 1536, height: 854 },
  { width: 1536, height: 758 },
  { width: 1600, height: 767 },
  { width: 1366, height: 635 },
  { width: 1280, height: 631 },
  { width: 1093, height: 508 },
  { width: 375, height: 667 },
  { width: 360, height: 640 },
  { width: 320, height: 568 },
];

/** 语言维（P10fix §10.1 扩维；与 src/i18n SUPPORTED_LANGS 同序） */
export const LANGS = ["zh-CN", "zh-Hant", "en"];

export const TASKS = ["freedom", "life", "risk", "principles", "pro"];

export const THEMES = ["light", "dark"];

/** 存档情景态在册视口（P18 补 H-07/M-16 门禁盲区：主矩阵只按 ?task= 深链打开页面、
 *  从不保存情景，对比表永远空态——存了情景之后才出现的对比表/行分页态此前零量测）。
 *  五档均在主矩阵 VIEWPORTS 在册子集内：320×568 紧档（槽下限降档 140 档）、360×640 /
 *  375×667 窄档（行分页 3 页档）、1093×508 / 1366×635 深矮档（H-07 线上实测受害档）。 */
export const SCENARIO_VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 1093, height: 508 },
  { width: 1366, height: 635 },
];

/** 存档情景态宿主（两宿主共用同一套几何判定）：risk 情景叶 = ?task=risk 深链落位 +
 *  K1 叶切换条点「多情景对比」叶（RiskPage.tsx SegBar value="scenario"）；pro 分析组 =
 *  ?task=pro&panel=scenario 深链（src/services/routeState.ts:83 深链口径，面板 key =
 *  AdvancedPanel GROUPS "scenario"）。 */
export const SCENARIO_HOSTS = [
  { task: "risk", panel: null },
  { task: "pro", panel: "scenario" },
];

/** 页内单步状态机（每步一个控制动作 + 断言；供 GUI 通道 ≤3s 预算的 evaluate 逐步驱动）。
 *  游标驻留 window.__zs（页面上下文跨 evaluate 持续）；返回 {done, state, issues, states,
 *  phantomWhitelisted?, hclipWhitelisted?, srOnlyCarrierExempt?, bubbleIntersections?}
 *  （P12 §6.1 / P13 §2.2 / P16 §6.1-6-5 增列——白名单/豁免/观测计数，返回契约向后
 *  兼容增列）。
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
 * 互不稀释）。豁免通道区分（审计口径）：可见性门出局 / ellipsis 与 ② 祖先豁免
 * （零计数）/ 视觉隐藏载体豁免（srOnlyCarrierExempt 计数）/ 白名单豁免（+1，§2.2
 * 管道可查）——静默豁免零容忍。治理沿幻影盒保守默认先例：空册合入，新增条目先补
 * 证据注释再施工。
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
    // P16 §3-4 判定⑩ 交互元素选择器集（气泡带内相交观测 + 穿透采样对象）
    const INTERACTIVE_SEL = "button, input, select, a[href], [role=tab], [role=slider], [role=switch]";
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const rectsIntersect = (a, b) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const cls = (el) =>
      typeof el.className === "string" ? String(el.className).slice(0, 40) : String((el.className && el.className.baseVal) || "").slice(0, 40);
    const tag = (el) => `<${el.tagName.toLowerCase()} class=${cls(el)}>`;
    // P13 §1.4 判定⑦ ellipsis 意图豁免：el 至页根（stop，防走全文档）逐级查 computed
    // text-overflow:ellipsis，任一命中即「单行省略＋aria 全文兜底」在册机制本体 →
    // 跳过（构造性豁免，不计数）。
    const inEllipsisCarrier = (el, stop) => {
      for (let n = el; n && n !== stop; n = n.parentElement) {
        if (getComputedStyle(n).textOverflow === "ellipsis") return true;
      }
      return false;
    };
    // P16 §6.1-6-2/6-3 视觉隐藏载体豁免（判定⑧⑨共用；F1 处置落地）：祖先链上任一
    // 祖先满足 computed clip-path 全裁（inset(50%) 全隐口径）或「client 面积 ≤2px 且
    // overflow 含 hidden」→ 该文本 rect 跳过。构造性豁免、命中计数 srOnlyCarrierExempt
    // （6-5 计数机制；.wf-sr-only 在册 9 处渲染点 + 顶栏收纳档写法承载）。
    const inVisualHiddenCarrier = (el, stop) => {
      for (let n = el; n && n !== stop; n = n.parentElement) {
        const ncs = getComputedStyle(n);
        const clip = String(ncs.clipPath || "");
        if (clip.includes("inset(50%)")) return true;
        const nr = n.getBoundingClientRect();
        if (
          nr.width <= 2 && nr.height <= 2 &&
          (ncs.overflow === "hidden" || ncs.overflowX === "hidden" || ncs.overflowY === "hidden")
        ) {
          return true;
        }
      }
      return false;
    };
    const assertNow = () => {
      const issues = [];
      const page = document.querySelector(".atlas-page:not([hidden])");
      if (!page) return ["NO_VISIBLE_PAGE"];
      // ①（P16 §2.3：矩阵全域同口径——320×568 无收窄分支；F-12：横向轴同口径入册
      //    ——页根 overflow:hidden 下横向溢出即静默裁切）
      if (page.scrollHeight > page.clientHeight) {
        issues.push(`P1页面溢出 ${page.scrollHeight}>${page.clientHeight}`);
      }
      if (page.scrollWidth > page.clientWidth) {
        issues.push(`P1页面横向溢出 ${page.scrollWidth}>${page.clientWidth}`);
      }
      // ⑥ doc 级横溢（P13 §1.1，与 ① 并列不替代）：document.documentElement 口径——
      //    body 直挂元素与 .atlas-page 兄弟层撑宽文档不在 ① 页根枚举基；fixed portal
      //    不参与 document.scrollWidth（构造零误杀，覆盖边界随注释登记）。无 ellipsis
      //    豁免——doc 级测文档几何，省略载体盒越出视口属真溢出，与 ① 页根口径一致。
      const docEl = document.documentElement;
      if (docEl.scrollWidth > window.innerWidth + 2) {
        issues.push(`P7文档横向溢出 ${docEl.scrollWidth}>${window.innerWidth}`);
      }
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
          // P18 存档情景段：两条在册的有意横滚容器显式白名单（P19 ⓪-2 登记——
          // 对比表 min-width 560 在 ≤675.9 恒横滚、右缘被切的列本身就是提示；
          // 情景清单 ≤479.9 单行横滚是 H-07 既有设计）——计数不判挂，主段 330 组
          // 不含这两态所以历史零命中，存档段起才可见。
          if (el.matches(".wf-scenario-table-wrap, .wf-scenario-list")) {
            window.__zs.hclipWhitelisted = (window.__zs.hclipWhitelisted || 0) + 1;
          } else {
            issues.push(`P2横向内滚 <${el.tagName.toLowerCase()} class=${(el.className || "").toString().slice(0, 40)}> ${el.scrollWidth}>${el.clientWidth}`);
          }
        } else if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX === "hidden") {
          // F-12（P12 双验收第 1 轮）：hidden 静默裁切入册。判定面 = 结构内容裁切——
          // 存在元素子级矩形超出自身客户区右缘 +2px 才挂（如 .arco-descriptions-body
          // 内超宽表格被静默裁掉数值列）。豁免 = 文字省略载体（computed
          // text-overflow:ellipsis，两层结构 carrier>span 同判）：单行省略＋全文可达
          // （title 属性 / aria 语义）为在册展示机制，其 scrollWidth 溢出即省略本体，
          // 不拦（防文字省略机制假阳性）。
          if (cs.textOverflow !== "ellipsis") {
            // P16 §2.2-1 连带：元素自身为视觉隐藏载体（clip-path inset(50%)）时其
            // scrollWidth 溢出即 sr-only 本体（读屏可达、刻意不占布局），非静默裁切——
            // 跳过（构造性豁免；compact 档 .wf-field-hint 转视觉隐藏先例）
            if (String(cs.clipPath || "").includes("inset(50%)")) {
              continue;
            }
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
        // ⑦ 元素级可见裁切（P13 §1.2；骑乘 ② 枚举同一体——不二次枚举）。判定序按序
        //    短路（顺序即性能闸——祖先链 walk 只对已满足挂起条件的稀缺候选执行）：
        //    1 可见性三重门（display:none/[hidden] 子树按构造出局）；2 右缘单轴挂起
        //    条件；3 ellipsis 祖先链豁免（构造性豁免零计数）；4 ② 计挂容器祖先豁免
        //    （hidden 祖先不豁免——hidden 裁切即静默本体）；5 白名单命中计数不判挂；
        //    6 其余挂 P8。不接幻影盒白名单（§1.5 分册语义原样保持）。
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
      // ②′ 槽裁切显式拦截（F-12：横向轴同口径入册——载体 scrollWidth 超限即静默裁切）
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
            // P16 §6.1-6-4/C3 裁决（有意变更）：气泡带内恒有交互元素（含切换条本体），
            // 几何零相交不可达——本命中降为观测计数 bubbleSwitchIntersect，不判挂；
            // 「气泡不得覆盖交互元素」的真判定 = 判定⑩穿透采样（带内交互元素中心点
            // 顶层命中不得为气泡链节点）+ §3-2 全链 pointer-events none 硬底。
            window.__zs.bubbleSwitchIntersect = (window.__zs.bubbleSwitchIntersect || 0) + 1;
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
      // —— 判定⑧⑨ 文本矩形采样与测交（P16 §6.1-6-2/6-3；骑乘本函数页内上下文，
      //     不二次枚举 DOM——文本 rect 经直接文本节点 Range 采集，豁免判定带
      //     per-element memo） ——
      const memoCarrier = new Map();
      const memoEllip = new Map();
      const carrierCached = (el) => {
        let v = memoCarrier.get(el);
        if (v === undefined) {
          v = inVisualHiddenCarrier(el, page);
          memoCarrier.set(el, v);
        }
        return v;
      };
      const ellipCached = (el) => {
        let v = memoEllip.get(el);
        if (v === undefined) {
          v = inEllipsisCarrier(el, page);
          memoEllip.set(el, v);
        }
        return v;
      };
      const textRects = [];
      for (const el of page.querySelectorAll("*")) {
        if (el.getAttribute && el.getAttribute("aria-hidden") === "true") continue;
        let carried = null;
        for (const node of el.childNodes) {
          if (node.nodeType !== 3) continue;
          const txt = node.textContent || "";
          if (!txt.trim()) continue;
          let rects;
          try {
            const range = document.createRange();
            range.selectNodeContents(node);
            rects = range.getClientRects();
          } catch {
            continue;
          }
          for (const r of rects) {
            if (r.width <= 1 || r.height <= 1) continue;
            if (r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) continue;
            if (carried === null) carried = carrierCached(el);
            if (carried) {
              window.__zs.srOnlyCarrierExempt = (window.__zs.srOnlyCarrierExempt || 0) + 1;
              continue;
            }
            textRects.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, owner: el });
          }
        }
      }
      // ⑧ 两两测交（祖先-后代豁免 / ≤1px 贴邻容差 / ellipsis 载体豁免）
      for (let i = 0; i < textRects.length; i += 1) {
        const a = textRects[i];
        for (let j = i + 1; j < textRects.length; j += 1) {
          const b = textRects[j];
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox <= 1 || oy <= 1) continue;
          if (a.owner.contains(b.owner) || b.owner.contains(a.owner)) continue;
          if (ellipCached(a.owner) || ellipCached(b.owner)) continue;
          issues.push(
            `P9文本相交 ${tag(a.owner)} × ${tag(b.owner)} 交叠 ${Math.round(ox)}x${Math.round(oy)} @(${Math.round(Math.max(a.left, b.left))},${Math.round(Math.max(a.top, b.top))})`,
          );
        }
      }
      // ⑨ 溢出 hidden 祖先（豁免链：ellipsis → ②已挂容器 → 视觉隐藏载体）
      for (const tr of textRects) {
        for (let n = tr.owner; n && n !== page; n = n.parentElement) {
          const ncs = getComputedStyle(n);
          const hiddenAxis =
            ncs.overflow === "hidden" || ncs.overflowX === "hidden" || ncs.overflowY === "hidden";
          if (!hiddenAxis) continue;
          const nr = n.getBoundingClientRect();
          const out =
            tr.right > nr.right + 2 || tr.bottom > nr.bottom + 2 ||
            tr.left < nr.left - 2 || tr.top < nr.top - 2;
          if (!out) continue;
          if (ellipCached(tr.owner)) break;
          let inScrollableAncestor = false;
          for (let m = n; m && m !== page; m = m.parentElement) {
            const mcs = getComputedStyle(m);
            if ((mcs.overflowX === "auto" || mcs.overflowX === "scroll") && m.scrollWidth > m.clientWidth + 2) {
              inScrollableAncestor = true;
              break;
            }
          }
          if (inScrollableAncestor) break;
          if (carrierCached(tr.owner)) {
            window.__zs.srOnlyCarrierExempt = (window.__zs.srOnlyCarrierExempt || 0) + 1;
            break;
          }
          issues.push(
            `P10文本裁切 ${tag(tr.owner)} 出 hidden 祖先 ${tag(n)} rect(${Math.round(tr.left)},${Math.round(tr.top)},${Math.round(tr.right)},${Math.round(tr.bottom)}) box(${Math.round(nr.left)},${Math.round(nr.top)},${Math.round(nr.right)},${Math.round(nr.bottom)})`,
          );
          break;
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
      window.__zs = { radios: new Set(), nexts: new Set(), tabs: new Set(), states: 1, failed: [], phantomWhitelisted: 0, hclipWhitelisted: 0, srOnlyCarrierExempt: 0, bubbleIntersections: 0, bubbleSwitchIntersect: 0, bubbleTried: false };
      const issues0 = assertNow();
      if (issues0.length) window.__zs.failed.push({ state: "initial", issues: issues0 });
    }

    const pageEl = document.querySelector(".atlas-page:not([hidden])");
    if (!pageEl) {
      const out = { done: true, state: "no-page", states: window.__zs.states, failed: window.__zs.failed, phantomWhitelisted: window.__zs.phantomWhitelisted || 0, hclipWhitelisted: window.__zs.hclipWhitelisted || 0, srOnlyCarrierExempt: window.__zs.srOnlyCarrierExempt || 0, bubbleIntersections: window.__zs.bubbleIntersections || 0, bubbleSwitchIntersect: window.__zs.bubbleSwitchIntersect || 0 };
      window.__zs = undefined;
      return out;
    }
    // —— 判定⑩ 气泡期穿透采样（P16 §6.1-6-4；贪心遍历首步触发一次）——
    // freedom 预设 chip → presets.appliedHint 气泡（迁移气泡删除后在册触发载体，C3）；
    // 在位期内：① 全链 computed pointer-events none；② 带内可见交互元素中心点
    // elementsFromPoint 顶层命中不得为气泡链节点（拦截即挂）；几何相交计数为观测项。
    const findVisibleChip = () =>
      [...pageEl.querySelectorAll(".wf-preset-btn")].find((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !b.closest("[hidden]");
      });
    if (!window.__zs.bubbleTried && pageEl.querySelector(".wf-preset-btn")) {
      let chip = findVisibleChip();
      const pagerTrail = [];
      if (!chip) {
        // 深矮档预设行收纳至输入末页：经输入页组分页器前进取载（有界 ≤5 步，取后
        // 原路退回——载体全档可达，P16 C3 裁决的结构性路径）
        for (let i = 0; i < 5 && !chip; i += 1) {
          const fwd = [...pageEl.querySelectorAll(".wf-slot-pager button")].find(
            (b) => b.textContent.trim() === "›" && !b.disabled && b.getBoundingClientRect().width > 0 && !b.closest("[hidden]"),
          );
          if (!fwd) break;
          fwd.click();
          pagerTrail.push(fwd);
          await sleep(160);
          chip = findVisibleChip();
        }
        for (let i = 0; i < pagerTrail.length; i += 1) {
          const back = [...pageEl.querySelectorAll(".wf-slot-pager button")].find(
            (x) => x.textContent.trim() === "‹" && !x.disabled && x.getBoundingClientRect().width > 0,
          );
          if (!back) break;
          back.click();
          await sleep(120);
        }
      }
      window.__zs.bubbleTried = true;
      if (chip) {
        chip.click();
        await sleep(150); // 气泡入场（组件库 base 档过渡）后在位期内采样（duration 3000ms 窗）
        const issues = [];
        const wrappers = [...document.querySelectorAll(".arco-message-wrapper")].filter((w) => {
          const r = w.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        if (wrappers.length === 0) {
          issues.push("P11 判定⑩触发载体缺席：气泡未渲染（presets.appliedHint 通道失效）");
        } else {
          const bubbleRect = wrappers.reduce(
            (acc, w) => {
              const r = w.getBoundingClientRect();
              return {
                left: Math.min(acc.left, r.left),
                top: Math.min(acc.top, r.top),
                right: Math.max(acc.right, r.right),
                bottom: Math.max(acc.bottom, r.bottom),
              };
            },
            { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
          );
          // ① 气泡全链 pointer-events none（§3-2 静态样式硬底；继承全链核查）
          for (const w of wrappers) {
            for (const node of [w, ...w.querySelectorAll("*")]) {
              const pe = getComputedStyle(node).pointerEvents;
              if (pe !== "none") {
                issues.push(`P11 气泡链可拦截指针 ${tag(node)} pe=${pe}`);
              }
            }
          }
          // ② 穿透采样（带内交互元素中心点顶层命中不得为气泡链节点）+ 几何相交观测计数
          let intersections = 0;
          for (const el of pageEl.querySelectorAll(INTERACTIVE_SEL)) {
            const r = el.getBoundingClientRect();
            if (!(r.width > 0 && r.height > 0)) continue;
            if (el.offsetParent === null) continue;
            if (!rectsIntersect(r, bubbleRect)) continue;
            intersections += 1;
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const top = document.elementsFromPoint(cx, cy)[0];
            if (top && wrappers.some((w) => w === top || w.contains(top))) {
              issues.push(`P11 气泡拦截交互元素 ${tag(el)} @(${Math.round(cx)},${Math.round(cy)}) 顶层命中气泡链`);
            }
          }
          window.__zs.bubbleIntersections = (window.__zs.bubbleIntersections || 0) + intersections;
        }
        if (issues.length) window.__zs.failed.push({ state: "bubble", issues });
        await sleep(120);
        const after = assertNow();
        window.__zs.states += 1;
        if (after.length) window.__zs.failed.push({ state: "bubble-settled", issues: after });
        return { done: false, state: "bubble", issues, states: window.__zs.states };
      }
    }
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
      // P12 §6.1 ③ / P13 §2.2 / P16 §6.1-6-5：计数随 out 增列返回（向后兼容增列），
      // 随后随 __zs 清理
      const out = { done: true, state: "done", states: window.__zs.states, failed, phantomWhitelisted: window.__zs.phantomWhitelisted || 0, hclipWhitelisted: window.__zs.hclipWhitelisted || 0, srOnlyCarrierExempt: window.__zs.srOnlyCarrierExempt || 0, bubbleIntersections: window.__zs.bubbleIntersections || 0, bubbleSwitchIntersect: window.__zs.bubbleSwitchIntersect || 0 };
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
 * 存档情景态就绪步（P18 H-07/M-16；供 runSweep 存档段在贪心遍历前调用）：
 *  ① risk 宿主（页面存在 .wf-risk-page）：K1 叶切换条点「多情景对比」叶
 *     （input[value="scenario"] 在该 scope 内唯一命中；value 选择器未命中时回退 K1
 *     条第 2 枚 radio，即 sim/scenario/portfolio 三叶的第 2 chip）。
 *  ② pro 宿主（?task=pro&panel=scenario 深链已直接落位情景页签，页面没有 K1 叶条）：
 *     不做任何点击——勘误（2026-12-09 主会话实测）：原实现 scope 回退到整页后把情景
 *     面板自己的视图切换条（Overlay/Compare）误当 K1 叶条，其 radio 不可见即提前
 *     返回 leaf-radio-invisible，30 个 pro 组全部没轮询就判挂。两宿主共用：
 *     有界轮询（5s = 40×125ms）等存档情景进对比表——列复算 = decode +
 *     五个确定性 wasm 调用 + 行量测分页回填（ScenarioPanel comparePage 量测态），
 *     wasm 懒加载首载计入。表格缺席 = 种子情景未进列（decode 失败 / 列表未载入 /
 *     版本漂移）→ 由调用方判挂（禁静默退化量空态）。
 * 本函数字符串化注入页面、闭包常量不随行——与 pageStepFn 同款约束。
 */
export function pageScenarioReadyFn() {
  return async function inPageScenarioReady() {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const page = document.querySelector(".atlas-page:not([hidden])");
    if (!page) return { ok: false, reason: "no-page" };
    const riskPage = page.querySelector(".wf-risk-page");
    if (riskPage) {
      let input = riskPage.querySelector('.wf-segbar input[type="radio"][value="scenario"]');
      if (!input) {
        const bar = riskPage.querySelector(".wf-segbar");
        input = (bar && bar.querySelectorAll('input[type="radio"]')[1]) || null;
      }
      if (!input) return { ok: false, reason: "leaf-radio-missing" };
      const label = input.closest("label") || input;
      const r = label.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0) || label.closest("[hidden]")) {
        return { ok: false, reason: "leaf-radio-invisible" };
      }
      if (!input.checked) input.click();
    }
    for (let i = 0; i < 40; i += 1) {
      await sleep(125);
      const tbl = page.querySelector(".wf-scenario-table table");
      if (tbl && tbl.getBoundingClientRect().height > 0) return { ok: true, reason: "table" };
    }
    return { ok: false, reason: "scenario-table-missing" };
  }.toString();
}

/**
 * 存档情景种子构建（P18；check-zero-scroll runner 与仓外探针共用）：经 esbuild 打包
 * src/services/share.ts、src/data/defaults.ts、src/data/portfolio.ts、src/services/
 * scenarios.ts 四纯数据/纯函数模块（零 DOM、零 wasm——check-lifecycle L11-D 同款机制），
 * 取产品真实 SHARE_LINK_VERSION / SCENARIO_STORAGE_KEY / 默认切片，经 encodeShareState
 * 实调（非手抄 JSON——版本或切片形状变更时种子自动跟随；不匹配的形状会在就绪步
 * 「scenario-table-missing」处响亮挂起，不会静默退化量空态）组装一条合法情景条目。
 * 五口径标志与组合四键按 store 缺省口径取值（useCalculatorStore:233-238 全 true；
 * PORTFOLIO_DEFAULT_WEIGHTS_PCT / PORTFOLIO_CORR default / drawdownTolerancePct 0）。
 * 返回 { storageKey, storageValue, hosts }：storageValue = scenarios.ts 契约条目数组
 * 的 JSON 串，由 runSweep 存档段逐组写入 localStorage["wf-scenarios"] 后重载生效。
 */
export async function buildScenarioSeed() {
  const { createRequire } = await import("node:module");
  const { join } = await import("node:path");
  const { rmSync } = await import("node:fs");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  const here = (p) => fileURLToPath(new URL(p, import.meta.url));
  const requireRepo = createRequire(join(here("../"), "package.json"));
  const { build } = requireRepo("esbuild");
  const root = here("../");
  const outDir = join(root, "scripts", `.tmp-zs-scenario-seed-${process.pid}`);
  await build({
    // 对象形态入口（键 = 输出文件名）：esbuild 数组形态会按入口公共祖先保留
    // services/ data/ 子目录，对象形态直接平铺为 <key>.js
    entryPoints: {
      share: join(root, "src", "services", "share.ts"),
      defaults: join(root, "src", "data", "defaults.ts"),
      portfolio: join(root, "src", "data", "portfolio.ts"),
      scenarios: join(root, "src", "services", "scenarios.ts"),
    },
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node18",
    legalComments: "none",
    logLevel: "silent",
    outdir: outDir,
  });
  try {
    const [share, defaults, portfolio, scenarios] = await Promise.all([
      import(pathToFileURL(join(outDir, "share.js")).href),
      import(pathToFileURL(join(outDir, "defaults.js")).href),
      import(pathToFileURL(join(outDir, "portfolio.js")).href),
      import(pathToFileURL(join(outDir, "scenarios.js")).href),
    ]);
    const payload = share.encodeShareState({
      baseline: defaults.BASELINE_DEFAULTS,
      reverse: defaults.REVERSE_ESTIMATE_DEFAULTS,
      loan: defaults.LOAN_DEFAULTS,
      rental: defaults.RENTAL_DEFAULTS,
      monteCarlo: defaults.MONTE_CARLO_DEFAULTS,
      monteCarloReturnMode: "normal",
      monteCarloSeriesId: "csi300",
      tax: defaults.TAX_ESTIMATE_DEFAULTS,
      accumulation: defaults.ACCUMULATION_DEFAULTS,
      progressCurrentAssets: defaults.PROGRESS_DEFAULTS.currentAssets,
      pension: defaults.PENSION_DEFAULTS,
      lifeEvents: [],
      mcMeansSynced: true,
      reverseSynced: true,
      mcSpendSynced: true,
      accExpenseSynced: true,
      accMeansSynced: true,
      portfolioEnabled: false,
      portfolioWeightsPct: [...portfolio.PORTFOLIO_DEFAULT_WEIGHTS_PCT],
      portfolioCorrPct: portfolio.PORTFOLIO_CORR.map((c) => c.default),
      drawdownTolerancePct: 0,
      // P22-B v10：personalPension 第 22 键随夹具同步（v8 组合四键同款先例——载荷契约
      // 新增必填键时本种子夹具机械跟随；缺键 → decodeShareState 整体 null →
      // 存档情景段 60 组全挂 scenario-table-missing，实测复现后按契约补键）
      personalPension: defaults.PERSONAL_PENSION_DEFAULTS,
    });
    const entry = { id: "zs-seed-p18", name: "Seed", payload, createdAt: 0 };
    return {
      storageKey: scenarios.SCENARIO_STORAGE_KEY,
      storageValue: JSON.stringify([entry]),
      hosts: SCENARIO_HOSTS,
    };
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

/** 存档段页内表达式（闭包常量不随行 → 键值以字面量内插进表达式原文） */
function scenarioSeedWriteExpr(seed) {
  return `(() => { try { window.localStorage.setItem(${JSON.stringify(seed.storageKey)}, ${JSON.stringify(seed.storageValue)}); return true; } catch (e) { return false; } })()`;
}

function scenarioSeedCountExpr(seed) {
  return `(() => { try { const raw = window.localStorage.getItem(${JSON.stringify(seed.storageKey)}); const arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr.length : -1; } catch (e) { return -1; } })()`;
}

/**
 * driver 注入执行入口。driver 接口：
 *   setViewport(width, height) — 视口设定（等宽高语义与 CSS 视口一致）；
 *   gotoTask(task, panel?) — 携 ?task=（panel 存在时追加 &panel=，pro 深链口径
 *     routeState.ts:83）深链导航并等待 domcontentloaded + wasm 就绪；
 *   setTheme(theme) — 写 localStorage["wf-theme"]（defaults.ts THEME_STORAGE_KEY）；
 *   setLang(lang) — 写 localStorage["wf-lang"]（src/i18n/index.ts:15 STORAGE_KEY，
 *     与 setTheme 同构；下次 gotoTask 重载生效）；
 *   evaluate(expr) — 页面上下文执行表达式并返回其值。
 * 返回汇总 JSON（逐 viewport × lang × theme × task 逐组读数登记；P16 §6.1-6-5
 * 在册 330 组全矩阵）。语言注入逐组回读 document.documentElement.lang，失效组
 * 作废重跑一次，再失效按 langInjectFailed 单独登记（不计零滚动判定）。
 *
 * 存档情景态段（P18 第三参 scenario = buildScenarioSeed() 产物；null/缺省 = 不跑本段，
 * 旧调用方契约零变化）：主段跑完后按 SCENARIO_VIEWPORTS × langs × themes × hosts 逐组
 * 量测「写入 1 条合法情景 → 重载 → 切到对比视图」的状态——预置式写入（首次 gotoTask
 * 落同源页 → evaluate 写 localStorage → 二次 gotoTask 重载生效，与 setLang/setTheme
 * 同机制），就绪步（pageScenarioReadyFn）切叶/等对比表后进入与主段完全相同的
 * pageStepFn 贪心状态机量测（同一 assertNow 判定 ①–⑩、同一白名单/豁免口径、同一
 * 60 步上限）。种子写入失效（seedMissing）与对比表缺席（就绪步 no）单独判挂——
 * 禁止静默退化量空态。汇总按 `scenario` 键单列（groups/results/四计数），主段
 * 330/90 组口径数字不混入。
 */
export async function runSweep(driver, matrix = {}, scenario = null) {
  const all = [];
  // P16 §6.1-6-1：BELOW_FLOOR_VIEWPORTS 与 belowFloor 收窄模式撤销——320×568 移入
  // 正式 VIEWPORTS 同口径断言，进 PASS 计数（§2.3）
  const viewports = matrix.viewports ?? VIEWPORTS;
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
          const step = await driver.evaluate(`(${pageStepFn()})`);
          const failed = [];
          let states = 0;
          let phantomWhitelisted = 0;
          let hclipWhitelisted = 0;
          let srOnlyCarrierExempt = 0;
          let bubbleIntersections = 0;
          let bubbleSwitchIntersect = 0;
          for (let i = 0; i < 60; i += 1) {
            const r = await driver.evaluateStep(step);
            states = r.states;
            if (r.issues?.length) failed.push(...r.issues.map((s) => ({ state: r.state, issue: s })));
            if (r.done) {
              if (r.failed?.length) failed.push(...r.failed.map((f) => ({ state: f.state, issue: f.issues.join("；") })));
              // done 帧计数逐组入 record（缺省 0 向后兼容）
              phantomWhitelisted = r.phantomWhitelisted || 0;
              hclipWhitelisted = r.hclipWhitelisted || 0;
              srOnlyCarrierExempt = r.srOnlyCarrierExempt || 0;
              bubbleIntersections = r.bubbleIntersections || 0;
              bubbleSwitchIntersect = r.bubbleSwitchIntersect || 0;
              break;
            }
          }
          const record = { task, viewport: vp, lang, theme, states, langInjectFailed, phantomWhitelisted, hclipWhitelisted, srOnlyCarrierExempt, bubbleIntersections, bubbleSwitchIntersect, failed, ok: !langInjectFailed && failed.length === 0 };
          all.push(record);
        }
      }
    }
  }
  const failed = all.filter((r) => !r.ok);
  // ---- 存档情景态段（P18 H-07/M-16 门禁盲区补量；第三参 scenario 非 null 才跑） ----
  const scen = [];
  // sHosts 提升到段外声明（段内覆盖 + 段外汇总共用——块内 const 会在 return 处越界）
  let sHosts = SCENARIO_HOSTS;
  if (scenario && typeof scenario.storageKey === "string" && typeof scenario.storageValue === "string") {
    sHosts = Array.isArray(scenario.hosts) && scenario.hosts.length > 0 ? scenario.hosts : SCENARIO_HOSTS;
    for (const vp of SCENARIO_VIEWPORTS) {
      for (const lang of langs) {
        for (const theme of themes) {
          for (const host of sHosts) {
            const panel = host.panel ?? undefined;
            await driver.setViewport(vp.width, vp.height);
            // 冷启动安全序：首次 gotoTask 落同源页（探针冷启动时 about:blank 上写不了
            // localStorage），再写语言 / 主题 / 种子，二次 gotoTask 一次生效（与主段
            // setLang/setTheme「写盘后重载生效」同机制）
            await driver.gotoTask(host.task, panel);
            await driver.setTheme(theme);
            await driver.setLang(lang);
            await driver.evaluate(scenarioSeedWriteExpr(scenario));
            await driver.gotoTask(host.task, panel);
            // 语言注入回读确认（主段同口径：失效组作废重跑一次，再失效单独登记）
            let gotLang = await driver.evaluate("document.documentElement.lang");
            let langInjectFailed = false;
            if (gotLang !== lang) {
              await driver.gotoTask(host.task, panel);
              gotLang = await driver.evaluate("document.documentElement.lang");
              langInjectFailed = gotLang !== lang;
            }
            // 种子核验（反静默退化）：条目数 < 1 = 写入失效，本组判挂——绝不量空态冒充存档态
            const seedCount = await driver.evaluate(scenarioSeedCountExpr(scenario));
            const seedMissing = !(seedCount >= 1);
            // 就绪步：risk 宿主点 K1「多情景对比」叶（pro 深链已落 scenario 页签），
            // 有界轮询等种子情景进对比表（decode + 五确定性 wasm 调用 + 行量测回填）
            const ready = await driver.evaluate(`(${pageScenarioReadyFn()})()`);
            const failedScen = [];
            if (seedMissing) {
              failedScen.push({ state: "seed", issue: `存档情景种子写入失效（localStorage 条目数 ${seedCount}）` });
            }
            if (!ready || ready.ok !== true) {
              failedScen.push({ state: "reveal", issue: `存档情景对比表未就绪（${ready && ready.reason ? ready.reason : "ready 步无返回"}）——种子情景 decode 失败或面板未载入` });
            }
            // 与主段完全相同的贪心状态机：同一 assertNow 判定 ①–⑩、同一幻影盒/
            // 横向裁切白名单与视觉隐藏豁免口径、同一 60 步上限
            const step = await driver.evaluate(`(${pageStepFn()})`);
            let states = 0;
            let phantomWhitelisted = 0;
            let hclipWhitelisted = 0;
            let srOnlyCarrierExempt = 0;
            let bubbleIntersections = 0;
            let bubbleSwitchIntersect = 0;
            for (let i = 0; i < 60; i += 1) {
              const r = await driver.evaluateStep(step);
              states = r.states;
              if (r.issues?.length) failedScen.push(...r.issues.map((s) => ({ state: r.state, issue: s })));
              if (r.done) {
                if (r.failed?.length) failedScen.push(...r.failed.map((f) => ({ state: f.state, issue: f.issues.join("；") })));
                phantomWhitelisted = r.phantomWhitelisted || 0;
                hclipWhitelisted = r.hclipWhitelisted || 0;
                srOnlyCarrierExempt = r.srOnlyCarrierExempt || 0;
                bubbleIntersections = r.bubbleIntersections || 0;
                bubbleSwitchIntersect = r.bubbleSwitchIntersect || 0;
                break;
              }
            }
            scen.push({
              pass: "scenario",
              task: host.task,
              panel: host.panel || "",
              viewport: vp,
              lang,
              theme,
              states,
              langInjectFailed,
              seedMissing,
              seededColumnOk: !!(ready && ready.ok === true),
              revealReason: ready && ready.reason ? ready.reason : "none",
              phantomWhitelisted,
              hclipWhitelisted,
              srOnlyCarrierExempt,
              bubbleIntersections,
              bubbleSwitchIntersect,
              failed: failedScen,
              ok: !langInjectFailed && failedScen.length === 0,
            });
          }
        }
      }
    }
  }
  const scenFailed = scen.filter((r) => !r.ok);
  return {
    viewports,
    langs,
    tasks,
    themes,
    groups: all.length,
    passed: failed.length === 0,
    // 计数经 record 逐组聚合汇总（window.__zs → done 帧 out → record → 汇总总计）
    phantomWhitelisted: all.reduce((acc, r) => acc + (r.phantomWhitelisted || 0), 0),
    hclipWhitelisted: all.reduce((acc, r) => acc + (r.hclipWhitelisted || 0), 0),
    srOnlyCarrierExempt: all.reduce((acc, r) => acc + (r.srOnlyCarrierExempt || 0), 0),
    bubbleIntersections: all.reduce((acc, r) => acc + (r.bubbleIntersections || 0), 0),
    bubbleSwitchIntersect: all.reduce((acc, r) => acc + (r.bubbleSwitchIntersect || 0), 0),
    results: all,
    // 存档情景态段汇总（P18）：单列不混报——主段 groups/results 与四计数只含主段
    scenario: {
      viewports: scen.length > 0 ? SCENARIO_VIEWPORTS : [],
      langs: scen.length > 0 ? langs : [],
      themes: scen.length > 0 ? themes : [],
      hosts: scen.length > 0 ? sHosts : [],
      groups: scen.length,
      passed: scenFailed.length === 0,
      phantomWhitelisted: scen.reduce((acc, r) => acc + (r.phantomWhitelisted || 0), 0),
      hclipWhitelisted: scen.reduce((acc, r) => acc + (r.hclipWhitelisted || 0), 0),
      srOnlyCarrierExempt: scen.reduce((acc, r) => acc + (r.srOnlyCarrierExempt || 0), 0),
      bubbleIntersections: scen.reduce((acc, r) => acc + (r.bubbleIntersections || 0), 0),
      bubbleSwitchIntersect: scen.reduce((acc, r) => acc + (r.bubbleSwitchIntersect || 0), 0),
      results: scen,
    },
  };
}

/* ---- 裸 node 直跑：仅打印用法（不虚报任何结果） ---- */
const isMain = process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;
if (isMain) {
  console.log(
    "[zero-scroll-check] 本模块为零滚动断言承载（P16 §6.1 在册 11 真实视口×3 语言×2 主题×5 任务页 = 330 组；判定 ①–⑩：幻影盒 / 横向裁切 / 视觉隐藏载体豁免 / 气泡穿透四计数随组聚合）。" +
      "正式 runner = scripts/check-zero-scroll.mjs（--quick 90 组 / --full 330 组，另有存档情景态段 60 组单列汇总，缺驱动 SKIPPED 退出 0）；" +
      "亦可由 GUI 自动化通道 import { runSweep, buildScenarioSeed } 后传入 { setViewport, gotoTask, setTheme, setLang, evaluate, evaluateStep }" +
      "（runSweep 第三参传 buildScenarioSeed() 产物即启用存档情景态段，缺省不跑）。" +
      "裸 node 直跑不产生任何断言结果。",
  );
}
