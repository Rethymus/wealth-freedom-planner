# P13 调研档案：zero-scroll-check 横向静默裁切测量盲区盘点

- 性质：纯调研（只读不改；本档案不携带任何施工）。
- 日期：2026-11-30。
- 聚焦：横向静默裁切在 `scripts/zero-scroll-check.mjs` 断言面上的历史漏检归因、两条已实证案例复现协议、新判定的误杀源清单与判定设计建议。
- 证据边界（如实登记）：本会话**未复跑** `check-zero-scroll.mjs --quick/--full`；在案门禁读数均引自 `docs/p12-spec.md:287`（2026-11-29 修复会话终版构建）。两条案例的几何实测读数引自双验收 findings 在册原文（`docs/p12-spec.md:272/:275/:278`），本会话未重建修复前 dist 复现。本会话实跑过的命令清单见 §5。

---

## §1 current：现行断言面逐条盘点

### 1.1 现行面（HEAD = ca22db2 版，F-12 已在册）

判定承载 = `scripts/zero-scroll-check.mjs` 的 `pageStepFn()` → `assertNow()`（字符串化注入页面逐态执行）；驱动封装 = `scripts/check-zero-scroll.mjs`（`--quick` 60 组 = 2 视口×3 语×2 主题×5 任务，`:39-41` 与 `:183-186`；`--full` 300 组 + 320×568 低于下限档 30 组独立登记；SKIPPED 语义 `:91-114`——缺驱动 exit 0 不虚报；exit 判定仅取在册组 `:228`）。判定① 横向数学已核：`node -e "import('./scripts/zero-scroll-check.mjs')..."` 输出 `VIEWPORTS=10 / LANGS=3 / TASKS=5 / quick=60 / full=300`。

| 判定 | 行号 | 拦什么 | 拦不住什么 |
| --- | --- | --- | --- |
| ① 纵向 | `zero-scroll-check.mjs:113-121` | 页根 `.atlas-page:not([hidden])` `scrollHeight > clientHeight`（belowFloor 档收窄为须伴随 `.wf-fallback-scroll`，`:114-117`） | — |
| ① 横向（F-12 增补） | `zero-scroll-check.mjs:122-130` | 页根 `scrollWidth > clientWidth`——页根自身 `overflow:hidden` 下的横向静默裁切（belowFloor 收窄同构 `:123-126`） | 页根**之外**的横向溢出（枚举基不含）：body 直挂 portal、`.atlas-page` 兄弟层；以及「transform/负 margin 致矩形出视口但 scrollWidth 不涨」的形态 |
| ② 纵向 | `zero-scroll-check.mjs:134-157` | 后代枚举（`page.querySelectorAll("*")` `:134`）中 `scrollHeight > clientHeight` 且 `overflowY ∈ {auto, scroll}`；不可见 radio/checkbox 幻影盒走 P12 §6.1 三步判定序（`:138-154`，白名单 `PHANTOM_WHITELIST` `:102`） | `overflowY ∈ {visible, hidden}` 的后代静默纵向裁切（hidden 载体归 ②′ 承载，visible 无裁切） |
| ② 横向 auto/scroll | `zero-scroll-check.mjs:158-159` | `scrollWidth > clientWidth + 2` 且 `overflowX ∈ {auto, scroll}`（P10fix 第 2 轮 F-05 同族入册） | 同上：`overflowX ∈ {visible, hidden}` 均不入此分支 |
| ② 横向 hidden（F-12 增补） | `zero-scroll-check.mjs:160-177` | `scrollWidth > clientWidth + 2` 且 `overflowX === "hidden"` 时改测**结构内容裁切**——存在直接子级矩形超出自身客户区右缘 +2px（`:169-172` `cr.right > er.right + 2`）才挂 `:174`；豁免文字省略载体（computed `textOverflow === "ellipsis"` `:167`，carrier>span 两层同判） | 仅查**直接子级**一层（`:169` `[...el.children]`）——更深的嵌套裁切链未实证出现过；裁切发生在「非 hidden 载体的 visible 容器内、最终由更外层 hidden 裁掉」时归 ①/②′ 承载 |
| ②′ 槽裁切 | `zero-scroll-check.mjs:179-188` | 三载体 `.wf-slot / .wf-reverse-card / .wf-risk-leaf`（overflow:hidden 载体）纵向 `scrollHeight > clientHeight`（`:182-184`）；横向 `scrollWidth > clientWidth + 2`（F-12 增补 `:185-187`） | 槽内被中间层 hidden 容器（如 `.arco-descriptions-body`）提前裁断的内容——中间层裁断后载体自身 scrollWidth 不涨，须由 ② hidden 分支在中间层拦截（F7 行原文即此分工，`docs/p12-spec.md:278`） |
| ③ 主区禁内滚 | `zero-scroll-check.mjs:189-196` | `#wf-main` computed `overflowY ∉ {visible, hidden}` | 横向轴无独立判定（纵向兜底语义） |
| ④ pro 面板根在视口内 | `zero-scroll-check.mjs:197-210` | 每个活动 pro 面板根 rect 与视口相交且 `left ≥ 0`（E5 回归闸） | 仅 pro 页签面板根；非 pro 的负 left/离屏形态无判定 |
| ⑤ 提示不遮挡 | `zero-scroll-check.mjs:211-230` | 活动 Message 容器、回退横幅与 `.atlas-switch` rect 不相交 | 不测 portal 容器自身越出视口（瞬态通知的几何出界不在册，属有意豁免域） |

遍历协议（`zero-scroll-check.mjs:29-36`）：动作集 = SegBar 单选钮 + SlotPager 前进钮 + pro 标签头，每步落定 240ms 后断言。**动作集中无「运行」钮**——蒙特卡洛运行后状态不在 sweep 状态空间（F7-e 行在册原文「sweep 不可达的运行后状态，探针补测坐实」，`docs/p12-spec.md:282`）。

### 1.2 双验收第 1 轮生效面（1729434 版，F-12 之前）

双验收第 1 轮 sweep 跑的是 `git show 1729434:scripts/zero-scroll-check.mjs` 的 assertNow（ca22db2 才随 F7/F-12 返工入库；两版 diff = +347/−25 行，含新文件 `check-zero-scroll.mjs` 234 行）：

- ① 纵向 only：`:85-91` 仅 `page.scrollHeight > page.clientHeight`——**无 scrollWidth 轴**。→ [16b] 页根 `scrollWidth +20px` 不可见。
- ② 横向仅 auto/scroll：`:103-104` `el.scrollWidth > el.clientWidth + 2 && (cs.overflowX === "auto" || cs.overflowX === "scroll")`——**overflowX = hidden 无分支**。→ [13] `.arco-descriptions-body`（overflow:hidden、scrollWidth 1394 > 槽 ~1080）不在判定面。
- ②′ 纵向 only：`:108-110` 仅 `scrollHeight > clientHeight`——无横向轴。
- 该版同样无运行钮动作（遍历协议同 `:29-36` 前身）——[13] 的运行后状态即便判定在册也非 sweep 可达。

### 1.3 为什么第 1 轮不拦：逐案例归因（在册原文）

**[13]（EN MC 读数表）**：`docs/p12-spec.md:272`（附 C F1，high）原文：「table.arco-descriptions-table w=1394、right=1538 > 1366……根因系组件库 label `width:1px + nowrap` 使表格 min-content 超容器、被 `.arco-descriptions-body` 的 overflow:hidden 静默裁切」。`docs/p12-spec.md:278`（附 C F7）归因原文：「check-zero-scroll 判定①/②′仅纵向、判定②横向仅拦 auto/scroll——hidden 静默裁切不在册（F1/F4 即从此漏过）」。四层几何（表 1394 → body 裁断 → 槽 1080 → 页根无溢出）中每一层的测量值都不落进旧面任一分支：页根纵向 ① 无横向轴；body 是 hidden 载体、旧 ② 不拦；槽因中间层裁断 scrollWidth 不涨、旧 ②′ 无横向轴。

**[16b]（EN 口径档 375 档）**：`docs/p12-spec.md:275`（附 C F4，medium）原文：「375 溢出（Radio.Group right=379 > vw=375、页根 scrollWidth +20）」，根因「`.wf-pf-readout .wf-segbar`……min-width:auto 拒缩至 min-content 363 > 行宽 343 即溢出来源」。溢出链全程 overflowX = **visible**（`.wf-segbar` 仅 `display:flex`，`src/styles/global.css:848-853`，无 overflow 声明）——旧 ② 横向分支要求 auto/scroll，visible 容器不触发；旧 ① 无横向轴，页根 +20px 不可见。

**同型先例（P10-F 附记，肉眼发现/sweep 未拦的延续模式）**：`docs/p10fix-spec.md:411`（F-01）「375×667 en pro 假设链条/数据与来源溢出 30–66px（high）」与 `docs/p10fix-spec.md:413`（F1）「1366×650 en rental 4/4 页 334>316 裁切 + 横幅常驻（medium）」均为验收轮 judge/复测员发现、由专项探针收口——「验收员肉眼发现而 sweep 未拦」并非 P12 首现，是测量面逐轮扩册的既有驱动模式（本轮 F-12 即该模式第 4 次扩册：F-05 auto/scroll → §6.1 幻影盒 → F-12 hidden 横向 → 下一候选见 §4）。

### 1.4 新面覆盖状态（现状结论）

- **[16b] 类（visible 容器链溢出、页根可测）**：F-12 ① 横向已入册（`zero-scroll-check.mjs:122-130`）——旧态页根 363 > 343 现按 P1 页面横向溢出挂。sweep 初始态可达（口径档为叶进入即渲染的固定区，`src/components/advanced/PortfolioPanel.tsx:201-212`）。**已闭合**。
- **[13] 类（hidden 载体结构裁切）**：F-12 ② hidden 分支已入册（`:160-177`）——F7 行在册复验原文：「F1 原状态（表 1394 > 槽 1080 的 descriptions-body 结构裁切）在新判定下可复现为违例——修复前 dist 探针已验证该状态 scrollWidth 差 314px 可检出」（`docs/p12-spec.md:278`）。**测量面已闭合，但状态可达性未闭合**：运行后态不在 sweep 动作集（§1.1），现面下该类缺陷仍只能由探针/验收发现——这是本次盘点的**残余盲区 1**（口径在册、状态不在册）。
- **portal 层横向**：①/② 枚举基均为 `.atlas-page` 子树（`:109/:134`），而 ⑤ 对 Message 容器用的是 `document.querySelector`（`:216`）——portal 容器在页根子树之外是代码自证的。body 直挂 portal 的横向溢出仅 ⑤ 的「与切换条相交」单点在册。**残余盲区 2**。
- **transform/负 margin 形态**：`translateX` 拽回（F7-b 页签先例，`docs/p12-spec.md:279`）与负 margin 越槽（F7-d 先例，`docs/p12-spec.md:281`）不涨 scrollWidth 或仅在载体层可见；pro 页签已有 ④ 单点闸，其余区域无元素级视口判定。**残余盲区 3**。

---

## §2 cases：已实证案例登记

> 编号说明：[13]/[16] 编号出自双验收验收会话 findings 清单（P13 任务书携带）；仓库在册对应行 = `docs/p12-spec.md` 附 C 的 F1（:272）与 F4（:275，其第二子项即 375 溢出，任务书标 [16b]）。几何读数为验收轮实测在案值，本会话未复现（§5 如实登记）。

### [13] EN MC 结果槽读数表 hidden 静默裁切（high，在册 = 附 C F1）

- 几何：`table.arco-descriptions-table` w=1394、right=1538 > vw=1366——视口右缘外 **172px**；裁断层 `.arco-descriptions-body`（overflow:hidden）内 scrollWidth 差 314px（1394 − 槽 1080）。受害内容：「Initial withdrawal rate 7.18%」「Final-year withdrawal ¥60,227.97」整列不可见（`docs/p12-spec.md:272`）。
- 缺陷形态：overflow:hidden 静默裁切（无滚动条、无省略号、无任何用户可见线索）；根因组件库 label `width:1px + nowrap` 撑爆表格 min-content。
- 复现协议：
  1. 视口 1366×768；语言 en（localStorage `wf-lang = "en"`，注入通道同 `check-zero-scroll.mjs:159-167`）；主题 light/dark 皆可（在册触发态为 en，zh 渲染零变化——`docs/p12-spec.md:272` ②）。
  2. 深链 `?task=risk` 进入 risk 页；K1 叶切换条（`SegBar name="wf-k1-leaf"`，`src/components/RiskPage.tsx:42-50`）点第一 chip「Monte Carlo / 模拟」（value="sim"，挂 `MonteCarloPanel`，`RiskPage.tsx:53`）。
  3. 点运行钮（`Button type="primary"`，label `mc.run`，`MonteCarloPanel.tsx:1288-1289`；种子默认 42——A5 在册协议 `docs/p12-spec.md:149`），等运行完成。
  4. SlotPager 翻至含读数表的槽页（运行后「读数表+图+注+分页器」同页——`docs/p12-spec.md:272` ③；运行后态，sweep 遍历不可达）。
  5. 断言读数：`document.querySelector('.arco-descriptions-body table')` → `getBoundingClientRect()` right≈1538、width≈1394；`.arco-descriptions-body` → `scrollWidth − clientWidth ≈ 314`、computed `overflowX = hidden`。
- 新面下的判定落点：② hidden 分支（`zero-scroll-check.mjs:160-177`）——body.scrollWidth 超限、非 ellipsis、直接子级表 rect.right > body rect.right + 2 → `P2横向静默裁切`。但**sweep 状态空间不含运行钮**（§1.1），本态只能探针可达。

### [16b] EN 口径档 Radio.Group 375 档出视口（medium，在册 = 附 C F4 第二子项）

- 几何：口径档 Radio.Group（`Radio.Group name="wf-pf-caliber"`，`PortfolioPanel.tsx:203-212`，位于 `.wf-pf-readout` 固定区行 `:201`）命中盒 right=379 > vw=375（越界 +4px）；页根 `scrollWidth +20px`（363 > 343，375 档页根 clientWidth=343，F7-c 行同档佐证 `docs/p12-spec.md:280`）。溢出链全程 overflowX=visible（`src/styles/global.css:848-853` 无 overflow 声明）。
- 缺陷形态：flex item `min-width:auto` 拒缩（min-content 363 > 行宽 343）→ 组合读数区撑出页根可滚动域（桌面上同根另有标签截断子项，属 [16] 其余子项，不在本条范围）。
- 复现协议：
  1. 视口 375×667；语言 en；任务 risk。
  2. K1 叶切换条点第三 chip「组合构建器 / Portfolio」（value="portfolio"，挂 `PortfolioPanel`，`RiskPage.tsx:55`）。
  3. **初始态即溢出**（叶进入即渲染固定区，无需任何交互）。
  4. 断言读数：`document.querySelector('[name="wf-pf-caliber"]')` 宿主 label 命中盒 `getBoundingClientRect().right ≈ 379`；`document.querySelector('.atlas-page').scrollWidth − clientWidth ≈ 20`。
  5. 修复后对照读数（在册 `docs/p12-spec.md:275`）：`barRight=359 ≤ 359、pageSW=343=cw`；窄档残余为 chip 单行省略（在册机制，aria 全文可达）。
- 新面下的判定落点：① 横向（`zero-scroll-check.mjs:122-130`）——页根 363 > 343 → `P1页面横向溢出`。sweep 初始态可达，**已闭合**。

---

## §3 falsePositives：新判定误杀源清单与逐类判定建议

新判定若扩到「元素级视口越界」（见 §4），以下五类是已知误杀源；逐类给出判定建议与依据。

| # | 误杀源 | 在册事实 | 判定建议 | 依据 |
| --- | --- | --- | --- | --- |
| 1 | **text-overflow:ellipsis 元素**（scrollWidth>clientWidth 是设计意图） | 在册「单行省略＋aria 全文」机制（F-02 块级省略 `p10fix-spec.md:412`、F-06 `:417`）；F-12 已在载体层豁免（`zero-scroll-check.mjs:167`，carrier>span 两层同判）；F7-b 复验「残余仅为文字省略载体、F-12 豁免不挂」（`docs/p12-spec.md:279`） | 载体层豁免保持现行口径不动；元素级视口判定**必须沿祖先链豁免**——省略载体内的文字 span 的 rect 会真实越出视口右缘（容器贴边时），不加祖先豁免即误杀。实现：`el.closest` 逐级查 computed `textOverflow === "ellipsis"` 的祖先载体则跳过 | F-12 豁免实测 330 组零误杀（`docs/p12-spec.md:287`） |
| 2 | **幻影盒**（隐藏 radio/checkbox input 自身盒较组件命中盒 Δ3–6px） | `p10fix-spec.md:420`（F-09）在册登记「Radio/Switch 幻影滚动盒 Δ3–6（测量口径）→ 登记 P12 候选」；P12 §6.1 三步判定序 + `PHANTOM_WHITELIST` 已入册（`zero-scroll-check.mjs:83-102` 白名单注释先例、`:138-154` 判定序） | 元素级判定沿同一三步序：不可见 input（rect 0×0 或 offsetParent null）→ 白名单命中才改测组件命中盒；命中盒几何通过 → 计数不挂。零尺寸 input 的 rect.right 可能 = left 落在视口外/边缘，须先过可见性门 | 白名单保守默认「白名单外新增幻影源须先补条目 + 证据注释，防测量口径漂移静默放行」（`zero-scroll-check.mjs:88`） |
| 3 | **display:none / [hidden] 面板** | pro 组跨叶常驻 hidden 面板（`AdvancedPanel.tsx:166-167`「常驻 + hidden 保证跨组切换时面板 DOM 保留」）；risk 三叶同构（`RiskPage.tsx:54-57` hidden 挂载）；遍历协议既有可见性门（`zero-scroll-check.mjs:258/:270/:281` rect.width>0 + 非 `[hidden]` 祖先） | 可见性三重门：`rect.width > 0 && rect.height > 0 && offsetParent !== null`。hidden 子树 rect 归零、offsetParent 为 null，自然出局，无需白名单 | 现行 ②/②′ 遍历对 hidden 子树本就无害（scrollWidth/clientWidth 同为 0）；元素级判定引入后才需显式门 |
| 4 | **portal 瞬态**（toast/tooltip/popover） | portal 容器在 `.atlas-page` 子树之外（代码自证：⑤ 用 `document.querySelector` 取 `.arco-message-wrapper-*`，`zero-scroll-check.mjs:216`，而 ①/② 枚举基是 `page.querySelector*` `:109/:134`）；240ms 落定后 toast 仍驻 DOM（秒级时长），元素级判定若含 portal 会把入场/驻留帧误杀 | 元素级判定**枚举基保持 `.atlas-page` 子树**——portal 按构造排除（零误杀、零白名单负担）；portal 越视口属有意豁免域，在判定注释中登记为覆盖边界。doc 级判定天然免疫：position:fixed 不撑 `document.scrollWidth` | ⑤ 对 portal 只拦「与切换条相交」单点（`:215-222`）——既有的有意窄口径 |
| 5 | **负 left / 离屏装饰** | E5 负 left 面板根已有 ④ 单点闸（`zero-scroll-check.mjs:197-210`，仅 pro 页签根）；F7-d 负 margin 越槽已在册修复（`docs/p12-spec.md:281`） | 只拦「与视口相交且右缘越界」：`left < innerWidth && right > innerWidth + 2 && width > 0`。整体离屏（left ≥ innerWidth）不可见即无害，不拦；负 left 但 right ≤ innerWidth（左向越界）不在横向右缘册，不拦（纵向/左缘归 ①/②′/④ 既有面） | 判定面单轴化：右缘裁切是 [13]/[16b]/F1/F4/F7-b/e 全部在册横向案例的共同受害轴 |

---

## §4 design：判定设计建议（按误杀率从高到低排序）

> 前提：② hidden 容器级（`scrollWidth > clientWidth + 2` 且非 ellipsis 意图）**已在册**（F-12，`zero-scroll-check.mjs:160-177`），本节不改它；以下是相对现面的增量建议。所有新判定须保持 belowFloor 档收窄语义（`zero-scroll-check.mjs:111-130` 同构收窄——320×568 放行滚动档不因新判定回挂）。

**按误杀率降序（误杀风险最高者护栏最重）：**

1. **元素级视口越界（误杀率：高——须三重护栏后再入册）**
   判定式：对 `.atlas-page` 后代可见元素（可见性三重门，§3-3），
   `left < innerWidth && getBoundingClientRect().right > innerWidth + 2 && rect.width > 0` → 挂。
   护栏：①枚举基页根子树（portal 按构造排除，§3-4）；②ellipsis 祖先链豁免（§3-1）；③幻影盒三步序沿用（§3-2）；④离屏整体不拦（§3-5）。
   增量价值（对现面的差集）：transform/负 margin 形态（translateX 拽回不涨 scrollWidth——F7-b 页签是唯一已有单点闸的同类）；页根不涨但中间层可见容器被撑出的形态。**残余盲区 1（运行后态不可达）不因本判定闭合**——它是遍历协议问题，不是测量口径问题；若要闭合需在动作集增补运行钮 + 运行后重置协议（涉及 sweep 语义变更，超出本调研面，登记为下一轮候选而非本轮建议）。
2. **hidden 容器级（误杀率：低——已在册且 330 组零误杀实证）**
   现行 `zero-scroll-check.mjs:160-177` 维持。登记两个已知边界（均无在册案例，出现时先补证据再扩）：直接子级一层判定（`:169`）对更深裁切链不敏感——需嵌套案例实证后才扩递归；块级省略（F-02）在 flex 匿名项上的载体层级若出现三层结构，现行 `:167` 载体自判可能漏豁免——同样先实证再扩。
3. **doc 级横溢（误杀率：最低——可直接入册）**
   判定式：`document.documentElement.scrollWidth > window.innerWidth + 2` → 挂（与 ① 并列不替代）。
   增量价值：body 直挂非 fixed 元素撑宽文档、`.atlas-page` 兄弟层溢出——现面 ① 只测页根（`:122`）。fixed portal 不参与 document.scrollWidth，天然零误杀。belowFloor 档：320×568 回退态文档级若放行滚动，须与 ① 同构收窄（伴随 `.wf-fallback-scroll` 放行）。

**白名单登记格式建议（对照 `zero-scroll-check.mjs:97-102` 幻影盒白名单先例）**：

先例三要素 = 字面量内置（本函数字符串化注入、闭包常量不随行，`:97-98`）+ 逐条证据注释（`:98-100` 首条目证据含组件名、Δ 值与 spec 行号）+ 保守默认治理（「白名单外新增幻影源须先补条目 + 证据注释，防测量口径漂移静默放行」`:88`，条目须附证据注释 `:101`）。建议新判定沿用同形：

```js
// 判定⑥ 元素级视口越界白名单（本函数字符串化注入页面、闭包常量不随行——白名单以
// 字面量内置函数体）。条目格式（三段缺一不可）：
//   "selector" —— 豁免轴（right/left/双向）｜证据：spec 文件:行 + 实测几何 Δpx｜
//   豁免范围（只豁免何判定何轴；白名单只豁免列明轴，不豁免其余判定）。
const VIEWPORT_CLIP_WHITELIST = [
  // （首条目示例格式，非现行代码）".wf-xxx-deco" —— right 轴｜证据：research 文件:行
  //   ＋实测 right=vw+npx 为入场帧瞬态｜豁免范围：仅判定⑥右缘轴，①/②/②′不豁免。
];
```

配套建议（沿幻影盒计数管道先例 `:93/:148-149/:302/:369/:389`）：白名单命中计数随 `window.__zs` 逐态累计、done 帧随 out 返回、runSweep 逐组入 record、汇总聚合输出——命中可见即审计可查，与「静默放行」治理相抵。

---

## §5 本会话执行记录（已跑/未跑如实登记）

已执行（只读）：

1. `git log --oneline --follow -- scripts/zero-scroll-check.mjs` / `git show ca22db2:scripts/zero-scroll-check.mjs | grep -n "F-12|横向"`——确认 F-12 已随 ca22db2 入库（双验收返工轮 F7 产物，非本次会话产物）。
2. `git show 1729434:scripts/zero-scroll-check.mjs`——取双验收第 1 轮生效面原文与行号（§1.2 所引 `:85-91/:103-104/:108-110`）。
3. `git diff 1729434 ca22db2 --stat -- scripts/zero-scroll-check.mjs scripts/check-zero-scroll.mjs`——diff = 347 增/25 删，check-zero-scroll.mjs 为 ca22db2 新增 234 行。
4. `node -e "import('./scripts/zero-scroll-check.mjs')..."`——模块加载健全性：exports 七项齐全，矩阵数学 quick=60 / full=300 成立。
5. 读源定位：`src/components/RiskPage.tsx:42-57`（K1 三叶）、`src/components/advanced/MonteCarloPanel.tsx:1288-1289`（运行钮）、`src/components/advanced/PortfolioPanel.tsx:201-212`（口径档 Radio.Group）、`src/components/AdvancedPanel.tsx:166-167`（hidden 常驻面板）、`src/styles/global.css:848-865`（segbar 无 overflow 声明）。
6. 在册原文读取：`docs/p12-spec.md:266-290`（附 C 全表）、`docs/p10fix-spec.md:400-435`（附记节 F-01/F1/F-09 等）。

未执行（如实登记）：

- `node scripts/check-zero-scroll.mjs --quick/--full` 未复跑——本调研为只读盘点，不重复在案门禁读数（`docs/p12-spec.md:287`：--quick 60 组 0 失败耗时 263s、--full 330 组 0 失败耗时 973s，2026-11-29 终版构建）。
- [13]/[16b] 修复前几何未重建 dist 复现——几何读数引自在册原文（`docs/p12-spec.md:272/:275/:278`），未在本会话独立重测。

## §6 结论速览

1. 双验收第 1 轮两条横向案例漏检根因单一且已闭合大半：旧面（1729434 版）① 无横向轴、② 横向仅 auto/scroll、②′ 无横向轴；F-12（ca22db2 在册）已补 ① 横向 + ② hidden 结构裁切 + ②′ 横向，330 组零误杀在案。
2. 残余盲区按证据强度排序：**盲区 1** = 运行后态不在 sweep 动作集（[13] 类测量在册、状态不可达——遍历协议问题）；**盲区 2** = portal 层横向仅 ⑤ 单点窄口径；**盲区 3** = transform/负 margin 形态无通用元素级判定（pro 页签 ④ 单点除外）。
3. 增量建议按误杀率排序：doc 级横溢（最低误杀，可直接入册）＜ hidden 容器级（已在册维持）＜ 元素级视口越界（最高误杀，须可见性门 + ellipsis 祖先链豁免 + 幻影盒三步序 + 页根枚举基四重护栏后再入册）。
4. 白名单登记沿 `zero-scroll-check.mjs:97-102` 先例三要素：字面量内置、逐条证据注释（selector + 豁免轴 + spec 行号 + 实测 Δpx）、保守默认治理（先补条目再施工），并沿计数管道先例使命中可审计。
