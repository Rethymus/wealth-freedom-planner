#!/usr/bin/env node
/**
 * ============================================================================
 * 单行关键文案三语长度预算（p10fix-spec.md §6.2 / §11.1；npm run check:i18n。
 * 零新依赖——esbuild 随 vite 在依赖树内，先例 scripts/check-data.mjs:121-123 三语加载）
 * ============================================================================
 *
 * 逐键取字符串计字符数（[...str].length，CJK 计 1、代理对计 1）后对照 §11.1 预算表。
 * 上限推导式（§11.1 表头）：上限 = ⌊槽内宽 ÷ 字宽⌋，槽内宽按最窄基准 320 视口；
 * CJK 字宽 ≈ 字号 px（12px caption / 14px body），EN ≈ 7px/字符 body、6px caption。
 * 唯一例外算式：F2 摘要行 en 34 = ⌊(264−21)/7⌋——插值数字占位 W=21px（约定占位常量，
 * ≈3 字符位；域核对 W≤26px：264−26=238=34×7；本门禁 34 只约束 prefix 自身宽度，
 * 单位后缀原子块的同行严限 ⌊(264−4−91)/7⌋=24 不作门禁值，残余折行归 A1 实测终审）。
 *
 * 判级：FAIL 输出「键 / 语言 / 实测字符数 / 上限 / 超出量」，退出码非 0。
 * 软预算行（scrollFallback 回退例外路径可换行；§11.1 行 3 F0 叶条与行 9 L1/R1 分段条
 * 沿用既有单行省略＋aria 全文机制）只输出 INFO 不判挂。en.ts 缩短 8 处后本脚本为
 * 逐键硬门禁（§1.5-③）。P16 §3-1：原行 11 migrate.notice 随键退役删除。
 *
 * 用法：node scripts/check-i18n-budget.mjs（或 npm run check:i18n）
 */
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { transformSync } from "esbuild";

const tmpDirs = [];

async function loadLocale(rel, name) {
  const dir = mkdtempSync(join(tmpdir(), `wf-check-i18n-${name}-`));
  tmpDirs.push(dir);
  const source = readFileSync(new URL(rel, import.meta.url), "utf8");
  const { code } = transformSync(source, { loader: "ts", format: "esm", target: "es2020" });
  const outFile = join(dir, `${name}.mjs`);
  writeFileSync(outFile, code, "utf8");
  return { mod: await import(pathToFileURL(outFile).href), dir };
}

function flatten(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") Object.assign(out, flatten(v, path));
    else out[path] = String(v);
  }
  return out;
}

function charLen(s) {
  return [...s].length;
}

// ---------------------------------------------------------------------------
// 预算表（§11.1 逐键；hard = 硬门禁（超限 FAIL 退出非 0），soft = 软预算行（INFO 不判挂）。
// 每条 limits 内注释写明推导式：[zh-CN, zh-Hant, en]）
// ---------------------------------------------------------------------------
const BUDGET = [
  // §11.1 行 1：C2 tab label <480 短形态键（5 键；槽内宽 ≈42px，CJK ≤3 = ⌊42/14⌋、
  // EN ≤6 = ⌊42/7⌋；短形态键自身 ≤3/≤6 为硬门禁对象。§9.2 降档序④：五键整组随渲染
  // 接线下一轮补齐——门禁行随键一同登记，补键轮扩回本表；本轮 <480 由既有单行
  // 省略＋aria 全文兜底机制承载）
  // §11.1 行 2：C2 tab desc（≥768 双行；槽内宽 ≈248px @1366，CJK ≤17 = ⌊248/14⌋、
  // EN ≤35 = ⌊248/7⌋）
  { key: "atlas.pro.desc", limits: [17, 17, 35], hard: true, why: "行2 desc ⌊248/14⌋=17 / ⌊248/7⌋=35" },
  // §11.1 行 3：F0 叶切换条两段（软预算行——zh/zh-Hant 触屏档单行省略＋aria 全文机制
  // 在册；en 已缩短 "Results" 按软行 INFO 登记）
  { key: "basic.outputTitle", limits: [8, 8, 16], hard: false, why: "行3 F0 叶条（软）⌊120/14⌋=8 / ⌊120/7⌋=16" },
  { key: "basic.inputTitle", limits: [8, 8, 16], hard: false, why: "行3 F0 叶条（软）" },
  // §11.1 行 4：F3/F7/K1/L4/R4 槽条段（硬门禁；CJK ≤8 = ⌊120/14⌋、EN ≤16 = ⌊120/7⌋。
  // 现值超标键 = 行内四键（sensitivity.title/mcTitle/scenarioTitle/stepAssumption，
  // 键值变更③④⑤⑥）；reverseTitle en 18 为既有省略＋aria 机制承载、不在缩短清单，
  // 归软行不判挂——§11 前言「既有键值变更恰 8 键」红线。
  // 接管复核 2026-12-05：basic.stepAssumption（F7 段）随步骤条退役已无任何引用，三语键
  // 与本表登记一并删除——登记表守着一个不存在的键，正是「只查登记键、不查实际渲染」的写照）
  { key: "sensitivity.title", limits: [8, 8, 16], hard: true, why: "行4 槽条段 ⌊120/14⌋=8 / ⌊120/7⌋=16" },
  { key: "advanced.mcTitle", limits: [8, 8, 16], hard: true, why: "行4 槽条段" },
  { key: "advanced.scenarioTitle", limits: [8, 8, 16], hard: true, why: "行4 槽条段" },
  { key: "advanced.reverseTitle", limits: [8, 8, 16], hard: false, why: "行4 同槽位段（软——不在缩短清单，既有省略＋aria 承载）" },
  // §11.1 行 5：预设 chips（4 格栅格 ≈56px；CJK ≤4 = ⌊56/14⌋、EN ≤7 = ⌊56/7⌋。
  // 处置列「保持 ≤7」为 EN 守成硬档；CJK 现值 5（佛系低欲望）以既有单行省略承载归软）
  { key: "presets.names.singleRenter", limits: [4, 4, 7], hard: [false, false, true], why: "行5 预设 chips：EN ≤7 守成硬 / CJK 软（省略在册）" },
  { key: "presets.names.coupleNoKids", limits: [4, 4, 7], hard: [false, false, true], why: "行5 预设 chips" },
  { key: "presets.names.familyOneKid", limits: [4, 4, 7], hard: [false, false, true], why: "行5 预设 chips" },
  { key: "presets.names.zenFrugal", limits: [4, 4, 7], hard: [false, false, true], why: "行5 预设 chips" },
  // §11.1 行 6：F2 摘要行 <768（≈264px；CJK ≤16 = ⌊264/16⌋？——zh 14px body ⌊264/16⌋
  // 非整数口径：CJK 上限 16 为表值；en 34 = ⌊(264−21)/7⌋ 插值占位 W=21px，唯一例外算式）
  { key: "basic.summaryPrefix", limits: [16, 16, 34], hard: true, why: "行6 F2 en 34=⌊(264−21)/7⌋（W=21px 约定占位常量）/ CJK 16 表值" },
  // §11.1 行 7：公式解构行（≈264px；CJK ≤22、EN ≤40；守成行）
  { key: "basic.formulaRow", limits: [22, 22, 40], hard: true, why: "行7 公式行 ⌊264/12⌋=22 / ⌊264/6⌋=40（caption 12px）" },
  // §11.1 行 8：P1 条目标签（≈120px；CJK ≤8、EN ≤16；其余四条目 en ≤16 守成）
  { key: "insights.entryFormula", limits: [8, 8, 16], hard: true, why: "行8 P1 条目 ⌊120/14⌋=8 / ⌊120/7⌋=16" },
  { key: "insights.entryChain", limits: [8, 8, 16], hard: true, why: "行8 P1 条目" },
  { key: "insights.entryData", limits: [8, 8, 16], hard: true, why: "行8 P1 条目" },
  { key: "insights.entryEvidence", limits: [8, 8, 16], hard: true, why: "行8 P1 条目（en 已缩短 Evidence）" },
  { key: "insights.entryNotice", limits: [8, 8, 16], hard: true, why: "行8 P1 条目" },
  // §11.1 行 9：L1/R1 分段条 <480 五段（软预算行——既有单行省略＋aria 全文兜底，
  // 非导航段豁免；五组/三分组短键按软行 INFO 登记）
  { key: "atlas.lifeGroupPlan", limits: [3, 3, 6], hard: false, why: "行9 L1/R1 分段（软）⌊42/14⌋=3 / ⌊42/7⌋=6" },
  { key: "atlas.lifeGroupAsset", limits: [3, 3, 6], hard: false, why: "行9 L1/R1 分段（软）" },
  { key: "advanced.groupPlan", limits: [3, 3, 6], hard: false, why: "行9 R1 分段（软）" },
  { key: "advanced.groupHousing", limits: [3, 3, 6], hard: false, why: "行9 R1 分段（软）" },
  { key: "advanced.groupAnalysis", limits: [3, 3, 6], hard: false, why: "行9 R1 分段（软）" },
  // §11.1 行 10：scrollFallback 横幅（软预算行——回退例外路径可换行，§1.2-② 文档流不遮挡）
  { key: "atlas.scrollFallback", limits: [19, 19, 51], hard: false, why: "行10 回退横幅（软，可换行）" },
  // P16 §3-1：原行 11 atlas.migrate.notice 预算行随键退役删除——迁移气泡渲染点已删
  // （App.tsx 原 :356-360 Message.info effect），键三语退役（locales 同步）；门禁表
  // 变更随实现轮登记（deliberate）。
  // —— P12 新增行（docs/p12-spec.md §3.3/§7.2；组合叶 + MC MDD 行键族）——
  // §11.1 行 12：K1 第三叶 chip（槽条段同款硬门禁；CJK ≤8 = ⌊120/14⌋、EN ≤16 = ⌊120/7⌋）
  { key: "pf.title", limits: [8, 8, 16], hard: true, why: "行12 K1 chip 槽条段 ⌊120/14⌋=8 / ⌊120/7⌋=16" },
  // §11.1 行 13：字段标签两列档（320 视口槽内 2×152 列：CJK ≤10 = ⌊152/14⌋、EN ≤21 = ⌊152/7⌋）
  { key: "pf.weightStock", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列 ⌊152/14⌋=10 / ⌊152/7⌋=21" },
  { key: "pf.weightBond", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.weightGold", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.weightLinked", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.corrStockBond", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.corrStockGold", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.corrStockLinked", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.corrBondGold", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.corrBondLinked", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.corrGoldLinked", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pf.expReturn", limits: [10, 10, 21], hard: true, why: "行13 读数标签两列档" },
  { key: "pf.vol", limits: [10, 10, 21], hard: true, why: "行13 读数标签两列档" },
  { key: "mc.drawdownTolerance", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  // §11.1 行 14：口径 Tag 内联档（读数行内联徽标 ≈152px：CJK ≤10 / EN ≤21，行13 同式）
  { key: "pf.caliberPlan", limits: [10, 10, 21], hard: true, why: "行14 口径 Tag 内联档 ⌊152/14⌋=10 / ⌊152/7⌋=21" },
  { key: "pf.caliberHist", limits: [10, 10, 21], hard: true, why: "行14 口径 Tag 内联档" },
  // §11.1 行 15：整行短句档（槽内整行 320px，插值占位 W=21px 约定常量——行 6 F2 先例：
  // CJK ≤21 = ⌊(320−21)/14⌋、EN ≤42 = ⌊(320−21)/7⌋）
  { key: "pf.weightSumOk", limits: [21, 21, 42], hard: true, why: "行15 整行短句 ⌊(320−21)/14⌋=21 / ⌊(320−21)/7⌋=42（W=21px 占位常量）" },
  { key: "pf.weightSumErr", limits: [21, 21, 42], hard: true, why: "行15 整行短句（Σ 校验行插值档）" },
  { key: "pf.corrTitle", limits: [21, 21, 42], hard: true, why: "行15 整行短句（P2 页题）" },
  { key: "pf.corrReset", limits: [21, 21, 42], hard: true, why: "行15 整行短句（槽内整行按钮）" },
  { key: "pf.apply", limits: [21, 21, 42], hard: true, why: "行15 整行短句（应用钮行）" },
  { key: "pf.stressTitle", limits: [21, 21, 42], hard: true, why: "行15 整行短句（P3 页题）" },
  { key: "pf.stress2008", limits: [21, 21, 42], hard: true, why: "行15 整行短句（卡题）" },
  { key: "pf.stress2020", limits: [21, 21, 42], hard: true, why: "行15 整行短句（卡题）" },
  { key: "pf.stress2022", limits: [21, 21, 42], hard: true, why: "行15 整行短句（卡题）" },
  { key: "pf.stressShock", limits: [21, 21, 42], hard: true, why: "行15 卡读数插值档（W=21px）" },
  { key: "pf.stressRecover", limits: [21, 21, 42], hard: true, why: "行15 卡读数插值档" },
  { key: "pf.stressUnrecovered", limits: [21, 21, 42], hard: true, why: "行15 卡读数插值档" },
  { key: "pf.stressPeakValley", limits: [21, 21, 42], hard: true, why: "行15 卡读数插值档" },
  { key: "pf.stressRecoverMonths", limits: [21, 21, 42], hard: true, why: "行15 卡读数插值档" },
  { key: "pf.stressAnnualCmp", limits: [21, 21, 42], hard: false, why: "行15 卡披露行（软——双占位对照长句可折行，残余折行归 A1 实测终审）" },
  { key: "mc.drawdownTitle", limits: [21, 21, 42], hard: true, why: "行15 整行短句（MDD 页题）" },
  { key: "mc.drawdownBreach", limits: [21, 21, 42], hard: true, why: "行15 读数插值档（超限概率行）" },
  // —— P20 批 1-A ⑥（情景对比 CSV 导出，槽头「导出 CSV」按钮标签，pf.corrReset 同款）——
  { key: "scenario.exportCsv", limits: [21, 21, 42], hard: true, why: "行15 整行短句（槽头按钮 ⌊(320−21)/14⌋=21 / ⌊(320−21)/7⌋=42，W=21px 占位常量）" },
  // —— P20 批 2 ①（假设透镜触发器 aria 插值档；批 3 AssumptionTip aria-label 消费）——
  { key: "insights.lens.open", limits: [21, 21, 42], hard: true, why: "行15 整行短句（透镜触发器 aria 插值档 ⌊(320−21)/14⌋=21 / ⌊(320−21)/7⌋=42，W=21px 占位常量，pf.corrReset 同款）" },
  // —— P20 批 5 ⑤（对账段标题；主会话收口补登记——批 5 子代理越界未动本文件）——
  { key: "insights.reconTitle", limits: [21, 21, 42], hard: true, why: "行15 整行短句（对账段节标题，SectionTitle 单行关键文案；zh 实测 6 字守成）" },
  // —— P22-C（提前 vs 延迟三卡对比，seg 第三档段标签；主会话收口登记）——
  { key: "pension.claimCompareTitle", limits: [10, 10, 21], hard: true, why: "seg 第三档段标签（chip 单行短标——图表/参数 2 字邻位同界；en Claim compare 13 字实测守成）" },
  // —— M-01 英文移动端短形态键族（docs/handover.md §6 M-01 / §9.4 第 6 项，2026-12-09）——
  // §11.1 行 1（C2 tab label <480 短形态 5 键）随渲染接线补齐登记，另按七处宿主登记
  // 全部新增短键。登记口径：短形态仅 html[lang="en"] 窄档渲染，中文值 = 完整中文文案
  // （不入版面，恒显完整标签）；三语 limits 全部 = 实测值长度（守成硬档：再增长即挂）。
  // zh 侧守成顺带锁「短键值 ≡ 对应全称键值」镜像约束（全称改值须同步短键并重登记）；
  // en 上限以 320/375 实测可容为准——① 一级导航 320 档 10px 字 ⌊44/5.3⌋≈8、375 档
  // 12px 字 ⌊55/6.4⌋≈8，实际短值 ≤7；② 原理档案 320 档 5 段 flex 内容宽 ≈51px 12px
  // 字 ≈8、⑤ 页签 320 档 (282−6)/3−8≈86px ≈12、③⑦ 分段 320 档 ≈53px ≈8、④⑥ 480–639
  // 档段宽充裕。行 1 五键按「键值即门禁」登记——P10fix 行 1 原推导（CJK ≤3 / EN ≤6）
  // 按「zh 短键 = 短中文」的旧假设作废：本实现中文恒显完整标签，短形态只在 en 渲染。
  { key: "atlas.nav.freedomShort", limits: [4, 4, 7], hard: true, why: "M-01 行1 C2 tab <480 en 短形态（守成 7=Freedom）" },
  { key: "atlas.nav.lifeShort", limits: [4, 4, 4], hard: true, why: "M-01 行1 C2 tab <480 en 短形态（守成 4=Life）" },
  { key: "atlas.nav.riskShort", limits: [5, 5, 4], hard: true, why: "M-01 行1 C2 tab <480 en 短形态（守成 4=Risk）" },
  { key: "atlas.nav.principlesShort", limits: [4, 4, 5], hard: true, why: "M-01 行1 C2 tab <480 en 短形态（守成 5=Basis）" },
  { key: "atlas.pro.labelShort", limits: [4, 4, 3], hard: true, why: "M-01 行1 C2 tab <480 en 短形态（守成 3=Pro）" },
  { key: "insights.entryFormulaShort", limits: [5, 5, 7], hard: true, why: "M-01 ② P1 条目 <640 en 短形态（守成 7=Formula）" },
  { key: "insights.entryChainShort", limits: [4, 4, 5], hard: true, why: "M-01 ② P1 条目 <640 en 短形态（守成 5=Basis）" },
  { key: "insights.entryDataShort", limits: [5, 5, 4], hard: true, why: "M-01 ② P1 条目 <640 en 短形态（守成 4=Data）" },
  { key: "insights.entryNoticeShort", limits: [2, 2, 6], hard: true, why: "M-01 ② P1 条目 <640 en 短形态（守成 6=Notice）" },
  { key: "life.trajectoryTitleShort", limits: [4, 4, 7], hard: true, why: "M-01 ③ L1 分段 <480 en 短形态（守成 7=Summary）" },
  { key: "life.eventsTitleShort", limits: [4, 4, 6], hard: true, why: "M-01 ③ L1 分段 <480 en 短形态（守成 6=Events）" },
  { key: "atlas.lifeGroupPlanShort", limits: [2, 2, 4], hard: true, why: "M-01 ③ L1 分段 <480 en 短形态（守成 4=Plan）" },
  { key: "advanced.taxTitleShort", limits: [4, 4, 3], hard: true, why: "M-01 ③⑤ L1 分段 / R4 页签 <480 en 短形态（守成 3=Tax）" },
  { key: "atlas.slotParamsShort", limits: [2, 2, 6], hard: true, why: "M-01 ④ L4 槽条 <640 en 短形态（守成 6=Params）" },
  { key: "seq.titleShort", limits: [11, 11, 9], hard: true, why: "M-01 ④ L4 序列段 <640 en 短形态（守成 9=Seq. risk）" },
  { key: "scenario.overlaySwitchShort", limits: [4, 4, 7], hard: true, why: "M-01 ⑥ K3/K4 槽条 <640 en 短形态（守成 7=Overlay）" },
  { key: "scenario.compareTitleShort", limits: [19, 19, 7], hard: true, why: "M-01 ⑥ K3/K4 槽条 <640 en 短形态（守成 7=Compare）" },
  { key: "sensitivity.titleShort", limits: [6, 6, 5], hard: true, why: "M-01 ⑦ hero 入口行 <480 en 短形态（守成 5=Sens.）" },
  { key: "advanced.reverseTitleShort", limits: [4, 4, 7], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 7=Reverse）" },
  { key: "advanced.accumulationTitleShort", limits: [4, 4, 8], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 8=Work yrs）" },
  { key: "advanced.pensionTitleShort", limits: [5, 5, 7], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 7=Pension）" },
  { key: "advanced.loanTitleShort", limits: [4, 4, 4], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 4=Loan）" },
  { key: "advanced.rentalTitleShort", limits: [4, 4, 6], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 6=Rental）" },
  { key: "advanced.mcTitleShort", limits: [6, 6, 2], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 2=MC）" },
  { key: "advanced.insightsTitleShort", limits: [4, 4, 7], hard: true, why: "M-01 ⑤ R4 页签 <480 en 短形态（守成 7=Formula）" },
  // —— L-15 文档标题本地化（docs/handover.md §6 L-15，2026-12-09）——
  // 浏览器标签页 <title>：App.tsx useEffect 随 i18n.language 写 document.title；
  // index.html 静态 <title> 保持简中不动（JS 生效前默认，与 PWA manifest 一致）。
  // 标签页超长截断（省略号）是浏览器自身行为、非本应用版面单行约束——登记口径取
  // 三语实测值即守成上限（再增长即挂），hard 档。
  { key: "app.docTitle", limits: [8, 8, 25], hard: true, why: "L-15 浏览器标签页标题（三语实测值即守成上限：CJK 8 字 / en 25 字符）" },
  // —— H-02 期初资产联动（docs/handover.md §6.7，2026-12-09）——
  // mc.assetsSyncHint：MC 面板当前资产字段锁态 hint（≥768 非紧档渲染、hint 行可折行，
  // 与 mc.meanSyncHint 同槽位档）；登记口径取三语实测值即守成上限（再增长即挂），hard 档。
  { key: "mc.assetsSyncHint", limits: [26, 26, 77], hard: true, why: "H-02 资产锁态 hint（三语实测值即守成上限：CJK 26 字 / en 77 字符；hint 行折行档）" },
  // —— P20 批 4 ④ 可打印报告（docs/p20-spec.md §3.2/§3.4，2026-12-10）——
  // report.title：A4 报告首页标题行（h1 单行；报告文档宽度非 320 槽档，版面口径不同），
  // 登记口径取三语实测值即守成上限（再增长即挂），hard 档（app.docTitle 同款先例）。
  { key: "report.title", limits: [13, 13, 28], hard: true, why: "P20 批 4 A4 报告标题行（三语实测值即守成上限：CJK 13 字 / en 28 字符；A4 版面口径，app.docTitle 先例同款）" },
  // —— P22-A2 法定退休年龄推演行（p22-research §二-1 / 决定附《办法》第一、三条，2026-12-11）——
  // 前三键为字段标签（行13 两列档同式）；gender* 三键为整宽 SegBar 三段段标（320 槽内
  // ≈288px、3 段均分 ≈92px：CJK ⌊92/14⌋=6、EN ⌊92/7⌋=13——现值顶格即挂，段标再增长
  // 须同步缩窄）；fillLegalAge / notInRange 为结果行内联按钮与短句，三语实测值即守成
  // 上限（再增长即挂）。legalAgeResult / legalAgeFloorTip 见下方豁免登记（折行档）。
  { key: "pension.birthYear", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档 ⌊152/14⌋=10 / ⌊152/7⌋=21" },
  { key: "pension.birthMonth", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档" },
  { key: "pension.genderGroup", limits: [10, 10, 21], hard: true, why: "行13 字段标签两列档（整宽性别组块标签）" },
  { key: "pension.genderMale", limits: [6, 6, 13], hard: true, why: "P22-A2 整宽 SegBar 三段段标 ≈92px：CJK ⌊92/14⌋=6 / EN ⌊92/7⌋=13" },
  { key: "pension.genderFemale55", limits: [6, 6, 13], hard: true, why: "P22-A2 SegBar 三段段标（同上推导）" },
  { key: "pension.genderFemale50", limits: [6, 6, 13], hard: true, why: "P22-A2 SegBar 三段段标（同上推导）" },
  { key: "pension.fillLegalAge", limits: [4, 4, 7], hard: true, why: "P22-A2 结果行内联 mini 按钮（三语实测守成：一键填入=4 / 一鍵填入=4 / Fill in=7）" },
  { key: "pension.notInRange", limits: [6, 6, 23], hard: true, why: "P22-A2 结果行短句（三语实测守成：不在推演范围=6 / 不在推演範圍=6 / Out of estimation range=23）" },
  // —— P22-A3 个人账户记账利率字段（2026-12-11）——
  // pension.accountRate：字段标签（行13 两列档同式推导：CJK ⌊152/14⌋=10 / EN ⌊152/7⌋=21；
  // 三语实测守成：未来记账利率=6 / 未來記賬利率=6 / Future crediting rate=21）。
  // accountRateTooltip 为 FieldTip 长文多行折行档不入预算（estimateNotCertified 先例同形态，
  // 豁免登记见下方 P22-A3 条目）。
  { key: "pension.accountRate", limits: [10, 10, 21], hard: true, why: "P22-A3 行13 字段标签两列档 ⌊152/14⌋=10 / ⌊152/7⌋=21（未来记账利率=6 / 未來記賬利率=6 / Future crediting rate=21）" },
  // —— P22-B B2 个人养老金独立块字段标签（2026-12-11）——
  // 三键为独立显示块内字段标签（.wf-slot-fields 两列栅格同款推导：CJK ⌊152/14⌋=10 /
  // EN ⌊152/7⌋=21；三语实测守成）。各 tooltip（annualContributionTooltip /
  // marginalRateTooltip / returnPctTooltip）与 sixConditionsTip / caliberNote 为
  // FieldTip / 口径注长文多行折行档不入预算（豁免登记见下方 P22-B 条目）；
  // pp.title / pp.enable 为块头标签与开关行短句（wf-field-label flex-wrap 可折行承载，
  // 非单行关键文案——不入硬表）；六个读数标签（balanceAtRetire / withdrawalTax /
  // netAmount / annualSaving / totalSaving / netAdvantage）为 Descriptions 表标签
  // （流式表格标签列随内容宽自适应，P16 槽外表非 320 单行约束档）——不入硬表。
  { key: "pp.annualContribution", limits: [10, 10, 21], hard: true, why: "P22-B 独立块字段标签两列档 ⌊152/14⌋=10 / ⌊152/7⌋=21（年缴金额=4 / 年繳金額=4 / Annual contribution=19）" },
  { key: "pp.marginalRate", limits: [10, 10, 21], hard: true, why: "P22-B 独立块字段标签两列档（边际税率档=5 / 邊際稅率檔=5 / Marginal tax rate=17）" },
  { key: "pp.returnPct", limits: [10, 10, 21], hard: true, why: "P22-B 独立块字段标签两列档（账户收益率假设=7 / 賬戶收益率假設=7 / Return assumption=17）" },
  // 不设短键的三处（en 全称自身即短或两行夹紧已完整，接线处注记）：insights.entryEvidence
  // （en 全称 "Evidence" 8 字符，其余四段短形态让位后 flex 内容宽恒可容）、
  // atlas.lifeGroupAsset（"Assets" 即全称）、advanced.scenarioTitle（"Scenarios" 即全称）。
  // 豁免登记（不入本表、非单行关键文案）：pf.doneAria（aria-live 播报文本，不参与版面
  // 单行约束）；pf.corrTip / pf.caliberTip / pf.applyBootstrapBlock / pf.stressNote /
  // mc.drawdownNote（FieldTip / 口径句长文多行折行档，非单行关键文案——§7.2 同款豁免）；
  // pf.histCaliberBlock（P12 双验收第 1 轮 F5 新键——历史复算门控口径句，读数区折行注，
  // 与 pf.applyBootstrapBlock 同档同豁免）；
  // P20 批 1-B ②（模型卡 v0.2 七节，原理档案 E5 卡片正文段）：insights.modelPurpose /
  // modelMethod / modelIo / modelBoundaries / modelKnownLimits / modelNotDo /
  // modelDataNote 七键入 FieldTip / 提示句长文多行折行档豁免（wf-entry-reading 折行档，
  // 非单行关键文案）；insights.modelTitle 沿 v0.1 口径不入硬表；删键 insights.modelBody /
  // modelLimits 不产生登记行（BUDGET 表内 model* 行维持为零）。
  // P20 批 1-A ⑥（情景对比 CSV 导出，2026-12-10）：scenario.exportCsvDone /
  // scenario.exportCsvFailed（Message 成败反馈短句，气泡非版面单行约束）与
  // scenario.csvMetricHeader（CSV 文件表头单元格，不入 UI 版面）——FieldTip /
  // 提示句长文多行折行档同款豁免。
  // P20 批 2 ①（假设透镜台账三语基建，2026-12-10）：insights.lens.title /
  // sourceLabel / yearLabel / scopeLabel / limitLabel 五骨架键（AssumptionTip 弹层内
  // 结构化行标签，折行档）与台账 65 键（insights.lens.<13 条 id>.value / source / year /
  // scope / limit，弹层长文多行折行档，wf-lens-tip max-width 承载）——除上表
  // insights.lens.open（触发器 aria 插值档）外全部入 FieldTip / 提示句长文多行折行档
  // 同款豁免（非版面单行关键文案）。
  // P20 批 3 ①（核证 Tag 第四档 snapshot 专属档，2026-12-10）：insights.tagSnapshot
  // （AssumptionTip 弹层头部核证徽标短标签，CJK 2 字 / en 7 字符远低于行 15 档上限；
  // 与 InsightsPanel E2 的 tagOfficial/tagMedia/tagVideo 三枚同族同档——Tag 徽标非版面
  // 单行关键文案，短标签不入硬表）——FieldTip / 提示句长文多行折行档同款豁免。
  // P20 批 4 ④（可打印计划报告，2026-12-10）：report.meta（{{time}} 插值长句）/ dataNote /
  // secParams / secFreedom / secLife / secRisk / secScenarios / secAssumptions / secNotice /
  // thParam / thValue / mcNotRun / noScenarios / lifeNotReady / secLifeEmpty / openAria /
  // genFailed 十七键——A4 报告文档流多行折行档（报告页宽非 320 槽版面单行约束）：
  // sec* 为 A4 区题、thParam/thValue 为表头短词、mcNotRun/noScenarios/secLifeEmpty/
  // lifeNotReady 为占位句、openAria 为 aria 文档名（不参与版面）、genFailed 为 Message
  // 气泡反馈短句（批 1-A exportCsvDone/Failed 同款豁免口径）。
  // P22-A1（中国精算升级第一批，2026-12-10）：pension.estimateNotCertified——「估算≠
  // 社保核定；政策口径截至 2025-12」声明，PensionPanel 读数区固定只读提示
  // （wf-panel-note 多行折行档，pension.disclaimer 同槽位同形态）——提示句长文
  // 折行档同款豁免，不入硬表。P22 收尾（2026-12-12）：pension.transitionalNote——
  // 机关事业单位「中人」过渡性养老金口径提示（同面板同形态同豁免）。
  // P22-A2（法定退休年龄推演接线，2026-12-11）：pension.legalAgeResult（推演结果句——
  // {{years}}/{{months}}/{{min}}/{{max}} 四占位插值句，结果 hint 行折行档）与
  // pension.legalAgeFloorTip（非整岁计发月数政策真空说明，FieldTip 长文多行折行档）
  // ——提示句长文多行折行档同款豁免，不入硬表。
  // P22-A3（个人账户记账利率接入，2026-12-11）：pension.accountRateTooltip（官方历史
  // 利率十值摘要 + 锚定口径 FieldTip 长文多行折行档）——提示句长文多行折行档同款
  // 豁免，不入硬表（仅标签 accountRate 入上表硬行）。
  // P22-B B1（生命表 a/b 档展示，2026-12-11）：pension.lifeExpectancyRef（{{sexLabel}}/
  // {{age}}/{{le}}/{{toAge}} 四占位插值句，推演块 hint 行折行档）、pension.lifeTableNote
  // （生命表口径注全文，FieldTip 长文多行折行档）、life.survivalAtDepleted（{{pMale}}/
  // {{pFemale}} 插值句，读数卡伴随行折行档）——三键均提示句/插值句长文折行档同款豁免，
  // 不入硬表（表置空态先行合入、补采后渲染，零-scroll 触面届时随 --full 复跑登记）。
  // P22-B B2（个人养老金独立块，2026-12-11）：pp.annualContributionTooltip /
  // pp.marginalRateTooltip / pp.returnPctTooltip（FieldTip 长文多行折行档）、
  // pp.sixConditionsTip（39号文六情形 + 继承说明，FieldTip 长文）、pp.caliberNote
  // （口径注全文，wf-panel-note 折行注）——长文折行档同款豁免；pp.title / pp.enable
  // 为块头标签与开关行短句（wf-field-label flex-wrap 可折行）；六个读数标签为
  // Descriptions 表标签（流式自适应，非 320 单行约束档）——均不入硬表
  // （仅三字段标签 pp.annualContribution / pp.marginalRate / pp.returnPct 入上表硬行）。
];

const LANGS = ["zh-CN", "zh-Hant", "en"];
const LOCALE_FILES = {
  "zh-CN": "../src/i18n/locales/zh-CN.ts",
  "zh-Hant": "../src/i18n/locales/zh-Hant.ts",
  en: "../src/i18n/locales/en.ts",
};

try {
  const flats = {};
  for (const lang of LANGS) {
    const { mod, dir } = await loadLocale(LOCALE_FILES[lang], lang);
    flats[lang] = flatten(mod.default);
    rmSync(dir, { recursive: true, force: true });
  }

  const fails = [];
  const infos = [];
  let checked = 0;
  for (const item of BUDGET) {
    for (let i = 0; i < LANGS.length; i += 1) {
      const lang = LANGS[i];
      const limit = item.limits[i];
      const value = flats[lang][item.key];
      if (value === undefined) {
        fails.push([item.key, lang, "（键缺失）", limit, "—"]);
        continue;
      }
      checked += 1;
      const n = charLen(value);
      const row = [item.key, lang, String(n), String(limit), String(Math.max(0, n - limit))];
      // hardness 可按语言分档（布尔 = 全语种同档；数组 = 逐语言布尔）
      const hardLang = Array.isArray(item.hard) ? item.hard[i] : item.hard;
      if (n > limit && hardLang) {
        fails.push(row);
      } else if (!hardLang || n > limit) {
        infos.push(row);
      }
    }
  }

  console.log(`[check-i18n] 预算键 ${BUDGET.length} ×3 语逐键实测（${checked} 值取到；推导式见脚本 BUDGET 注释）。`);
  for (const [key, lang, n, limit, over] of infos) {
    console.log(`  INFO（软预算行）${key} / ${lang} / 实测 ${n} / 上限 ${limit} / 超出 ${over}`);
  }
  if (fails.length > 0) {
    console.error("[check-i18n] FAIL——超限键清单（键 / 语言 / 实测字符数 / 上限 / 超出量）：");
    for (const [key, lang, n, limit, over] of fails) {
      console.error(`  FAIL ${key} / ${lang} / ${n} / ${limit} / +${over}`);
    }
    process.exitCode = 1;
  } else {
    console.log("[check-i18n] 硬门禁键全部达标；软预算行仅 INFO 不判挂。");
  }
} finally {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
}
