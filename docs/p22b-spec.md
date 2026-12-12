# P22-B 设计规范（草案）：第四套《经验生命表(2025)》接入 + 个人养老金账户层

| 项 | 值 |
| --- | --- |
| 文档性质 | 设计规范草案（只读调研后产出；本文档轮次零施工、零实现代码）。覆盖 handover §9 P22 路线图（docs/handover.md:700）中的「个人养老金税优测算」单项 + p22-research 备忘录 §1（生命表）/§5（个人养老金）两落点（仓外 `F:/ZCodeData/tmp-sweepdrv/p22-research.md:9-33/:126-143`；memo §B 批「需要数据文件」1/3 两项，:204-206） |
| 基线 | `f352eaa`（P22-A3 已收口，docs/handover.md:615-627；开工 `git status` 确认——仅并行 P15 会话未追踪文档在册，本批零触碰） |
| 输入物（起草会话全读） | `src/data/pensionParams.ts`（全文）、`src/data/defaults.ts:150-269`、`src/data/reconciliation.ts`（全文）、`src/data/taxTables.ts:25-59`（T1 CN 表 + 速算扣除注）、`src/services/finance.ts:603/:875-1004/:1016-1064/:1090-1152`、`src/services/share.ts:30-220/:327-328`、`src/store/useCalculatorStore.ts:112/:125/:236/:239/:347/:443-447/:489-494`、`src/wasm/src/pension.rs`（全文）、`src/wasm/bridge.ts:741-860`、`src/components/advanced/PensionPanel.tsx`（全文）、`src/components/LifeTrajectoryCard.tsx`（全文）、`src/components/BasicCalculator.tsx:29/:61`、`src/components/RiskPage.tsx`（全文）、`src/components/TaskPages.tsx`（LifeTrajectoryCard 宿主 grep 在案）；`scripts/check-lifecycle.mjs:96-108/:214-278/:920-960`、`scripts/check-data.mjs:1123/:1150/:1317-1370`、`scripts/check-share.mjs:174/:209-210/:251-271/:541-562`、`scripts/check-i18n-budget.mjs:208-221`；`src/i18n/locales/zh-CN.ts:505-545/:1089-1090`；`docs/p22a3-spec.md`（全文，风格与锚点重推导体例模板）、`docs/handover.md`（§6.13-§6.15/§9/§10）、`docs/data-dictionary.md`（§一/§十一/§十二）；网络取证四条（§2.1/§3.1 直读登记） |
| 体积基线 | handover §6.15：dist 总和 **1,690,481 B / 2,000,000 B（余量 309,519 B）**（P22-A3 后 Rust +2,214 / TS +3,249）；wasm 实测 `dist/assets/finance_core_bg-DJ6lGgqi.wasm` = **368,960 B**（= 366,746 + 2,214，2026-12-11 直读核对）；dist JS 主块实测 1,138,043 B。本文全部预算以此为起点；施工第一步必须 `npm run build && npm run check:size` 实测复核 |
| 范围红线 | 本文档轮次唯一产出 = 本文件（其余仓库文件零触碰）；施工轮红线：① **两落点均为「零既有锚点漂移」设计**——生命表 a/b 档与个人养老金层全部为「展示层/独立层」，不进 estimate_pension、不进 assembleTimeline、不进 TimelineArgs 契约（L11-F 纯函数缝零触碰，p22a3-spec §3.2 ○ 行判定延续）；② 若未来任何档位要进主链路（c/d 档），必须另立 spec 并按 p22a3-spec §3 体例逐锚登记重推导，禁止在本批「顺手改」；③ 出生年月/性别组组件本地态隐私裁定延续（PensionPanel.tsx:69-74；本批不把性别提升入 store——§2.4 档 b 双值并置方案的依据）；④ 不新增运行时依赖；⑤ 禁 `Date.now()` 进任何数据层/派生函数（全仓确定性铁律，pensionParams.ts:277-278 在案） |
| 期望纪律 | ① 数据落库一律 @data-meta 四字段（PE 组惯例：pensionParams.ts:36-48/:142-151/:210-221/:241-253），check-data 机读组承接；② 锚点/断言值「推导在先、实跑核对在后」（p22a3-spec 期望纪律同文）；③ **取证 > 任务书口径**：任务书「官方 xlsx 在通知页可得」经双官方渠道直读证伪（§2.1 登记），任务书跨档节税简式与备忘录 §5 精确算法不一致（§3.3 勘误登记）——两者均按 P22-A1/A2/A3「取证 > 底稿」先例处置 |

---

## §0 总览与批次划分

一句话方案：**① 生命表**——第四套《中国人身保险业经验生命表（2025）》养老类业务表（金规〔2025〕21号，2026-01-01 施行，gov.cn content_7046318 直读）分性别逐岁 qx 落数据层（`pensionParams.ts` 同目录新表，ACCOUNT_CREDIT_RATES 的 data-meta 纪律），按「展示 INFO 级」接入两档（a 预期余命、b 到龄生存概率），**零模型语义变化、零锚点漂移**；c（耗尽概率加权）/ d（替代固定年限）两档经爆炸半径评估后否决本批、登记 P23 候选。**② 个人养老金**——第三支柱账户层（87号文全国口径）：年缴 ≤12,000、边际税率档选择 → 独立 TS 纯函数闭式累积（**不**走社保记账利率路径，§3.4 裁定）→ 退休时点解锁 → 3% 领取税 → **独立显示块不进主链路**（§3.5 裁定，check-lifecycle 锚点零影响），share v9 → v10。

| 批 | 内容 | 预估字节增量 | 锚点波及 |
| --- | --- | --- | --- |
| B1（生命表数据层 + a/b 两档展示） | `pensionParams.ts` 新增 `LIFE_TABLE_2025`（§2.2 形状）+ 两个纯函数 + 校准锚常量；PensionPanel 推演块 +1 参考行；LifeTrajectoryCard 耗尽行 +1 并置值；三语键 +4；data-dictionary +3 行；check-data 新组 R；check-share 三语键集 +2；check-i18n-budget 零硬行（多行折行档） | TS ≈ +3–5 KB（wasm 零触碰） | **零**（check-lifecycle 全表零 diff） |
| B2（个人养老金账户层） | 新 `src/data/personalPensionParams.ts`（常量 + 类型 + 闭式纯函数）+ defaults/store 切片 + share v10 + PensionPanel 独立显示块（默认关）+ 三语 ~16 键；data-dictionary +4 行；check-data 新组 S；check-share v10 三处 + 新切片往返组；check-i18n-budget +3 硬行 | TS ≈ +3–6 KB（wasm 零触碰） | **零**（独立显示不进主链路，§3.5） |
| 合计 | 两批可独立施工、独立回滚 | ≈ +6–11 KB，占余量 309,519 B 的 2%–3.6% | check-lifecycle / check-wasm-smoke / check-param-sync / cargo test 全部零受影响 |

---

## §1 现状语义摸底（file:line 全实读）

### §1.1 生命表的三个候选消费位与「固定年限」现状

- **人生轨迹读数卡**（`LifeTrajectoryCard.tsx`，宿主 TaskPages.tsx）：读数 5 行（:119-171）——FI 首达年/桥接两行/月养老金/期末资产；期末资产行在 `summary.depletedYear >= 1` 时显示 `life.depletedAt`「第 {{year}} 年耗尽」（:160-163；zh-CN.ts:1089）。**档 b 的宿主**：耗尽年行龄 = `currentAge + depletedYear − 1`（行龄式 L1 断言在案：check-lifecycle.mjs:253 区 `row.age, 29 + t`）。
- **社保养老金面板推演块**（`PensionPanel.tsx:380-452`）：P22-A2 已收出生年/月 + 性别组三选（**组件本地态**，:75-77，隐私裁定 :69-74）+ 只读推演结果行（:418-428 `pension.legalAgeResult`）。**档 a 的宿主**：性别与年龄两要素已在本块在册，追加一行只读参考值零新输入。
- **风险实验室**（`RiskPage.tsx:52-60`）：三叶 = 模拟/情景/组合，无人口学输入位——本批不落生命表消费位（§2.4 档级裁定联动）。
- **「固定年限」现状盘点**（档 d 的波及面基线）：时间线视野 `horizon = min(LIFECYCLE_MAX_YEARS, max(accum.years, yearsToRetire + 1))`（finance.ts:1095；上限常量 `LIFECYCLE_MAX_YEARS = 200` :603），**规划年限是用户输入（ACCUMULATION_DEFAULTS.years = 40，defaults.ts:217）而非生命表余命**；L1 算例显式 `years: 60`（reconciliation.ts:145）、终值锚 A₆₀ = 10,496,531.37（reconciliation.ts:289）即「固定 60 年视野」的锚定载体。个人账户增值窗口由 `retire > current` 硬约束保证 n ≥ 1（pension.rs:197）。
- **确定性边界**：全链无运行时时钟——利率窗口锚年 = `PENSION_RATE_ANCHOR_YEAR = 2026`（pensionParams.ts:279）；生命表是静态制度表，天然满足逐字节可复现断言族，但**性别/年龄派生一律走显式入参，禁在数据层读时钟或读全局态**。

### §1.2 个人养老金现状：零建模、零字段

- 全仓 grep `personalPension|第三支柱|个人养老金` 于 src/ 零命中（store/types/data/UI 四层均无切片）；`PensionInputs` 9 字段全部为城镇职工社保口径（pensionParams.ts:296-321）。
- 可复用件：① **CN 税表** `TAX_TABLES[T1]`（taxTables.ts:30-59）——七档 bands 等效分段累进（`{lower: 0, rate: 0.03} / {36000, 0.1} / {144000, 0.2} / {300000, 0.25} / {420000, 0.3} / {660000, 0.35} / {960000, 0.45}`），速算扣除数全表在 note 在案（2,520/16,920/31,920/52,920/85,920/181,920，taxTables.ts:47-56）——§3.3 跨档算法的现成基座；② **百分点字段族惯例**（`accountRatePct` LIMITS :77 `{min:0, max:10, step:0.1, precision:2}`）；③ **独立布尔开关先例**（share v8 `portfolioEnabled` 编码端无条件写、解码端严格布尔，share.ts:46-48/:119-120）。

### §1.3 门禁基础设施现状（承接面）

- **check-data**：组序已占至 **Q**（P22-A3 记账利率组，check-data.mjs:1317-1370；组 P = 延迟退休 :1150、组 O = 计发月数 :1123）——本批新组从 **R**（生命表）/ **S**（个人养老金）起。组 Q 的机制可逐条照抄：直载 esbuild 转译 pensionParams 模块 → 键集连续性 / 采样值 / 判性函数 / 锚年常量 / @data-meta 四字段（Q1–Q5）。
- **check-share**：v9 在册（share.ts:83）；版本闸断言 :174、缺键 null 断言 :209-210、三语键集清单 :251-271（pension.accountRate 系 :271）、v9 往返组 :541-562——v10 升格四处同构扩展（§3.6）。
- **check-i18n-budget**：pension 行 13 两列档推导式「CJK ⌊152/14⌋=10 / EN ⌊152/7⌋=21」（:208-221）；多行折行档（tooltip/formulaNote/note 类）不入预算（:250-264 注记先例）。
- **check-lifecycle**：锚点单源 = reconciliation.ts `fields[].anchor`（anchorOf 取锚 :96-108）；L1–L13 全部锚与生命表 a/b 档、个人养老金层**零耦合**（两落点不进 calcLifecycle 输入链）。
- **顺手发现（登记，非本批范围）**：docs/data-dictionary.md §十二 表 L1/L11-D/L13 三行锚点列仍是 P22-A3 旧值（:222「月养老金 2,842.03」/:226「175,465.53」/:229「3,687,209.22 / 10,282,865.09」），与 reconciliation.ts 现值（:149 = 3,133.89 / :218 = 192,833.62 / :288-289 = 3,690,711.54 / 10,496,531.37）漂移——门禁不受影响（check-lifecycle 经 anchorOf 直取 reconciliation.ts），纯人读台账滞后；建议随 B2 收口 data-dictionary 轮一并勘误（P22-A3 收口段 §6.15 未列此项，属漏登）。

---

## §2 生命表接入设计（落点①）

### §2.1 表数据获取路径：取证结论先行（登记——任务书口径证伪）

**逐值网上取证结论：不可行（2026-12-11 四渠道直读）**。任务书称「官方 xlsx 在通知页可得」——直读证伪如下：

| 渠道 | 直读方式 | 结果 |
| --- | --- | --- |
| gov.cn 通知页（content_7046318.htm） | fox_fetch 正文 + 原始 HTML grep `xlsx|xls|pdf|doc|zip` 链接 | 通知全文在案（四类表、适用条款三(一)、2026-01-01 施行、108号废止），**零附件链接** |
| 金融监管总局官网（nfra.gov.cn docId 1231212） | 静态 JSON API `DocInfo/SelectByDocId/data_docId=1231212.json` 直读 | `attachmentInfoVOList: []`、`docFileUrl/pdfFileUrl: null`——**官方件无附件实锤**（页面模板 JS 渲染，静态数据层已核尽） |
| 中国精算师协会官网通知公告页 | fox_fetch | JS 渲染壳，零表数据（编制方页面，附件缺位） |
| 编制方解读（《保险理论与实践》2026年第1辑，中国保险学会搜狐转载 sohu.com/a/1010895819_702714 直读） | fox_fetch 全文 | 编制方法/形态断言在案（§2.2 校准锚出处）；**无逐岁数值表** |

**因此采用「结构 + 采样验证 + 补采脚本」替代方案**（置信度分级见 §2.2 置信度表）：本批先落**结构化形状 + 纯函数 + 门禁骨架**，逐值由补采脚本在施工轮落库；补采纪律照抄 p22-research 备忘录 §7「任何数字必须有文号或两个独立可信实现交叉验证才可入库」+ P22-A3 PE3 双源交叉先例（pensionParams.ts:247-252）。

### §2.2 落地形状提案（pensionParams.ts 同目录新表；data-meta 纪律）

```ts
export type LifeTableSex = "male" | "female";   // 生物学性别两表——非 PensionGenderGroup
// （PensionGenderGroup = male/female55/female50 是退休制度人群组，pensionParams.ts:50；
//   性别组→表键映射：male→male、female55/female50→female，纯映射函数 +1）

/**
 * @data-meta
 *   YEAR: 2025               // 第四套《中国人身保险业经验生命表（2025）》
 *   CHECKED_AT: <补采日>      // 施工轮补采脚本产出日
 *   NEXT_DUE: <盯防窗>        // 金规〔2025〕21号施行后协会/监管官网附件发布轮（L2 制度表：修表即 hard）
 *   SOURCE_TYPE: official-双转载（官方附件缺位实锤登记 §2.1）
 *   SOURCE:
 *     - 金规〔2025〕21号通知原文（gov.cn content_7046318 + NFRA docId 1231212，
 *       2026-12-11 直读：四类表结构、养老类业务表适用条款三(一)、施行日、108号废止）
 *     - 编制与解读（《保险理论与实践》2026年第1辑）：e₀ 校准锚 男 81.1 / 女 85.4、
 *       采集规模 3,633 款/9.1 亿件/1,297 万条、观察期 2018–2021 趋势调整至 2024-12-31、
 *       养老类业务表 = 95% CI 下限 + 下调死亡率、高龄外推起点 81–85 岁选点、粗发生率 0–85 岁
 *     - 逐值：双独立转载逐值交叉（补采脚本产出，采样报告归档仓外 tmp-sweepdrv）
 */
export const LIFE_TABLE_2025: Readonly<Record<LifeTableSex, readonly number[]>> = {
  male:   [ /* 逐岁 qx（小数 0–1），index = 整岁年龄 0…LIFE_TABLE_AGE_MAX */ ],
  female: [ /* 同上，两表行数必须相等（组 R 断言） */ ],
};
export const LIFE_TABLE_AGE_MAX = 105;  // 提案默认（第三套 0–105 惯例）；**补采按实采末档校正**，
                                        // 组 R 按本常量核对而非硬编码 105（实采 0–100/0–106 皆按实采登记）
export const LIFE_TABLE_ANCHOR_E0 = { male: 81.1, female: 85.4 } as const;  // 编制方解读校准锚

export function lifeExpectancy(sex: LifeTableSex, age: number): number;
// e_age = Σ_{k=0..MAX−age} l_{age+k} ÷ l_age；l 链由 qx 递推（l₀ = 1；末档开放区间
// qx 闭 1 处理——l_{MAX+1} = 0）。域外 age → NaN 契约（调用方显式判性，rateAt 先例同族）。
export function survivalProbability(sex: LifeTableSex, fromAge: number, toAge: number): number;
// P(to 存活 | from 存活) = ∏_{x=from..to−1} (1 − qx_x)；to ≤ from → 1；域外 → NaN。
```

- **存小数不存千分率**：与 ACCOUNT_CREDIT_RATES「存百分数」裁定（p22a3-spec §2.1）**有意不同族并登记**——qx 无用户输入面，是纯数据表；小数是精算原生单位，避免消费点二次换算；来源格式（‰ 或小数）由补采脚本归一化并在采样报告登记归一化规则。
- **lx 不入库**：l 链在纯函数内递推（确定性、禁 pow 无要求——连乘即可）；只存 qx 一份真源，防 qx/lx 双源漂移。
- **补采脚本**（施工轮一次性，scripts/ 下新增或仓外 tmp-sweepdrv 均可，产出物入库数据层）：① 探官方渠道附件（NFRA JSON `attachmentInfoVOList` / 协会官网）→ ② 落空则双独立转载逐值交叉（不一致即停、逐值登记）→ ③ qx 归一化为小数 → ④ 产 TS 字面量块 + 采样报告（0 岁较高 / 6–7 岁最低形态、单调段抽查 5 点、e₀ 复算）。**非运行时依赖**（红线 ④）。

**置信度表**：

| 数据项 | 置信度 | 依据 |
| --- | --- | --- |
| 表结构（四类表、养老类业务表适用条款、施行日） | 高 | 通知原文双渠道直读（gov.cn + NFRA JSON API） |
| 编制口径（95% CI 下限、下调死亡率、外推起点 81–85、0–85 粗发生率） | 高 | 编制方解读全文直读 |
| e₀ 校准锚 男 81.1 / 女 85.4 | 中高 | 编制方解读；**注意其为第四套整体口径，未必等于养老类业务表**——养老类表死亡率被下调 → e₀ 方向应 ≥ 解读值（组 R 校准断言按「方向断言 + 量级 ±2 岁」双档设计，不做紧等值） |
| 逐岁 qx（0–105+，分性别） | **未取得** | 官方双渠道无附件实锤；补采后按双转载交叉落库（落库时若双源不一致即中止登记，表置空态 + NEXT_DUE 盯防，**禁单源入库**） |
| 末档年龄 105 | 中 | 第三套 0–105 惯例外推；补采按实采校正（LIFE_TABLE_AGE_MAX 常量承载） |

### §2.3 口径裁定：「保险人群口径、偏长寿」+ 性别映射 + 三语免责预估

- **口径裁定**：生命表建模只作**长寿风险上限参考**（INFO 展示），不入任何金额算路（本批 a/b 档）；p22-research 备忘录 §1 口径警示原文在案（保险人群死亡率低于国民平均；国民口径七普 2020 e₀ 78.6 为对照线，工具文案引用之）。业务选择依据：金规〔2025〕21号 三(一)「两全保险、年金保险以生存保障责任为主的，应当采用养老类业务表」直读——养老规划工具选养老类业务表即监管语义同款。
- **性别映射**：档 a 宿主（PensionPanel 推演块）性别组已在本地态（:75-77），映射 male→male / female55|female50→female 纯函数 +1；档 b 宿主（LifeTrajectoryCard）无性别输入——采用**男/女双值并置**（§2.4），不把性别提升入 store（隐私裁定红线 ③ 不破；性别全局化登记 P23 候选，与 c/d 档联动）。
- **三语免责/口径注预估**（多行折行档，不入 check-i18n-budget 硬行；`:250-264` tooltip 先例同形态）：
  - `pension.lifeTableNote`（zh-CN）：「生命表口径注：参考值来自《中国人身保险业经验生命表（2025）》养老类业务表（金规〔2025〕21号，2026-01-01 施行），为保险人群经验死亡率口径——整体低于国民平均（偏长寿），宜作长寿风险上限参考而非中位预期；国民对照：七普人均预期寿命 78.6 岁（2020）。不构成保险或精算建议。」（zh-Hant / en 同构翻译，en 约 240 chars）
  - `pension.lifeExpectancyRef`（插值句）：「生命表参考：{{sexLabel}} {{age}} 岁按养老类业务表预期余命约 {{le}} 年（至约 {{toAge}} 岁）」
  - `life.survivalAtDepleted`（插值句）：「同龄生存概率：男 {{pMale}} / 女 {{pFemale}}（自当前年龄起算，生命表口径）」

### §2.4 接入档位与爆炸半径分级（核心章节，逐档给波及面）

判据先行：**「进不进 calcLifecycle 输入链 / TimelineArgs 契约」是档位分水岭**——不进 = 展示层（锚点结构性零漂移）；进 = 模型语义变更（锚点重推导 + 可能 wasm）。

#### 档 a「预期余命展示」（INFO 级）——**建议本批做**

| 维度 | 内容 |
| --- | --- |
| 语义 | 推演块追加只读行：「按生命表你的预期余命约 X 年（至约 Y 岁）」——性别取性别组映射、年龄取 `pensionInputs.currentAge`；出生年月已在块内（:383-402）但**余命只按当前年龄算**（不用出生年反推 cohort，防「表是 2025 时点口径、cohort 外推无据」的过度建模） |
| 改动文件清单 | `pensionParams.ts`（LIFE_TABLE_2025 + lifeExpectancy + 性别映射 + 校准锚，§2.2）；`PensionPanel.tsx`（:418-450 wf-field-hint 容器内 +1 行，SlotPages 量测装页自动消化高度，P16 §7-2 R1 分页律机制 :138-143 在案）；`zh-CN/zh-Hant/en.ts`（+2 键）；`docs/data-dictionary.md`（+3 行）；`scripts/check-data.mjs`（新组 R）；`scripts/check-share.mjs`（三语键集清单 +2）；`scripts/check-i18n-budget.mjs`（零硬行，登记折行档注释） |
| 锚点/门禁波及 | **check-lifecycle 零 diff**（不进 calcLifecycle）；check-wasm-smoke / check-param-sync / cargo test 零受影响；check-data 组 R 新增（键集连续 ×2 / 两表行数相等 / qx ∈ (0,1) / 形态断言 0 岁较高且 6–7 岁最低 / e₀ 方向 + 量级校准 / @data-meta 四字段）；check-share 三语键集 +2；zero-scroll 需 --full 复跑一次（面板高度触面） |
| 字节预算 | 表 2×106 值小数 ≈ 2.0 KB（minified）+ 纯函数/映射 ≈ 0.4 KB + 三语 ≈ 0.9 KB ≈ **+3.3–5 KB**（超预估 2 倍即停查 Tree-shaking，p22a3-spec §4.7 同款纪律） |
| 独立验收标准 | 组 R 全绿（表置空态时组 R 显式 skip 并打印「生命表待补采」——结构先行可合入）；三语键集一致；`pension.lifeExpectancyRef` 三语渲染截图亲读（handover §10 纪律）；check:lifecycle 复跑全绿零漂移；check:size 实测 |
| 建议 | **建议做**——用户价值直接（长寿风险具象化）、波及面最小（纯展示）、数据结构先行不阻塞补采 |

#### 档 b「到龄生存概率」（INFO 级）——**建议本批做（随档 a 同表同函数）**

| 维度 | 内容 |
| --- | --- |
| 语义 | 耗尽年份处并置「同龄生存概率」：`summary.depletedYear >= 1` 时，在 `life.depletedAt` 伴随行（LifeTrajectoryCard.tsx:160-163）追加 `life.survivalAtDepleted`——**男/女双值**：`survivalProbability(sex, currentAge, currentAge + depletedYear − 1)`；耗尽行龄式与 L1 行龄断言同源（check-lifecycle.mjs:253 区）。双值理由：宿主无性别输入，性别组是 PensionPanel 本地态且隐私裁定不提升（红线 ③）；单值方案待性别全局化（P23） |
| 改动文件清单 | `LifeTrajectoryCard.tsx`（:160-163 伴随 +1 secondary 行）；`zh-CN/zh-Hant/en.ts`（+1 键）；`pensionParams.ts`（survivalProbability——档 a 已落数据层，本档零数据层增量）；`scripts/check-share.mjs`（三语键集 +1）；其余同档 a 共用 |
| 锚点/门禁波及 | **check-lifecycle 零 diff**（消费既有 `summary.depletedYear`，不改任何计算）；check-data 组 R 共用（survivalProbability 判性行并入组 R：to ≤ from → 1 / 单调递减抽查）；zero-scroll --full 一次 |
| 字节预算 | ≈ **+0.5–1 KB**（键 + 一处渲染） |
| 独立验收标准 | `life.survivalAtDepleted` 三语渲染截图亲读（耗尽态构造：L11-F 同款输入可得耗尽行）；未耗尽（depletedYear = −1）时伴随行零渲染；check:lifecycle 零漂移 |
| 建议 | **建议做**——与档 a 共表共函数，边际成本 ≈ 1 键 + 1 渲染行；「耗尽年你还活着吗」是耗尽读数的天然并置问句 |

#### 档 c「资金耗尽概率加权」（模型语义变更）——**否决本批，登记 P23 候选**

| 维度 | 内容 |
| --- | --- |
| 语义 | 用生存概率折算名义耗尽的概率权重（如加权缺口 = 缺口 × P(活到耗尽年)，或新增「耗尽风险 = P(alive at depletedYear) × gap」派生指标） |
| 波及面（若做） | `finance.ts` deriveTimelineSummary / derivePurchasingPower（:1016-1064）加派生域 → **L11-D / L11-F 锚点族**（reconciliation.ts:216-242）新增或改值 + InsightsPanel E1 段联动 + PlanReport 指标行 + 三语键 + 组 R 之外的组 N 断言扩展；**wasm 零波及**（派生层全 TS），但「现有 cumulativeGap 语义改写」子变体（c2）直接改 L11-D 锚值 → 锚点重推导表 + p9-spec 口径勘误 |
| 用户价值 vs 风险 | 名义耗尽 × 保险人群生存概率 = 混两种口径的概率叙事；「你 100% 会耗尽」→「你 63% 概率经历耗尽」对决策的增量真实，但需要先有性别字段（单值 P 否则双值膨胀到所有指标）+ 用户教育成本；p9 购买力指标族刚经 H-05/E9 两次口径修正（finance.ts:1032-1041 在案），再叠加权重语义的回归风险高 |
| 建议 | **否决本批**。若做取 c1 子变体（新增派生指标、既有锚零漂移），与性别全局化、P23 模型深化（目标值分期、支出阶段）一并设计 |

#### 档 d「替代固定年限」（最深）——**否决本批，登记 P23 候选（模型深化主菜）**

| 维度 | 内容 |
| --- | --- |
| 语义 | 生命周期/耗尽模型的固定年限假设（ACCUMULATION_DEFAULTS.years = 40 / L1 算例 years = 60 / horizon 钳制 finance.ts:1095）改为生命表余命驱动 |
| 波及面（若做） | **全部 L 算例锚点重推导**——L1 行数断言（rows.length = 60，check-lifecycle.mjs:244）/ 终值 A₆₀ 闭式（reconciliation.ts:289）/ L13 组合全表 / README 锚点视图（defaults.ts:193-195「README.md:41/86 锚点视图不漂移」先例即证明 defaults 牵动 README）；`yearsToRetire` 不变但 `horizon` 与 `accum.years` 默认语义变更 → **wasm accumulation 契约默认入参漂移**（integration.rs accumulation 锚块重推导）+ share（years 在载荷）+ MC 存续指标（sustainYears 相对视野）全联动；另需 cohort 语义裁定（生命表是 2025 时点截面，30 岁用户 2055 年的死亡率 ≠ 表值——趋势外推是精算深水区） |
| 用户价值 vs 风险 | 价值真实（「按你的预期寿命规划」是养老工具的核心叙事），但它是**模型骨架更换**不是参数接入——与 P23 模型深化（目标值/支出分期/Income flooring）必须一并做，单独先做会把全部锚点推倒两次 |
| 建议 | **否决本批**。作为 P23 首项候选登记（含趋势调整因子建模、性别/health 阶梯、与 c 档合并的概率化视野） |

### §2.5 被否决变体清单（防回潮）

| 变体 | 否决理由 |
| --- | --- |
| 官方 xlsx 直落（任务书原口径） | 双官方渠道无附件实锤（§2.1）；等官方附件 ≠ 空转——结构先行 + 组 R 骨架先合入，附件落地即补采 |
| lx 入库（qx/lx 双表） | 双源漂移面 +1；l 链纯函数递推即可（§2.2） |
| 档 b 性别提升入 store（单值 P） | 红线 ③ 隐私裁定不破（P22-A2 出生年月/性别组本地态在案）；双值并置零裁定成本；性别全局化归 P23 与 c/d 联动 |
| 档 a 按出生年 cohort 外推余命 | 生命表为 2025 时点截面口径，cohort 修正无官方因子；过度建模（§2.4 档 a 语义行） |
| e₀ 紧等值校准（±0.1） | 编制方解读 81.1/85.4 未标注业务表归属（第四套整体 vs 养老类表）；养老类表死亡率下调 → 方向断言 ≥ + 量级 ±2 岁才是可守护的锚（§2.2 置信度表） |

---

## §3 个人养老金账户层设计（落点②）

### §3.1 法规输入直读登记（2026-12-11 本会话双原文直读）

| 文号 | 直读渠道 | 本批消费的原文要点 |
| --- | --- | --- |
| 人社部发〔2024〕87号 | 21号公告首部引用在案（全面实施 2024-12-15） | 全国口径（结束 36 城试点） |
| 财政部、税务总局公告 2024年第21号 | fgk.chinatax.gov.cn/zcfgk/c102416/c5237110/content.html 全文直读 | **EET 三环节逐字**：缴费「按照12000元/年的限额标准，在综合所得或经营所得中据实扣除」；投资「暂不征收」；领取「不并入综合所得，单独按照3%的税率计算缴纳个人所得税，其缴纳的税款计入『工资、薪金所得』项目」——领取税率恒 3% **与领取方式无关**（按月/分次/一次性同率，只是时点不同） |
| 人社部发〔2025〕39号 | fgk.chinatax.gov.cn/zcfgk/c100013/c5242402/content.html 全文直读 | 领取情形 3→6 种逐字在案（达基本养老金年龄/完全丧失劳动能力/出国境定居/大额医药自付/领失业金满 12 个月/低保）；**资产可继承**；按月/分次/一次性可变更；非年龄情形领取后再缴费须重新满足领取条件；2025-09-01 实施 |

工具建模立场：**只建模主情形①「达到领取基本养老金年龄」**（退休时点解锁），其余五种情形 + 继承进 FieldTip 三语说明不进算路（人群窄、时点不可建模）。

### §3.2 语义设计：输入 → 累积 → 解锁 → 3% 税 → 显示

- **新输入**（`PersonalPensionInputs` 4 字段，新 `src/data/personalPensionParams.ts`）：`enabled: boolean`（默认 **false** = 块隐藏、全链零漂移）；`annualContribution: number`（0–12,000，默认 12,000 = 顶格；@data-meta 官方常量 `PERSONAL_PENSION_ANNUAL_CAP_CNY = 12000`）；`marginalTaxRatePct: number`（七档单选 3/10/20/25/30/35/45——**档位选择而非收入推算**，任务书口径；档位表 = taxTables.ts T1 bands 派生单源，禁第三处硬编码税率）；`returnPct: number`（百分点 [0,10]，默认 2，§3.4）。
- **累积闭式**（年末缴惯例）：第 k 年年末缴第 k 笔、第 n 笔恰在退休时点不增值 → `FV = C × ((1+r)^n − 1) ÷ r`（r > 0）；r = 0 退化 `FV = C × n`。n = yearsToRetire ≥ 1（pension.rs:197 同源保证）。
- **领取税与净额**：`tax = round2(FV × 3%)`；`net = round2(FV − tax)`（21号公告「单独按照3%」= 全额计税基数，含投资收益段——EET 的 T 环节）。常量 `PERSONAL_PENSION_WITHDRAWAL_TAX_PCT = 3`（@data-meta official）。
- **节税显示**（缴费期，名义不折现）：`年节税 = annualContribution × 边际税率`（**档内假设**，跨档边界 Caveat 入 FieldTip + §3.3 精确算法在册）；`缴费期节税合计 = 年节税 × n`；`净优势（名义合计） = 节税合计 − 领取税`。**3% 档提示**：净优势 = 0 − 领取税 < 0（纯锁流动性）——FieldTip 显式声明「边际税率 3% 档人群不划算」（memo §5 结论）。
- **显示位置**：PensionPanel 结果槽新块（`enabled` 才渲染——默认关 = 零视觉漂移、SlotPages 分页消化；BasicCalculator.tsx:61 任务叶壳零改动）；**独立显示块不进 `pensionMonthly`**（§3.5）。
- **手算算例（产品默认 + enabled）**：n = 30、C = 12,000、r = 2% → FV = 12,000 × (1.02³⁰ − 1) ÷ 0.02 = 12,000 × 40.568079205 = **486,816.95**；领取税 = 14,604.51；净额 = **472,212.44**；边际 10%（档内）年节税 1,200、合计 36,000、净优势 = 36,000 − 14,604.51 = **21,395.49**（闭式独立推导，施工组 S 实跑逐位核对，容差 0.01）。

### §3.3 跨档节税算法要点（任务书简式勘误登记）

任务书括注「节税 = 缴费额 × (边际税率 − 3%)」**只在「缴费前后应纳税所得额同档」时成立**；跨档情形按 21号公告「据实扣除」的累进语义必须分段求和。精确算法（组 S 断言载体，税率族单源 taxTables.ts T1 bands）：

```text
当期节税 = T(t) − T(t − C)，t = 扣除前应纳税所得额、C = 缴费额；
T(x) = Σ_bands max(0, min(x, upper_b) − lower_b) × rate_b   （等效分段累进，taxTables.ts:53-54 注「与全额累进 − 速算扣除数完全一致」在案）
净优势 = 当期节税合计 − 领取税(3% × C)
```

**勘误算例（与 p22-research memo §5 / eternity4719 纠错记录三方一致）**：t = 40,000、C = 12,000 → T(40,000) = 40,000×10% − 2,520 = 1,480；T(28,000) = 840；当期节税 = **640**（分段式 = 8,000×3% + 4,000×10%，两法互证）；净税差 = 640 − 360 = **280**——任务书简式 12,000 × (10% − 3%) = 840 **高估 560**。简式的合法域 = `t` 与 `t − C` 同档（含端点 36,000 整）；UI 档位选择模式下无法判同档（无 t 输入）→ **本批实现档内简式 + FieldTip Caveat（「跨档边界 12,000 元内者以汇算清缴实际为准」），§3.3 精确算法与「按年收入推算」模式登记 P23 候选**（需新增应纳税所得额输入面，波及税表面板耦合，不属本批）。

### §3.4 账户累积利率口径裁定：独立假设字段（否决「按 P22-A3 记账利率路径」）

**裁定**：独立字段 `returnPct`（默认 2，工程假设 @data-meta）。理由：

1. **语义不同源**：记账利率（ACCOUNT_CREDIT_RATES）是**社保个人账户**的官方计息参数（人社部、财政部年度通知，pensionParams.ts:254-263）；个人养老金账户持有人自主投资的养老理财/基金/储蓄/保险产品，其收益与记账利率无制度联动——复用该字段族会把「官方计息」语义错误投射到自选投资组合上；
2. **数值不兼容**：记账利率 2016–2025 从 8.31% 单调降到 1.50%，是政策变量；个人养老金产品组合的合理默认是稳定低值假设（2% 与 ACCOUNT_CREDIT_RATES 近端实际、PENSION_DEFAULT_ACCOUNT_RATE_PCT 同值带，但**取值巧合 ≠ 语义同源**——两常量各自独立登记，未来任一侧调整不牵动另一侧）；
3. 用户可调域 [0,10] 与 accountRatePct 同域同 LIMITS 惯例（defaults.ts:77），实现成本与「复用」方案相同。

### §3.5 独立显示 vs 并入主链路：裁定独立显示（锚点零影响方案的评估）

| 方案 | 波及 | 裁定 |
| --- | --- | --- |
| **A. 独立显示不进主链路**（推荐） | PensionPanel +1 块（enabled 才渲染）；新切片 + share v10 + 组 S；**check-lifecycle / wasm / cargo / param-sync 全部零受影响**；T1 锚点（bridge.ts:816-821 account 公式、pension.rs:278-288 增值块）零触碰 | **本批采纳**。个人养老金与社保养老金是两个制度口径（税制/确定性/封闭期全不同，memo §5「确定性税收套利 + 封闭期」），并入 pensionMonthly 会让 coverageRatio 混两口径、misstate 社保替代率语义 |
| B. 并入主链路（净额加进 pensionAnnual） | `pensionAnnual = (pensionMonthly + 净额折月) × 12`（finance.ts:1135）→ **领取段全部行值漂移** → §3.2 式 13+ 锚点重推导表 + PlanReport/InsightsPanel/README 锚点联动 + TimelineArgs 语义扩散；且「社保 + 三支柱」合并后 L11-D 购买力达标口径须重定义（H-01 口径 note 改写） | 否决本批。真实需求（退休现金流全景）属 P23「Income flooring / 多支柱时间线」——届时以「TimelineArgs 第二养老金流」形态入缝（pensionAnnual 显式输入的纯函数缝正是为此预留的扩展位，reconciliation.ts:18-20 L11-F 结构注在案），另立 spec 逐锚登记 |

### §3.6 波及面清单（逐项，B2 批）

| 文件 | 改动 |
| --- | --- |
| `src/data/personalPensionParams.ts`（**新建**） | `PersonalPensionInputs` 4 字段 + `PERSONAL_PENSION_DEFAULTS`（enabled false / annualContribution 12000 / marginalTaxRatePct 10 / returnPct 2）+ `PERSONAL_PENSION_ANNUAL_CAP_CNY`（12000，@data-meta official = 21号公告一）+ `PERSONAL_PENSION_WITHDRAWAL_TAX_PCT`（3，@data-meta official）+ `MARGINAL_RATE_OPTIONS`（七档，由 T1 bands 派生）+ `estimatePersonalPension(inputs, yearsToRetire)` 纯函数（§3.2 闭式；永不抛出纪律照抄，r = 0 分支显式） |
| `src/data/defaults.ts` | + `PERSONAL_PENSION_DEFAULTS`（新切片默认，:190-204 PENSION_DEFAULTS 同区）+ LIMITS +3 行（annualContribution [0,12000] / marginalTaxRatePct 枚举 / returnPct [0,10]） |
| `src/store/useCalculatorStore.ts` | + `personalPensionInputs` 切片（:112/:236 同构）+ setter（:347 同构）+ 分享恢复帧（:443-447）+ 编码帧 buildShareState（:489-494 spread 同构） |
| `src/services/share.ts` | **v10**：头注 :36-41 区新增 v10 条目（v9 及更早一次性失效措辞照抄）；`ShareState` + `personalPension` 切片键（enabled 严格布尔 + 三数值 numSlice 同构；**编码端无条件写四键**——portfolioEnabled v8 先例 share.ts:46-48）；:327-328 区 + 切片键清单；MAX_PAYLOAD_CHARS 8192 头寸充足（+~100 chars） |
| `src/components/advanced/PensionPanel.tsx` | 结果槽尾 + 独立块（`enabled` 条件渲染 + SegBar 开关 + 3 字段 + 5 读数 Descriptions + FieldTip：39号文六情形 / 3% 档不划算 / 跨档 Caveat）；参数槽**不加页**（4 输入全在结果块内——面板参数页 9 字段两页满载，:289/:506 在案） |
| `src/wasm/**`、`src/services/finance.ts`、`check-lifecycle.mjs`、`reconciliation.ts`、`check-wasm-smoke.mjs`、`check-param-sync.mjs` | **全部零改动**（§3.5 裁定 A） |
| `scripts/check-share.mjs` | 版本闸 :174 + 缺键 null 断言 :209-210 + 新切片往返组（:541-562 v9 组同构 +1 组）+ v9 历史载荷 → null 断言 + 三语键集 :251-271 + pp.* 键 |
| `scripts/check-data.mjs` | 新组 **S**：直载转译 personalPensionParams → 断言 cap 12000 / tax 3% / `MARGINAL_RATE_OPTIONS` 与 T1 bands 派生同源 / `estimatePersonalPension` §3.2 算例五值（486,816.95 / 14,604.51 / 472,212.44 / 21,395.49）/ §3.3 跨档算例（640 / 280）/ enabled=false 全链零渲染（静态断言 UI 条件）/ @data-meta 四字段 |
| `scripts/check-i18n-budget.mjs` | +3 硬行（`pp.annualContribution` / `pp.marginalRate` / `pp.returnPct` 字段标签两列档 [10,10,21]，:208-221 推导式同款）；tooltip/note 类折行档不入预算 |
| `docs/data-dictionary.md` | §一表 +4 行（cap / tax / returnPct 默认 / DEFAULTS）+ §十二 L1/L11-D/L13 旧值勘误（§1.3 顺手发现顺手收口） |
| 三语键预估 | `pp.title / pp.enable / pp.annualContribution / pp.annualContributionTooltip / pp.marginalRate / pp.marginalRateTooltip / pp.returnPct / pp.returnPctTooltip / pp.balanceAtRetire / pp.withdrawalTax / pp.netAmount / pp.annualSaving / pp.totalSaving / pp.netAdvantage / pp.sixConditionsTip / pp.caliberNote` ≈ 16 键 × 3 语 = 48 行 |
| 字节预算 | 纯函数 + 常量 ≈ 0.6 KB；UI 块 + FieldTip ≈ 2–3 KB；三语 ≈ 1.2 KB；share ≈ 0.2 KB ≈ **+4–6 KB**（超预估 2 倍即停查） |

### §3.7 被否决变体清单（防回潮）

| 变体 | 否决理由 |
| --- | --- |
| 累积复用 `accountRatePct` / 记账利率路径 | §3.4（语义不同源：官方计息 vs 自选投资组合） |
| 边际税率按年收入自动推算（复用税表面板输入） | 跨面板耦合（税表切片是独立估算器输入，非全局口径）；且推算需「综合所得 − 专项扣除」全建模，21号公告「据实扣除」的扣除面（三险一金/专项附加）T1 简化表未含（taxTables.ts:33-35 注在案）——推算即失真；档位选择 + Caveat 是诚实最小面（§3.3 P23 候选登记精确路径） |
| 净额并入 pensionMonthly / pensionAnnual | §3.5 裁定 B（口径混淆 + 全锚点重推导，归 P23 多支柱时间线） |
| 默认 enabled = true | 违「缺省 = 现状零漂移」家族纪律（targetRetireAge / futureRatePct 缺省先例，bridge.ts:751-756/:766-775）；3% 档人群本就不该被默认推荐 |
| 领取期按月支取序列建模（年金化显示） | 39号文按月/分次/一次性同税率，税额恒等只差时点；月折算显示可后补（净额 ÷ monthsDivisor 是展示派生非新口径），本批不做防字段膨胀 |
| wasm 化 estimatePersonalPension | p1-spec §3.0「金额公式归引擎」约束的是**主链路契约**（estimate_pension）；本函数是独立展示层闭式，与 assembleTimeline/derive* 的 TS f64 纯函数族同层（finance.ts:875-1064 先例在案）；并入主链路时（P23）再随缝评估 wasm 化 |

---

## §4 推荐档位组合与分批建议（波及面 vs 用户价值论证）

| 项 | 裁定 | 论证 |
| --- | --- | --- |
| 生命表档位组合 | **a + b 先行（B1 批）**；c/d 归 P23 | a/b 共表共函数、合计 +3.5–6 KB、**零锚点波及**，把「长寿风险具象化」这个高频叙事先落进工具；c 的概率叙事需性别全局化与 p9 口径稳定期，d 是模型骨架更换必须与 P23 支出分期一并设计——单独先做 = 全部锚点推倒两次（§2.4 d 行）。波及面/价值比：a/b ≈ 1:高，c ≈ 中:中，d ≈ 极高:高但不可分割 |
| 个人养老金 | **B2 批独立施工**（enabled 默认关、独立显示、share v10） | 「确定性税收套利」是中文社区高频问句且算法封闭（无数据依赖、无 wasm、无锚点）；独立层先落，P23 多支柱时间线再决定是否入缝（§3.5 缝扩展位已预留） |
| 施工顺序 | **B1 → B2**（B1 数据层是 B2 的零依赖前置否 → 顺序可换；但 B1 先行使组 R/S 字母序与组 Q 紧凑衔接） | 两批独立可回滚；B1 表置空态可合入（组 R 显式 skip），B2 无数据依赖可随时开工 |
| 与 P22-A3 预留项衔接 | 逐年利率向量契约（p22a3-spec §2.2 预留）仍归 P23；本批不触碰锚年机制 | 本批两落点均不进利率窗口算路 |

---

## §5 施工划分与验收清单

### B1 批：生命表数据层 + a/b 展示档

1. 补采脚本跑批（§2.2 ④流程）→ `pensionParams.ts` 落 `LIFE_TABLE_2025`（表置空态允许：数组 `[]` + 组 R skip 分支）+ 纯函数 + 校准锚 + 性别映射；
2. PensionPanel 参考行 + LifeTrajectoryCard 并置行 + 三语 4 键；data-dictionary +3 行；
3. 组 R + check-share 键集 + i18n 折行档登记。
- **验收**：`check:data`（组 R 绿或显式 skip）→ `check:i18n` / `check:share` → `tsc` / `check:naming` → `check:lifecycle` **复跑全绿零锚点漂移** → `check:wasm-smoke`（27 绿零触碰证明）→ `check:size` → `check:zero-scroll --full`（面板两处触面）→ 主会话亲读 2x 截图 → handover §6.x 收口 + seal 链续登记。

### B2 批：个人养老金账户层（依赖项：无）

1. `personalPensionParams.ts` + defaults/store 切片 + `estimatePersonalPension`（§3.2 算例手算先行落注释）；
2. share v10 三处 + PensionPanel 独立块 + 三语 16 键；组 S + i18n 3 硬行 + data-dictionary +4 行 + §十二 勘误（§1.3）；
3. （可选）lens 条目 +1（`lensPersonalPension`，宿主 pp.title）——登记即可。
- **验收**：`check:data` 组 S 五值 + 跨档 640/280 断言绿 → `check:share`（v10 往返 + v9 载荷 null）→ `check:i18n` / `check:lifecycle` 零漂移 / `check:param-sync`（14 行复跑绿）/ `check:size` / `check:zero-scroll --full`（默认关态 + enabled 态两轮）→ 亲读截图（含 enabled 开/关双态）→ 收口登记。

### 合并施工裁定

两批可各为一个 commit（改动面 B1 ≈ 8 文件 / B2 ≈ 10 文件，均与 P22-A2/A3 量级相当）；并行会话期间提交一律显式路径 `git add <路径>`（handover §10 纪律：禁 `git add -A`）。

---

## §6 登记项汇总

1. **锚点登记**：本批 **零既有锚点改值**——§2.4/§3.6 两表即「零波及证明清单」；若施工中发现任何锚值漂移即停（说明实现越界进了主链路，按红线 ① 处置）。
2. **取证更正登记（取证 > 任务书）**：① 生命表 xlsx「通知页可得」证伪——双官方渠道附件缺位实锤，替代方案 §2.1/§2.2；② 跨档节税简式勘误——任务书 `(边际 − 3%)` 仅档内成立，精确算法 §3.3（280 vs 840 算例三方一致）。勘误对象 = 本任务书，非备忘录（P22-A3 §6 同款体例）。
3. **share v10**：v9 及更早链接与情景库存档一次性失效（版本头注登记；v4→v9 先例措辞）。
4. **数据台账**：B1 +3 行（LIFE_TABLE_2025 / LIFE_TABLE_AGE_MAX+校准锚 / 性别映射函数）/ B2 +4 行；核证等级：结构 = official（通知直读）、逐值 = official-双转载（补采后升格）、cap/3% = official（21号公告直读）、returnPct = 工程假设。
5. **三语键预估清单**：B1 `pension.lifeTableNote / pension.lifeExpectancyRef / life.survivalAtDepleted` +3 键 ×3 语（+sexLabel 复用既有 `pension.gender*` 键零新增）；B2 pp.* ≈16 键 ×3 语。check-share 三语键集断言覆盖全部新键。
6. **顺手发现移交**：data-dictionary §十二 三行旧值勘误（§1.3，随 B2 收口）；性别全局化（P23 候选，c/d 档前置）；跨档精确节税模式（P23 候选，§3.3）；官方生命表附件 NEXT_DUE 盯防（组 R @data-meta）。
7. **L11-F 缝红线复核结论**：两落点均不触碰 `TimelineArgs` 契约与 assembleTimeline/derivePurchasingPower（p22a3-spec §3.2 ○ 行判定延续）；P23 多支柱入缝时以 `pensionAnnual` 显式输入同构扩展（§3.5 裁定 B 预留）。
