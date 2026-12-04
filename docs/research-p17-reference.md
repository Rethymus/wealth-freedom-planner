# P17 参考站研究：uberdesigner 的交互语言与金融规划器适配

| 项 | 值 |
| --- | --- |
| 文档性质 | 纯调研档案；不改产品代码、不加依赖、不提交 Git |
| 研究日期 | 2026-12-04 |
| 研究问题 | 参考站靠什么让界面“活”起来；哪些机制能进入严肃金融规划器，哪些必须拒绝 |
| 方法 | 既有材料复读 + sitemap 盘点 + curl 直读 19 个页面 + Playwright 1440×900 实渲截图 + 视频定位取帧 24 张 |
| 主要材料 | `.tmp-research/theme-pour.html`、`.tmp-research/theme-pour-1440.png`、`.tmp-research/uber-sitemap.xml` |
| 本轮产物 | `.tmp-research/p17-shots/`（页面截图与站点外壳）、`.tmp-research/p17-frames/`（代表视频帧）、`.tmp-research/p17-extract-all.txt`（正文抽取） |
| 约束基线 | React 18 + TS strict + Arco；纯前端本地计算；dist ≤2,000,000 B；≥508px 视口零滚动；三语；深浅主题；色盲友好；reduced-motion；44px 触控 |
| 诚实边界 | 参考站完整 prompt 需登录后才可复制；本文的 prompt 结构结论来自其官方博客对自身 prompt 的拆解，不冒充已拿到付费原文 |

---

## §0 结论先行

参考站的核心不是“某种固定视觉风格”，而是一套**把已完成设计转成可复现交互的流水线**：先存在一个 finished design，再把布局、令牌、资产、运动、构建顺序和验收条件写成精确 prompt；演示中的运动多数可归结为纯时间函数 `render(t)`，因此能暂停、定位、逐帧录制，也能在 reduced-motion 下退成静帧。

它反复出现的交互语言有八类：**光标充当演示者、活动指示器迁移、控件形变回弹、数字滚动、角色反馈、状态化微交互、材质与光、演示自动让位给用户**。这些语言共享同一条纪律：运动要有触发、有终点、有降级，不能独立于信息一直播放。

对严肃金融规划器，建议只吸收其中“因果可见、局部、短时、可降级”的部分：

- **直接采纳**：活动指示器迁移、输入/结果因果反馈、数字渐近滚动、内联校验、复制/撤销/进度反馈、焦点与按压态。
- **条件采纳**：小型几何陪伴体，仅出现在空态或非核心区域；桌面端 ≤3px 指针视差；必须有 reduced-motion 与触屏降级。
- **明确拒绝**：全屏主题倾倒、WebGL 导航、自动播放演示光标、角色戏剧化表演、多高饱和点缀、粒子撒花、声音、假进度、为装饰持续运行的 rAF、把整个产品缩成固定舞台。

一句话：**借它的“状态语法”，不借它的“表演密度”。**

---

## §1 证据面与研究方法

### §1.1 页面覆盖

必读页面全部直读并实渲：

- 主题迁移：`theme-pour`
- 导航：`spotlight-tabs`、`flow-tab-bar`
- 控件：`elastic-slider`
- 角色：`ghost-buddy`、`wake-bot`
- 光标与反馈：`cursor-reel`、`feedback-patterns`
- 输入与构建：`prompt-builder`
- prompt 方法：三篇官方博客

为判断“全站语言”而非单例巧合，补读金融与安静型样本：`ledgerly`、`margin-finance`、`halden-bank`、`quiet-widgets`、`six-interactions`、`star-balance`，并查看首页与 UI library。

### §1.2 实渲与取帧

Playwright 使用仓库既有通道：`playwright-core` 从 `F:/ZCodeData/tmp-sweepdrv` 引入，Chromium 可执行文件为 `C:/Users/92813/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe`，launch 参数 `["--no-proxy-server"]`。

- 页面截图：1440×900，覆盖 9 个必读模板页 + 首页 + UI library。
- 视频取帧：对 `theme-pour`、`spotlight-tabs`、`flow-tab-bar`、`elastic-slider`、`ghost-buddy`、`feedback-patterns` 的首个预览视频定位到多个时间点，共 24 帧。
- 正文抽取：从模板页 `About this template` 与博客 `<article>` 提取可见文案，避免把脚本压缩内容当正文。

### §1.3 证据等级

- **A：页面自述**——模板页的“what's inside / stack / fonts / colors”与正文描述。
- **B：实渲观察**——本轮截图与视频帧中直接可见的布局、颜色、状态。
- **C：工程归纳**——由页面自述与实渲共同支持的结构判断，例如“单一时间函数”“演示让位”。
- **D：适配建议**——面向本仓库约束的设计裁定，不冒充参考站官方规范。

---

## §2 theme-pour：视觉与运动机制拆解

### §2.1 视觉结构

`theme-pour` 是一个 1440×900 的音乐人工作台，13.2 秒循环。画面由四层构成：

1. **固定信息层**：Streams、Now mastering、Listening clock、Next release、Top tracks、Revenue、Top cities。
2. **读数层**：大数字、点阵字、波形、倒计时、榜单与图表。
3. **材质层**：半透明卡片、细亮边、漂移光场、轻微颗粒。
4. **运动层**：光标、主题旋钮、主题流、飞溅液滴、卡片辉光。

它的关键不是“每块都在动”，而是**所有运动都围绕一次主题状态迁移**。信息层保持位置稳定，主题流只改变表面与颜色，因此观众始终知道自己在看什么。

### §2.2 运动链条

按页面自述与本轮取帧，可归纳为：

1. 浅色主题中，光标沿 Top tracks 列表下行，行依次点亮。
2. 光标移到日/月旋钮，点击后旋钮滑动。
3. 深色主题从旋钮处流出，形成细流、底部飞溅和上升液面。
4. 新旧主题是两份完整页面；新主题通过每帧重建的 `clip-path` 揭示。
5. 深色铺满后，卡片分别亮起橙、蓝、青，光标短暂停在时钟。
6. 光标返回旋钮再次点击，以相同机制倒放回浅色主题。

技术自述是 React + 单一帧循环 + CSS + inline SVG；舞台按窗口等比缩放；提供 `?rec`、`window.__render(t)`、`window.__LOOP` 以便逐帧渲染。

### §2.3 可迁移机制

| 机制 | 本仓库可借用点 | 必须削去的部分 |
| --- | --- | --- |
| 状态迁移有明确起点 | 主题切换从按钮坐标开始，已有 S22 圆形揭示可继续沿用 | 不做全屏液体倾倒 |
| 新旧状态同位揭示 | 只改变颜色/材质，不改变布局与读数位置 | 不复制两份完整页面常驻 |
| 单一时间源 | 自动化可用虚拟时间定位任意帧 | 生产态不跑 13.2 秒循环 |
| 光只服务层级 | 用发丝线、表面提亮、单色晕代替多色辉光 | 不让光穿过数字与正文 |
| 运动有终点 | 主题迁移结束后所有装饰静止 | 不允许液滴、粒子、背景持续漂移 |

### §2.4 不应迁移的部分

- 全屏主题流体揭示会遮挡读数，且与零滚动、低性能设备、reduced-motion 冲突。
- 点阵字适合装饰性大数，不适合作为关键金额的唯一呈现；本仓库应保留等宽字排与精确终值。
- 固定 1440×900 舞台等比缩放会把手机文字一起缩小，违反 44px 触控与可读性。
- 多卡、多色、多运动同时发生，违反“数字是主角”和同屏动效密度纪律。

---

## §3 全站重复出现的交互语言

| 模式 | 代表证据 | 共同机制 | 金融规划器裁定 |
| --- | --- | --- | --- |
| 光标即演示者 | `ledgerly`、`feedback-patterns`、`six-interactions` | 脚本光标逐项点击，演示完整用户旅程；用户操作后接管 | 核心页拒绝自动演示；可保留真实 hover/focus 反馈 |
| 活动指示器迁移 | `spotlight-tabs`、`flow-tab-bar` | 活动 pill/光点从旧位置移动到新位置，伴随图标/标签状态切换 | 采纳 transform-only 短迁移，拒绝 WebGL 与多色光 |
| 控件形变回弹 | `elastic-slider` | 轨道弯曲、刻度随动、松手振动、越界拉伸后回归 | 只采纳 ≤2px 形变或静态进度填充；禁止越界与持续振动 |
| 数字滚动 | `quiet-widgets`、`margin-finance`、`star-balance` | 数值逐位/逐帧滚动，终值精确，配合 tabular figures | 已有 `useAnimatedNumber` 为主路径；禁止数字列宽抖动 |
| 角色反馈 | `ghost-buddy`、`wake-bot`、`pip-login` | 角色用眼睛、姿态、颜色和台词回应输入 | 仅空态小型几何体；拒绝核心区跟随与戏剧化表演 |
| 状态化微交互 | `feedback-patterns` | 校验、乐观更新、撤销、复制、进度、骨架刷新六种闭环 | 采纳校验/复制/撤销/进度；拒绝粒子与装饰性抖动 |
| 材质与光 | `theme-pour`、`spotlight-tabs`、`flow-tab-bar` | 半透明表面、亮边、局部光束、环境色 | 沿用现有三层材质与发丝线；不新增高饱和多色光 |
| 演示让位 | `spotlight-tabs` 空闲 4 秒后演示；`ledgerly` 鼠标移动即停；`six-interactions` 空闲 9 秒后重启 | 自动演示有 idle 门槛，用户输入优先 | 若未来做引导，必须 pause on interaction、可关闭、reduced-motion 不播 |
| 静帧降级 | 多数模板页明确写 reduced-motion still | 不支持运动时保留最终构图，不保留半截动作 | 直接采纳为硬验收项 |
| 逐帧可复现 | `render(t)`、`?rec`、`window.__render` | 运动是时间的纯函数，测试可定位任意帧 | 借鉴测试思路；生产态不暴露全局循环 |

---

## §4 prompt 的写法结构

### §4.1 参考站官方博客给出的结构

`claude-prompts-for-web-design` 明确拆解了其长 prompt 的组成：

1. **Goal**：做什么，复刻忠实度到哪里。
2. **Stack and setup**：工具、项目结构、运行方式。
3. **Design tokens**：颜色、字号、圆角、间距、时长等命名值。
4. **Assets**：图片与文件的位置和用途。
5. **Layout, section by section**：逐区描述页面结构。
6. **Motion**：每一个运动单独写触发、行为、时长与结束条件。
7. **Build order**：施工顺序。
8. **Done when**：怎样算完成。
9. **Make it yours**：哪里替换成用户自己的内容。

博客给出的篇幅分布中，布局与运动合计接近三分之二；短 prompt 把这两块留给模型默认值，于是回到平均化外观。它还强调两种 prompt：**初次构建用长而精确的设计 prompt，后续调整用简短自然语言**。

### §4.2 三条可复用原则

- **先有 finished design，再写 prompt**。只写“现代、高级、克制”会让模型补平均值；应写字体、色值、间距、分区、运动触发和验收。
- **一份明确参考，不要一堆情绪参考**。多张截图容易被平均回默认风格；应选一个主设计，再把其他来源拆成可执行规则。
- **prompt 必须能被独立重建与验收**。参考站声称每个模板发布前都用 prompt 重建并跨工具验证；对本仓库而言，等价要求是“文件落点 + 参数 + 降级 + 自动化指标”齐备。

### §4.3 面向本仓库的 prompt 骨架

```text
目标：在既有四任务导航与零滚动骨架内，为【具体组件】增加【具体反馈】。
硬约束：不新增依赖；不改计算口径；三语；深浅主题；色盲友好；44px 触控；
        ≥508px 视口零滚动；dist ≤2,000,000 B；reduced-motion 直接终态。
现状锚点：【文件:行】；复用令牌：【--wf-*】；复用 hook：【usePrefersReducedMotion 等】。
触发：【用户动作/状态翻转】；运动：【属性、位移、时长、曲线、结束条件】。
降级：无 API / 触屏 / reduced-motion / 快速连续触发分别如何退到终态。
验收：功能 1.5s 内一致；零滚动；无文字相交；无遮挡；键盘可达；体积增量 ≤【预算】。
```

---

## §5 严肃金融规划器适配矩阵

| 候选 | 裁定 | 理由 | 护栏 |
| --- | --- | --- | --- |
| 导航活动 pill 迁移 | **采纳** | 让任务切换有方向感，成本低 | 仅 transform/opacity；120–240ms；不改变布局；reduced-motion 直切 |
| 主题圆形揭示 | **维持现状** | S22 已实现，已具备坐标回退与双降级 | 不叠加液体/粒子；全局颜色过渡仍走既有令牌 |
| 输入进度线 | **采纳** | 在字段内部表达值在区间中的位置，不增加高度 | 2px 以内；绝对定位；不拦截点击；数字终值仍由 InputNumber 承载 |
| 滑块刻度反馈 | **条件采纳** | 有助于理解区间与档位 | 静态刻度点亮优先；形变 ≤2px；禁止越界拉伸与连续振动 |
| 数字渐近滚动 | **维持并收紧** | 已有 `useAnimatedNumber`，符合读数窗隐喻 | 360ms 上限；tabular-nums；结束帧精确等于目标；隐藏宿主直接落值 |
| 行级因果高亮 | **采纳** | 明确“哪个输入导致哪块输出变化” | 单次、局部、120–240ms；不与数字滚动抢同一视觉通道 |
| 内联校验 | **采纳** | 金融输入需要即时、可理解的错误反馈 | 文案 + 左标线 + 边框三通道；不依赖抖动 |
| 复制/撤销/进度反馈 | **采纳** | 都是真实状态闭环 | 按钮内文案/对勾优先；禁止假进度与装饰粒子 |
| 小型几何陪伴体 | **条件采纳** | 可缓和空态冷感，承接 S6 | 仅空态/非核心区；24–32px；默认静态；触屏无指针跟随 |
| 桌面指针视差 | **条件采纳** | 可提供轻微生命感 | ≤3px；rAF 节流；输入聚焦即停；reduced-motion 零监听 |
| 自定义光标 | **拒绝核心页** | 会遮蔽精确点击与专业感 | 最多用于营销/引导层，且可关闭 |
| 自动演示光标 | **拒绝默认态** | 金融工具应等待用户，不主动表演 | 若做新手引导，必须 idle 后触发、可跳过、用户操作立即停 |
| WebGL 导航/材质 | **拒绝** | 体积、性能、可访问性与主题维护成本过高 | 用 CSS 发丝线、表面提亮、单色晕替代 |
| 角色戏剧化表演 | **拒绝** | 抢夺注意力，且与金额/风险语境不匹配 | 只用静态几何表情，不咆哮、不撞击、不裂屏 |
| 多高饱和点缀 | **拒绝** | 破坏语义色与“数字是主角” | 每屏一个主强调；涨跌仍走语义色 |
| 粒子/撒花/声音 | **拒绝** | 装饰不等于反馈，且干扰阅读 | S2 仍是全站唯一庆祝动效 |
| 持续背景运动 | **拒绝** | 增加耗电与 GPU 压力，零信息增益 | 所有运动在状态落定后停止 |

### §5.1 判断公式

一个参考站机制能否进入本仓库，必须同时满足：

1. **信息性**：用户不看它会损失什么状态或因果信息？
2. **局部性**：能否限制在一个控件/一张卡内，不改变零滚动骨架？
3. **短时性**：是否有明确触发与结束，能否在 360ms 量级收束？
4. **可降级性**：reduced-motion、触屏、无 API、快速连续触发是否都有终态？
5. **可测性**：是否有 DOM/WAAPI/Playwright 可执行的验收指标？

五项任一为否，就不进核心页。

---

## §6 可落地到 React/CSS/WAAPI 的模式

### §6.1 导航指示器：只动 transform

**落点**：`src/components/TaskSwitcher.tsx`、`src/styles/global.css`。  
**做法**：在 tablist 内放一个 `aria-hidden` 的绝对定位指示器；切换时读取旧/新 tab 的 `getBoundingClientRect()`，用 `Element.animate()` 或 CSS transition 只动画 `transform: translate3d(x,y,0) scaleX(sx)`。不动画 `left/width`，避免布局重算。  
**降级**：reduced-motion、无 `Element.animate`、快速连点都直接设置终态；指示器 `pointer-events:none`。  
**验收**：切换前后 tab 文本矩形不 intersect；指示器不超出 tablist；键盘 ←/→ 与 Enter/Space 语义不变。

### §6.2 字段内进度线：零高度增量

**落点**：`src/components/fields.tsx` 的数值字段容器、`global.css` 的 `.wf-field`。  
**做法**：字段已有 `position:relative` 时，用 `::after` 在底边绘制 2px 线；通过 CSS 变量 `--wf-field-progress` 控制 `transform: scaleX(progress)`。值由现有受控 value 与 min/max 派生，不新增 store 字段。  
**降级**：reduced-motion 只保留静态线；触屏不增加任何悬停态；线不拦截输入。  
**验收**：字段高度变化 0；单位后缀不折行；进度线与数值同源；1.5s 内输出一致。

### §6.3 滑块反馈：刻度优先，形变兜底

**落点**：高级面板中已有 Arco Slider 的宿主；若核心页未来增加 range，再复用同一模式。  
**做法**：先做静态刻度点亮与已填充轨道；按下时 knob 仅 `scale(1.06)`；轨道形变限制在 ≤2px，并用 CSS 变量写位移，不逐帧 setState。  
**拒绝**：不越过 0/100 边界，不持续振动，不用声音代替状态。  
**验收**：键盘方向键、Home/End、触屏拖动均可用；最终值精确；reduced-motion 无 transform 动画。

### §6.4 数字滚动：复用现有 hook

**落点**：`src/components/hooks.ts` 的 `useAnimatedNumber` 与各面板主数。  
**做法**：继续使用 360ms 渐近滚动；所有承载元素加 `font-variant-numeric: tabular-nums`；动画期间读屏只报终值，可见数字允许中间帧。  
**关键纪律**：宿主不可见直接落值；结束帧精确等于 target；连续输入从当前显示值重启；不在 store 中写 display 值。  
**验收**：改月开销后 1.5s 内 hero、说明句、明细合计一致；切叶再切回不出现陈旧读数。

### §6.5 小型几何陪伴体：默认静态

**落点**：`src/components/EmptyRuler.tsx` 或既有 S6 空态宿主。  
**做法**：24–32px inline SVG，只用既有主题令牌；默认无动画。若需要生命感，仅在桌面精细指针下给 ≤3px 的 translate 视差，且指针进入宿主才启用。  
**降级**：触屏、reduced-motion、输入聚焦、宿主不可见时移除监听并回到静态。  
**验收**：陪伴体 `aria-hidden`；不占额外布局高度；不遮挡动作按钮；无持续 rAF。

### §6.6 点击反馈：按钮内闭环

**落点**：`.wf-pressable` 与复制、运行、保存等按钮。  
**做法**：沿用 `scale(0.98)` 按压；结果状态优先在按钮内切换文案/对勾，必要时加一次 120–240ms 表面色变化。  
**拒绝**：不弹装饰气泡，不撒粒子，不改变按钮尺寸导致周边位移。  
**验收**：瞬态提示 `pointer-events:none`；键盘激活同样有反馈；reduced-motion 仅保留状态切换。

### §6.7 测试友好：运动可定位，不暴露生产循环

**做法**：测试用 Playwright 的 `page.emulateMedia({ reducedMotion: 'reduce' })` 验证终态；用 `document.getAnimations()` 与 `animation.finished` 断言动画数量、时长和结束状态；需要逐帧时使用虚拟时钟或测试专用 `?rec` 钩子。  
**边界**：生产 bundle 不注册全局 `requestAnimationFrame` 常驻循环，不为了参考站式录制而增加运行时状态。

---

## §7 自动化验收指标

| 维度 | 指标 |
| --- | --- |
| 功能正确性 | 任一核心参数改变后 1.5s 内 hero、说明句、明细合计一致；叶切换后复测 |
| 零滚动 | 真实视口矩阵 `documentElement.scrollHeight ≤ innerHeight`；无回退横幅；槽内无静默裁切 |
| 碰撞 | 文本矩形两两不相交；文本不溢出 `overflow:hidden` 祖先；标签不截断成单字 |
| 动效密度 | 同屏持续运动 ≤1 个；所有运动在状态落定后停止；S2 仍是唯一庆祝动效 |
| reduced-motion | CSS 过渡/动画关闭；JS hook 直接落值；无残留中间帧；陪伴体无监听 |
| 触屏 | 无 hover 依赖；触控目标 ≥44px；拖动与键盘路径等价 |
| 可访问性 | 焦点环可见；tab/slider 语义完整；状态不只靠颜色；三语标签完整 |
| 性能 | 仅 transform/opacity 动画；无布局抖动；无新增依赖；dist ≤2,000,000 B |
| 主题 | 深浅主题同格；色盲友好档语义色不丢；材质不降低文字对比度 |
| 代码卫生 | 新类 `wf-` 前缀；时长/曲线引用既有令牌；文档零禁词 |

---

## §8 来源与未覆盖项

### §8.1 直接来源

- [theme pour](https://uberdesigner.ai/t/theme-pour)
- [spotlight tabs](https://uberdesigner.ai/t/spotlight-tabs)
- [flow tab bar](https://uberdesigner.ai/t/flow-tab-bar)
- [elastic slider](https://uberdesigner.ai/t/elastic-slider)
- [ghost buddy](https://uberdesigner.ai/t/ghost-buddy)
- [wake bot](https://uberdesigner.ai/t/wake-bot)
- [cursor reel](https://uberdesigner.ai/t/cursor-reel)
- [feedback patterns](https://uberdesigner.ai/t/feedback-patterns)
- [prompt builder](https://uberdesigner.ai/t/prompt-builder)
- [Claude prompts for web design](https://uberdesigner.ai/blog/claude-prompts-for-web-design)
- [How to make AI websites look good](https://uberdesigner.ai/blog/how-to-make-ai-websites-look-good)
- [Why every AI-generated website looks the same](https://uberdesigner.ai/blog/why-every-ai-website-looks-the-same)
- [ledgerly](https://uberdesigner.ai/t/ledgerly)
- [Margin — freelance finance](https://uberdesigner.ai/t/margin-finance)
- [halden bank](https://uberdesigner.ai/t/halden-bank)
- [Quiet Widgets](https://uberdesigner.ai/t/quiet-widgets)
- [Six Interactions](https://uberdesigner.ai/t/six-interactions)
- [star balance](https://uberdesigner.ai/t/star-balance)
- [UI library](https://uberdesigner.ai/library?kind=ui)

### §8.2 未覆盖与限制

- 未登录参考站，未获取付费 prompt 全文或项目源码；prompt 结构结论以其官方博客自述为准。
- 实渲视口为 1440×900；未对参考站做手机视口、键盘或读屏器实测。
- 视频取帧用于确认运动状态，不代表逐帧测量其缓动曲线。
- 本文的“采纳/拒绝”是面向本仓库约束的研究裁定，最终施工须由 P17 设计规范总编收敛。
