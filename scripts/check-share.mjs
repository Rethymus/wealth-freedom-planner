#!/usr/bin/env node
/**
 * ============================================================================
 * 分享链接 v5 往返断言 + 三语键集一致性（P7 T9 / p7-spec.md §3.9；P9 v5 §6.4 扩展。
 * 零新依赖——esbuild 随 vite 在依赖树内，先例 scripts/check-currency.mjs）
 * ============================================================================
 *
 * 经 esbuild 转译后在 Node 内以 node:assert 断言七组：
 *  1. decode(encode(x))：对三 UI 枚举值 strategy ∈ {"fixed","threshold","percent"}
 *     输入——解码产物为合法枚举 + 其余数值字段与 x 深相等（修订轮二 R4 断言口径：
 *     往返锁定「合法枚举 + 数值深相等」，而非无差别全对象深相等）；
 *  2. 载荷缺任一 v4 新键（pension.targetRetireAge / accumulation.sustainYears）→ null
 *     （禁止部分恢复；share.ts numSlice 缺键即 null）；
 *  3. 同内容 v:3 历史载荷 → null（版本闸，SHARE_LINK_VERSION = 5）；
 *  4. strategy: "inflation_uplift" 载荷 decode 成功且 state.strategy === "fixed"、
 *     strategyNormalizedFromLegacy === true（解码端映射裁定，非 null、非原样保留）；
 *     编码端 store 永不产出该值（Radio value 恒 "fixed"），合法往返不受影响；
 *  5. 三语 locale 文件键集一致（zh-CN / zh-Hant / en；含 P7/P9 全部新增键与改写键）；
 *  6. 改写键在位抽查；
 *  7. v5 事件断言组（P9 §6.4 新增，不改动既有六组）：v4 载荷解码 null（版本闸）；
 *     v5 往返恒等（含事件数组逐键相等）；label 剥离（带 label 编码 → 载荷不含 label →
 *     解码 label = ""）；21 条 → null；endAge < age → null；负金额 → null；缺 events
 *     键 → null；kind 枚举外 → null；age 出 [16,120]/非整数 → null；id 空串 → null。
 *
 * 用法：node scripts/check-share.mjs（或 npm run check:share）
 */
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { buildSync, transformSync } from "esbuild";

// ---------------------------------------------------------------------------
// 1) 转译 share.ts（纯函数模块；import type 全部为类型层，转译后零运行时依赖；
//    btoa/atob Node ≥ 16 全局可用）
// ---------------------------------------------------------------------------
async function loadModule(rel, name) {
  const source = readFileSync(new URL(rel, import.meta.url), "utf8");
  const { code } = transformSync(source, { loader: "ts", format: "esm", target: "es2020" });
  const dir = mkdtempSync(join(tmpdir(), `wf-check-share-${name}-`));
  const outFile = join(dir, `${name}.mjs`);
  writeFileSync(outFile, code, "utf8");
  return { mod: await import(pathToFileURL(outFile).href), dir };
}

const { mod: share, dir: dirShare } = await loadModule("../src/services/share.ts", "share");
const {
  SHARE_LINK_VERSION,
  encodeShareState,
  decodeShareState,
} = share;

// ---------------------------------------------------------------------------
// 2) 完整合法 ShareState 夹具（与 store 各业务切片一一对应；数值全为有限数）。
//    P9 v5：+lifeEvents 第 12 键（healthPhase 携 label: ""——解码端置缺省空串，
//    encode 剥除后 decode 恒补 "" ⇒ 往返深相等成立）
// ---------------------------------------------------------------------------
const BASE_STATE = {
  baseline: {
    monthlyExpense: 2990,
    childCount: 1,
    costPerChild: 580000,
    healthReserve: 200000,
    majorInvestment: 0,
    nominalReturnPct: 4.5,
    inflationPct: 2.0,
  },
  reverse: {
    totalAssets: 2000000,
    childReserve: 580000,
    healthReserve: 200000,
    majorInvestment: 0,
    nominalReturnPct: 4.5,
    inflationPct: 2.0,
  },
  loan: { principal: 1000000, annualRatePct: 3.9, years: 30, method: "equal_payment" },
  rental: {
    price: 1500000,
    downPaymentPct: 30,
    loanAnnualRatePct: 3.9,
    loanYears: 30,
    monthlyRent: 4000,
    vacancyRatePct: 5,
    maintenanceAnnualRatePct: 1,
    propertyFeeMonthly: 300,
    otherAnnualCost: 0,
    rentTaxRatePct: 5,
  },
  monteCarlo: {
    currentAssets: 500000,
    annualSpend: 35880,
    nominalReturnMeanPct: 4.5,
    nominalReturnStdPct: 12,
    inflationMeanPct: 2,
    inflationStdPct: 1,
    years: 30,
    paths: 5000,
    seed: 42,
    strategy: "fixed",
  },
  monteCarloReturnMode: "normal",
  monteCarloSeriesId: "csi300",
  tax: { grossAnnualIncome: 200000, standardDeduction: 60000, bands: [{ lower: 0, rate: 0.03 }] },
  accumulation: {
    currentAssets: 500000,
    monthlyIncome: 8000,
    monthlyExpense: 2990,
    targetValue: 1635200,
    nominalReturnMeanPct: 4.5,
    nominalReturnStdPct: 12,
    inflationMeanPct: 2,
    inflationStdPct: 1,
    years: 40,
    paths: 5000,
    seed: 42,
    sustainYears: 30,
  },
  progressCurrentAssets: 100000,
  pension: {
    currentAge: 30,
    retireAge: 60,
    targetRetireAge: 55,
    contribYears: 30,
    contribIndex: 0.6,
    accountBalance: 50000,
    avgMonthlyWage: 10343,
    monthsDivisor: 139,
    // P22-A3 v9：个人账户记账利率（未来年份假设，百分点；数据层默认 2）
    accountRatePct: 2,
  },
  // P22-B v10：个人养老金账户层切片（第 22 键；enabled 取 true 锻炼布尔往返路径，
  // 三数值覆盖顶格/档位/默认三态）
  personalPension: {
    enabled: true,
    annualContribution: 12000,
    marginalTaxRatePct: 10,
    returnPct: 2,
  },
  lifeEvents: [
    { id: "ev-home-1", kind: "homePurchase", age: 34, amount: 1200000 },
    { id: "ev-child-1", kind: "childBirth", age: 32 },
    { id: "ev-health-1", kind: "healthPhase", age: 39, endAge: 44, annualAmount: 30000, label: "" },
  ],
  // P10 v6：MC 均值口径标志（第 13 键；严格布尔，缺键/非布尔 → 整体 null）
  mcMeansSynced: true,
  // P10fix v7：单源化四口径标志（第 14–17 键；严格布尔，缺键/非布尔 → 整体 null）
  reverseSynced: true,
  mcSpendSynced: true,
  accExpenseSynced: true,
  accMeansSynced: true,
  // P12 v8：组合四键（第 18–21 键；权重 60/40/0/0 默认、相关小数域、阈值 0 = 未启用）
  portfolioEnabled: true,
  portfolioWeightsPct: [60, 40, 0, 0],
  portfolioCorrPct: [-0.42, 0.14, 0.1, 0.3, 0.5, 0.1],
  drawdownTolerancePct: 0,
};

function base64urlDecode(payload) {
  const t = payload.replace(/-/g, "+").replace(/_/g, "/");
  return atob(t + "=".repeat((4 - (t.length % 4)) % 4));
}

try {
  const planBuild = buildSync({
    entryPoints: [fileURLToPath(new URL("../src/services/planFile.ts", import.meta.url))],
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
  });
  const planModule = await import(`data:text/javascript;base64,${Buffer.from(planBuild.outputFiles[0].text).toString("base64")}`);
  const planText = planModule.serializePlanFile(BASE_STATE);
  const planPayload = planModule.parsePlanFile(planText);
  assert.ok(planPayload, "计划文件往返应成功");
  assert.deepEqual(JSON.parse(JSON.stringify(decodeShareState(planPayload).state)), JSON.parse(JSON.stringify(BASE_STATE)), "计划文件往返应保持业务切片一致");
  assert.equal(planModule.parsePlanFile(JSON.stringify({ format: "wrong", version: 1, payload: planPayload })), null, "错误 format 应拒绝");
  assert.equal(planModule.parsePlanFile(JSON.stringify({ format: "wealth-freedom-plan", version: 99, payload: planPayload })), null, "未来版本应拒绝");
  assert.equal(planModule.parsePlanFile(JSON.stringify({ format: "wealth-freedom-plan", version: 1, payload: "broken" })), null, "损坏载荷应拒绝");
  assert.equal(planModule.parsePlanFile("x".repeat(65537)), null, "超大文件应拒绝");

  // ---- 断言 0：版本闸常量（P22-B v10：9 → 10，版本 bump 的机械承载——ShareState
  //      形状变更即递增（+personalPension 第 22 键）；既有断言 1–11 语义零改动）----
  assert.equal(SHARE_LINK_VERSION, 10, "断言 0 失败：SHARE_LINK_VERSION 应为 10");

  // ---- 断言 1：三 UI 枚举值往返（合法枚举 + 数值深相等）----
  for (const strategy of ["fixed", "threshold", "percent"]) {
    const state = structuredClone(BASE_STATE);
    state.monteCarlo.strategy = strategy;
    if (strategy === "threshold") {
      state.monteCarlo.threshold = {
        exceedPct: 20, cutPct: 10, fallPct: 20, raisePct: 10,
        noCutLastYears: 15, freezeOnLoss: true,
      };
    }
    if (strategy === "percent") {
      state.monteCarlo.percent = { realReturnAssumpPct: 2.5, floorPctOfLastYear: 0, capPctOfInitialReal: 0 };
    }
    const decoded = decodeShareState(encodeShareState(state));
    assert.ok(decoded !== null, `断言 1 失败：strategy=${strategy} 往返应成功`);
    assert.ok(
      ["fixed", "threshold", "percent"].includes(decoded.state.monteCarlo.strategy),
      `断言 1 失败：${strategy} 往返后应为合法 UI 枚举`,
    );
    assert.deepEqual(
      JSON.parse(JSON.stringify(decoded.state)),
      JSON.parse(JSON.stringify(state)),
      `断言 1 失败：strategy=${strategy} 往返数值深相等`,
    );
    assert.equal(
      decoded.strategyNormalizedFromLegacy,
      false,
      `断言 1 失败：${strategy} 为合法枚举，规范化信号应为 false`,
    );
  }

  // ---- 断言 2：缺任一 v4 新键 → null（禁止部分恢复；P22-A3 v9：+pension.accountRatePct；
  //      P22-B v10：+personalPension 四键）----
  for (const [slice, key] of [["pension", "targetRetireAge"], ["accumulation", "sustainYears"], ["pension", "accountRatePct"], ["personalPension", "enabled"], ["personalPension", "annualContribution"], ["personalPension", "marginalTaxRatePct"], ["personalPension", "returnPct"]]) {
    const state = structuredClone(BASE_STATE);
    delete state[slice][key];
    const json = JSON.parse(base64urlDecode(encodeShareState(state)));
    delete json[slice][key];
    const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(
      decodeShareState(tampered),
      null,
      `断言 2 失败：缺 ${slice}.${key} 应整体 null`,
    );
  }

  // ---- 断言 3：v:3 历史载荷 → null（版本闸）----
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 3;
    const v3payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v3payload), null, "断言 3 失败：v3 载荷应被版本闸拒绝");
  }

  // ---- 断言 4：inflation_uplift 载荷 → 映射 fixed + 规范化信号 true ----
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.monteCarlo.strategy = "inflation_uplift";
    const payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const decoded = decodeShareState(payload);
    assert.ok(decoded !== null, "断言 4 失败：inflation_uplift 载荷应 decode 成功（映射而非拒绝）");
    assert.equal(decoded.state.monteCarlo.strategy, "fixed", "断言 4 失败：应规范化为 fixed");
    assert.equal(
      decoded.strategyNormalizedFromLegacy,
      true,
      "断言 4 失败：规范化信号应为 true",
    );
    // 枚举外仍拒绝
    const bad = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    bad.monteCarlo.strategy = "other";
    const badPayload = btoa(JSON.stringify(bad)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(badPayload), null, "断言 4b 失败：枚举外应整体 null");
  }

  // ---- 断言 5：三语键集一致（含 P7 全部新增键 + P9 §10 全部 22 新键）----
  const expectedNewKeys = [
    "pension.targetRetireAge", "pension.targetRetireAgeTooltip", "pension.bridgeTitle",
    "pension.bridgeYearsLabel", "pension.bridgeFundingLabel", "pension.bridgeNote",
    "accumulation.sustainYears", "accumulation.sustainYearsTooltip",
    "accumulation.sustainedLabel", "accumulation.sustainedHint",
    "basic.multiplierExactLabel", "basic.criticalExactLabel",
    // P16 §5：fisherNote 键随渲染点迁 principles 区（basic→insights 前缀，净 0）——
    // 本断言清单键名随迁（check-share 口径同步，登记 deliberate）
    "insights.fisherNote",
    "reverse.perpetuityWarning", "share.strategyLegacyNotice",
    // P9（docs/p9-spec.md §10；22 新键）
    "life.eventsTitle", "life.eventsEmpty", "life.eventAdd", "life.eventCount",
    "life.eventKindHome", "life.eventKindChild", "life.eventKindHealth",
    "life.eventAge", "life.eventEndAge", "life.eventAmount", "life.eventAnnualAmount",
    "life.eventEndAgeError", "life.eventEdit", "life.eventDelete",
    "life.eventMarkHome", "life.eventMarkChild", "life.eventMarkHealth",
    "life.ppMetLabel", "life.ppGapLabel", "life.ppNotMeasured",
    "scenario.baseColName", "life.eventsAxisLabel",
    // P22-A3（个人账户记账利率；标签入 i18n 硬预算行，tooltip 为折行档豁免登记）
    "pension.accountRate", "pension.accountRateTooltip",
    // P22-B B1（生命表 a/b 档：pension 前缀两键 + life 前缀一并置键——均折行档豁免）
    "pension.lifeTableNote", "pension.lifeExpectancyRef", "life.survivalAtDepleted",
    // P22-B B2（个人养老金独立显示块 pp.* 十六键——三字段标签入 i18n 硬预算行）
    "pp.title", "pp.enable", "pp.annualContribution", "pp.annualContributionTooltip",
    "pp.marginalRate", "pp.marginalRateTooltip", "pp.returnPct", "pp.returnPctTooltip",
    "pp.balanceAtRetire", "pp.withdrawalTax", "pp.netAmount", "pp.annualSaving",
    "pp.totalSaving", "pp.netAdvantage", "pp.sixConditionsTip", "pp.caliberNote",
  ];
  const keySets = {};
  for (const [locale, rel] of [
    ["zh-CN", "../src/i18n/locales/zh-CN.ts"],
    ["zh-Hant", "../src/i18n/locales/zh-Hant.ts"],
    ["en", "../src/i18n/locales/en.ts"],
  ]) {
    const { mod, dir } = await loadModule(rel, `i18n-${locale}`);
    const flat = (obj, prefix = "") => {
      const out = [];
      for (const [k, v] of Object.entries(obj)) {
        const path = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === "object") out.push(...flat(v, path));
        else out.push(path);
      }
      return out;
    };
    keySets[locale] = new Set(flat(mod.default));
    rmSync(dir, { recursive: true, force: true });
    for (const k of expectedNewKeys) {
      assert.ok(keySets[locale].has(k), `断言 5 失败：${locale} 缺新键 ${k}`);
    }
  }
  for (const k of keySets["zh-CN"]) {
    assert.ok(keySets["zh-Hant"].has(k), `断言 5 失败：zh-Hant 缺键 ${k}`);
    assert.ok(keySets.en.has(k), `断言 5 失败：en 缺键 ${k}`);
  }
  for (const k of keySets["zh-Hant"]) {
    assert.ok(keySets["zh-CN"].has(k), `断言 5 失败：zh-CN 多出 zh-Hant 独有键 ${k}`);
  }
  for (const k of keySets.en) {
    assert.ok(keySets["zh-CN"].has(k), `断言 5 失败：zh-CN 多出 en 独有键 ${k}`);
  }

  // ---- 断言 6：改写键新值在位（正名 + 提示 + 警示锚点抽查）----
  const zh = keySets["zh-CN"];
  assert.ok(zh.has("mc.strategyFixed"), "断言 6 失败：mc.strategyFixed 键缺失");

  // ---- 断言 7：v5 事件断言组（P9 §6.4 新增，不改动既有六组语义）----
  // 7a. v4 历史载荷 → null（版本闸；v4 键集 + v:4 编码，缺 lifeEvents 键亦被版本闸先拒）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 4;
    const v4payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v4payload), null, "断言 7a 失败：v4 载荷应被版本闸拒绝（一次性失效）");
  }
  // 7b. v5 往返恒等：encode→decode 逐键相等（含事件数组；label: "" 往返不变）
  {
    const decoded = decodeShareState(encodeShareState(BASE_STATE));
    assert.ok(decoded !== null, "断言 7b 失败：v5 含事件往返应成功");
    assert.deepEqual(
      JSON.parse(JSON.stringify(decoded.state.lifeEvents)),
      JSON.parse(JSON.stringify(BASE_STATE.lifeEvents)),
      "断言 7b 失败：事件数组往返应逐键相等",
    );
    assert.equal(decoded.state.lifeEvents.length, 3, "断言 7b 失败：往返后事件条数应 = 3");
  }
  // 7c. label 剥离（硬红线 §6.3-2）：带非空 label 编码 → 载荷不含 label 键 → 解码 label = ""
  {
    const state = structuredClone(BASE_STATE);
    state.lifeEvents[2].label = "治疗期（本地备注）";
    const rawJson = JSON.parse(base64urlDecode(encodeShareState(state)));
    const healthRaw = rawJson.lifeEvents.find((e) => e.kind === "healthPhase");
    assert.ok(!("label" in healthRaw), "断言 7c 失败：载荷不应含 label 键（存而不传）");
    const decoded = decodeShareState(encodeShareState(state));
    assert.ok(decoded !== null, "断言 7c 失败：带 label 载荷应 decode 成功");
    const healthDecoded = decoded.state.lifeEvents.find((e) => e.kind === "healthPhase");
    assert.equal(healthDecoded.label, "", "断言 7c 失败：解码端应置 label 缺省空串");
  }
  // 7d. 条数上限：20 条合法、21 条 → null
  {
    const ok20 = structuredClone(BASE_STATE);
    ok20.lifeEvents = Array.from({ length: 20 }, (_, i) => ({ id: `ev${i}`, kind: "childBirth", age: 16 + i }));
    assert.ok(decodeShareState(encodeShareState(ok20)) !== null, "断言 7d 失败：20 条事件应合法");
    const bad21 = structuredClone(BASE_STATE);
    bad21.lifeEvents = Array.from({ length: 21 }, (_, i) => ({ id: `ev${i}`, kind: "childBirth", age: 16 + i }));
    assert.equal(decodeShareState(encodeShareState(bad21)), null, "断言 7d 失败：21 条事件应整体 null");
  }
  // 7e. endAge < age → null；endAge = age 合法（恰一行区间）
  {
    const bad = structuredClone(BASE_STATE);
    bad.lifeEvents[2].endAge = 38;
    assert.equal(decodeShareState(encodeShareState(bad)), null, "断言 7e 失败：endAge < age 应整体 null");
    const eq = structuredClone(BASE_STATE);
    eq.lifeEvents[2] = { id: "ev-health-eq", kind: "healthPhase", age: 39, endAge: 39, annualAmount: 30000, label: "" };
    assert.ok(decodeShareState(encodeShareState(eq)) !== null, "断言 7e 失败：endAge = age 应合法");
  }
  // 7f. 负金额 → null（负值损坏，rate < 0 先例同款）
  {
    const badHome = structuredClone(BASE_STATE);
    badHome.lifeEvents[0].amount = -1;
    assert.equal(decodeShareState(encodeShareState(badHome)), null, "断言 7f 失败：负 amount 应整体 null");
    const badHealth = structuredClone(BASE_STATE);
    badHealth.lifeEvents[2].annualAmount = -1;
    assert.equal(decodeShareState(encodeShareState(badHealth)), null, "断言 7f 失败：负 annualAmount 应整体 null");
  }
  // 7g. 缺 lifeEvents 键 → null（必填键，禁止部分恢复）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    delete json.lifeEvents;
    const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(tampered), null, "断言 7g 失败：缺 lifeEvents 键应整体 null");
  }
  // 7h. kind 枚举外 → null；age 出 [16,120] / 非整数 → null；id 空串 → null
  {
    const badKind = structuredClone(BASE_STATE);
    badKind.lifeEvents[0].kind = "education";
    assert.equal(decodeShareState(encodeShareState(badKind)), null, "断言 7h 失败：kind 枚举外应整体 null");
    const badAgeLo = structuredClone(BASE_STATE);
    badAgeLo.lifeEvents[0].age = 15;
    assert.equal(decodeShareState(encodeShareState(badAgeLo)), null, "断言 7h 失败：age < 16 应整体 null");
    const badAgeHi = structuredClone(BASE_STATE);
    badAgeHi.lifeEvents[0].age = 121;
    assert.equal(decodeShareState(encodeShareState(badAgeHi)), null, "断言 7h 失败：age > 120 应整体 null");
    const badAgeFrac = structuredClone(BASE_STATE);
    badAgeFrac.lifeEvents[0].age = 34.5;
    assert.equal(decodeShareState(encodeShareState(badAgeFrac)), null, "断言 7h 失败：age 非整数应整体 null");
    const badId = structuredClone(BASE_STATE);
    badId.lifeEvents[0].id = "";
    assert.equal(decodeShareState(encodeShareState(badId)), null, "断言 7h 失败：id 空串应整体 null");
  }
  // ---- 断言 8：v6 mcMeansSynced 断言组（P10 §4 新增，不改动既有七组语义）----
  // 8a. 往返恒等：布尔标志逐值往返（true / false 两态）
  {
    for (const flag of [true, false]) {
      const state = structuredClone(BASE_STATE);
      state.mcMeansSynced = flag;
      const decoded = decodeShareState(encodeShareState(state));
      assert.ok(decoded !== null, `断言 8a 失败：mcMeansSynced=${flag} 往返应成功`);
      assert.equal(decoded.state.mcMeansSynced, flag, `断言 8a 失败：mcMeansSynced=${flag} 往返应逐值相等`);
    }
  }
  // 8b. 缺键 → null（必填键，禁止部分恢复）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    delete json.mcMeansSynced;
    const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(tampered), null, "断言 8b 失败：缺 mcMeansSynced 键应整体 null");
  }
  // 8c. 非布尔 → null（字符串 "true" / 数字 1 均拒绝——严格 true/false）
  {
    for (const bad of ["true", 1, 0, null]) {
      const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
      json.mcMeansSynced = bad;
      const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      assert.equal(decodeShareState(tampered), null, `断言 8c 失败：mcMeansSynced=${JSON.stringify(bad)} 应整体 null`);
    }
  }
  // 8d. v5 历史载荷 → null（版本闸一次性失效；v5 键集 + v:5 编码，缺 mcMeansSynced 键亦被版本闸先拒）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 5;
    const v5payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v5payload), null, "断言 8d 失败：v5 载荷应被版本闸拒绝（一次性失效）");
  }
  // ---- 断言 9：v7 单源化四口径标志断言组（P10fix §3.4 新增，不改动既有八组语义）----
  // 9a. 往返恒等：四布尔标志逐值往返（true / false 两态全组合抽样——逐键独立翻转）
  {
    for (const field of ["reverseSynced", "mcSpendSynced", "accExpenseSynced", "accMeansSynced"]) {
      for (const flag of [true, false]) {
        const state = structuredClone(BASE_STATE);
        state[field] = flag;
        const decoded = decodeShareState(encodeShareState(state));
        assert.ok(decoded !== null, `断言 9a 失败：${field}=${flag} 往返应成功`);
        assert.equal(decoded.state[field], flag, `断言 9a 失败：${field}=${flag} 往返应逐值相等`);
      }
    }
  }
  // 9b. 缺任一新键 → null（必填键，禁止部分恢复——mcMeansSynced 8b 同款）
  {
    for (const field of ["reverseSynced", "mcSpendSynced", "accExpenseSynced", "accMeansSynced"]) {
      const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
      delete json[field];
      const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      assert.equal(decodeShareState(tampered), null, `断言 9b 失败：缺 ${field} 应整体 null`);
    }
  }
  // 9c. 非布尔 → null（字符串 "true" / 数字 1 均拒绝——严格 true/false，8c 同款）
  {
    for (const field of ["reverseSynced", "mcSpendSynced", "accExpenseSynced", "accMeansSynced"]) {
      for (const bad of ["true", 1, 0, null]) {
        const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
        json[field] = bad;
        const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        assert.equal(decodeShareState(tampered), null, `断言 9c 失败：${field}=${JSON.stringify(bad)} 应整体 null`);
      }
    }
  }
  // 9d. v6 历史载荷 → null（版本闸一次性失效——v6 键集 + v:6 编码，缺四新键亦被
  //     版本闸先拒；§8 红线 3：v7 上线后 v6 及更早链接/存档一次性失效，无迁移代码）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 6;
    const v6payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v6payload), null, "断言 9d 失败：v6 载荷应被版本闸拒绝（一次性失效）");
  }
  // ---- 断言 10：v8 组合键组（P12 §4 新增，不改动既有九组语义）----
  // 10a. 合法夹具 encode→decode 四键逐值恒等（portfolioEnabled true/false 两态；
  //      portfolioEnabled=false 时权重/相关仍随载荷携带——形状恒定）
  {
    for (const flag of [true, false]) {
      const state = structuredClone(BASE_STATE);
      state.portfolioEnabled = flag;
      const decoded = decodeShareState(encodeShareState(state));
      assert.ok(decoded !== null, `断言 10a 失败：portfolioEnabled=${flag} 往返应成功`);
      assert.equal(decoded.state.portfolioEnabled, flag, `断言 10a 失败：portfolioEnabled=${flag} 往返应恒等`);
      assert.deepEqual(
        decoded.state.portfolioWeightsPct,
        state.portfolioWeightsPct,
        "断言 10a 失败：portfolioWeightsPct 往返应逐元恒等",
      );
      assert.deepEqual(
        decoded.state.portfolioCorrPct,
        state.portfolioCorrPct,
        "断言 10a 失败：portfolioCorrPct 往返应逐元恒等",
      );
      assert.equal(
        decoded.state.drawdownTolerancePct,
        state.drawdownTolerancePct,
        "断言 10a 失败：drawdownTolerancePct 往返应恒等",
      );
    }
  }
  // 10b. v7 键集 + v:7 编码 → null（版本闸一次性失效——缺组合四键亦被版本闸先拒；
  //      §8 红线：v8 上线后 v7 及更早链接/存档一次性失效，无迁移代码）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 7;
    const v7payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v7payload), null, "断言 10b 失败：v7 载荷应被版本闸拒绝（一次性失效）");
  }
  // 10c. 权重校验面：Σ≠100 / 负权重 / 非整数百分点 → null（整数域严格校验——
  //      引擎 portfolio.rs 同整数域；任一不符 → 整体 null，禁止部分恢复）
  {
    const badSum = structuredClone(BASE_STATE);
    badSum.portfolioWeightsPct = [60, 39, 0, 0]; // Σ = 99 ≠ 100
    assert.equal(decodeShareState(encodeShareState(badSum)), null, "断言 10c 失败：Σ≠100 应整体 null");
    const badNeg = structuredClone(BASE_STATE);
    badNeg.portfolioWeightsPct = [61, 40, 0, 0];
    badNeg.portfolioWeightsPct[0] = -1;
    badNeg.portfolioWeightsPct[1] = 101; // −1 + 101 = 100，和成立但域越界
    assert.equal(decodeShareState(encodeShareState(badNeg)), null, "断言 10c 失败：负权重应整体 null");
    const badFrac = structuredClone(BASE_STATE);
    badFrac.portfolioWeightsPct = [60, 39.9, 0, 0]; // Σ = 99.9 且非整数域
    assert.equal(decodeShareState(encodeShareState(badFrac)), null, "断言 10c 失败：非整数百分点应整体 null");
    // 缺任一组合键 → null（必填键，禁止部分恢复——9b 同款）
    for (const field of ["portfolioEnabled", "portfolioWeightsPct", "portfolioCorrPct", "drawdownTolerancePct"]) {
      const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
      delete json[field];
      const tampered = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      assert.equal(decodeShareState(tampered), null, `断言 10c 失败：缺 ${field} 应整体 null`);
    }
    // 阈值域（0–100）：100.5 / −1 → null
    const badTolHi = structuredClone(BASE_STATE);
    badTolHi.drawdownTolerancePct = 100.5;
    assert.equal(decodeShareState(encodeShareState(badTolHi)), null, "断言 10c 失败：阈值 100.5 应整体 null");
    const badTolLo = structuredClone(BASE_STATE);
    badTolLo.drawdownTolerancePct = -1;
    assert.equal(decodeShareState(encodeShareState(badTolLo)), null, "断言 10c 失败：阈值 −1 应整体 null");
  }
  // 10d. 相关域越界（|ρ| > 1）→ null（六格逐元小数域 [−1,1]）
  {
    const badHi = structuredClone(BASE_STATE);
    badHi.portfolioCorrPct = [-0.42, 0.14, 0.1, 0.3, 0.5, 1.0001];
    assert.equal(decodeShareState(encodeShareState(badHi)), null, "断言 10d 失败：ρ=1.0001 越域应整体 null");
    const badLo = structuredClone(BASE_STATE);
    badLo.portfolioCorrPct = [-1.0001, 0.14, 0.1, 0.3, 0.5, 0.1];
    assert.equal(decodeShareState(encodeShareState(badLo)), null, "断言 10d 失败：ρ=−1.0001 越域应整体 null");
  }
  // ---- 断言 11：v9 pension.accountRatePct 断言组（P22-A3 新增，不改动既有十组语义）----
  // 11a. 往返恒等：accountRatePct 逐值往返（0 / 2 / 10 三态抽样——UI 域上沿与缺省）
  {
    for (const rate of [0, 2, 10]) {
      const state = structuredClone(BASE_STATE);
      state.pension.accountRatePct = rate;
      const decoded = decodeShareState(encodeShareState(state));
      assert.ok(decoded !== null, `断言 11a 失败：accountRatePct=${rate} 往返应成功`);
      assert.equal(decoded.state.pension.accountRatePct, rate, `断言 11a 失败：accountRatePct=${rate} 往返应逐值相等`);
    }
  }
  // 11b. v8 历史载荷 → null（版本闸一次性失效——v8 键集 + v:8 编码，缺 accountRatePct
  //      键亦被版本闸先拒；v9 头注措辞：v8 及更早链接与情景库存档一次性失效，无迁移代码）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 8;
    const v8payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v8payload), null, "断言 11b 失败：v8 载荷应被版本闸拒绝（一次性失效）");
  }
  // ---- 断言 12：v10 personalPension 断言组（P22-B B2 新增，不改动既有十一组语义）----
  // 12a. 往返恒等：切片逐键往返（enabled true/false 两态 + 三数值顶格/档位/默认抽样；
  //      enabled=false 时三数值仍随载荷携带——编码端无条件写四键，形状恒定）
  {
    for (const enabled of [true, false]) {
      const state = structuredClone(BASE_STATE);
      state.personalPension = { enabled, annualContribution: 12000, marginalTaxRatePct: 35, returnPct: 2 };
      const decoded = decodeShareState(encodeShareState(state));
      assert.ok(decoded !== null, `断言 12a 失败：enabled=${enabled} 往返应成功`);
      assert.deepEqual(
        JSON.parse(JSON.stringify(decoded.state.personalPension)),
        JSON.parse(JSON.stringify(state.personalPension)),
        `断言 12a 失败：enabled=${enabled} 切片往返应逐键相等（含三数值形状恒定承载）`,
      );
    }
  }
  // 12b. enabled 严格布尔（P10fix v7 布尔口径同款）：非 true|false（字符串 "true"/1）→ null
  {
    for (const badEnabled of ["true", 1, null]) {
      const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
      json.personalPension.enabled = badEnabled;
      const payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      assert.equal(decodeShareState(payload), null, `断言 12b 失败：enabled=${JSON.stringify(badEnabled)} 应整体 null（严格布尔）`);
    }
    // 缺整切片 → null（必填键，禁止部分恢复）
    {
      const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
      delete json.personalPension;
      const payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      assert.equal(decodeShareState(payload), null, "断言 12b 失败：缺 personalPension 切片应整体 null");
    }
    // 切片形状非对象（数组）→ null
    {
      const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
      json.personalPension = [true, 12000, 10, 2];
      const payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      assert.equal(decodeShareState(payload), null, "断言 12b 失败：切片为数组应整体 null（sliceOf 普通对象闸）");
    }
  }
  // 12c. v9 历史载荷 → null（版本闸一次性失效——v9 键集 + v:9 编码，缺 personalPension
  //      键亦被版本闸先拒；v10 头注措辞：v9 及更早链接与情景库存档一次性失效，无迁移代码）
  {
    const json = JSON.parse(base64urlDecode(encodeShareState(BASE_STATE)));
    json.v = 9;
    const v9payload = btoa(JSON.stringify(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    assert.equal(decodeShareState(v9payload), null, "断言 12c 失败：v9 载荷应被版本闸拒绝（一次性失效）");
  }

  rmSync(dirShare, { recursive: true, force: true });
  console.log("[check-share] v10 往返（含事件数组 + 单源化布尔闸 + 组合四键 + 记账利率键 + 个人养老金切片）+ v9/v8/v7/v6/v5/v4/v3 失效 + inflation_uplift 规范化 + label 剥离 + 事件校验面 + 三语键集一致 + 计划文件往返/拒收：全部断言通过。");
} catch (e) {
  rmSync(dirShare, { recursive: true, force: true });
  throw e;
}
