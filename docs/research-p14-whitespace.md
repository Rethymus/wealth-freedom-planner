# P14 留白观感设计轮 · 调研档案：四大留白案例几何实测

| 项 | 值 |
| --- | --- |
| 文档性质 | 纯调研档案（零施工，不改任何产品代码与脚本） |
| 登记源 | `docs/p10fix-spec.md:392`（ZS-07 留白观感 3 项，登记缓议）、`docs/p10fix-spec.md:419`（R5 F-08 大视口下半留白 35–50% 与空态构图松散，登记缓议——「ZS-07 同族，design-atlas-brief 设计轮候选」） |
| 基线 | HEAD `2dfafcb`（工作树 clean；`find src -newer dist/index.html -type f` 零命中——dist 即 HEAD 构建态） |
| 通道 | playwright-core（`F:/ZCodeData/tmp-sweepdrv` createRequire 引入）+ chromium（ms-playwright/chromium-1228），launch args `["--no-proxy-server"]`；静态服务 `node serve-dist.mjs dist 4199`（逐请求读盘、no-store）；访问 `http://127.0.0.1:4199/wealth-freedom-planner/?task=…`；`wf-lang=zh-CN`、`wf-theme=light` 经 addInitScript 写 localStorage 后加载 |
| 实测协议 | 两轮共 7 状态 × 2 帧 = 14 张视口截图（`gui-test-screenshots-p14-survey/`，不入库）；每状态等待挂载选择器可见 + 1500ms 落定（覆盖守卫 600ms 轮询与 320ms 双确认期）；逐状态断言 `wf-fallback-banner` 不在位（七态全 false——全部为零滚动登记态，非回退档） |
| 测量口径 | ① 元素矩形 = `getBoundingClientRect`（视口坐标，deviceScaleFactor 1）；② 空带算法 = 容器内可见后代（width/height>0、offsetParent 非 null、visibility/display 正常）矩形投影 y 轴合并区间，相邻间隙 >4px 记带，「下半空区」= 紧邻容器底缘的尾随（trailing）带；③ 壳层排除 = 第二轮在 content 集合中剔除高度 ≥ 容器高−8 的近满高背景/骨架盒（卡片、槽盒底板），防壳层矩形遮蔽内部空区；④ 三点分散 = 图标 SVG / 描述文案 / 运行钮三者中心点欧氏距离 |
| 机读产物 | `F:/ZCodeData/tmp-sweepdrv/p14-survey-results.json`（第一轮）、`p14-survey-all.json`（双轮合并，仓库外 scratch） |

---

## §1 四案例逐处实测

### 案例① freedom 叶下半空槽（zh-CN，1366×768 与 1536×864 各测）

**档位事实先行**：`WORKBENCH_MEDIA_QUERY = "(min-width: 1200px) and (min-height: 880px)"`（`src/components/hooks.ts:126`）——两个实测视口（H=768 / H=864）均低于 880 高度门槛，freedom 页在两视口同为**树形态**（`src/components/BasicCalculator.tsx:1344-1371`：F0 叶切换条 `wf-f0-leaf` 输出|输入两段 + 单叶；双栏 `.wf-freedom-split` 分支未触发）。1366×768 另命中矮档（`@media (max-height: 849.9px)`）；1536×864 为标准档。

**当前构图（输出叶默认态）**：任务切换条（页顶）→ 叶切换条（1366: y 97–131 h34；1536: 97–137 h40）→ 输出卡（1366: 139–752；1536: 145–848，flex 链撑满页框，`src/styles/global.css:726-776`）→ 卡内自上而下：hero 读数行（大数字 ¥1,635,200，1366: 152–202；1536: 162–229.2）→ 槽切换条「构成明细｜月开销敏感性」（1366: 254–286；1536: 281.2–313.2）→ 等高槽 `.wf-slot`（1366: 288–739 h451；1536: 321.2–831 h509.8；`.wf-slot { flex: 1 1 0; min-height: 200px; overflow: hidden }` `src/styles/global.css:966-973`）→ 槽内容 = 构成明细表 2 行 + 口径注一行（1366: 内容尾缘 407.8；1536: 441，尾元素 `div.wf-output-breakdown`）。

**空区几何（本轮核心实测）**：

| 视口 | 空区起（内容尾缘 y） | 空区止 | 空区高度 | 视口占比 | 槽盒占比 |
| --- | --- | --- | --- | --- | --- |
| 1366×768 | 407.8 | 槽盒底 739 | 331.2px | 43.1%（768） | 73.4%（451） |
| 1366×768（延至卡体底 751） | 407.8 | 751 | 343.2px | 44.7% | — |
| 1536×864 | 441.0 | 槽盒底 831 | 390.0px | 45.1%（864） | 76.5%（509.8） |
| 1536×864（延至卡体底 847） | 441.0 | 847 | 406.0px | 47.0% | — |

两视口实测 43.1–47.0%，**落在 F-08 注册的「大视口下半留白 35–50%」带内**，且随视口增高占比上升（槽弹性填充、内容定长）——即空区是结构性的：槽盒 flex 吃掉全部剩余高度，而槽内容（明细表 + 口径注）为定长栈。

**截图**：`c1-freedom-1366x768-zh.png`、`c1-freedom-1536x864-zh.png`（另 -p2 同帧双份）。
**附注**：截图下方浮有「默认视图已换为四任务导航，原九面板收入专业模式」Message 通知，为首次访问瞬态 toast（自动消散），非布局内容，不计入空区几何。

### 案例② risk 叶 MC 模拟空态构图（未运行态，zh-CN）

**当前构图**：K1 叶切换条（97–129）→ sim 叶 `.wf-risk-leaf`（1366: 131–752 h621）→ 结果槽盒（1366: 165–700 h535）内：S6 空态 `Empty` 盒（1366: 173–255.3 h82.3）＝「未上弦的刻度尺」`EmptyRulerArt` SVG 56×37.3（viewBox 0 0 96 64；**贴左缘** x 143–199）＋ 描述文案「还没有模拟结果——点击『运行模拟』，即可得到耗尽概率与期末财富分布。」（**水平居中** x 中心 683，y 224.3–245.3）→ 结果槽分页器（672–700）→ 运行钮行 `.wf-mc-actions`（708–740；主钮「运行模拟」88×32 贴左 x 143–231）。组件落点：`src/components/advanced/MonteCarloPanel.tsx:1272-1279`（Empty + EmptyRulerArt）、`:1287-1295`（actions）。

**三点坐标与分散间距（中心点）**：

| 点 | 1366×768 | 1536×864 |
| --- | --- | --- |
| 图标（SVG 中心） | (171.0, 201.7) | (256.0, 213.7) |
| 文案（描述中心） | (683.0, 234.8) | (768.0, 246.8) |
| 运行钮（钮中心） | (187.0, 724.0) | (272.0, 820.0) |
| 图标↔文案 | 513.1px | 513.1px |
| 图标↔运行钮 | 522.5px | 606.5px |
| 文案↔运行钮 | 696.7px | 758.0px |

**空档几何**：文案尾缘 → 分页器顶 = 1366: 245.3→672 = **426.7px（55.6% 视口）**；1536: 257.3→768 = **510.7px（59.1%）**。图标+文案整块仅占槽盒高 15.4%（82.3/535），槽内中段全空。

**构图三点分散症结（实测归纳）**：①图标贴左缘（Empty 图像 wrapper 全宽 1080 而 SVG 仅 56px 靠左——图标与文案无公共轴）；②文案水平居中；③运行钮独居左下——三点互距 513–758px，无一条对齐线。S6 空态人格化为签名元素（`docs/design-language.md:51`），重排不得回退其语义。

**截图**：`c2-risk-mc-empty-1366x768-zh.png`、`c2-risk-mc-empty-1536x864-zh.png`。

### 案例③ principles 内容列宽 + 纵向留白（zh-CN，1366×768）

**当前构图**：条目切换条（5 chip，114–146）+ 首条目「公式与口径」（148–277.6：公式推导小节标题 + 一行正文 + 1/2 分节页器）——居中列盒内。页面骨架：`.atlas-principles-body`（`src/App.tsx:689-694`）有实底卡样式（`src/styles/global.css:710-716`：background + border + padding 16px），列盒自身拉通整页高（97–752）。

**列宽实测**：

| 量 | 值 | 占比 |
| --- | --- | --- |
| 列盒宽（border-box） | 645.7px（clientW 644 = 内容 611.7 + 内距 32 + 边 2） | 视口 1366 的 **47.3%**；页宽 1080 的 59.8%；`#wf-main` 1112 的 58.1% |
| CSS 意图 | `@container principles (min-width: 768px) { max-width: 688px; margin-inline: auto }`（`src/styles/global.css:1172-1174`） | content-box：意图内容宽 688 |
| 实际内容宽 | **611.7px（computed width 611.656 < max-width 688）** | 未及意图值；列宽实由内容 max-content 决定 |

**关键发现（探针实证）**：对 `.atlas-principles-body` 计算 style 探针（第三轮 quick probe）返回 `maxWidth: 688px, width: 611.656px, boxSizing: content-box, zoom: 1`——内容宽被 flex 收缩链解析到 **611.7px，未触达 688 设计意图**，列宽实际由条目切换条 5 chip 的自然总宽（611.7）决定。ZS-07 注册的「内容列 ~45% 宽」观感对应实测 **47.3% 视口占比**（同一量级、略偏窄）。

**纵向留白实测**：内容尾缘 277.6 → 页底 752 = **474.4px 空置 = 61.8% 视口高**（空带全部位于列盒内部下半——列盒背景/边框拉通全页，下半为大面积空白卡面）。首条目可见内容（标题+正文+页器）仅占页高 19.8%（129.6/655）。

**截图**：`c3-principles-1366x768-zh.png`。

### 案例④ pro 反向面板下半空白（zh-CN）

**分页态（1366×768）**：H=768 命中矮档 → `isShort`（`src/components/hooks.ts:148`）→ `ReversePanel` 走槽内分页（`src/components/advanced/ReversePanel.tsx:305-329`：SlotBox height 200 + SlotPager total 4）。实测：活动面板 pane / 槽盒 222–735（h513——**请求高 200 被 `.wf-slot` flex:1 1 0 覆写拉伸**）；内容 = 页 0 三字段两列（行 1: 222–280 ×2；行 2: 290–348）+ 分页器（707–735）。空档：字段可见尾缘 348 → 分页器顶 707 = **359px**（排除壳层空带实测 358→707 = 349px，**45.4% 视口**）；含分页器延至 pane 底 348→735 = 387px（50.4%）。内容仅占槽盒 24.6%（126/513）——五分之四窗体空置。

**整叶态（1536×864）**：H=864 ≥ 850 脱短档 → 整叶 FieldRow（`ReversePanel.tsx:331+`）。实测：pane 234–831（h597）；内容 = 六字段 3 行×2 列（234–428）+ 演示算例条（446–474）+ 读数条（520–550）+ 口径注两行（558–595.7）。空档：口径注尾缘 595.7 → pane 底 831 = **235.3px = 27.2% 视口 / 39.4% pane**。

**两态对照结论**：整叶态下半空白 27–39%（中等），分页态 45–50%（严重，F-08 带内上沿）——分页态的空白根因与案例①同构：槽盒弹性填充 vs 分页切片定长内容。

**截图**：`c4-pro-reverse-1366x768-paged-zh.png`、`c4-pro-reverse-1536x864-fullleaf-zh.png`。

### 四案例横向对照

| 案例 | 空区类型 | 主空区高度 | 视口占比 | 构图症结一句话 |
| --- | --- | --- | --- | --- |
| ① freedom 输出叶 | 槽内尾随空带 | 331.2 / 390.0px | 43.1% / 45.1% | 槽 flex 填充 vs 定长明细内容，空白随视口长大型放大 |
| ② MC 空态 | 三点分散 + 槽中段空档 | 426.7 / 510.7px | 55.6% / 59.1% | 图标贴左、文案居中、钮左下，三点无公共轴（S6 载体在位） |
| ③ principles | 列内尾随空带 | 474.4px | 61.8% | 列宽由 chip 自然宽（611.7）决定未达 688 意图；首条目内容仅占页高 20% |
| ④ pro 反向分页态 | 槽内中段空档 | 349–387px | 45.4–50.4% | 分页切片 126px 内容填 513px 槽盒；整叶态同区仅 27.2%（较优） |

与注册口径对照：F-08「35–50%」在 ①④ 得证（43.1–50.4%）；②③ 超带（55.6–61.8%）——两案属「构图松散/内容单薄」而非纯留白带，重排时内容密度与几何对齐需一并进设计稿。

---

## §2 design-atlas-brief 在册候选盘点（留白/构图相关）

来源：`docs/design-atlas-brief.md` 全文（170 行）通读，以下为与四案例留白/构图直接相关的在册条目：

| # | 条目（brief 行号） | 与四案例的对接点 |
| --- | --- | --- |
| B1 | §2.2 排版与空间：间距刻度 4/8/12/16/24/32/48；主阅读宽 640–760px（工作台可更宽）；数字主标题/区域标题/正文字号档（:51-54） | ③ 列宽 688 意图正落 640–760 带内（实测内容 611.7 未达）；四案例空区重排的间距尺度唯一在册依据；① hero 行、② 空态文案适用字号档 |
| B2 | §2.1 色彩纪律「大面积背景低饱和」（:45-47）+ §2.3 三层表面 Surface 0 Canvas / 1 Instrument / 2 Optical Overlay（:56-62） | 空槽大面积空白的表面语义归属（Canvas 阅读面 vs Instrument 工作面）——①④ 空槽目前无表面区分，空白卡面与工具面同貌 |
| B3 | §四 响应式表：1024–1439 双栏工作台（freedom ≥1200 双栏同屏）、1440+ maxWidth 1112 + 限制文本阅读宽度（:88-94）；container queries 落位顺延登记（:96） | ①④ 大视口空区归宿：现 workbench 门槛 H≥880 使 1366×768 / 1536×864 均落树形态——「双栏工作台」承诺未覆盖本轮两实测视口档；空区重排须先裁决树形态与双栏档的关系 |
| B4 | §三 五交互巧思：时间透镜 / 公式解构 / 情景叠影 / 假设溯源 / 人生事件胶囊（:71-79；反采纳 :81-82） | 向空区注入内容的在册内容源：情景叠影已挂 pro 多情景对比、公式解构已挂自由刻度输入卡（WF-04 交付）；② MC 空态若增内容须与同叶既有交互共存，不新增认知层级 |
| B5 | 硬约束 S1–S26 零回退（:26-30）+ 冷感对冲→S6 空态人格化（`docs/design-language.md:51/:99`，宿主含 `MonteCarloPanel.tsx` 两态空态） | ② 空态构图重排的签名元素红线：EmptyRulerArt 56px 是 S6 载体，改构图不得换掉人格化图形本体 |
| B6 | §2.2「图表优先保证标签与数据清晰而非固定高度」（:54）+ 槽等高互换纪律（§四 :86） | ② 空态宿主为结果槽 4 页 SlotPager + SlotBox（P12 起分页）；改空态构图不得破坏槽等高互换与 4 页结果分页的等高前提 |

**盘点结论**：brief 无「留白」专名条目——留白议题在册承载为 B1（间距/阅读宽尺度）+ B2（表面语义）两组设计令牌提案，及 B3 的视口档承诺；B4/B5/B6 为改空区时的共存约束。ZS-07/F-08 的「登记 design-atlas-brief 候选」动作尚无对应行——本轮实测即补齐其候选证据基础，是否增补候选行归设计轮裁决。

---

## §3 约束面登记：改动四案例会碰的判定与档位树

### §3.1 zero-scroll-check 判定面（`scripts/zero-scroll-check.mjs`）

| 判定 | 位置 | 表达式要点 | 四案例改动如何碰它 |
| --- | --- | --- | --- |
| ① P1 页根溢出（纵/横） | :154-170 | 页根 `scrollHeight > clientHeight` / `scrollWidth > clientWidth`（belowFloor 时须伴 `wf-fallback-scroll`） | 四案例同处 flex 链槽化骨架（页根→树/列→卡→卡体→槽 `flex:1 1 0`）：**向空区填充任何内容都直接加高内容栈** → 页根纵向溢出即挂 P1页面溢出；③ 列宽 611.7→688 等横向改动越页宽挂 P1横向 |
| ② P2 后代内滚 / hidden 结构裁切 | :196-246（P2内滚 :214、P2横向内滚 :217-218、P2横向静默裁切 :233） | 后代 `overflowY/X ∈ {auto,scroll}` 且超客户区即挂；`overflowX=hidden` 且子级越右缘 +2px 挂 | 空态区若改造成可滚画布（插画区 overflow-auto）即 P2内滚；② 图标移位、③ 列宽、④ 读数条加宽都改横向几何——hidden 载体子级越右缘 +2px 挂 P2横向静默裁切 |
| ②′ P2槽/槽横向裁切 | :272-282 | `.wf-slot / .wf-reverse-card / .wf-risk-leaf` 枚举：纵向 `scrollHeight > clientHeight`（**无容差**）即挂；横向 `scrollWidth > clientWidth + 2` | 枚举基恰为四案例宿主：① 槽盒本体、② sim 叶载体、④ 分页态槽盒——改槽内容密度（填充）或槽高度档（如收紧 min-height 200）双向碰它 |
| ⑥ P7 doc 级横溢 | :172-184 | `document.documentElement.scrollWidth > innerWidth + 2` | ③④ 若加宽元素撑出 body 直挂层/页根兄弟层即挂；无 ellipsis 豁免 |
| ⑦ P8 元素级可见裁切 | 收窄 :188-190；判定 :250-267（P8 :267） | 可见元素 `rect.left < vw && rect.right > vw + 2`（右缘挂起）；豁免链 = ellipsis 祖先 → ② 计挂容器祖先 → `HCLIP_WHITELIST`（:134 **空册**） | ② 图标/文案居中化、③ 列宽拓至 688、④ 读数条加宽都把可见元素推向右缘敏感区；新构图若用省略兜底走 ellipsis 祖先豁免（零计数），否则须先补白名单三段证据再施工 |
| 运行时守卫（配套） | `src/App.tsx:121-204` | 同枚举基（:160-163：`.wf-slot, .wf-reverse-card, .wf-risk-leaf, .arco-tabs-content-item-active`）+ 页根（:167-169 横幅占流修正）；命中挂 `.wf-fallback-scroll` + 三语横幅；innerHeight<580 即检即回退（:125/:132）、≥580 双确认 320ms（:177） | 设计稿超预算时用户可见回退横幅直接出现在验收截图——空区填充量须按最紧档预算反推 |
| belowFloor 收窄 | :156-161 / :188-190 | 320×568 档①②⑥⑦按 `wf-fallback-scroll` 放行 | 四案例改动若把 320 档推入回退档，判定收窄但横幅常驻（登记预期形态）——预算底线 |

### §3.2 档位树（紧档/矮档）受影响分支（`src/styles/global.css` + 组件档）

| 档 | 载体 | 与四案例的关系 |
| --- | --- | --- |
| 矮档 `@media (max-height: 849.9px)` | :828-836（freedom hero 48→40px @container freedom ≥1024）、:1529-1546（pro 顶栏/分段条外距 8→2、算例条外距 12→6）、:2827-2860（深矮档压缩套件：分段/槽条外距 8→2、卡体 padding 16→12、anatomy/core 行外距） | **1366×768 在矮档内、1536×864 在标准档**——同一改动在两实测视口走不同档；① hero 区与槽距、④ 分页态 chrome 均在此档；改稿须双档各跑验收 |
| 紧档 `@media (max-width: 479.9px)` | :916、:1164、:1392、:1932、:2095 五块（≤480 压缩套件：图 240→200、明细行分页、块级省略、caption 12px 档） | 四案例重排若引入新的全局间距/字号档，320–479 预算须复验（375×667 en 为在册历史违例密集档：F-01/F-02 修复均落此档） |
| freedom 树/双栏形态开关 | `src/components/hooks.ts:126`（min-width 1200 ∧ **min-height 880**）；`BasicCalculator.tsx:1344/:1376` | 1536×864 距双栏门槛差 16px 高度——① 改稿若顺带调门槛，1200×880 边界档入矩阵；树形态 flex 链（`global.css:726-776`）是空槽 flex 填充的布局前提 |
| pro 分页/整叶开关 | `src/components/advanced/ReversePanel.tsx:305`（`isNarrow \|\| isShort`）+ `hooks.ts:148` | ④ 两实测态正是此分支两侧（768 命中 / 864 不命中）；分页态请求高 200 被 `.wf-slot` flex 覆写（实测 513）——改分页密度先碰 `global.css:966-973` |
| principles 行数档 | `src/components/advanced/InsightsPanel.tsx:166-168`（chainPerPage：紧档 2 / 矮档 3 / 标准 4） | ③ 纵向重排若改行数/分节页结构，三档全动（E2 链条分页为 375×667 en 违例修复产物，回改须复跑紧档矩阵） |
| MC 结果槽分页 | `MonteCarloPanel.tsx:1281-1283`（SlotPager total 4）+ SlotBox height 200 | ② 空态构图改动在槽内进行，4 页等高互换前提与槽等高替换纪律（brief §四）受约束 |
| pro 面板根回归闸 / 提示不遮挡 | zero-scroll-check ④（E5 闸）/⑤ 判定（头注 :21-27） | 改 pro 顶栏/分段条（矮档 :1529-1546）会碰 ④ 活动面板根可见性断言（1366×620 en 历史 sy=5/24 案例） |

### §3.3 改动回归门槛（在案门禁）

四案例任何施工后须复跑：`node scripts/check-zero-scroll.mjs --quick`（60 组）与 `--full`（300 主矩阵 + 30 低于下限档）零失败、`phantomWhitelisted` / `hclipWhitelisted` 双计数 0（P13 收口终态，git `2dfafcb` 提交门禁读数；`docs/p13-spec.md` §4 拦截处置路径：真缺陷改产品 / 误杀入白名单三段证据 / 禁止放宽阈值）。

---

## §4 产物清单

| 产物 | 路径 |
| --- | --- |
| 截图 14 张（7 状态 × 2 帧，同状态字节一致） | `gui-test-screenshots-p14-survey/c1-freedom-{1366x768,1536x864}-zh[-p2].png`、`c2-risk-mc-empty-{1366x768,1536x864}-zh[-p2].png`、`c3-principles-1366x768-zh[-p2].png`、`c4-pro-reverse-1366x768-paged-zh[-p2].png`、`c4-pro-reverse-1536x864-fullleaf-zh[-p2].png` |
| 机读几何（双轮合并） | `F:/ZCodeData/tmp-sweepdrv/p14-survey-all.json`（仓库外 scratch，不入库） |
| 测量脚本 | `F:/ZCodeData/tmp-sweepdrv/p14-survey.mjs`、`p14-survey2.mjs`（仓库外 scratch） |

**未覆盖项如实登记**：ZS-07 提及的 life 槽空态留白（risk 同族另一支）本轮未测（任务书四案例不含）；1366×1440 视口未测（任务书指定 1366×768 与 1536×864 两档）；EN 语言维与深色主题未测（任务书指定 zh-CN）；MC 运行后态不在本轮动作集（P13 §B-2 在册残余盲区 1 同口径）。

---

## §5 设计参照：三家官方指引可落地手法（空态构图 · 大视口空间分组 · 信息层级）

| 项 | 值 |
| --- | --- |
| 目的 | 为四案例收敛方案（§1）提供官方一手出处参照；纯调研零施工，不新增 brief 候选行（§2 结论：是否增补候选归设计轮裁决） |
| 三家 | HIG（官方人机界面指南，沿仓内纪律仅记篇目与章节名）；Carbon Design System（carbondesignsystem.com）；Atlassian Design System（atlassian.design） |
| 引用纪律 | 沿 `docs/research-ds-comparison.md:8`：厂商可写库名；含禁词子串的来源域名与术语以「文档章节名 / 自然描述」替代——HIG 域名字面含禁词，不落 URL，仅记篇目、章节名与数据接口路径模式 |
| 核验方式 | 本会话直接抓取（2026-11-30）：HIG 经其官方文档站数据 JSON 接口（路径模式 `/tutorials/data/design/human-interface-guidelines/<slug>.json`，域名按上述纪律不落字面）；Carbon 与 Atlassian 经页面正文抓取，章节标题逐字核对；Material / SLDS / Carbon 空态专页抓取失败或 404，登记「未核验」不引用（§5.4） |
| 引用精度 | 各手法为对应章节条款**要点直译**（沿 `docs/research-ds-comparison.md:24` 口径），非逐字引文；条款原文要点见各行「官方表述要点」列 |

### §5.1 patterns：各家可落地手法

**HIG《Layout》**（章节标题经数据接口逐字核对，在列：`Visual hierarchy` / `Adaptability` / `Size classes` / `Guides and safe areas` / 平台章 `macOS` / `Grids` 等）

| # | 手法（篇目·章节） | 官方表述要点（直译） | 可落地表述 |
| --- | --- | --- | --- |
| H1 | 《Layout》·Visual hierarchy「按相对重要性排序内容」 | 读序为自上而下、自前缘向后缘；重要内容应置于顶部与前缘 | 各视图元素排布以「重要性 → 读序位」对齐，不从视觉均衡出发挪位 |
| H2 | 《Layout》·Visual hierarchy「对齐元素使其更易扫读，用缩进表达层级」 | 人默认「对齐的元素彼此相关」「缩进的元素从属于其前项」 | 空态三点（图形/文案/钮）必须共轴；子级内容靠缩进而非居中表达从属——案例②直接对症 |
| H3 | 《Layout》·Visual hierarchy「用分组清晰表达相关信息或功能」 | 分组通道并列：负空间（negative space）、容器形状、分隔线 | 大视口空带首先登记为**负空间分组语义**，其次才考虑容器/分隔线（防过度加框） |
| H4 | 《Layout》·Visual hierarchy「渐进披露让布局更干净更易交互」 | 初显内容与选项过多使找信息变慢、选项难理解 | 空区不靠「多显一点」填平；分页/折叠切片本身就是披露纪律——案例④分页态的正名依据 |
| H5 | 《Layout》·Guides and safe areas「系统预置 layout guide 用于施加标准外距，并为最佳可读性限制文本宽度」 | 预置导轨 = 标准外距 + 文本宽度受限两条都点名 | 内容列显式 max-width 有官方正名——案例③ 688 意图的出处背书 |

备查（不单独作施工依据）：《Layout》·平台章 `macOS`「避免把控件或关键信息放窗口底部——人常把窗口底缘移出屏幕下缘」。网页工具以浏览器视口为界，与 OS 窗口语义近似不同域；仅作案例②「主钮独居左下」的反证参考。

**Carbon《2x Grid》**（页面标题 "2x Grid"；章节标题逐字核对，在列：Overview / Mini unit / 2x Grid fundamentals / Columns and Rows / Fluid grid / Fixed grid / Hybrid grid / Decision tree / Margins / Padding / Gutters / Breakpoints / Grid behaviors / Fixed boxes / Screen regions / Sizing scale / Vertical rhythm 等）

| # | 手法（章节） | 官方表述要点（直译） | 可落地表述 |
| --- | --- | --- | --- |
| C1 | ·Fluid grid / Fixed grid / Hybrid grid ·Decision tree | 流式网格按二分吃满空间（编辑类/仪表盘适用）；固定网格以基准尺寸倍数拼盒（工具型内容适用）；混合网格二者并存 | 槽盒（弹性外框）与槽内容（定长栈）分属两类网格语义；收敛方向是**固定盒**——内容盒按基准尺寸定格、弹性外框允许留白，而非让内容随槽拉伸（案例①④同构根因的对冲） |
| C2 | ·Padding / ·Gutters / ·Margins | padding 在所有标准断点恒为 mini unit 固定倍数（16px）；盒间总 gutter 32px；margin 断点内固定（small 0 / medium–X-Large 16 / Max 24） | 间距节奏 = 恒量 padding + 断点递增 margin；**不要**把空区折算成更大的卡内 padding（防把结构性留白误读为内距不足） |
| C3 | ·Breakpoints ·Screen regions | 断点档：small 320/4 列、medium 672/8、large 1056/16、X-Large 1312/16、Max 1584/16；大屏以屏幕区域（header/sidenav/content 等）分治 | 大视口不无限拉宽内容：断点到顶后以区域分治剩余宽度——brief B3「1440+ maxWidth 1112」同构 |
| C4 | ·Sizing scale ·Vertical rhythm | 垂直节奏按尺寸刻度体系（8–80px 倍数）控制 | 空态块内图形→文案→钮的纵向间距走既有刻度（brief B1 的 4/8/12/16/24/32/48），不即兴取值 |

**Atlassian Design System**（页面 "Empty state"（章节逐字核对：Usage / Parts / Accessibility / Best practices / Illustrations / Content guidelines / Behavior）与 "Typography"（章节逐字核对：Overview / Typographic principles / Optimize for readability / Create visual harmony / Heading / Body / Paragraph spacing / Metric））

| # | 手法（篇目·章节） | 官方表述要点（直译） | 可落地表述 |
| --- | --- | --- | --- |
| A1 | 《Empty state》·Parts | 空态四件套中**唯一必选件是标题**（指定 h600 档）；插画为可选 spot 插画；描述可选（说明原因与下一步）；按钮可选（primary / secondary / link 型） | 空态收敛的最小完备集 = 标题 + 描述 + 一个动作；图形不是必选件——「为填空而塞图形」无官方依据 |
| A2 | 《Empty state》·Usage/Parts | 容器宽度二档：宽档 **464px**（cozy 网格 6 列）、窄档 **304px**（4 列，用于更小容器） | 空态整体收进固定宽度列，图形/文案/钮自然共轴——案例②三点互距 513–758px 的直接修法；1080 全宽放 56px 图形正是失轴根因 |
| A3 | 《Empty state》·Best practices | 空间紧或画面视觉竞争时**省略插画**；**勿把 spot hero 缩小硬塞**进小容器 | 与本仓 S6 红线同向：S6 载体图形保持固有尺寸不缩放；槽内空间不足时收敛文案而非缩图形 |
| A4 | 《Typography》·Heading/Body/Metric | 标题档按语境分派（XXL/XL 页面级、M 配 roomy 容器如模态、S/XS 小组件）；HTML 标题逐级递降、每页仅一个 h1、不得跳级；数值强调有专属 Metric 档（28/24/16 Bold） | hero 读数、区域标题、正文的字号档与语境绑定（brief B1 字号档同构）；数字读数用 Metric 类档而非加大正文字号（案例① hero 行、案例④读数条适用） |

### §5.2 mapping：手法 → 四案例

| 案例（§1 实测） | 首选手法 | 备选手法 | 为什么适配本项目 |
| --- | --- | --- | --- |
| ① freedom 输出叶（槽 flex 填充 vs 定长明细；空区 43.1–45.1% 视口） | C1 固定盒：明细内容盒按基准尺寸定格，槽弹性外框保留结构留白 | H3 负空间分组：空带登记为组间语义；若设计轮决定增补内容，用 H4 渐进披露控制增量密度 | 单文件本地工具零运行时依赖，纯 CSS 定宽盒即可；IA 零改动——只改槽内构图不碰导航；§3.1 P1 红线下「定格内容」远比「填充内容」安全（任何填充直接加高栈） |
| ② MC 空态（图形贴左/文案居中/钮左下；三点互距 513–758px 无公共轴） | A2 固定窄列（304–464px 带内取 8 的倍数）+ H2 共轴对齐：图形、标题、描述、钮同轴纵排 | A1 最小完备集作收敛上限；S6 图形按 A3 保持固有 56px 不缩放 | 桌面为主——窄列在 1366/1536 两档视口下成立；S6 是签名元素（§2 B5）不可移除，A3「不缩放」恰好保住红线；改法全在容器内 CSS，不碰 SlotPager 四页等高互换（§2 B6） |
| ③ principles 列宽（实测 611.7 未达 688 意图；61.8% 纵向空带） | H5 显式 max-width 列：把 688 意图落为实际布局值（`src/styles/global.css:1172-1174`）+ C2 恒量 padding | C4 垂直节奏：纵向空带若增内容，行距走刻度不即兴取值 | 手法即「把既有 CSS 意图落地」，零新概念零 IA 改动；横向几何风险已被 §3.1 判定⑥⑦覆盖，验收沿 §3.3 双档复验 |
| ④ pro 反向分页态（126px 分页切片填 513px 槽盒；45.4–50.4%） | H4 渐进披露正名 + C1 固定盒：分页切片即披露单位，切片内容盒定格（恢复 SlotBox 请求高 200 语义，勿被 `.wf-slot` flex 覆写拉满——§3.2 已登记实链 `src/styles/global.css:966-973`） | H3 负空间分组：分页态空带登记为页间呼吸语义；整叶态（27.2%，较优）作对照上限 | 落点恰是恢复既有语义，纯样式改动；分页密度不动 IA；两实测态正是 §3.2 分页/整叶开关两侧，双档各跑验收 |

三案共性适配理由：①全部手法为容器级构图/对齐/宽度控制，无一处触及四任务导航结构（IA 零改动）；②全部可由纯 CSS 与既有组件令牌表达，不引新库（单文件红线）；③每条映射都落在 §3 已登记判定面内可测（验收沿 §3.3 门禁：quick 60 组 + full 300 组零失败，双白名单计数 0）。

### §5.3 antiPatterns：反模式登记

| # | 反模式 | 官方对冲出处 | 本仓约束锚点 |
| --- | --- | --- | --- |
| AP1 | 塞装饰物伪解留白：把空区当「待填容器」，加装饰插画/装饰卡「显得满」 | A1——插画是可选件，不为填空而存在；A3——空间紧或视觉竞争时省略插画 | §3.1 P1：任何填充直接加高内容栈；①④空区是结构性的（flex 填充 vs 定长内容），装饰不改变结构 |
| AP2 | 过度居中丧失扫读层级：为「显得完整」把一切空态元素居中 | H2——对齐使人可扫读、缩进表达从属；居中列无公共左轴，读序散架 | ②实测文案已居中而图形贴左——症结是「无公共轴」而非「不够居中」；修法是统一轴，不是全员居中 |
| AP3 | 空态文案复读页面标题：描述句重复页/卡标题，信息增量为零 | A1——Parts 明确标题（是什么）与描述（为什么空 + 下一步）的分工 | 沿 `docs/research-fintech-ui.md:98` 口径：「空态 = 1 句缺什么 + 1 个动作」 |
| AP4 | 空态插画缩放硬塞：把 hero 级插画缩小适配小容器 | A3——勿缩 spot hero；空间不足时省略或换构图 | §2 B5：S6 人格化图形 56px 是签名元素本体，缩放即回退红线 |
| AP5 | 大视口无上限拉伸：内容行随视口拉满，读行过长 | H5——文本宽度按可读性受限；C3——断点到顶后以区域分治 | ③列盒 688 意图；brief B3「1440+ maxWidth 1112 + 限制文本阅读宽度」 |
| AP6 | 分组一律加框加线：用容器/分隔线表达一切分组关系 | H3——负空间、容器形状、分隔线是并列通道，负空间居首 | 新容器边界直接扩大 §3.1 判定② hidden 裁切检查面；框线增加 chrome 与矮档预算压力（§3.2） |
| AP7 | 责备式/多 CTA 空态：负向语气配图、单页堆多个行动钮 | 《Empty state》·Usage/Best practices 使用注意（要点直译：行话、负向语气配图、单页 CTA 过多均在回避清单内） | `docs/research-fintech-ui.md:98`「禁止排比、禁止责备式开头、形容词 ≤1 个」先例 |

### §5.4 未核验登记与抓取日志（2026-11-30）

| 项 | 结果 |
| --- | --- |
| WebSearch（3 次查询） | 配额耗尽（约 2026-12-03 重置）——三家候选全部改经直接抓取核验，搜索摘要不作为出处 |
| web_reader MCP（2 次） | 同源配额耗尽（错误码 1310） |
| Material Design（m2.material.io 布局网格页） | SPA 未渲染正文（WebFetch 仅得站点壳文字），**未核验，不引用** |
| SLDS《Empty state》 | 两次连接被对端关闭，**未核验，不引用** |
| Carbon 空态专页 | `/patterns/empty-state-pattern/` 与 `/patterns/empty-state/` 均 404，**未核验，不引用**——Carbon 仅以《2x Grid》供给 |
| HIG《Layout》 | 网页版仅导航壳（SPA）；改经官方文档站数据 JSON 接口取正文成功（84939 字节），章节标题逐字核对（域名按引用纪律不落字面） |
| Carbon《2x Grid》、Atlassian《Empty state》《Typography》 | 页面正文抓取成功，章节标题逐字核对 |
| 本节未触达的主题 | 「三家」为可核验优先的选型：空态构图由 Atlassian 独供 + HIG 对齐条款辅证；Material 官方空态指引本会话不可核验，如设计轮需要该家出处须重抓 |
