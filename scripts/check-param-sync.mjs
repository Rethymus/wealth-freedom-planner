#!/usr/bin/env node
/**
 * ============================================================================
 * 共享参数单源化确定性检查（p10fix-spec.md §6.1；npm run check:paramsync。
 * 零新依赖——esbuild 随 vite 在依赖树内，先例 scripts/check-data.mjs:45-67 loadModule /
 * scripts/check-share.mjs:32-42）
 * ============================================================================
 *
 * 同步态（四组级布尔默认 true）下各面板有效输入 = 核心参数派生。三机制：
 *  机制 A（行为断言，裁决路径）六组——期望值全部由注释内算式独立推导（禁魔法数，
 *    check-data 纪律）：
 *    ① effectiveReverse(REVERSE_ESTIMATE_DEFAULTS, BASELINE_DEFAULTS, true) 深相等
 *      { childReserve = 0×580000 = 0, healthReserve = 200000, majorInvestment = 0,
 *        nominalReturnPct = 4.5, inflationPct = 2.0 }（defaults.ts 在册值代入）；
 *    ② 预设夹具：family_one_kid（presets.ts：childCount 1 × costPerChild 580000）
 *      → childReserve 派生 = 580000；single_renter（childCount 0）→ 0；
 *    ③ effectiveMonteCarlo(MONTE_CARLO_DEFAULTS, BASELINE_DEFAULTS, {means,spend}) →
 *      annualSpend = 2990×12 = 35880、均值 4.5 / 2.0；currentAssets 资产联动三态
 *      （H-02 裁定落地 2026-12-09，推翻 p10fix §3.2 原普查 #13「不联动」——锚 #13
 *      随裁定变更，独立推导见断言块注释）：①已填已有资产（progressAssets > 0）→
 *      取已有资产；②未填（0 = 未填写哨兵）→ 取自由刻度参考线 criticalValue；
 *      ③解锁（options.assets 缺省）→ 切片原值直通。参考线非 baseline 输入字段
 *      （calculate_baseline 派生输出）→ 调用方解析后经 options.assets 传入；
 *      resolveMcAssets（三态解析单源）与 unlockAssetsPatch（解锁快照）直载断言；
 *    ④ effectiveAccumulationSim(ACCUMULATION_DEFAULTS, BASELINE_DEFAULTS, {…}) →
 *      2990 / 4.5 / 2.0（targetValue / currentAssets 不耦合直通）；
 *    ⑤ 解锁语义：标志 false → 有效输入 ≡ 面板切片原值（改 baseline 不漂移）；
 *    ⑥ 解锁快照函数返回当刻核心值（unlockMeans 语义同构断言）。
 *  机制 B（接线存在性，可 grep 复核）——正则断言面板源码（每条附 file:line 注）：
 *    calcReverse(effectiveReverse(  两调用点、calcMonteCarlo(effectiveInputs) 提交帧、
 *    value={reverseSynced ? / value={mcMeansSynced ? / value={mcSpendSynced ? /
 *    value={accExpenseSynced ? / value={accMeansSynced ? 锁态派生直显在位。
 *    H-02 扩展（2026-12-09）：MC 资产锁态直显 value={effectiveInputs.currentAssets}、
 *    disabled={mcAssetsSynced}、解锁快照 setInputs(unlockAssetsPatch(、options.assets
 *    接线 assets: mcAssetsSynced，store 侧恢复帧推断（applyShareState）与装配帧解析值
 *    入链（buildShareState）在位。
 *    扩展（接管复核 H-06，2026-12-05）：跨面板消费方（人生轨迹页、情景对比 / 叠影）同样
 *    经 effectiveInputs 派生，旧的「切片原值直传 calc*」写法不得回潮。
 *  机制 C（E5 回归）——读 global.css 文本：margin-left: 0 !important 规则在
 *    .wf-adv-tabs .arco-tabs-content-inner 选择器块内、全文零 .arco-tabs-tabpane 残留。
 *
 * 通过判据：exit 0，输出 14 行 PASS 表（= p10fix-spec §3.1 普查行逐行对账）。
 * 不载 zustand store（顶层 readInitialPrefs() 触碰 window，Node 内不可挂载——纯模块
 * 独立可测正是抽 effectiveInputs.ts 的动机）。
 *
 * 用法：node scripts/check-param-sync.mjs（或 npm run check:paramsync）
 */
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { transformSync } from "esbuild";

// ---------------------------------------------------------------------------
// 1) 转译加载（effectiveInputs.ts 为纯函数模块——import type 全部类型层，转译后零
//    运行时依赖；defaults.ts 运行时依赖 pensionParams / taxTables 随 deps 一并转译，
//    Node ESM 显式扩展名按 check-data 同款改写）
// ---------------------------------------------------------------------------
const tmpDirs = [];

async function loadModule(rel, name, deps = []) {
  const dir = mkdtempSync(join(tmpdir(), `wf-check-paramsync-${name}-`));
  tmpDirs.push(dir);
  for (const dep of deps) {
    const depSource = readFileSync(new URL(dep.rel, import.meta.url), "utf8");
    const { code: depCode } = transformSync(depSource, {
      loader: "ts",
      format: "esm",
      target: "es2020",
    });
    writeFileSync(join(dir, `${dep.name}.mjs`), depCode, "utf8");
  }
  const source = readFileSync(new URL(rel, import.meta.url), "utf8");
  let { code } = transformSync(source, { loader: "ts", format: "esm", target: "es2020" });
  if (deps.length > 0) {
    code = code.replace(/from "\.\/pensionParams"/g, 'from "./pensionParams.mjs"');
    code = code.replace(/from "\.\/taxTables"/g, 'from "./taxTables.mjs"');
  }
  const outFile = join(dir, `${name}.mjs`);
  writeFileSync(outFile, code, "utf8");
  return { mod: await import(pathToFileURL(outFile).href), dir };
}

function cleanup() {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
}

function readSrc(rel) {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

/** 14 行 PASS 表（§3.1 普查行逐行对账；打印前按普查行号升序对账） */
const passRows = [];
function pass(row, detail) {
  passRows.push([Number(row), `  PASS #${row}  ${detail}`]);
}

try {
  const { mod: eff, dir: dirEff } = await loadModule("../src/store/effectiveInputs.ts", "effectiveInputs");
  const { mod: defaults, dir: dirDefaults } = await loadModule("../src/data/defaults.ts", "defaults", [
    { rel: "../src/data/pensionParams.ts", name: "pensionParams" },
    { rel: "../src/data/taxTables.ts", name: "taxTables" },
  ]);
  const { mod: presets } = await loadModule("../src/data/presets.ts", "presets");

  const {
    BASELINE_DEFAULTS,
    MONTE_CARLO_DEFAULTS,
    ACCUMULATION_DEFAULTS,
    REVERSE_ESTIMATE_DEFAULTS,
  } = defaults;
  const { PRESET_PROFILES } = presets;
  const {
    effectiveReverse,
    effectiveMonteCarlo,
    effectiveAccumulationSim,
    reverseUnlockPatch,
    resolveMcAssets,
    unlockAssetsPatch,
  } = eff;

  // ---------------------------------------------------------------------------
  // 机制 A ①：effectiveReverse 默认值深相等（算式：childReserve = childCount(0) ×
  // costPerChild(580000) = 0；其余四字段直取 baseline 同名值——defaults.ts :41-46/:97-101）
  // ---------------------------------------------------------------------------
  {
    const eff1 = effectiveReverse(REVERSE_ESTIMATE_DEFAULTS, BASELINE_DEFAULTS, true);
    const expected = {
      totalAssets: REVERSE_ESTIMATE_DEFAULTS.totalAssets, // 非重复字段直通
      childReserve: BASELINE_DEFAULTS.childCount * BASELINE_DEFAULTS.costPerChild, // 0×580000 = 0
      healthReserve: BASELINE_DEFAULTS.healthReserve, // 200000
      majorInvestment: BASELINE_DEFAULTS.majorInvestment, // 0
      nominalReturnPct: BASELINE_DEFAULTS.nominalReturnPct, // 4.5
      inflationPct: BASELINE_DEFAULTS.inflationPct, // 2.0
    };
    assert.deepEqual(eff1, expected, "A① 失败：effectiveReverse 默认锁态深相等");
    // 逐行对账 #1–#5
    pass("1", `reverse.childReserve 派生 = childCount×costPerChild = ${BASELINE_DEFAULTS.childCount}×${BASELINE_DEFAULTS.costPerChild} = ${expected.childReserve}`);
    pass("2", `reverse.healthReserve 直取 baseline = ${expected.healthReserve}`);
    pass("3", `reverse.majorInvestment 直取 baseline = ${expected.majorInvestment}`);
    pass("4", `reverse.nominalReturnPct 直取 baseline = ${expected.nominalReturnPct}`);
    pass("5", `reverse.inflationPct 直取 baseline = ${expected.inflationPct}`);
  }

  // ---------------------------------------------------------------------------
  // 机制 A ②：预设夹具联动（U2 判据——预设后无与预设矛盾的参数残留）
  //   family_one_kid：childCount 1 × costPerChild 580000 → 派生 580000（presets.ts :66）
  //   single_renter：childCount 0 → 派生 0（presets.ts :50）
  // ---------------------------------------------------------------------------
  {
    const familyOneKid = PRESET_PROFILES.find((p) => p.id === "family_one_kid");
    const singleRenter = PRESET_PROFILES.find((p) => p.id === "single_renter");
    assert.ok(familyOneKid && singleRenter, "A② 失败：预设夹具缺失");
    assert.equal(
      familyOneKid.baseline.childCount * familyOneKid.baseline.costPerChild,
      580000,
      "A② 失败：family_one_kid 派生算式 1×580000 = 580000",
    );
    const effFamily = effectiveReverse(REVERSE_ESTIMATE_DEFAULTS, { ...BASELINE_DEFAULTS, ...familyOneKid.baseline }, true);
    assert.equal(effFamily.childReserve, 580000, "A② 失败：一孩派生应 = 580000");
    const effSingle = effectiveReverse(REVERSE_ESTIMATE_DEFAULTS, { ...BASELINE_DEFAULTS, ...singleRenter.baseline }, true);
    assert.equal(effSingle.childReserve, 0, "A② 失败：零孩派生应 = 0（childCount=0 → 0，字段恒在不隐藏）");
    assert.equal(effSingle.totalAssets, REVERSE_ESTIMATE_DEFAULTS.totalAssets, "A② 失败：totalAssets 恒直通");
  }

  // ---------------------------------------------------------------------------
  // 机制 A ③：effectiveMonteCarlo（算式：annualSpend = monthlyExpense(2990) × 12 =
  // 35880；均值 = baseline 4.5 / 2.0）＋ currentAssets 资产联动三态（H-02 裁定落地
  // 2026-12-09，推翻 p10fix §3.2 原普查 #13「不联动」——独立推导：
  //  参考线 criticalValue = 月开销 × 1200/(名义回报−通胀) + childCount×单孩成本
  //    + 健康预留 + 重大投入 = 2990×480 + 0×580000 + 200000 + 0 = 1,635,200
  //    （bridge.ts calculate_baseline 契约公式、与 wasm 同式，defaults.ts 在册值代入；
  //    ACCUMULATION_DEFAULTS.targetValue 在册同值交叉印证）；
  //  态① 已填已有资产：progressAssets(150000 夹具) > 0 → 解析值 = 150000（用户显式
  //    输入优先；0 = 未填写哨兵语义，PROGRESS_DEFAULTS / 进度环隐藏同口径）；
  //  态② 未填：progressAssets(0) → 解析值 = 参考线 1,635,200（语义：假设攒到目标后
  //    退休，评估该计划可持续性）；参考线未就绪/退化（null / ≤ 0——乘数族错误分支
  //    criticalValue = 0）→ 回落切片原值（不猜值，AccumulationPanel effectiveTarget
  //    「预览未就绪取面板输入」同口径）；
  //  态③ 解锁：options.assets 缺省 undefined → 切片原值直通（A⑤ 混合态另有改
  //    baseline 不漂移断言）。
  //  联动为何安全/语义（handover §6.7 独立推导摘要）：原不联动裁定担忧的「哨兵 0 被
  //  当资产 0 传入引擎」由 resolveMcAssets 态②分流消解（0 → 参考线而非 0）；锁态零
  //  切片写入铁律不变（解析值只进有效输入帧）；解析算式单源本模块、本检查直载。
  // ---------------------------------------------------------------------------
  {
    const effMc = effectiveMonteCarlo(MONTE_CARLO_DEFAULTS, BASELINE_DEFAULTS, { means: true, spend: true });
    assert.equal(effMc.annualSpend, BASELINE_DEFAULTS.monthlyExpense * 12, "A③ 失败：annualSpend = 2990×12 = 35880");
    assert.equal(effMc.annualSpend, 35880, "A③ 失败：annualSpend 在册值 35880");
    assert.equal(effMc.nominalReturnMeanPct, BASELINE_DEFAULTS.nominalReturnPct, "A③ 失败：回报均值直取 baseline");
    assert.equal(effMc.inflationMeanPct, BASELINE_DEFAULTS.inflationPct, "A③ 失败：通胀均值直取 baseline");
    assert.equal(effMc.nominalReturnStdPct, MONTE_CARLO_DEFAULTS.nominalReturnStdPct, "A③ 失败：非耦合键直通");
    // —— H-02 锚 #13（变更登记）：资产联动三态 ——
    const referenceLine =
      BASELINE_DEFAULTS.monthlyExpense * (1200 / (BASELINE_DEFAULTS.nominalReturnPct - BASELINE_DEFAULTS.inflationPct)) +
      BASELINE_DEFAULTS.childCount * BASELINE_DEFAULTS.costPerChild +
      BASELINE_DEFAULTS.healthReserve +
      BASELINE_DEFAULTS.majorInvestment;
    assert.equal(referenceLine, 1635200, "A③ 失败：参考线独立推导 = 2990×480 + 0 + 200000 + 0 = 1635200");
    assert.equal(
      ACCUMULATION_DEFAULTS.targetValue,
      referenceLine,
      "A③ 失败：参考线与在册积累目标默认值交叉印证（同源参考线）",
    );
    // 态①：已填已有资产 → 取已有资产（150000 为夹具值——resolveMcAssets 对任何 > 0
    // 值直通，不依赖在册默认，独立于 defaults 漂移）
    assert.equal(resolveMcAssets(150000, referenceLine, MONTE_CARLO_DEFAULTS.currentAssets), 150000, "A③ 失败：态① 已填已有资产优先");
    assert.equal(
      effectiveMonteCarlo(MONTE_CARLO_DEFAULTS, BASELINE_DEFAULTS, { means: true, spend: true, assets: 150000 }).currentAssets,
      150000,
      "A③ 失败：态① options.assets 覆盖切片",
    );
    // 态②：未填（0 哨兵）→ 参考线；退化分支（null / 0）→ 切片原值
    assert.equal(resolveMcAssets(0, referenceLine, MONTE_CARLO_DEFAULTS.currentAssets), referenceLine, "A③ 失败：态② 未填取参考线");
    assert.equal(resolveMcAssets(0, null, MONTE_CARLO_DEFAULTS.currentAssets), MONTE_CARLO_DEFAULTS.currentAssets, "A③ 失败：态② 参考线未就绪回落切片");
    assert.equal(resolveMcAssets(0, 0, MONTE_CARLO_DEFAULTS.currentAssets), MONTE_CARLO_DEFAULTS.currentAssets, "A③ 失败：态② 参考线退化（乘数族错误分支 criticalValue=0）回落切片");
    assert.equal(
      effectiveMonteCarlo(MONTE_CARLO_DEFAULTS, BASELINE_DEFAULTS, { means: true, spend: true, assets: referenceLine }).currentAssets,
      referenceLine,
      "A③ 失败：态② options.assets 携参考线覆盖切片",
    );
    // 态③：解锁（assets 缺省 / 显式 undefined）→ 切片原值直通
    assert.equal(effMc.currentAssets, MONTE_CARLO_DEFAULTS.currentAssets, "A③ 失败：态③ 解锁切片直通");
    assert.equal(
      effectiveMonteCarlo(MONTE_CARLO_DEFAULTS, BASELINE_DEFAULTS, { means: true, spend: true, assets: undefined }).currentAssets,
      MONTE_CARLO_DEFAULTS.currentAssets,
      "A③ 失败：态③ assets: undefined 显式切片直通",
    );
    pass("10", `monteCarlo.annualSpend = monthlyExpense×12 = ${BASELINE_DEFAULTS.monthlyExpense}×12 = ${effMc.annualSpend}`);
    pass("11", `monteCarlo.nominalReturnMeanPct 直取 baseline = ${effMc.nominalReturnMeanPct}（mcMeansSynced 既有机制回归锚）`);
    pass("12", `monteCarlo.inflationMeanPct 直取 baseline = ${effMc.inflationMeanPct}（同上）`);
    pass("13", `monteCarlo.currentAssets 资产联动三态（H-02 变更锚）：已填取 ${resolveMcAssets(150000, referenceLine, MONTE_CARLO_DEFAULTS.currentAssets)} / 未填取参考线 ${referenceLine} / 解锁直通 ${MONTE_CARLO_DEFAULTS.currentAssets}`);
  }

  // ---------------------------------------------------------------------------
  // 机制 A ④：effectiveAccumulationSim（算式：monthlyExpense 直取 2990、两均值 4.5/2.0；
  // targetValue / currentAssets 不在耦合集——普查 #7 不迁移、#14 裁定不联动）
  // ---------------------------------------------------------------------------
  {
    const effAcc = effectiveAccumulationSim(ACCUMULATION_DEFAULTS, BASELINE_DEFAULTS, { expense: true, means: true });
    assert.equal(effAcc.monthlyExpense, BASELINE_DEFAULTS.monthlyExpense, "A④ 失败：monthlyExpense 直取 baseline = 2990");
    assert.equal(effAcc.nominalReturnMeanPct, BASELINE_DEFAULTS.nominalReturnPct, "A④ 失败：回报均值直取 baseline");
    assert.equal(effAcc.inflationMeanPct, BASELINE_DEFAULTS.inflationPct, "A④ 失败：通胀均值直取 baseline");
    assert.equal(effAcc.targetValue, ACCUMULATION_DEFAULTS.targetValue, "A④ 失败：targetValue 不迁移（#7 accumulationTargetSynced 既有联动零变化）");
    assert.equal(effAcc.currentAssets, ACCUMULATION_DEFAULTS.currentAssets, "A④ 失败：currentAssets 不联动直通（#14）");
    pass("6", `accumulation.monthlyExpense 直取 baseline = ${effAcc.monthlyExpense}`);
    pass("8", `accumulation.nominalReturnMeanPct 直取 baseline = ${effAcc.nominalReturnMeanPct}`);
    pass("9", `accumulation.inflationMeanPct 直取 baseline = ${effAcc.inflationMeanPct}`);
    pass("7", `accumulation.targetValue 不迁移回归锚 = ${effAcc.targetValue}（accumulationTargetSynced 既有机制零变化）`);
    pass("14", `accumulation.currentAssets 不联动裁定锚 = ${effAcc.currentAssets}（切片原值直通）`);
  }

  // ---------------------------------------------------------------------------
  // 机制 A ⑤：解锁语义——标志 false → 有效输入 ≡ 面板切片原值（改 baseline 不漂移）；
  // 混合态（部分锁定）只覆盖锁定键
  // ---------------------------------------------------------------------------
  {
    const slicedReverse = { ...REVERSE_ESTIMATE_DEFAULTS, childReserve: 123, nominalReturnPct: 9.9 };
    const unlockedBaseline = { ...BASELINE_DEFAULTS, nominalReturnPct: 8.8 };
    const effUnlocked = effectiveReverse(slicedReverse, unlockedBaseline, false);
    assert.deepEqual(effUnlocked, slicedReverse, "A⑤ 失败：解锁态有效输入 ≡ 切片原值");
    const effMixed = effectiveMonteCarlo(
      { ...MONTE_CARLO_DEFAULTS, nominalReturnMeanPct: 7.7 },
      unlockedBaseline,
      { means: false, spend: true },
    );
    assert.equal(effMixed.nominalReturnMeanPct, 7.7, "A⑤ 失败：解锁键不受 baseline 影响");
    assert.equal(effMixed.annualSpend, unlockedBaseline.monthlyExpense * 12, "A⑤ 失败：锁定键仍派生");
    // H-02 混合态补断言：资产解锁（assets 缺省）时切片原值不随 baseline/参考线漂移；
    // 锁定键（means/spend）与资产键互不覆盖
    const effMixedAssets = effectiveMonteCarlo(
      { ...MONTE_CARLO_DEFAULTS, currentAssets: 234567 },
      unlockedBaseline,
      { means: true, spend: true },
    );
    assert.equal(effMixedAssets.currentAssets, 234567, "A⑤ 失败：资产解锁态切片原值直通（H-02 态③）");
  }

  // ---------------------------------------------------------------------------
  // 机制 A ⑥：解锁快照函数返回当刻核心值（unlockMeans 语义同构——解锁动作同时把当刻
  // 核心值落入切片，消除「解锁即见旧值」错位。P10fix 降档：模块仅保留
  // reverseUnlockPatch（五字段派生算式唯一处）；MC/Acc 快照内联于面板 handler，
  // 由下方机制 B「解锁快照接线」断言承载）
  // ---------------------------------------------------------------------------
  {
    const snapBaseline = { ...BASELINE_DEFAULTS, nominalReturnPct: 6.0, inflationPct: 3.0, monthlyExpense: 4200 };
    assert.deepEqual(
      reverseUnlockPatch(snapBaseline),
      {
        childReserve: snapBaseline.childCount * snapBaseline.costPerChild,
        healthReserve: snapBaseline.healthReserve,
        majorInvestment: snapBaseline.majorInvestment,
        nominalReturnPct: 6.0,
        inflationPct: 3.0,
      },
      "A⑥ 失败：reverseUnlockPatch 应返回当刻核心值",
    );
    // H-02 补充：unlockAssetsPatch 返回当刻资产解析值快照（unlockMeans 语义同构③——
    // 解锁动作同时把显示中的解析值落入 MC 切片；解析值依赖异步参考线预览，故为
    // 单字段快照函数而非内联字面量——MonteCarloPanel unlockAssets 消费）
    assert.deepEqual(
      eff.unlockAssetsPatch(1234567),
      { currentAssets: 1234567 },
      "A⑥ 失败：unlockAssetsPatch 应返回当刻解析值快照",
    );
  }

  rmSync(dirEff, { recursive: true, force: true });
  rmSync(dirDefaults, { recursive: true, force: true });

  // ---------------------------------------------------------------------------
  // 机制 B：接线存在性（正则断言面板源码；每条附 file:line 注释。
  // P10fix 施工形态：字段 value 直读「显示对象」（disp / effectiveInputs / effAcc，
  // = effectiveX(src, baseline, flags) 的返回值——锁态派生值、解锁态切片原值），
  // disabled 由组级布尔承载）
  // ---------------------------------------------------------------------------
  const reversePanelSrc = readSrc("../src/components/advanced/ReversePanel.tsx");
  const mcPanelSrc = readSrc("../src/components/advanced/MonteCarloPanel.tsx");
  const accPanelSrc = readSrc("../src/components/advanced/AccumulationPanel.tsx");

  // calcReverse(effectiveReverse( 两调用点（ReversePanel useFinanceCall + ReverseCard useFinanceCall，
  // runner 内取当刻 baseline 现值——「同一值、同一帧」）
  assert.ok(
    (reversePanelSrc.match(/calcReverse\(effectiveReverse\(/g) ?? []).length >= 2,
    "B 失败：calcReverse(effectiveReverse( 应恰有 ReversePanel/ReverseCard 两调用点（ReversePanel.tsx useFinanceCall ×2）",
  );
  // calcMonteCarlo(effectiveInputs) 提交帧（MonteCarloPanel run()，先例同构）
  assert.ok(
    mcPanelSrc.includes("calcMonteCarlo(effectiveInputs)"),
    "B 失败：calcMonteCarlo(effectiveInputs) 提交帧应在位（MonteCarloPanel.tsx run()）",
  );
  // 锁态派生直显：字段 value 直读显示对象（锁态五字段 = baseline 派生）
  assert.ok(
    reversePanelSrc.includes("const disp = effectiveReverse(") && (reversePanelSrc.match(/value=\{disp\./g) ?? []).length >= 5,
    "B 失败：ReverseFields 五字段 value={disp.*} 直读显示对象应在位（ReversePanel.tsx ReverseFields，普查 #1–#5）",
  );
  assert.ok(
    reversePanelSrc.includes("import { effectiveReverse, reverseUnlockPatch }"),
    "B 失败：ReversePanel 应消费 effectiveInputs.ts 派生模块（effectiveReverse + reverseUnlockPatch 快照）",
  );
  assert.ok(
    (mcPanelSrc.match(/value=\{effectiveInputs\./g) ?? []).length >= 4,
    "B 失败：value={effectiveInputs.*} 直读应在位（两均值 + 年支出 + 期初资产，普查 #10/#11/#12 + H-02）",
  );
  // H-02 接线：资产联动三态的显示/运行/解锁/恢复四点（有效输入 options.assets 锁态
  // 携解析值；解锁快照 unlockAssetsPatch 落切片；恢复钮 setSyncFlag("mcAssetsSynced", true)）
  assert.ok(
    mcPanelSrc.includes("assets: mcAssetsSynced ? resolvedAssets : undefined") &&
      mcPanelSrc.includes("setInputs(unlockAssetsPatch(resolvedAssets))") &&
      mcPanelSrc.includes('setSyncFlag("mcAssetsSynced", true)') &&
      mcPanelSrc.includes("resolveMcAssets(") &&
      mcPanelSrc.includes("import { effectiveMonteCarlo, resolveMcAssets, unlockAssetsPatch }"),
    "B 失败：MC 资产联动接线应在位（options.assets / unlockAssetsPatch 快照 / 恢复钮 / resolveMcAssets 消费——H-02）",
  );
  assert.ok(
    (accPanelSrc.match(/value=\{effAcc\./g) ?? []).length >= 4,
    "B 失败：value={effAcc.*} 直读应在位（月开销 + 两均值正推/反推，普查 #6/#8/#9）",
  );
  // disabled 锁定承载（组级布尔逐面板在位；H-02：mcAssetsSynced 相应 +1——
  // 「5 synced」聚合扩为六组级布尔，MonteCarloPanel 锁/解锁 UI +1）
  assert.ok(
    reversePanelSrc.includes("disabled={reverseSynced}") &&
      mcPanelSrc.includes("disabled={mcSpendSynced}") &&
      (mcPanelSrc.match(/disabled=\{mcMeansSynced\}/g) ?? []).length >= 2 &&
      mcPanelSrc.includes("disabled={mcAssetsSynced}") &&
      accPanelSrc.includes("disabled={accExpenseSynced}") &&
      (accPanelSrc.match(/disabled=\{accMeansSynced\}/g) ?? []).length >= 3,
    "B 失败：六处组级布尔 disabled 锁定承载应在位（reverse ×5 / mcSpend / mcMeans ×2 / mcAssets（H-02）/ accExpense / accMeans ×3）",
  );
  assert.ok(
    accPanelSrc.includes("effectiveAccumulationSim(inputs, baseline"),
    "B 失败：AccumulationPanel 有效输入经 effectiveAccumulationSim 派生（显示/运行同源）",
  );
  assert.ok(
    accPanelSrc.includes("accumulationTargetSynced"),
    "B 失败：#7 accumulationTargetSynced 既有联动接线保持（回归锚，不迁移零变化）",
  );
  // 机制 B 补充：解锁快照接线（unlockMeans 语义同构——解锁动作同时把当刻核心值落入切片。
  // P10fix 降档登记：MC/Acc 快照为面板内联当刻核心值字面量、reverse 经模块
  // reverseUnlockPatch——派生算式唯一处）
  assert.ok(
    mcPanelSrc.includes("setInputs({ nominalReturnMeanPct: baseline.nominalReturnPct, inflationMeanPct: baseline.inflationPct })") &&
      mcPanelSrc.includes("setInputs({ annualSpend: baseline.monthlyExpense * 12 })") &&
      mcPanelSrc.includes("setInputs(unlockAssetsPatch(resolvedAssets))") &&
      accPanelSrc.includes("setInputs({ monthlyExpense: baseline.monthlyExpense })") &&
      accPanelSrc.includes("setInputs({ nominalReturnMeanPct: baseline.nominalReturnPct, inflationMeanPct: baseline.inflationPct })") &&
      reversePanelSrc.includes("setInputs(reverseUnlockPatch(baseline))"),
    "B 失败：六处解锁快照（当刻核心值落切片）应在位（reverse 五字段 / mc 两均值 / 年支出 / 期初资产 unlockAssetsPatch——H-02 +1）",
  );
  // 机制 B H-02 扩展：store 侧接线（恢复帧推断 + 装配帧解析值入链）。store 不直载
  // （顶层 readInitialPrefs() 触碰 window）——文本断言承载，语义由上方机制 A 三态
  // 与下方 pass 对账表共同锁定
  const storeSrc = readSrc("../src/store/useCalculatorStore.ts");
  assert.ok(
    storeSrc.includes('"reverseSynced" | "mcSpendSynced" | "accExpenseSynced" | "accMeansSynced" | "mcAssetsSynced"') &&
      storeSrc.includes("mcAssetsSynced: true,") &&
      storeSrc.includes("const mcAssetsSynced = !(restoredProgressAssets > 0 && restoredAssets !== restoredProgressAssets);") &&
      storeSrc.includes("s.mcAssetsSynced && s.progressInputs.currentAssets > 0") &&
      storeSrc.includes("currentAssets: s.progressInputs.currentAssets"),
    "B 失败：store 侧 mcAssetsSynced 接线应在位（setSyncFlag 白名单 / 默认 true / applyShareState 恢复帧推断 / buildShareState 锁态解析值入链——H-02）",
  );
  // 机制 B 扩展（接管复核 H-06，2026-12-05）：跨面板消费方的接线。P10fix 的接线存在性只覆盖
  // 了三个面板；人生轨迹页与情景对比（基准列 / 已存情景列 / 叠影两路）直接读切片原值，绕过
  // 了默认锁定的单源同步——在自由刻度改月开销，人生轨迹页仍按旧值算（FI 首达年恒为 14）。
  // 存在性：两处消费方都经 effectiveInputs 派生；缺席性：旧的「原值直传」写法不得回潮。
  // （页面级行为由 check-functional 的「人生轨迹联动复测（H-06）」承载；本处是源码接线锚。）
  const lifeCardSrc = readSrc("../src/components/LifeTrajectoryCard.tsx");
  const scenarioSrc = readSrc("../src/components/advanced/ScenarioPanel.tsx");
  assert.ok(
    /effectiveAccumulationSim\(accSlice, baseline, \{ expense: accExpenseSynced, means: accMeansSynced \}\)/.test(lifeCardSrc) &&
      lifeCardSrc.includes("accum: { ...accumulation, targetValue }") &&
      lifeCardSrc.includes("await calcBaseline(baseline)"),
    "B 失败：人生轨迹页应经 effectiveAccumulationSim 取有效积累输入，且目标值锁定时取自由刻度参考线（LifeTrajectoryCard.tsx，H-06）",
  );
  assert.ok(
    !/accum: accumulation,/.test(lifeCardSrc),
    "B 失败：人生轨迹页不得把积累切片原值直接传给 calcLifecycle（H-06 旧接线）",
  );
  assert.ok(
    scenarioSrc.includes("const acc = accOf(shared);") &&
      scenarioSrc.includes("calcReverse(effectiveReverse(shared.reverse, shared.baseline, shared.reverseSynced))") &&
      scenarioSrc.includes("effectiveMonteCarlo(shared.monteCarlo, shared.baseline, {") &&
      scenarioSrc.includes("accum: accOf(s.buildShareState()),") &&
      scenarioSrc.includes("accum: accOf(shared),") &&
      (scenarioSrc.match(/syncSig\]/g) ?? []).length >= 2,
    "B 失败：情景对比 / 叠影应取有效输入（基准列、已存情景列、叠影两路），并把同步标志纳入两处重算依赖（ScenarioPanel.tsx，H-06）",
  );
  assert.ok(
    !/calcReverse\(shared\.reverse\)/.test(scenarioSrc) &&
      !/accum: s\.accumulationInputs,/.test(scenarioSrc) &&
      !/accum: shared\.accumulation,/.test(scenarioSrc) &&
      !/shared\.monteCarlo\.annualSpend/.test(scenarioSrc) &&
      !/shared\.accumulation\.monthly/.test(scenarioSrc),
    "B 失败：情景对比不得把切片原值直接传给 calc*（H-06 旧接线）",
  );

  // 机制 A ⑥ 补充：reverseUnlockPatch 快照函数返回当刻核心值（unlockMeans 语义同构；
  // MC/Acc 快照内联于面板 handler，由上方机制 B 断言承载）
  {
    const snapBaseline = { ...BASELINE_DEFAULTS, nominalReturnPct: 6.0, inflationPct: 3.0 };
    assert.deepEqual(
      eff.reverseUnlockPatch(snapBaseline),
      {
        childReserve: snapBaseline.childCount * snapBaseline.costPerChild,
        healthReserve: snapBaseline.healthReserve,
        majorInvestment: snapBaseline.majorInvestment,
        nominalReturnPct: 6.0,
        inflationPct: 3.0,
      },
      "A⑥ 失败：reverseUnlockPatch 应返回当刻核心值",
    );
  }

  // ---------------------------------------------------------------------------
  // 机制 C：E5 回归（global.css 静态断言）
  // ---------------------------------------------------------------------------
  const cssSrc = readSrc("../src/styles/global.css");
  // margin-left: 0 !important 规则在 .wf-adv-tabs .arco-tabs-content-inner 选择器块内
  const neutralBlock = cssSrc.match(
    /\.wf-adv-tabs \.arco-tabs-content-inner \{[^}]*margin-left: 0 !important;[^}]*\}/,
  );
  assert.ok(
    neutralBlock !== null,
    "C 失败：.wf-adv-tabs .arco-tabs-content-inner { margin-left: 0 !important } 中性化规则应在位（global.css，E5 主因修复）",
  );
  // 全文零 .arco-tabs-tabpane 死选择器残留（E5 次因：组件库实际类名 .arco-tabs-pane；
  // 剥离 /* */ 注释后检查——登记注记行内的历史名不计数）
  const cssCode = cssSrc.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(
    !cssCode.includes(".arco-tabs-tabpane"),
    "C 失败：global.css 应零 .arco-tabs-tabpane 死选择器残留（组件库实际类名为 .arco-tabs-pane，tab-pane.js:33）",
  );

  cleanup();
  passRows.sort((a, b) => a[0] - b[0]);
  assert.equal(passRows.length, 14, "对账失败：PASS 表应为 14 行（§3.1 普查 #1–#14 逐行）");
  console.log("[check-param-sync] 机制 A 行为断言六组（含 H-02 资产联动三态）+ 机制 B 接线存在性（含跨面板消费方扩展 H-06 与 store 侧 H-02 接线）+ 机制 C E5 回归全部通过；");
  console.log("[check-param-sync] 14 行普查对账表（p10fix-spec §3.1 逐行）：");
  for (const row of passRows) console.log(row[1]);
} catch (e) {
  cleanup();
  throw e;
}
