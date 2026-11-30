# P14 留白观感收敛 · 施工规范

| 项 | 值 |
| --- | --- |
| 性质 | 施工规范（四案例留白/构图收敛 + 空态小件自研 + 全矩阵复验协议） |
| 登记源 | `docs/p10fix-spec.md:392`（ZS-07）与 `:419`（R5 F-08 大视口下半留白 35–50%） |
| 输入 | `docs/research-p14-whitespace.md`（§1 几何实测 / §2 brief 盘点 / §3 判定面 / §5 手法映射） |
| 基线 | HEAD `2dfafcb`；改前几何基准 = 调研 §1 实测值（43.1–61.8% 空带）与 `gui-test-screenshots-p14-survey/` 14 张（不入库） |
| 方法依据 | 调研 §5.2 映射：C1 固定盒 / H2 共轴 / H3 负空间分组 / H5 显式列宽 / A2 固定窄列 / A3 不缩放 |
| 工作流边界 | 本工作流不执行 git commit/push/deploy——主会话收口 |

## §0 红线适用与裁决登记

**红线（全程适用）**：不装新依赖（`package.json` 与 `src/wasm/Cargo.toml` 零新条目）；空态构图自研（ADR-001 结论域，零新组件库）；本文档与其余改动文档零禁词；测试期望只许语义有意变更 + 独立推导登记，禁止为过测试改期望；零滚动契约（任何视口 ≥580px 高不得出现滚动容器/回退横幅/裁切，含 P13 判定⑥⑦横向口径）；改布局后全矩阵必须复验；四任务导航 + 副行描述零改动（用户点名保留）；令牌纪律（新配色/尺寸走既有令牌或补令牌并过 `npm run check:a11y` 64 组对比度门禁，禁直写色值）；在册机制零回退（单行省略+aria 全文兜底、幻影盒/HCLIP 白名单、档位树紧档/矮档语义）。

**冲突裁决登记**：
- C-1「两栏节奏」释义：H5/调研 B1 主阅读宽 640–760 纪律下，案例③ 裁决为「chip 行 + 阅读列」的**两段纵向节奏**（chip 行居列顶、阅读正文列 688），**非并排双栏**——E2 链条并排双栏涉档位树红线，禁改。
- C-2 标题必选件（A1）vs 零新键：空态最小完备集以「描述句兼任标题语义」落位（描述已含「缺什么+下一步」双分工，AP3 达成），零新文案键。
- C-3 空带消除 vs P1 填充风险（调研 §3.1 判定①）：四案例一律**不向空区填充内容**；收敛手段 = 锚定/定格/负空间语义移交（H3/C1），内容密度与信息零增减。

## §1 四案例收敛方案

### 案例① freedom 输出叶（槽内尾随空带 43.1–45.1%）

- **目标构图**：槽内从「明细定长栈上对齐 + 尾随空档」改为「明细数据组上对齐 + 组间负空间 + 口径注沉底锚定」——槽底缘恒由口径注收尾，尾随空档消失（C1 内容定格、外框留白；H3 负空间为组间语义）。
- **目标几何区间**：口径注行矩形底缘距槽盒底缘 ∈ [4, 20]px（由落点 `padding-bottom: var(--wf-space-3)` 结构性落 12px——注行沉底后 `margin-bottom: 0` 且槽链（`.wf-slot` / breakdown）无自带底距，缺容器底距则该距离恒 0 几何不可达，评审 F3 采纳）；槽内紧邻底缘尾随空带 ≤ 16px（同上底距区，结构性 12px）；组间空带（表尾→注顶）= 有意负空间，登记观测不设门禁（结构性：`.wf-slot { flex: 1 1 0 }` 吃定余高是 P10 骨架前提，`src/styles/global.css:966-973`）。
- **落点**：`src/styles/global.css` 新增（置于 `:1850` `.wf-output-breakdown` 基线块邻位；**整块 `@media (min-width: 768px)` 门槛化**——新选择器与紧档规则 `.wf-output-breakdown .wf-panel-note { margin-top: 2px }`（`global.css:1504-1506`，位于 `@media (max-width: 479.9px)` 块内：块开 `:1392`、闭 `:1507`）特异度同为 0-2-0（`>` 组合符不加特异度），无媒体条件则源序后者必胜、紧档将被 `margin-top: auto` 覆写（评审 F1）；门槛与 `hooks.ts:78` `NARROW_MEDIA_QUERY = "(max-width: 767.9px)"` 精确互补，480–767.9 段维持基线 `margin-top: 8px`（`global.css:1911-1915`）零触碰）：
  ```css
  @media (min-width: 768px) {
    .wf-output-breakdown {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      padding-bottom: var(--wf-space-3); /* 12px：注行沉底后注行底缘→槽底缘恒 12px（A1-2 [4,20] 带内）；缺此则距离恒 0 几何不可达（评审 F3） */
    }
    .wf-output-breakdown > .wf-panel-note {
      margin-top: auto;
      padding-top: var(--wf-space-2); /* 8px：注行与表尾最小间距（既有刻度令牌，§0 尺寸令牌纪律） */
    }
  }
  ```
- **既有行为保值**：紧档（≤480）注行外距 `margin-top: 2px`（`global.css:1504-1506`，位于 `@media (max-width: 479.9px)` 块内，块开于 `:1392`）——紧档注行保持紧贴表尾；锚定仅 ≥768 生效靠媒体门槛隔离而非级联（新选择器与紧档规则同特异度 0-2-0，源序后挂必胜——原「块内后挂同特异度覆盖生效」表述作废，评审 F1 采纳）；480–767.9 段维持基线 `.wf-panel-note { margin-top: 8px }`（`global.css:1911-1915`）零触碰；`.wf-output-breakdown` 全仓唯一宿主 = freedom 输出卡（`BasicCalculator.tsx:1209` 已核，grep 全仓唯一），pro 明细表不受涉（`.wf-amortize-table` 仅 `LoanPanel.tsx:150` 在用，非本宿主子树）；敏感性槽（`outSlot==="sens"`）无此包装零触碰（`BasicCalculator.tsx:1222-1240`，SlotPager 仅此分支 `:1238`）。
- **有意变更登记 IC-1**：freedom 明细槽注行沉底——构图重排，信息零增减；注行外距 2px→沉底仅 ≥768 生效（480–767.9 段零变化）；≥768 注行底缘新增 12px 底距（`padding-bottom`，A1-2 结构性落带）。

### 案例② risk MC 空态（三点分散 513–758px，槽中段空档 55.6–59.1%）

- **目标构图**：空态三点（图形/文案/运行钮）收敛为**垂直居中单列**——列宽定格 464px、三件共中心轴纵排（H2 共轴 + A2 固定窄列）、列块在槽盒内垂直居中（上空带≈下空带）。
- **目标几何区间**：三件中心横坐标极差 ≤ 8px；列盒宽 ∈ [304, 464]px；槽内上/下空带差 ≤ 24px（锚点钉死：上带 = 槽顶→stage 首件顶缘、下带 = stage 末件底缘→SlotPager 顶缘——SlotPager 空态恒渲染（`MonteCarloPanel.tsx:1282`）属槽内固定 chrome 不入居中带；不钉锚点则「紧邻底缘尾随带」与「stage 盒对称带」两种读数一挂一过，评审 F4 采纳）；S6 图形渲染尺寸 = 56×37.3（±0.5）不缩放（A3/AP4——签名元素本体红线，`docs/design-language.md:51`）；结果态 4 页等高互换零变化（SlotPager `total=4`，`MonteCarloPanel.tsx:1282`）。
- **落点**：`src/components/advanced/MonteCarloPanel.tsx:1269-1279` Empty 分支改渲染 §2 小件（结构见 §2）；`:1287-1296` `.wf-mc-actions` 行加 `{data ? … : null}` 条件（仅结果态/重运行态渲染）；空态态运行钮入列（同 `onClick={run}`、同 `loading/disabled`、同 `wf-pressable`）。`src/styles/global.css` 新增 `.wf-empty-stage` 块（§2）+ 紧档文案迁移（§3）。
- **既有行为保值**：`EmptyRulerArt` 本体与取色零改动（`EmptyRuler.tsx` 全文不动）；错误 Alert 分支、A8 live 区、seq 空态（`MonteCarloPanel.tsx:989`）不动——seq/accumulation/scenario 等 Empty 宿主为案例集外（调研 §4 未覆盖项），`.wf-slot .arco-empty` 系列规则保留。
- **有意变更登记 IC-2**：MC 结果空态由 arco Empty 改自研 stage（ADR-001 域内自研，零新库）；空态态运行钮从槽外固定行迁入空态列；首跑完成帧存在一次 stage↔actions 行交换布局位移（约 52px，与 A8 播报同帧——登记预期形态）。

### 案例③ principles 列宽 + 纵向节奏（61.8% 列内空带）

- **目标构图**：两段纵向节奏——顶 chip 行（单行不折）+ 阅读列 688 落地（H5；调研 B1 640–760 带内）；卡体从「撑满页框的空卡面」改「内容定格」，列内尾随空带出卡，余高以页底画布负空间呈现（C1；裁决 C-1：非并排双栏）。
- **目标几何区间**：列盒内容宽（computed width，getComputedStyle 口径）= 688 ± 4px（调研探针实证：现值 computed width 611.656 由 `margin-inline:auto` 取消 flex 拉伸后 shrink-to-fit=chip 自然宽所致；`boxSizing: content-box`，`width:100%` 落地后 content=688 → 派生 clientWidth=720、border-box=722；判定量必须同口径——原「内容宽（clientWidth）」标注有误：content-box 下 clientWidth=content+内距 32，改前 clientWidth 实为 644 而非 611.7，评审 F2 采纳）；卡内紧邻底缘空带 ≤ 16px；卡底→页底画布留白 = 观测登记不设门禁。
- **落点**：`src/styles/global.css:1171-1176` 容器查询块内 `.atlas-principles-body` 增 `width: 100%`（688 意图落为实际布局值）；`:1356-1359` `.atlas-page > .atlas-principles-body` 的 `flex: 1 1 auto; min-height: 0` 改 `flex: 0 0 auto`（内容定格；溢出上抛页级语义不变）。
- **既有行为保值**：E2 链条分页（`InsightsPanel.tsx:171` chainPerPage 2/3/4 档）零触碰——principles 无 `.wf-slot` 宿主（已核），定格不触发判定②′；chip 5 枚 zh 自然宽 611.7 ≤ 656 单行成立；en chip 行若折行为预期内分支（内容卡随内容长高、页内高度只减不增，无判定①风险），复验见 §5。
- **有意变更登记 IC-3**：principles 列宽 611.7→688 落地 + P10「阅读体撑满页框」拉伸语义退役（`:1355-1359` 注释同步改写；溢出上抛语义保留）。

### 案例④ pro 反向分页态（126px 切片填 513px 槽，45.4–50.4%）

- **目标构图**：分页槽盒定格致密——恢复 SlotBox 请求高下限语义（勿被 `.wf-slot` flex 拉满；H4 渐进披露正名 + C1），槽下余高以卡级负空间呈现；整叶态（1536×864，较优对照）零变化。
- **目标几何区间**：≥768 档槽盒高 = max(200, 内容高)，zh 预期 200（±4）、en 折行裕度上限 212；槽内内容可见高/槽盒高 ≥ 70%；整叶态口径注尾缘→pane 底基线 235.3px ± 8 零变化。
- **落点**：`src/components/advanced/ReversePanel.tsx:310` 分页分支宿主 `<div ref={hostRef}>` 增 `className="wf-reverse-paged"`；`src/styles/global.css` 新增：
  ```css
  @media (min-width: 768px) {
    .wf-reverse-paged .wf-slot {
      flex: 0 0 auto; /* 覆写 .wf-slot flex:1 1 0（global.css:966-973）——定格不下拉不满 */
      height: auto;   /* SlotBox 内联 minHeight:200（slots.tsx:48）保持下限语义 */
    }
  }
  ```
- **既有行为保值**：<768 窄档分页分支零触碰（F-02 修复语义保值）；`ReverseCard` 恒高卡、4 页切片结构（页 0/1 字段 ×3、页 2 算例、页 3 读数）零改动；守卫枚举 `.wf-reverse-card` 与判定④面板根断言不受涉（宿主 div 顶位不变）。
- **有意变更登记 IC-4**：pro 反向分页槽 flex 拉满退役（实测 513→200）；en 折行使槽至 212 为登记预期（非违例）。

## §2 空态构图小件 `.wf-empty-stage`（自研，零新依赖）

**结构**（MonteCarloPanel 空态分支，三件直挂、无新组件文件、无新 props）：

```tsx
<div className="wf-empty-stage">
  <EmptyRulerArt size={56} />  {/* aria-hidden 自带（EmptyRuler.tsx:20-21）；尺寸不缩放 */}
  <Text type="secondary" className="wf-empty-stage-desc">
    {returnMode === "bootstrap" ? t("mc.placeholderBootstrap") : t("mc.placeholder")}
  </Text>
  <Button type="primary" loading={running} onClick={run} disabled={running} className="wf-pressable">
    {t("mc.run")}
  </Button>
</div>
```

**CSS**（global.css 新增，紧邻 `.wf-mc-actions` 块 `:2043` 邻位）：

```css
.wf-empty-stage {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;      /* 三件共中心轴（H2） */
  justify-content: center;  /* 槽内垂直居中 */
  gap: var(--wf-space-4);
  text-align: center;
  width: 100%;
  max-width: var(--wf-empty-stage-w);
  margin-inline: auto;
}
```

**令牌**：间距走 `--wf-space-4`（16px，既有刻度 `global.css:29`）；宽度走新令牌 `--wf-empty-stage-w: 464px`（§4，A2 宽档 464 落位）；文案色走 `--wf-text-secondary`（对白 5.18 / 页底 4.86，`check-a11y-contrast.mjs:124/:137` 在册对）——零新色令牌、零直写色值。

**三语文案键清单（零新键）**：

| 键 | zh-CN | zh-Hant | en | 状态 |
| --- | --- | --- | --- | --- |
| `mc.placeholder` | `zh-CN.ts:520` | `zh-Hant.ts:480` | `en.ts:598` | 复用 |
| `mc.placeholderBootstrap` | `zh-CN.ts:539` | `zh-Hant.ts:497` | `en.ts:620` | 复用 |
| `mc.run` | 在册 | 在册 | `en.ts:586` | 复用 |

零新键 → `npm run check:i18n` 预算零增量；标题键不增（裁决 C-2）。

## §3 零滚动与档位影响面

| 改动 | 判定风险（调研 §3.1） | 档位分支复核清单 |
| --- | --- | --- |
| ① 注行锚定 | 高度零增（槽内重排；`padding-bottom` 落于 flex 吸收的余高内，槽占用高不变）：①页根溢出不涉；②′枚举基零变化；⑦不涉（注行全宽在列内） | 1366×768 矮档 + 1536×864 标准档各跑 A1 判定式；紧档 375×667 确认锚定块门槛化生效——`@media (min-width:768px)` 内规则在 <768 不命中，注行仍 `margin-top:2px`（`global.css:1504-1506`）紧贴表尾（原「`:1505` 后挂覆盖仍生效」断言作废：同特异度下源序对新规则必胜，隔离只能靠媒体条件，评审 F1）；深矮档套件（`:2827-2854`）断言零变化（原 `:2827-2860` 尾行漂移，块实闭于 `:2854`，修订自查更正） |
| ② stage 入列 | 槽内空态块 82.3→≈152px（+70，槽 535 裕度足）：②′零容差需验紧档；⑦横向——居中列远离右缘，零溢出预期；⑥不涉 | 紧档预算算式登记：图 37.3 + gap 16 + 文案 en 3 行 51 + gap 16 + 钮 32 = 152.3 ≤ 槽 200−pager 28−caption 裕度 ✓；紧档文案 caption 12/17 **等值迁移**（IC-5，见下）；`--quick` 60 组含 MC 空态格逐格过 |
| ③ 列宽+定格 | 横向 +76.3px（645.7→722 border-box）：⑥ doc 横溢、⑦ 右缘挂起、② P2 hidden 检查面各验；纵向内容定格后页内高度只减不增，①零风险 | 1366×768（矮档）+ 1536×864（标准）× zh/en 四格；en chip 折行分支：折行后卡高 +≤32px（内容卡，无溢出路径）；紧档 <768 容器查询不生效零触碰 |
| ④ 槽定格 | 槽 513→200：②′纵向零容差主风险（zh 内容 ≈154，裕 46px；en 折行裕 ≈20–30px 已入 IC-4 登记带）；E5 面板根可见性：宿主顶位不变零风险 | ≥768 档专用（媒体条件隔离，<768 零触碰）；全矩阵 pro:radio 分支（1366×650 en 在册预算行 `pane 343` 语义不受涉——槽 200 < 343）+ 768×700 类短宽格复验；4 页逐页切换槽高恒定 ±0 |

**IC-5 紧档等值迁移**：`global.css:1486-1492` `.wf-slot .arco-empty-description` 紧档 caption 12/17 规则保留（其余 Empty 宿主仍用），紧档块内**新增** `.wf-slot .wf-empty-stage-desc { font-size: var(--wf-text-caption); line-height: 17px; }`（同值迁移，MC 一宿）——缺失即紧档空态文案回退 14px 档致预算违例，列入零回退清单。

**回退横幅红线**：四案例均不向内容栈加高（①重排 / ②槽内裕度 / ③只减 / ④只减）——守卫（`src/App.tsx:121-204`）触发预期为零；验收逐状态断言 `wf-fallback-banner` 不在位（沿调研协议）。

## §4 令牌增补清单

| 令牌 | 值 | 用途 | 对比度门禁 |
| --- | --- | --- | --- |
| `--wf-empty-stage-w` | 464px | ② 空态列宽（A2 宽档） | 尺寸令牌不涉对比度；`:root` 尺寸区（`global.css:26-48` 邻位）挂载，主题无关零深色覆盖 |

零新色令牌：② 文案/图形/钮全部复用在册令牌（`--wf-text-secondary` / `--wf-text-tertiary`（EmptyRulerArt 内部既有）/ 主钮既有样式）→ `check-a11y-contrast.mjs` PAIRS 保持 64 组（本会话 `node -e` 计数实测 64），`npm run check:a11y` 零增项零改动。禁直写色值适用全程。

## §5 验收协议

**四案例判定式**（测量沿调研协议：playwright-core + chromium、`node serve-dist.mjs dist 4199`、`wf-lang`/`wf-theme` addInitScript、挂载选择器可见 + 1500ms 落定；脚本入仓库外 scratch，不入库；每状态断言回退横幅不在位）：

| 编号 | 判定式（目标区间） | 视口×语 |
| --- | --- | --- |
| A1-1 | 槽内紧邻底缘尾随空带 ≤ 16px（改前 331.2/390.0） | 1366×768 zh；1536×864 zh |
| A1-2 | 口径注底缘距槽盒底缘 ∈ [4, 20]px | 同上 |
| A2-1 | \|x 图标中心−x 文案中心\| ≤ 8 且 \|x 文案中心−x 钮中心\| ≤ 8（改前 513–758 互距） | 同上 |
| A2-2 | stage 列盒宽 ∈ [304, 464] | 同上 |
| A2-3 | \|（槽顶→stage 首件顶缘）−（stage 末件底缘→SlotPager 顶缘）\| ≤ 24（下带锚点 = SlotPager 顶缘，钉死定义见 §1 案例②） | 同上 |
| A2-4 | EmptyRulerArt 渲染 56×37.3 ± 0.5 | 同上 |
| A2-5 | 结果态冒烟：点运行一次，槽高页间互换 ±0、SlotPager 4 页（运行后态首轮覆盖一张，P13 §B-2 盲区同口径） | 1366×768 zh |
| A3-1 | 列盒 computed width ∈ [684, 692]（改前 611.656 同探针口径；content-box 下派生 clientWidth=720 / border-box=722 非判定量，评审 F2） | 1366×768 zh/en；1536×864 zh |
| A3-2 | 卡内紧邻底缘空带 ≤ 16px（改前 474.4） | 同 A3-1 |
| A4-1 | 槽盒 clientHeight ∈ [200, 212]（zh 预期 ≤204；改前 513） | 1366×768 zh/en |
| A4-2 | 槽内内容可见高/槽盒高 ≥ 70%（改前 24.6%） | 同 A4-1 |
| A4-3 | 整叶态对照：口径注尾缘→pane 底 235.3 ± 8 零变化 | 1536×864 zh |

**全矩阵复验（改布局后必须）**：`npm run build`（tsc --noEmit 先行）→ `node scripts/check-zero-scroll.mjs --quick`（60 组零失败）→ `node scripts/check-zero-scroll.mjs --full`（在册 300 组 + 低于下限档 30 组独立桶零失败，摘要 `phantomWhitelisted=0` 且 `hclipWhitelisted=0`）→ `npm run check:a11y`（64 组通过）→ `npm run check:i18n`（零增量）。判定 FAIL 处置沿 `docs/p13-spec.md` §4 三路径（真缺陷改产品 / 误杀三段证据入白名单 / 禁放宽阈值），**禁改判定式期望值**（测试纪律）。

**取证**：改后四案例截图入 `gui-test-screenshots-p14/`（zh+en × 1366×768/1536×864 × 四案例 ≈16 张，沿 p12 取证惯例入库）；改前参照 = `gui-test-screenshots-p14-survey/`（不入库）。

**在册机制零回退清单**：单行省略+aria 全文兜底（本轮零新增省略用法）；`PHANTOM_WHITELIST` 2 条目零新增（`zero-scroll-check.mjs:125`）；`HCLIP_WHITELIST` 空册零入册（`:134`）；档位树 `hooks.ts:126/:148`、`chainPerPage`（`InsightsPanel.tsx:171`）语义不变；守卫枚举（`App.tsx:160-163`）不变；MC SlotPager 4 页与槽等高互换不变；紧档/深矮档注行外距与空态 caption 档保值（IC-5，案例① 锚定块经 `@media (min-width:768px)` 门槛化隔离）；E2 链条分页不变；四任务导航 + 副行描述零改动（K1）。

## §6 施工顺序

1. **S1 令牌**：`--wf-empty-stage-w` 挂载（§4）——独立无风险先行。
2. **S2 案例②**：stage JSX + `.wf-empty-stage` CSS + `.wf-mc-actions` 条件化 + IC-5 紧档迁移——改动面最大先行（自包含于 MC 面板）。
3. **S3 案例①**：注行锚定 CSS（整体 `@media (min-width:768px)` 门槛化 + `padding-bottom` 底距，含紧档保值确认）。
4. **S4 案例④**：`wf-reverse-paged` 类名 + 定格 CSS。
5. **S5 案例③**：列宽 `width: 100%` + 定格 `flex: 0 0 auto`（横向判定面最敏感，收尾落地）。
6. **S6 验收**：每案例落地后即时 `--quick` 冒烟；五步齐后按 §5 全序复验 + 四案例判定式 + 截图取证。
7. **回退闸**：S2–S5 相互独立，任一案例 FAIL 时单独回退该案例（不牵连他案）；②FAIL 优先检查 IC-5 迁移缺失；④FAIL 按 IC-4 登记带（212）复核后走 P13 §4 路径。
8. **收口**：本工作流止于规范+验收产物；git commit/push/deploy 由主会话执行。

## §7 评审意见处置表（独立评审 findings 修订轮登记）

> 登记约定：逐条登记独立评审意见的裁定与处置；「不改」项给足理由。证据均为修订会话实读（路径＋行号），与 §1–§6 修订落点一一对应。

| 编号 | 级别 | 意见摘要 | 裁定 | 处置 | 关键依据（本会话实读） |
| --- | --- | --- | --- | --- | --- |
| F1 | 阻塞 | 案例①「紧档块内后挂同特异度覆盖生效」断言与级联事实冲突：新规则置于 `:1850` 邻位且无媒体条件，与紧档规则同特异度（0-2-0），源序后者胜 → 紧档被 `margin-top:auto` 覆写，违反 IC-1 与零回退登记，§3 原验收断言必挂 | 成立 | **吸收**：落点两规则整体包 `@media (min-width: 768px)`（与 `hooks.ts:78` 窄档查询精确互补，480–767.9 维持基线）；§1 既有行为保值 / §3 checklist 原断言改写；§6 S3 同步 | 紧档规则 `global.css:1504-1506` 实在 `@media(max-width:479.9px)` 块内（块开 `:1392`、闭 `:1507`）；`.wf-panel-note` 确为 breakdown 直接子（`BasicCalculator.tsx:1209/:1213/:1217`，span 内联 `display:inline-flex` 不挡 margin）；breakdown 基线 `:1850-1852` |
| F1-附带 | 登记项 | 「breakdown 转 flex 后表首 `margin-top:4px`（`.wf-amortize-table :1917-1919`）不再与容器 margin 折叠、表体下移 ~4px」应入 IC-1 | **不成立** | **不吸收**：`.wf-amortize-table` 全仓仅 `LoanPanel.tsx:150` 在用（pro 页贷款摊销表，非 breakdown 子树，grep 全仓单命中）；freedom 明细首子 = Arco `Descriptions`（`BasicCalculator.tsx:556-561`），其根无 top margin（arco Descriptions 样式根级无 margin；项目 override `global.css:993-1014` 仅 padding；紧档 `:1475-1477` 显式 `margin-top:0 !important`）；breakdown 自身 `margin-top:8px` 作为 `.wf-slot`（display:flex）的 flex item 外距，改前改后均不参与折叠——「~4px 位移」无事实载体，IC-1 无需新增登记 | 同左 |
| F2 | 阻塞 | 案例③ A3-1 测量口径错位：content-box 下 `width:100%` → content=688、clientWidth=720，[684,692] 必挂或诱导改 padding 凑数；「改前 611.7」是 computed width 而非 clientWidth（改前 clientWidth=644），同一行口径名与基线值分属两个量 | 成立 | **吸收**：A3-1 改「列盒 computed width ∈ [684, 692]」（与改前 611.656 同探针口径）；§1 案例③「内容宽（clientWidth）」标注同步改 computed width，clientWidth=720 / border-box=722 转为派生值登记 | 卡样式 `padding:16px`+`border:1px`（`global.css:709-715`）；探针 `boxSizing:content-box, width:611.656`（调研 `research-p14-whitespace.md:70`）；改前 border-box 645.7（调研 `:66`）；§3 自写「645.7→722」与原 A3-1 自相矛盾；全局 `box-sizing:border-box` 规则不存在（仅 `:587/:889/:931` 局部在用） |
| F3 | 阻塞 | 案例① A1-2 [4,20] 按规范自身 CSS 不可达：明细分支无 SlotPager（`BasicCalculator.tsx:1199-1240`），breakdown 为槽内末位 flex 子，`flex:1 1 auto` 吃满余高 + 注行 `margin-top:auto` 沉底且 `margin-bottom:0` + 槽链无底距 → 距离恒 0，验收必挂或诱导加未登记偏移 | 成立 | **吸收**：新块补 `padding-bottom: var(--wf-space-3)`（12px）入同媒体门（随 F1 一并门槛化）；A1-2 带 [4,20] 保持，结构性落 12px；§1 目标几何标注结构来源 | SlotBox 裸 `.wf-slot` 无 padding/border（`slots.tsx:44-51`、`global.css:966-972`）；SlotPager 仅 sens 分支（`:1238-1239`）；`.wf-panel-note` 基线仅设 margin-top（`:1911-1915`） |
| F4 | 协议缺陷 | 案例② A2-3「上/下空带差」未钉锚点：SlotPager 空态恒渲染（`MonteCarloPanel.tsx:1282`）+ `.wf-slot-body` gap4（`global.css:979`）使「紧邻底缘尾随带」与「stage 盒对称带」两种自然读数一挂一过，协议不可确定性执行 | 成立 | **吸收**：钉死「下带锚点 = SlotPager 顶缘、带取内容件缘距」（§1 案例② + A2-3 行同步）——居中成立时差值恒 ≈4（gap），失居中则差值≈余高全量被拦；§2 CSS 与 MC 面板结构零改动 | Empty 分支 `:1272-1278`；`.wf-mc-actions` `:1287-1296`；stage `flex:1 1 auto` + `justify-content:center`（§2 自带） |
| F5 | 引用瑕疵 | §5 白名单行号漂移：`:31/:40` 为文件头判定⑥⑦注释行；声明实体在 `:125/:134` | 成立 | **吸收**：行号改 `zero-scroll-check.mjs:125` / `:134`；实质内容「2 条目 / 空册」复核不变，与调研 `:134` 引用同源 | `:125` = `PHANTOM_WHITELIST = [".wf-segbar input", ".wf-adv-seg input"]`；`:134` = `HCLIP_WHITELIST = []`；`:31/:40` 为头注文字 |

**修订轮自查登记**（修订后全文执行）：
- **禁词**：修订前基线 `grep -icE <13 词面正则>` → 0 命中；修订后同命令复扫 → 0 命中（exit 1）。正则沿任务书铁律行（载体 `.zcode/p14-workflow.ts` FORBIDDEN 常量，13 词面：来源品牌词＋材质/动效隐喻词），词面本身不落本文（先例 p10fix-spec A-6 行同约束）。
- **目标几何可执行性**（逐条走查，全部测量锚唯一、带可达）：A1-1 紧邻底缘带 = `padding-bottom` 区恒 12 ≤ 16（结构性）；A1-2 = 12 ∈ [4, 20]（结构性，验收视口 1366×768 / 1536×864 均 ≥768 命中门槛内规则）；A2-1 / A2-2 / A2-4 判定量与 CSS 未受修订影响；A2-3 锚点钉死后唯一读数 = stage 内上带 vs（stage 内下带 + gap 4），居中成立恒 ≈4 ≤ 24、失居中差值≈余高全量即拦；A3-1 computed width 688 ∈ [684, 692]，与改前 611.656 同 getComputedStyle 口径；A3-2 / A2-5 / A4-1..A4-3 判定量未受本轮修订影响。
- **自查衍生更正**（非 findings 驱动）：① §3 深矮档套件行号 `:2827-2860` → `:2827-2854`（块实闭于 `:2854`，`:2855` 起为 P12 注释，实读更正）；② 新块 `padding-top: 8px` 直写值改 `var(--wf-space-2)`（取值不变），新增 `padding-bottom` 用 `var(--wf-space-3)`——对齐 §0 尺寸令牌纪律与 §2 先例（`var(--wf-space-4)`）。
