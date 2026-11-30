# P13 实现规范：zero-scroll-check 横向静默裁切测量口径扩册——doc 级横溢⑥ + 元素级可见裁切⑦ + hidden-x 边界登记

| 项 | 值 |
| --- | --- |
| 文档性质 | 实施规范（施工蓝图；本文档轮次零施工，不改任何产品代码与脚本） |
| 输入物（起草会话全读） | `docs/research-p13-hclip.md`（158 行全读：残余盲区三分类、误杀源五类、判定设计三档、白名单先例三要素）、`scripts/zero-scroll-check.mjs`（410 行全读）、`scripts/check-zero-scroll.mjs`（235 行全读）、`docs/p12-spec.md`（附 C F1/F4/F7–F7-e/F19 :272-:284、§6.1 :159-165、§6.2 :170、A-9 :217、门禁读数 :287）、`docs/p10-spec.md`（§9-A1 :349-351）、`package.json` / `src/wasm/Cargo.toml`（依赖段） |
| 基线实测（起草会话实跑，2026-11-30，HEAD b21fae3 工作树） | `node -e "import('./scripts/zero-scroll-check.mjs')..."` → `{"VIEWPORTS":10,"LANGS":3,"TASKS":5,"THEMES":2,"BELOW_FLOOR":1,"exports":[七项齐全]}`——矩阵数学 quick=2×3×2×5=60 / full=10×3×2×5=300 成立；依赖基线实读：package.json dependencies **7 条**、Cargo.toml [dependencies] **8 条**（B-5 以 diff 为空为验收锚）。**未复跑项如实登记**：`check-zero-scroll --quick/--full` 本轮未跑（在案门禁读数 = docs/p12-spec.md:287：--quick 60 组 0 失败 263s、--full 330 组 0 失败 973s、幻影盒白名单计数 0，2026-11-29 终版构建）；矩阵实测归施工轮 §6 |
| 范围红线 | ①零新依赖：package.json 与 Cargo.toml 均零新条目（本轮改动面仅两 .mjs 脚本，playwright-core 仍走仓库外 createRequire）；②测试期望纪律：零测试期望变更（本轮不触任何测试）；③测量口径变更纪律：新判定拦截既有绿组须逐例裁决（§4），禁止放宽阈值糊过；④在册机制零回退：「单行省略＋aria 全文兜底」（② hidden 载体自判 :167）与幻影盒白名单（PHANTOM_WHITELIST :102 + 三步判定序 :138-154）语义逐行保持；⑤四任务导航 + 副行描述设计零改动（不触 TaskSwitcher 与 atlas.nav.*Desc）；⑥工作流不执行 git commit/push/deploy——主会话收口；⑦文档零禁词（B-5 复扫） |

---

## §0 冲突与裁决登记（施工不得绕开本表）

| # | 冲突/歧义 | 裁决 |
| --- | --- | --- |
| C-1 | 任务书编号「新增判定③④⑤」与在册判定序撞号：`scripts/zero-scroll-check.mjs:20-27` 已注册 ③主区禁内滚（违例前缀 P3，:194）/④pro 面板根（P4，:208）/⑤提示不遮挡（P5，:220）；P6 前缀亦被 belowFloor 收尾断言占用（:295/:298） | 新判定取册号 **⑥**（doc 级横溢 = 任务书「③横溢页级」）与 **⑦**（元素级可见裁切 = 任务书「④」）；违例前缀取 **P7/P8**（判定册号与违例前缀解耦，防 P3–P6 撞号）。任务书「⑤hidden-x 容器裁切」= 在册 ② hidden 分支（F-12，:160-177）——**零新增、仅边界登记**（§1.3） |
| C-2 | 「③横溢页级」落点歧义：页根级横向已被 F-12 ① 在册（:122-130），页级重判零增量 | ⑥ 按 **doc 级**（`document.documentElement`）落——闭合调研在册残余盲区 2 的非 fixed 部分（body 直挂元素、`.atlas-page` 兄弟层）；fixed portal 不参与 document.scrollWidth，属构造性覆盖边界（随判定注释登记） |
| C-3 | 任务书摘要字段名 `hclipWhitelisted` vs 调研 §4 建议常量名 `VIEWPORT_CLIP_WHITELIST` | 字段名沿任务书 `hclipWhitelisted`；常量同名化 `HCLIP_WHITELIST`（册名与字段同源，防两套称呼漂移） |
| C-4 | 元素级判定与在册 ② 横向内滚兜底（auto/scroll 为显式可见机制）的双计错位：滚动可达内容被 ⑦ 挂 = 可达误判静默 | ⑦ 豁免序含「② 计挂容器祖先豁免」（§1.2 第 4 步）；hidden 祖先**不豁免**——hidden 裁切即静默本体，双旗为证据冗余非误杀（B-2 断言依赖双旗） |

## §1 判定扩展（assertNow 逐条；承载 = pageStepFn 字符串化注入面，全部字面量内置）

### §1.1 新增⑥ doc 级横溢（误杀率最低，直接入册）

- **断言位置**：assertNow 内 ① 横向块（:122-130）之后并列新增；与 ① 并列不替代。
- **判定表达式**：`document.documentElement.scrollWidth > window.innerWidth + 2` → 挂。
- **豁免条件**：仅 belowFloor 收窄一条（与 ① :123-126 同构）：`belowFloor && page.classList.contains("wf-fallback-scroll")` 在位 → 放行（回退档滚动显式可达，非静默）；无 ellipsis 祖先豁免——doc 级测文档几何，省略载体盒越出视口属真溢出，与 ① 页根口径一致；fixed 元素不参与 document.scrollWidth（构造零误杀）。
- **违例文案格式**（两条，与 :125/:128 逐字段同构）：`P7文档横向溢出 ${document.documentElement.scrollWidth}>${window.innerWidth}`；belowFloor 无回退类时 `P7文档横向静默裁切 ${同上}>${同上}（无 wf-fallback-scroll）`。

### §1.2 新增⑦ 元素级可见裁切（误杀率最高，四重护栏 + 豁免序后生效）

- **断言位置**：骑乘 ② 现行枚举循环（`page.querySelectorAll("*")`，:134）同一体内新增分支——不二次枚举；`belowFloor && wf-fallback-scroll` 在位 → 整分支跳过（收窄同 §1.1）。
- **判定表达式（按序短路；顺序即性能闸——祖先链 walk 只对已满足挂起条件的稀缺候选执行）**：
  1. 可见性三重门：`rect.width > 0 && rect.height > 0 && el.offsetParent !== null`（display:none/[hidden] 子树按构造出局——pro/risk 跨叶常驻 hidden 面板零负担）；
  2. 挂起条件：`rect.left < vw && rect.right > vw + 2`（vw = `window.innerWidth` 判定内自取；右缘单轴——在册全部横向案例 [13]/[16b]/F1/F4/F7-b/e 的共同受害轴；整体离屏 `left ≥ vw` 不拦、`width = 0` 不拦）；
  3. ellipsis 祖先链豁免（§1.4 表达式，walk 自 el 起）命中 → 跳过，**不计数**（构造性豁免）；
  4. ② 计挂容器祖先豁免：walk（自 el 起、含 el 自身）存在祖先 `computed overflowX ∈ {auto, scroll}` 且 `scrollWidth > clientWidth + 2` → 跳过（该缺陷已由 ② 横向内滚 :158 计挂——防双计、防可达内容误判静默，C-4）；
  5. `HCLIP_WHITELIST.some(sel => el.matches(sel))` 命中 → `window.__zs.hclipWhitelisted += 1`，跳过（计数语义 = 已满足挂起条件而被白名单豁免，与 phantomWhitelisted :148 同语义）；
  6. 其余 → 挂。
- **违例文案格式**：`P8元素级横向裁切 <${el.tagName.toLowerCase()} class=${(el.className||"").toString().slice(0,40)}> right=${Math.round(rect.right)}>vw=${vw}`——自带几何读数，供 §4 逐例裁决直接引用。
- **不接幻影盒白名单**：其补救对象（不可见 input 自身盒）被第 1 步可见性门按构造排除；组件命中盒（label）作为可见元素按自身几何受检——PHANTOM_WHITELIST「只豁免隐藏 input 自身盒、不豁免任何可见元素」（:91）语义原样保持。
- **已登记边界（先实证再扩，同调研 §4-2 纪律，本轮零预扩）**：`visibility:hidden` 元素 offsetParent 非 null、第 1 步逮不住——首跑出现先例再补门；「容器不溢出而子级越视口」的双计残余——先实证再扩。

### §1.3 hidden-x 容器裁切 = 在册 ② hidden 分支：逐行零 diff + 两条边界登记

现行 `scripts/zero-scroll-check.mjs:160-177` 零改动。判定表达式（在册原文）：`scrollWidth > clientWidth + 2 && computed overflowX === "hidden"` → 存在直接子级 `cr.right > er.right + 2`（:169-172）才挂。豁免条件：computed `textOverflow === "ellipsis"` 载体自判（:167，carrier>span 两层同判——在册「单行省略＋aria 全文兜底」机制本体）。违例文案格式：`P2横向静默裁切 <tag class=…> ${scrollWidth}>${clientWidth}`（:174）。**两条已知边界登记为下一轮候选、本轮零代码增量**：直接子级一层判定（:169）对更深裁切链不敏感；块级省略载体若现三层结构则 :167 两层同判漏豁免——均须先有实证案例再扩，禁止预防性递归/三层扩。

### §1.4 ellipsis 意图豁免的表达式定义（⑦ 专用；② 既有载体自判零回退）

```js
// ⑦ 祖先链豁免：el 至页根（stop，防走全文档）逐级查 computed text-overflow:ellipsis，
// 任一命中即「单行省略＋aria 全文兜底」在册机制本体 → 跳过 ⑦（不计数）。
const inEllipsisCarrier = (el, stop) => {
  for (let n = el; n && n !== stop; n = n.parentElement) {
    if (getComputedStyle(n).textOverflow === "ellipsis") return true;
  }
  return false;
}; // 调用：inEllipsisCarrier(el, page)；page = assertNow 既有 :109 页根引用
```

三通道区分（审计口径）：可见性门出局 / ellipsis 与 ② 祖先豁免（**零计数**）/ 白名单豁免（**+1**，§2.2 管道可查）——静默豁免零容忍。

### §1.5 与幻影盒白名单的合并或分册决策：**分册**

`HCLIP_WHITELIST`（⑦ 专用）与 `PHANTOM_WHITELIST`（:102）分册，理由四条：①匹配对象不同（可见元素 vs 不可见 input 自身）；②豁免机制不同（跳过判定 vs 改测命中盒几何）；③合并会令 `.wf-segbar input` 等幻影条目被 ⑦ 的 `matches()` 误消费，而不可见 input 本就被 §1.2 第 1 步排除——合并零增益、徒增耦合；④计数管道独立（`phantomWhitelisted` / `hclipWhitelisted` 分列，§3），审计互不稀释。治理沿 :88 保守默认先例：**空册合入**，新增条目先补证据注释再施工。

## §2 白名单机制

### §2.1 登记格式（三段缺一不可，沿 :97-102 幻影盒先例同形）

```js
// 判定⑦ 视口右缘裁切豁免白名单（本函数字符串化注入页面、闭包常量不随行——
// 白名单以字面量内置函数体，:97-98 先例同款约束）。条目格式（三段缺一不可）：
//   "selector" —— 豁免轴（right；left 预留本轮未启用）｜证据：docs/pXX-spec.md:行
//   ＋实测几何（视口档/语言、right−vw Δpx、成因一句话）｜豁免范围：仅判定⑦该轴，
//   ①/②/②′/⑥ 不豁免。保守默认：白名单外命中照挂，先补条目+证据再施工（:88 同款）。
const HCLIP_WHITELIST = [];
```

- **证据注释要求**：每条目必须含 (a) 来源 finding/裁决的 spec 行号；(b) 实测 Δpx + 视口档 + 语言；(c) 成因一句话（为何属测量口径而非产品缺陷）。缺任一段不合入。
- **匹配语义**：`el.matches(sel)` 整元素匹配（非命中盒、非子级）——豁免粒度 = 元素级；白名单只豁免列明轴，不豁免其余判定。

### §2.2 计数管道输出字段（沿 :148/:302/:369/:389 幻影盒五站先例同构）

| 站 | 位置（现行行号） | 增量 |
| --- | --- | --- |
| 页面累计 | `window.__zs` 初始化 :239 | 增 `hclipWhitelisted: 0` |
| 逐态累计 | §1.2 第 5 步 | `(window.__zs.hclipWhitelisted \|\| 0) + 1` |
| done 帧出参 | :246 与 :302 两处 out | 增可选字段 `hclipWhitelisted: number`（读自 __zs 随清理；返回契约向后兼容增列） |
| 逐组 record | runSweep :361/:369/:373 | 增 `record.hclipWhitelisted`（缺省 0 向后兼容） |
| 汇总聚合 | runSweep 返回 :389 | 增 `hclipWhitelisted: all.reduce(...)`——**仅在册组聚合**；belowFloor 桶逐组 record 携带、汇总不聚合（沿 phantomWhitelisted 同口径） |

## §3 check-zero-scroll.mjs 输出扩展

- 控制台汇总行（:204-206）：`幻影盒白名单计数` 之后增 `、横向裁切白名单计数 ${summary.hclipWhitelisted}`。
- 摘要 JSON（:216-223）新增字段：`hclipWhitelisted: number`（全在册组白名单豁免计数，§2.2 管道聚合）——**纯增量**；既有 `mode / groups / failedGroups / phantomWhitelisted / belowFloorGroups / elapsedSec` 逐字段零变化。
- exit 判定（:228）零变化：白名单命中只计数不判挂、永不影响 exit；SKIPPED 分支 JSON（:111）零变化（环境缺驱动短路，无计数语义）。
- 失败组输出（:207-214）零格式变化：P7/P8 违例经既有 state+issue 通道逐条列出（issue 文案自带几何，§1.1/§1.2）。

## §4 已知绿组风险面：--quick 60 组与 --full 330 组在新口径下的预期

- 基线：在案门禁读数（docs/p12-spec.md:287）两组档 0 失败、幻影盒白名单计数 0。施工后预期：**--quick 60 组与 --full 330 组均 0 失败、hclipWhitelisted = 0**。逐判定预期：
  - ⑥ doc 级：预期零拦截。依据——在册矩阵零页根横向溢出（F-12 --full 330 组零失败在案）；doc 级增量源（body 直挂元素 / `.atlas-page` 兄弟层）在册无先例；wasm 引导失败 Alert 与回退横幅均在页根子树内；belowFloor 档经 §1.1 收窄放行。
  - ⑦ 元素级：预期零拦截，已知风险面四类（首跑逐类核查）：(1) 375 窄档 segbar 省略 chip——F4 修复态 chip 161/149 < 行宽、barRight=359 ≤ 359（docs/p12-spec.md:275），chip 盒不越视口、chip 内文字走 §1.4 祖先豁免；(2) en pro 375 页签 header-title——F7-b 修复态均分封宽 + 单行省略（:279），title 盒 right ≤ 行宽 100%、文字走祖先豁免；(3) 768×1024 en pro 统计表——F7-e 修复态值列 92px/111px ≥ 文本（:282），结构裁切已由 ② hidden 通道归零；(4) 未枚举形态（visibility:hidden、sticky 等）——在册无先例，--quick 首跑裁决。
- **拦截处置路径（逐例裁决、禁止跳过）**：(a) 判真缺陷（几何可复现 + 用户不可达内容）→ **改产品**（沿 F7-b/c/d/e 先例：CSS 收口 / 槽内分页消化），改后复跑；(b) 判测量误杀（内容滚动可达 / 在册展示机制 / 瞬态装饰）→ **入 HCLIP_WHITELIST**（§2.1 三段证据缺一不可）；(c) **禁止放宽阈值**：+2px 容差与 innerWidth 基线为本规范冻结值，任何上调须先修订本表并重走全矩阵。
- belowFloor 30 组（--full 附桶）：⑥⑦ 均按 wf-fallback-scroll 收窄放行——预期 0 失败；hclipWhitelisted 不聚合（§2.2）。

## §5 验收协议（全过才收口；几何锚均为在案近似值，断言锚 = 判定命中、禁止像素复刻）

- [ ] **B-1 [16b] 合成复现断言（新口径必须拦截）**：当前 dist en 375×667 → `?task=risk` → K1 第三 chip 组合构建器 → 注入 `document.querySelector('.wf-pf-readout .wf-segbar').style.minWidth = "auto"`（还原 F4 修复前成因：组作 flex item min-width:auto 拒缩，docs/p12-spec.md:275）→ 240ms → assertNow → **必含** `P1页面横向溢出`（页根 ≈363>343 同域）**与** `P8元素级横向裁切`（命中对象 = 口径档 segbar 组自身盒，right ≈379 > 377；组内 chip 文字为省略载体走 §1.4 豁免不重复挂、不计数）；清除注入后复断言 P1/P8 双零。载体 = 仓库外探针脚本（tmp 目录不入库），读数登记收口材料。
- [ ] **B-2 [13] 探针复现断言（新口径必须拦截、双旗）**：en 1366×768 → K1 第一 chip 模拟 → 运行（seed 42 默认，A5 协议）→ SlotPager 翻至读数表槽 → 注入 `.wf-mc-desc table { table-layout: auto !important }`（还原 F1 修复前 auto 布局；Arco 侧 label 默认样式未动，机制忠实，docs/p12-spec.md:272）→ assertNow → **必含** `P2横向静默裁切`（.arco-descriptions-body，scrollWidth−clientWidth ≥ 100 量级锚；在册修复前差值 314px，:278）**与** `P8元素级横向裁切`（表 rect right > vw+2）。如实登记：运行后态不在 sweep 动作集（在册残余盲区 1）——本断言锚 = 判定表达式命中（探针执行），非 sweep 组通过；盲区 1 闭合（动作集增补运行钮）超出本轮，仍登记为下一轮候选。
- [ ] **B-3 全矩阵零误杀**：`node scripts/check-zero-scroll.mjs --quick` → exit 0（在册组数 60、失败组 0、两白名单计数均输出）；`node scripts/check-zero-scroll.mjs --full` → exit 0（在册组数 300 + 低于下限档 30 组独立登记、失败组 0）。出现拦截 → §4 处置路径逐例裁决后复跑；禁止 SKIPPED 谎报、禁止跳过组。
- [ ] **B-4 A1 判定引用与零回退**：p10-spec §9-A1 三重判定（① 页根 `scrollHeight ≤ clientHeight`；② 后代枚举 `overflowY ∈ {auto,scroll}` 禁内滚；③ `#wf-main` `overflowY ∈ {visible,hidden}`，docs/p10-spec.md:349-351）语义零变化——⑥⑦ 为纯增量扩册，①②②′③④⑤ 与 belowFloor 收窄逐行零 diff（改动面仅：② 循环体内新增 ⑦ 分支、__zs 初始化、两处 out 出参、runSweep 聚合、头注）。A-9 同式收口（docs/p12-spec.md:217 先例）。
- [ ] **B-5 红线复核**：`grep -inE "apple|bytedance|tencent|cupertino|毛玻璃|液态玻璃|玻璃|阻尼|弹簧|spring|damp|glass|liquid" docs/p13-spec.md` → 零实质命中（本行模式字面量自指豁免登记，p12-spec.md:259 先例）；`git diff --stat -- package.json src/wasm/Cargo.toml` → 全空；两在册机制（单行省略＋aria 全文兜底 / 幻影盒白名单）语义保持自查（§1.3/§1.5）；四任务导航 + 副行描述零改动自查。

## §6 施工顺序

0. 基线锚定：package.json（7 条）/ Cargo.toml（8 条）依赖只读登记（§基线实测）；
1. `zero-scroll-check.mjs`：⑥⑦ 判定 + `HCLIP_WHITELIST` 空册 + §2.2 五站计数管道 + 头注判定清单更新 → `node -e "import(...)"` 模块加载自查（exports 七项不变）；
2. `check-zero-scroll.mjs`：汇总行 + 摘要 JSON 字段（§3）；
3. B-1/B-2 复现探针（仓库外 tmp 目录）→ 双案例拦截证据登记；
4. `--quick` 60 组首跑 → 拦截则 §4 逐例裁决 → 复跑至零；
5. `--full` 330 组终审 → 零误杀确认；
6. B-5 红线复核（禁词复扫 + 零新依赖 diff + 在册机制零回退自查）；
7. 收口材料交主会话（工作流不执行 git commit/push/deploy——主会话收口）。
