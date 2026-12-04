# P17 动效工程补研：现状、冲突与可验收实现路径

| 项 | 值 |
| --- | --- |
| 文档性质 | 纯调研与工程裁定建议；不改产品代码、不加依赖、不提交 Git |
| 研究日期 | 2026-12-04 |
| 研究问题 | P17 动效清单在现有 React/CSS/WAAPI 架构下是否可施工；哪些条款与源码、体积、零滚动或无障碍基线冲突；怎样形成可执行验收 |
| 方法 | 源码逐点复核 + 生产构建 + Chromium 探针 + 尺寸门禁 + 与 P16/P17、设计宪法及两份并行 P17 补研交叉核对 |
| 适用范围 | M1 导航指示器、M2 任务淡入、M3 主题切换、M4 时间透镜、M5 空态几何体、M6 按钮反馈、M7 字段进度线，以及既有数字/图表动效 |
| 硬约束 | React 18 + TS strict + 既有组件库；纯前端本地计算；三语；双主题；色盲友好；reduced-motion；44px 触控；`≥508px` 视口零滚动；`dist ≤2,000,000 B` |
| 与 P17 的关系 | 不替代 `docs/p17-design-spec.md`；本文补足工程证据、冲突登记与验收口径，供规范修订和施工切片使用 |

---

## 0. 结论先行

### 0.1 六条总裁定

1. **现有动效基础可复用，但 P17 不能按原稿直接全量施工。** 令牌、reduced-motion 双闸、数字滚动、主题圆形揭示、图表动画与零滚动槽骨架都已存在；新增动效应做“收敛与修复”，不是再建一套动画系统。
2. **体积是当前第一阻断项。** 本轮生产构建后 `dist = 1,999,338 B`，门禁余量仅 **662 B**；P17 目标新增约 **7,000 B**，两者不能同时成立。新增任何动效前必须至少回收 **6,338 B**，并建议预留约 1KB 安全余量。
3. **主题切换当前是双通道叠加。** 浏览器探针在一次主题切换首帧记录到 **242 个并发动画**：240ms 全局颜色过渡、250ms 浏览器视图过渡组动画与 360ms 自定义圆形揭示并存。P17“不再叠加第二层全屏效果”尚未成立。
4. **风险空态不满足 P17 的零布局位移前提。** 1536×758 实测空态槽高 **577px**，运行后槽高 **525px**，同时出现 32px 操作行；槽高变化 **−52px**。先修槽结构，再谈空态交叉淡化，否则 `CLS=0` 不可达。
5. **数字滚动有一个重定向计时缺陷。** `useAnimatedNumber` 在新目标到达时没有重置 `startRef`，快速重定向可能沿用旧回合起点，导致第二段动画缩短或提前落值。功能终值仍正确，但不符合“每次重定向完整播放”的规范语义。
6. **推荐实施顺序：先回收与修正确性，再上低成本 CSS 动效，最后才考虑角色跟随。** M1/M2/M4/M6 可做；M3 先收敛为单一通道；M5 默认静态且指针跟随默认关闭；M7 在体积未回收前不施工。

### 0.2 推荐的最小可交付组合

| 优先级 | 切片 | 裁定 |
| --- | --- | --- |
| P0 | 体积回收、构建产物完整性断言、主题单通道、数字重定向修复 | 阻断后续动效施工 |
| P1 | M2 页面淡入收敛、M1 活动下划线、M4 透镜按下反馈、M6 按钮内反馈 | 低风险、可 CSS 承载、易验收 |
| P2 | 风险空态槽高稳定、reduced-motion 探针固化 | 先修布局与测试语义 |
| P3 | M5 静态几何体、M7 字段进度线 | 预算与性能达标后再评估；指针跟随默认关闭 |

---

## 1. 证据面与实测基线

### 1.1 源码事实

| 主题 | 现状锚点 | 事实 |
| --- | --- | --- |
| 动效令牌 | `src/data/defaults.ts:249-250,315-322`；`src/styles/global.css:125-131` | 时长 120/240/360ms 与标准/强调/渐近三族曲线已有 JS/CSS 双源 |
| 减弱动效 | `src/components/hooks.ts:225-243`；`global.css:1881-1888,2916-2921` | CSS 通配兜底 + JS hook；视图过渡伪元素另有显式停用 |
| 数字滚动 | `src/components/hooks.ts:278-383` | rAF 渐近、首值落值、非有限值落值、不可见落值、墙钟兜底、结束帧精确落值均在位 |
| 主题揭示 | `src/App.tsx:71-90`；`global.css:1864-1877,2910-2921` | 圆形揭示与全局颜色过渡同时存在 |
| 页面淡入 | `global.css:728-739` | 当前为 `opacity: 0→1`、240ms、标准曲线 |
| 任务导航 | `src/components/TaskSwitcher.tsx:35-82`；`global.css:501-560` | 完整 tablist/roving tabindex/手动激活语义；当前无活动指示器 |
| 时间透镜 | `src/components/lens/LifeLensTrack.tsx:123-130,184`；`global.css:2991-3025` | pointer capture + 内存索引；thumb 仅有居中 transform，按下时无缩放 |
| 风险空态 | `src/components/advanced/MonteCarloPanel.tsx:1278-1329` | 空态按钮在 stage 内；结果态操作行移到槽外 |
| 槽容器 | `src/components/slots.tsx:51-64`；`global.css:1009-1017` | `flex:1 1 0`，槽高由槽外固定区决定 |
| 图表动画 | `BasicCalculator.tsx:237-242`；`MonteCarloPanel.tsx:239-246`；`RentalPanel.tsx:354-359`；`AccumulationPanel.tsx:169-175`；`ScenarioOverlayChart.tsx:80-85` | 统一 360ms 或 240ms、`ease-out`、reduced-motion 短路 |

### 1.2 本轮生产构建与尺寸

- `npm run build`：成功，1401 modules，Vite 生产构建完成。
- `npm run check:size`：通过。
- `dist`：10 个文件，其中 1 个 wasm；合计 **1,999,338 B**；门禁 **2,000,000 B**；余量 **662 B**。
- wasm：**387,258 B**。
- `wasm-opt` 版本：117；按现有脚本同参数对当前 wasm 再跑一次，结果 **387,258 → 387,258 B**，没有复现文档中记载的 30,809 B 回收。

> 结论：旧文档中的 wasm 回收预期不能直接当作 P17 预算来源；必须用当前工具链重新复现并记录，才可计入体积预算。

### 1.3 Chromium 探针结果

探针使用仓库外 Playwright 驱动与 Chromium 1243，生产 `dist`，1536×758，禁用 service worker。

| 场景 | 实测 | 解释 |
| --- | --- | --- |
| 稳态首屏 | `document.getAnimations().length = 0` | 无常驻动画，基础健康 |
| 自由刻度 → 人生轨迹 | 1 个 `atlas-page-in`，240ms；240ms 后归零 | 当前页面淡入符合既有规范，但不符合 P17 的 120ms/0.6 起点 |
| 主题切换首帧 | 242 个动画 | 颜色过渡 240ms + 视图过渡组 250ms + 圆形揭示 360ms 叠加 |
| 主题切换 500ms 后 | 0 个动画 | 有终点，不常驻 |
| 时间透镜按下 | thumb transform 按下前后均为 `matrix(1,0,0,1,-14,-14)` | 当前确为零动效；新增 scale 必须与居中 translate 合成 |
| 改月开销 | 先出现 720ms 计算呼吸，再出现 360ms 因果闪亮 | 状态窗口循环有终点；与数字滚动不同时抢占同一视觉通道 |
| reduced-motion 任务切换 | 0 个动画 | CSS 兜底有效 |
| reduced-motion 主题切换 | 探针曾记录首帧 238 个 0.01ms 过渡对象，另一次复测为 0；60ms 后均归零 | “无可见中间帧”成立，但“瞬时对象数必须为 0”会误判 |
| 风险空态 → 结果 | 槽高 577 → 525px；操作行 32px | 与 P17 `CLS=0`、槽高变化 0 直接冲突 |

---

## 2. 现有动效清单与工程评价

| 编号 | 动效 | 实现 | 工程评价 | 处置 |
| --- | --- | --- | --- | --- |
| E1 | hero/面板数字渐近 | `useAnimatedNumber` + rAF | 终值正确性保障完整；重定向计时有缺陷 | 修 `startRef`，补快速重定向测试 |
| E2 | 进度环跨档放大 | CSS animation | 单次、有闩锁、reduced-motion 双闸 | 保留 |
| E3 | 达成一次脉冲 | CSS animation | 全站唯一庆祝动效，语义清晰 | 保留 |
| E4 | 计算呼吸 | CSS animation，720ms 循环 | 仅 pending 窗口，落定即停 | 保留；不得与新增常驻动效叠加 |
| E5 | 段位涨色/因果闪亮 | CSS animation | 单次、局部、信息不丢 | 保留 |
| E6 | 页面淡入 | CSS animation | 当前 0→1/240ms，P17 拟收敛 | 改为 0.6→1/120ms |
| E7 | 按压/焦点/悬浮 | CSS transition | 令牌化完整，触控与焦点路径稳定 | 复用，不另建 |
| E8 | 下拉/折叠/提示 | CSS transition + 组件库动画 | 既有 height 动画与 P17“只动 transform/opacity”存在历史例外 | 不扩大；新增动效不得继承 height 动画 |
| E9 | 图表入场 | Recharts 内建动画 | reduced-motion 已短路；路径多时需关注帧耗时 | 保留，补帧与 long-task 抽测 |
| E10 | 主题圆形揭示 | View Transitions + WAAPI | 与全局颜色过渡叠加；时长/曲线有字面量 | 收敛单通道，改令牌取值 |
| E11 | 时间透镜 | 纯静态直接操纵 | 零重算、零测量、键盘完整 | 仅补 thumb 按下反馈，不引 rAF |
| E12 | 风险空态 | 静态 SVG + 条件渲染 | 槽高变化 −52px，结果态操作行外移 | 先修布局，再增加淡化 |

---

## 3. 关键工程发现

### F1 · 体积预算不成立（阻断）

- P17 §4.1 目标新增 ≤7,000 B，但当前门禁余量只有 662 B。
- 即使删除全部可选动效，M1/M2/M4/M6 也仍需新增代码；不能把“新增 7,000 B”与“不超 2,000,000 B”同时作为无前提条件。
- 建议先回收至少 **8,000 B**，再允许 7,000 B 增量；或把 P17 新增预算改为“净增量 ≤0”，所有新动效必须由等量回收承担。
- 旧文档记载的 wasm 回收当前未复现，不得预先记账。

### F2 · 主题切换双通道叠加（高）

- `revealTheme()` 已启动 View Transitions，并在 `ready` 后对 `::view-transition-new(root)` 播放 360ms 圆形揭示。
- 同时 `App` 的 theme effect 给根节点挂 `.wf-theme-switching`，`global.css` 对全树颜色属性播放 240ms 过渡。
- 探针首帧 242 个并发动画，其中 240ms 颜色过渡占绝大多数；另有两个视图过渡动画。
- P17 M3 要求“不再叠加第二层全屏效果”，现状不满足。
- 建议：**支持 View Transitions 时只保留圆形揭示；不支持时直接落定或只走 240ms 颜色过渡。** 不允许两条全树通道同时存在。

### F3 · 风险空态槽高变化（高）

- 空态 stage 与结果内容都在 `.wf-slot` 内，但结果态 `.wf-mc-actions` 被渲染在槽外。
- 实测槽高 577→525px，操作行 32px；页面总高不变，但槽内内容与操作区发生明显重排。
- P17 §3.10 与 M5 要求槽高变化 0、`CLS=0`，当前结构无法仅靠动画实现。
- 建议：把运行/重运行操作区固定在同一槽内底部，空态与结果共享固定内容框；按钮不要在两态之间换宿主。

### F4 · 数字重定向沿用旧计时起点（中高）

- `useAnimatedNumber` 的 effect cleanup 取消 rAF，但没有把 `startRef.current` 置空。
- 新目标到达时，仅当 `startRef.current === null` 才写入新起点；因此动画中途重定向会沿用旧回合时间。
- 结果：第二段动画可能缩短、提前落值或首帧接近终值；终值精确性不受影响，但运动语义不稳定。
- 建议：effect 开头或 cleanup 中重置 `startRef`，始终以 `displayRef.current` 为新起点、`performance.now()` 为新计时起点；补“第一段未完成即重定向”测试。

### F5 · 时间透镜 scale 会覆盖居中 transform（中）

- 当前 thumb 使用 `transform: translate(-50%, -50%)` 定位。
- 若直接写 `transform: scale(1.06)`，居中位移会被覆盖，thumb 将跳位。
- 建议：使用独立变换属性 `translate: -50% -50%; scale: 1;`，或保留 transform 链 `translate(-50%,-50%) scale(var(--wf-lens-scale,1))`。
- 按下反馈用 CSS `:active` 或 pointer 类即可，不需要 rAF，也不需要新增全局监听。

### F6 · reduced-motion 验收语义需精细化（中）

- CSS 兜底使用 `transition-duration: 0.01ms !important`，因此主题切换首帧仍可能出现大量 0.01ms 过渡对象。
- 这些对象没有可见中间帧，60ms 后全部消失；若测试在点击后同一任务栈立即断言 `getAnimations().length === 0`，会产生假失败。
- 建议断言：
  1. 首帧所有动画时长 ≤0.01ms 或不存在；
  2. 两个 rAF 后无 running 动画；
  3. 无 View Transitions 自定义圆形揭示；
  4. 数字直接等于终值；
  5. 角色无 pointer 监听、无 rAF。

### F7 · M1 的 WAAPI 优先策略成本偏高（中）

- 五个 tab 当前是等宽 grid，宽度基本恒定，指示器通常只需要 `translateX`；`scaleX` 只在未来非等宽时有价值。
- CSS transition + transform 已能满足“快速连点取最新目标”，代码量小于 WAAPI 取消/重启逻辑。
- 建议把 M1 改为 **CSS-first**：首次定位不加过渡；激活时更新 transform；ResizeObserver 只重算终态；reduced-motion 直切。
- 若规范坚持 WAAPI-first，必须把它列为体积预算内的独立项，并补快速连点取消测试。

### F8 · 动效密度计数单位不清楚（中）

- 设计基线写“同屏同时进行 ≤2”，P17 收紧为“持续运动 ≤1”。
- 一次主题切换产生 242 个 DOM 过渡，但用户感知的是一个主题迁移；按 DOM 动画计数会误判，按用户感知计数又可能掩盖性能问题。
- 建议区分：
  - **逻辑运动数**：用户可感知的独立运动，主题切换计 1；
  - **DOM 动画数**：性能观测项，不直接当设计违规；
  - **常驻循环数**：必须 ≤1，且只能存在于真实状态窗口。

### F9 · 主题动效仍有字面量（中）

- `App.tsx:82-84` 直接写 `360` 与 `cubic-bezier(0.2, 0, 0, 1)`。
- 虽然有注释对齐令牌，但违反“时长/曲线只引用令牌”的单一事实来源纪律。
- 建议导入 `MOTION_DURATIONS.slow`，并从 `THEME.easeStandard` 或新增 `MOTION_EASINGS.standard` 取值；不要再维护第三份曲线字符串。

### F10 · 构建产物完整性缺少断言（中）

- 本轮首次 `npm run build` 后，`check:size` 曾报告 `dist` 只剩 4 个文件、无 wasm；原样重跑 build 后恢复为 10 文件并通过。
- 该一次性现象未定位，不能据此宣称构建链稳定。
- 建议在 build 后、size 门前增加确定性存在性断言：`index.html`、至少一个 `assets/*.js`、`assets/*.css`、`assets/*.wasm` 必须存在；缺失即 exit 1。

### F11 · 功能门禁本轮未跑通（高，验证缺口）

- `node scripts/check-functional.mjs` 在 1536×758 首轮 `gotoFreedom` 处等待 `.atlas-page:not([hidden])` 超时，随后触发 10 分钟看门狗。
- 本轮不能宣称功能门禁通过；该失败与动效研究结论分开记录，施工前必须重跑并定位。
- 独立 Chromium 探针能正常打开同一 `dist` 并完成交互，因此当前证据不足以把门禁失败归因于动效或计算逻辑。

---

## 4. P17 M1–M8 工程裁定

| 项目 | 推荐实现 | 触发与结束 | 降级 | 主要验收 | 预算判断 |
| --- | --- | --- | --- | --- | --- |
| M1 导航指示器 | 2px 下划线；绝对定位；CSS transition；只动 `transform/opacity`；`aria-hidden`、`pointer-events:none` | 显式激活；240ms 后覆盖活动 tab 底边 | reduced-motion/无 ResizeObserver/测量失败直接终态 | 文本 rect 零移动；指示器不溢出；键盘语义不变；320/375/1536 无横溢 | 低，可 CSS 为主 |
| M2 页面淡入 | 复用 `.atlas-page`，改 `opacity:.6→1`、120ms | 新页首次可见；结束摘类 | reduced-motion 直接显示 | scrollHeight、槽高、焦点落点不变；`CLS=0` | 极低 |
| M3 主题切换 | View Transitions 圆形揭示单通道；无 API 直接落定 | 点击主题钮；360ms 结束 | reduced-motion/ready 失败直接终态 | 首帧无全树颜色过渡叠加；无双主题闪烁；属性同步 | 修复现有代码，可能净回收 |
| M4 透镜反馈 | thumb 按下 `scale(1.06)`，释放 120ms 回稳；当前刻度字重 500→600 | pointer down/up/cancel；键盘只改静态选中态 | reduced-motion 无缩放；触屏无 hover | transform 合成正确；方向键 1 年、PgUp/Dn 5 年；零重算；槽高不变 | 低 |
| M5 空态几何体 | 默认静态 24–32px SVG；首次唤醒一次 360ms；指针跟随默认关闭 | 首次进入风险空态；当前文档会话最多一次 | reduced-motion/触屏/隐藏/失焦/卸载全停 | 无常驻 rAF；无监听泄漏；不遮挡按钮；槽高变化 0 | 中，建议后置 |
| M6 按钮反馈 | 复用 S5/`.wf-pressable`；按钮内文案或对勾；120ms | 真实成功/失败；超时还原 | reduced-motion 只切状态 | 按钮 rect 不变；键盘等价；提示全链 pointer-events:none | 低 |
| M7 字段进度线 | 可选；`::after` 2px，`scaleX(progress)` | 合法值落定 | reduced-motion 静态线；错误态隐藏 | 字段高度变化 0；不拦截点击；单位不折行 | 中低，预算不足先删 |
| M8 数字格式 | 非动效；展示层纯函数 + nullable/touched | 渲染/输入落定 | 不适用 | 空值≠0；年龄带单位；金额 nowrap；三语一致 | 独立切片 |

### 4.1 M1 的推荐 DOM 契约

- 指示器是 tablist 的绝对定位子节点，不参与 Tab 顺序。
- 初始状态直接写终态 transform，不播放首次入场。
- 激活时读取新 tab 相对 tablist 的 rect，统一写 `translate3d(x,0,0) scaleX(sx)`。
- 文本节点不添加 transform，不改变 tab 的 padding/width/height。
- 快速连点由 CSS transition 自然重定向；不维护 WAAPI 动画引用。
- 容器尺寸变化只重算终态；reduced-motion 下不加 transition 类。

### 4.2 M4 的推荐 CSS 契约

```css
.wf-lens-thumb {
  transform: translate(-50%, -50%);
}

@supports (scale: 1) {
  .wf-lens-thumb {
    transform: none;
    translate: -50% -50%;
    scale: 1;
    transition: scale var(--wf-dur-fast) var(--wf-ease-standard);
  }

  .wf-lens-track:active .wf-lens-thumb {
    scale: 1.06;
  }
}
```

- 不支持独立 `scale` 属性的旧浏览器保留原 transform，回退为静态 thumb，不跳位。
- 键盘路径不触发 `:active`，只保留当前刻度与里程碑静态强调。
- 不新增 `usePrefersReducedMotion` 实例；CSS 兜底已覆盖 transform 过渡。

### 4.3 M5 的停止条件

指针跟随若未来启用，必须同时满足：

- `pointer: fine`；
- 非 reduced-motion；
- 宿主可见；
- 输入未聚焦；
- 当前任务为风险空态；
- 单宿主最多一个待执行 rAF；
- pointerleave、blur、visibilitychange、任务切换、卸载全部取消；
- 静态形态是默认交付形态，关闭跟随不影响信息路径。

---

## 5. 推荐动效架构与状态机

### 5.1 技术分层

| 层 | 职责 | 推荐 |
| --- | --- | --- |
| 令牌层 | 时长、曲线、颜色、几何 | 复用 `--wf-dur-*`、`--wf-ease-*`；JS 时长复用 `MOTION_DURATIONS` |
| 样式层 | transform/opacity/color 过渡、reduced-motion 兜底 | M1/M2/M4/M6/M7 优先 CSS |
| 组件层 | 触发、测量、状态类、清理 | 不把显示值写入 store；不逐帧 setState 驱动装饰 |
| 浏览器 API 层 | 主题快照揭示 | 仅 M3 使用 View Transitions/WAAPI |
| 验收层 | 动画清单、几何、CLS、性能、降级 | 独立脚本 + 人工走查 |

### 5.2 统一状态机

```text
idle
  → pending       用户输入/显式激活，旧内容仍可读
  → running       只允许 transform/opacity/color 或既有数字/图表通道
  → settled       动画结束，类摘除，监听/rAF 清零

任意状态 → cancelled  新目标、卸载、宿主隐藏、reduced-motion、API 失败
cancelled → settled    直接写终态，不保留中间帧
```

- 新目标到达时取消旧回合，但以当前显示值为新起点。
- 不可见不是“暂停后继续”，而是**直接落值**；恢复可见不重播。
- 装饰动画不得延迟焦点、数据可达性或读屏播报。
- 同一宿主不得同时运行两个循环动画。

### 5.3 数字钩子的最小修复契约

`useAnimatedNumber` 应满足：

1. 首值、reduced-motion、非有限值、宿主不可见直接落值。
2. 每次 target/duration 变化都重置计时起点。
3. 新动画从 `displayRef.current` 起步，不从旧 target 起步。
4. cleanup 取消 rAF、清 timer、重置 `startRef`。
5. 结束帧精确等于 target；中间帧只进显示 state。
6. rAF 停摆由墙钟兜底收口。
7. 新增测试：第一段 360ms 未完成时重定向，第二段仍从当前显示值完整收敛到新 target。

### 5.4 主题切换的单通道决策

```text
reduced-motion → apply()
无 startViewTransition → apply() 直接落定
有 API → startViewTransition(flushSync(apply)) + 360ms 圆形揭示
ready 失败 → apply 已完成，静默结束
```

- View Transitions 路径不再挂 `.wf-theme-switching`。
- 颜色过渡路径不再启动 View Transitions。
- 按钮图标是否交叉淡化属于局部 120ms 反馈，不得扩大为第二层全屏效果。

### 5.5 性能预算

- 新增动画只改 `transform`、`opacity`、`color`；主题揭示沿用 `clip-path`。
- 动画帧内禁止读写布局；rect 测量集中在激活、ResizeObserver 与结束。
- 单宿主单 rAF；无常驻装饰循环。
- 单次交互 long task ≤50ms；目标帧率 ≥55fps。
- 主题切换按一个逻辑运动计数，但 DOM 动画数作为性能观测项记录。
- 空态→结果、任务切换、翻页、主题切换 `CLS=0`。

---

## 6. 动效验收脚本规格

### 6.1 建议文件与运行语义

- 文件：`scripts/check-p17-motion.mjs`。
- 零新依赖；复用仓库外 Playwright 驱动通道。
- 驱动缺失时输出 `SKIPPED` 并 exit 0，不得虚报 PASS。
- 有驱动而有断言失败时 exit 1。
- 不新增 npm scripts；命令直跑。

### 6.2 检查矩阵

| ID | 检查 | 断言 |
| --- | --- | --- |
| ME-A1 | 稳态动画 | 首屏落定后无 running 动画；无永久循环 |
| ME-A2 | 页面淡入 | 仅 `atlas-page-in`；120ms；opacity 0.6→1；两帧后无 running |
| ME-A3 | 导航指示器 | aria-hidden；pointer-events=none；只动 transform/opacity；不溢出 tablist；文本 rect 不相交 |
| ME-A4 | 导航语义 | 方向键只移焦；Enter/Space 激活；标签/副行/路由零变化 |
| ME-A5 | 主题单通道 | View Transitions 路径无 `.wf-theme-switching` 全树过渡；无 API 路径无圆形揭示 |
| ME-A6 | 主题终态 | `data-theme` 与 `arco-theme` 同步；500ms 后无 running；reduced-motion 无自定义揭示 |
| ME-A7 | 透镜反馈 | 按下 scale=1.06；释放 120ms 回 1；居中位移不丢；键盘步长正确；零重算 |
| ME-A8 | 风险槽高 | 空态/结果槽高差 ≤0.5px；操作区不换宿主；`CLS=0` |
| ME-A9 | 数字重定向 | 中途重定向从当前显示值继续；第二段不提前落值；终值精确 |
| ME-A10 | 按钮反馈 | 按钮 rect 前后不变；键盘与指针同状态；提示全链 pointer-events=none |
| ME-A11 | reduced-motion | 首帧时长 ≤0.01ms；两个 rAF 后无 running；数字终值；主题直切；角色零监听 |
| ME-A12 | 动画属性 | 新增动画 keyframes/transition 属性落在白名单；布局属性零命中 |
| ME-A13 | 清理 | pointerleave/blur/hidden/unmount 后无 rAF、无 listener 残留 |
| ME-A14 | 性能 | 无 long task >50ms；采样帧率 ≥55fps；DOM 动画数记录但不冒充逻辑运动数 |
| ME-A15 | 体积 | build 后 `dist ≤2,000,000 B`；产物完整性断言通过 |

### 6.3 采样方法

- 用 `document.getAnimations()` 获取 CSSAnimation/CSSTransition/WAAPI 动画。
- 用 computed style 校验 CSS 动画时长与曲线；本轮观察到 `getAnimations().effect.getTiming().easing` 对页面淡入返回 `linear`，而 computed style 正确返回 `cubic-bezier(0.2,0,0,1)`，因此不能只依赖单一 API。
- 在点击后 0/60/120/240/360/500ms 采样；reduced-motion 额外在两个 rAF 后采样。
- 用 `PerformanceObserver({type:"layout-shift"})` 记录 CLS；用 `longtask` 与帧时间记录性能。
- 对指针监听清理，优先使用 CDP `DOMDebugger.getEventListeners`；不可用时降级为代码审查 + 行为停止断言，并明确记录未测层。

### 6.4 白名单与基线排除

- 新增类：M1 指示器、M2 页面淡入、M4 thumb、M5 伙伴、M6 按钮反馈、M7 进度线。
- 既有允许通道：数字 rAF、图表路径、S1/S2/S9/S14/S16、主题 `clip-path`。
- 主题颜色过渡是待裁定基线，不应在修复前被新脚本误判为“新增动画”。
- 所有断言必须绑定类名或宿主，不能对全树 `*` 做“只允许 transform”的一刀切检查。

---

## 7. 冲突登记与规范修订建议

| ID | 冲突 | 严重度 | 建议裁定 |
| --- | --- | --- | --- |
| C-ME-01 | P17 新增 7,000 B vs 当前余量 662 B | 阻断 | 先回收 ≥8,000 B，或把新增预算改为净增量 ≤0 |
| C-ME-02 | M3 单通道要求 vs 现有主题颜色过渡 + 圆形揭示 | 高 | View Transitions 与颜色过渡互斥，选一条 |
| C-ME-03 | M5/CLS=0 vs 风险槽高 577→525 | 高 | 先固定槽内操作区，再增加交叉淡化 |
| C-ME-04 | 数字重定向规范 vs `startRef` 未重置 | 中高 | 修 hook，补快速重定向测试 |
| C-ME-05 | M4 scale vs thumb 居中 transform | 中 | 使用独立 translate/scale 或 CSS 变量合成 |
| C-ME-06 | reduced-motion“零动画” vs 0.01ms 过渡对象 | 中 | 按“无可见中间帧 + 两帧后归零”验收 |
| C-ME-07 | M1 WAAPI-first vs 体积与等宽 tab 现实 | 中 | 改 CSS-first；WAAPI 作为可选增强 |
| C-ME-08 | 同屏持续 ≤1 vs 主题 242 个 DOM 过渡 | 中 | 区分逻辑运动数与 DOM 动画数 |
| C-ME-09 | 令牌纪律 vs 主题 360/曲线字面量 | 中 | 复用 JS 常量与主题曲线令牌 |
| C-ME-10 | build 成功 vs 产物可能不完整 | 中 | 增加 build 后产物存在性断言 |
| C-ME-11 | 功能门禁超时 vs 独立探针可用 | 高 | 施工前重跑并定位；不得宣称功能基线通过 |

### 7.1 对 P17 设计规范的具体修订建议

1. §4.1 增加“体积回收前置条件”，并把 7,000 B 改为“回收后的新增预算”。
2. §2.3 M3 明确“View Transitions 与 `.wf-theme-switching` 互斥”。
3. §2.5 M4 明确 thumb 的 translate/scale 合成方式。
4. §2.6 M5 把指针跟随改为默认关闭，静态伙伴为默认交付。
5. §3.10 RiskEmptyStage 增加“操作区两态同宿主、槽高变化 0”的结构条款。
6. §5.2 motion 脚本增加 reduced-motion 两帧采样、数字重定向、主题单通道与风险槽高断言。
7. §5.1 A11/A12 将“动画属性白名单”限定到新增类与既有登记通道，避免全树误判。

---

## 8. 分阶段实施与回滚

### 阶段 0：基线冻结与回收

- 记录 `git status`、当前 dist 字节、构建日志与已知失败。
- 增加产物完整性断言。
- 复现或放弃旧 wasm 回收预期；只有实测回收才计入预算。
- 输出：基线报告 + 可用余量 + 回收清单。

### 阶段 1：正确性与主题收敛

- 修 `useAnimatedNumber` 重定向计时。
- 主题切换改为单通道。
- 重跑功能门禁；未通过不得进入视觉新增。
- 出口：数字终值与重定向测试通过；主题首帧无全树颜色过渡叠加。

### 阶段 2：低成本导航与操作反馈

- M2 页面淡入收敛。
- M1 2px 活动下划线。
- M4 thumb 按下反馈。
- M6 复用按钮内反馈。
- 出口：A1–A7、A11–A18 全绿；导航语义零变化。

### 阶段 3：空态与可选动效

- 先修风险空态槽高，再评估 M5 静态伙伴。
- M7 仅在体积余量充足时施工。
- 指针跟随默认关闭；若开启，独立验收监听与 rAF 清理。
- 出口：槽高变化 0、CLS=0、无常驻 rAF。

### 阶段 4：全量收口

- build、size、functional、zero-scroll、a11y、i18n 与 motion 脚本分通道出证。
- 亮/深、三语、色盲、reduced-motion、键盘、触屏人工复核。
- 输出变更文件、实测结果、失败/跳过项、降档与回滚清单。

### 8.1 回滚触发器

- `dist >2,000,000 B` 且回收后仍超限；
- 任一在册视口出现页根或槽溢出；
- 主题切换出现双通道或白屏闪烁；
- 数字重定向提前落值或终值不一致；
- reduced-motion 下出现可见中间帧；
- 风险空态槽高变化 >0.5px；
- 角色/指示器遮挡交互或造成 CLS；
- 功能门禁无法复跑通过。

---

## 9. 本轮验证记录与限制

### 9.1 已执行

| 命令/探针 | 结果 |
| --- | --- |
| `npm run build` | 成功；1401 modules；生产构建完成 |
| `npm run check:size` | 通过；10 文件；1,999,338 B；余量 662 B；wasm 387,258 B |
| `wasm-opt` 同参数复跑 | 387,258 → 387,258 B；未复现旧回收 |
| `.tmp-research/p17-motion-probe.mjs` | 任务切换、主题、透镜、数字、reduced-motion 采样完成 |
| `.tmp-research/p17-risk-probe.mjs` | 风险空态→结果槽高 577→525px，操作行 32px |
| `.tmp-research/p17-number-retarget-probe.mjs` | 探索性重定向采样；受 300ms 防抖与动作耗时影响，未作为缺陷唯一证据 |
| `node scripts/check-functional.mjs` | 失败/超时；首轮等待 `.atlas-page:not([hidden])` 20s 超时，10 分钟看门狗收口 |

### 9.2 诚实限制

- 未实施任何 P17 产品代码改动；本文结论是施工前工程裁定。
- 未完成 330 组零滚动、全量三语/双主题、读屏器与真实用户测试。
- 帧率、long task、CLS 的正式断言尚未落入脚本；本文给出的是验收规格，不是已通过的实测结果。
- 首次 build 后曾出现 dist 不完整，原样重跑恢复；根因未定位，已列为构建稳定性残留。
- 功能门禁超时根因未定位；独立探针可正常使用同一 dist，因此不能把该失败直接归因于动效。
- 角色指针跟随、M7 字段进度线未实现，也未实测。

---

## 10. 来源与关联文档

### 10.1 仓库内直接依据

- `docs/p17-design-spec.md`：M1–M8、体积预算、A1–A18 与实施顺序。
- `docs/p16-spec.md`：hero 恒挂载、不可见即落值、零滚动、功能一致性与评审红线。
- `docs/design-language.md`：静水账房原则、签名元素准入、动效三档三族。
- `docs/design-spec.md`：主题双通道、动效清单、reduced-motion 与组件规范。
- `docs/research-p17-reference.md`：参考站交互语言与既有运动模式。
- `docs/research-p17-visual-critique.md`：V1–V10 与 S1–S10 视觉适配建议。
- `docs/research-p17-systems.md`：官方设计体系对导航、滑块、反馈、减弱动效与数据可视化的约束。
- `docs/research-p17-prompt-method.md`：把规范转成可执行任务契约与独立验收的方法。

### 10.2 源码与脚本

- `src/App.tsx`、`src/components/hooks.ts`、`src/components/TaskSwitcher.tsx`、`src/components/lens/LifeLensTrack.tsx`。
- `src/components/BasicCalculator.tsx`、`src/components/advanced/MonteCarloPanel.tsx`、`ScenarioOverlayChart.tsx` 等图表宿主。
- `src/styles/global.css`、`src/data/defaults.ts`、`src/components/slots.tsx`。
- `scripts/check-size.mjs`、`scripts/optimize-wasm.mjs`、`scripts/check-functional.mjs`。

### 10.3 本轮临时证据

- `.tmp-research/p17-motion-probe.mjs` 与 `p17-motion-probe.json`。
- `.tmp-research/p17-risk-probe.mjs` 与 `p17-risk-probe.json`。
- `.tmp-research/p17-number-retarget-probe.mjs`。

> 临时证据目录已被 `.gitignore` 排除；正式施工应以仓库内新增验收脚本和归档截图为准，不把临时探针当作长期门禁。
