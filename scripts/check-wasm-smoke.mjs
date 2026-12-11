#!/usr/bin/env node
/**
 * ============================================================================
 * P19 ③ M-04 ③ 发布 wasm 冒烟门禁（docs/handover.md §6 M-04 第三条：
 * 「发布 wasm 字节没有任何执行级测试——cargo test 跑的是 native dev 档」）
 * ============================================================================
 *
 * 做什么：在 Node 里直接装载**真实编译并优化后**的 pkg 产物
 * （src/wasm/pkg/finance_core.js glue + finance_core_bg.wasm 二进制，
 * 与 check-functional.mjs 同法：import glue → default init 注入 Uint8Array），
 * 对关键导出做执行级冒烟——每条期望均为**独立推导锚点**（不以实现输出为真值）：
 *
 *  1. calculate_baseline 锚点：月开销 2990 / 名义回报 4.5 / 通胀 2 / 健康预留
 *     200000 → realReturnPct = 4.5 − 2 = 2.5；multiplier = 1200 ÷ 2.5 = 480
 *     （480 法则）；criticalValue = 2990 × 480 + 200000 = 1,635,200；
 *     multiplierExact = round2(12 × 1.02 ÷ 0.025) = 489.60；
 *     criticalValueExact = 2990 × 489.60 + 200000 = 1,663,904。
 *  2. calculate_baseline 极端溢出输入 → error 非空（安全值 0），不崩溃：
 *     base = 1e15 × 3e13 = 3e28、children = 5e13 × 1e15 = 5e28，合计 8e28
 *     超出 Decimal 上限 ≈ 7.92e28 → checked 加法链报「溢出」（M-04 ① 承载）。
 *  3. run_monte_carlo：小规模固定种子（seed 42 × 3 年 × 50 路径）→ 同输入两次
 *     运行输出**逐字节一致**（可复现性）＋ MDD 字段存在且 ∈ [0,1] ＋ 50 条样本路径。
 *  4. run_monte_carlo_bootstrap：固定种子可执行且成功（error = ""）。
 *  5. simulate_accumulation：固定种子可执行且成功（error = ""）。
 *
 * 注意：本脚本与四条导出之间的契约以 src/wasm/bridge.ts 为单一事实来源；
 * 期望锚点全部手推（同 check-lifecycle 纪律）。前置：先跑
 * `wasm-pack build --target web --release` + `node scripts/optimize-wasm.mjs`
 * （pkg 不入库，缺产物时本门禁直接失败——禁桩替身）。
 *
 * 用法：node scripts/check-wasm-smoke.mjs（wasm-pack 构建链之后运行）
 */
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const GLUE_PATH = join(ROOT, "src", "wasm", "pkg", "finance_core.js");
const WASM_PATH = join(ROOT, "src", "wasm", "pkg", "finance_core_bg.wasm");

let checks = 0;
const failures = [];

/** 单条断言：计数恒递增，失败登记（脚本收口统一退出码） */
function check(name, cond, detail = "") {
  checks += 1;
  if (!cond) {
    failures.push(`${name}${detail ? " —— " + detail : ""}`);
  }
}

/** 严格相等（数值锚点全部为可精确表示的十进制数，禁容差） */
function eq(actual, expected) {
  return actual === expected;
}

// ---------------------------------------------------------------------------
// 1) 装载真实发布 wasm（缺产物 = 实施阻塞，直接失败；禁静默降级）
// ---------------------------------------------------------------------------
let wasmBytes = 0;
try {
  wasmBytes = statSync(WASM_PATH).size;
} catch {
  console.error(
    `[check-wasm-smoke] 未找到 ${WASM_PATH} —— 请先在 src/wasm 运行 ` +
      `wasm-pack build --target web --release，再在仓库根运行 node scripts/optimize-wasm.mjs`,
  );
  process.exit(1);
}

const glue = await import(pathToFileURL(GLUE_PATH).href);
await glue.default({ module_or_path: new Uint8Array(readFileSync(WASM_PATH)) });

// ---------------------------------------------------------------------------
// 2) calculate_baseline 锚点（480 法则，期望全手推）
// ---------------------------------------------------------------------------
const baselineInput =
  '{"monthlyExpense":2990,"childCount":0,"costPerChild":0,' +
  '"healthReserve":200000,"majorInvestment":0,' +
  '"nominalReturnPct":4.5,"inflationPct":2}';
const baselineOut = JSON.parse(glue.calculate_baseline(baselineInput));

check("baseline: error 为空", eq(baselineOut.error, ""), String(baselineOut.error));
check("baseline: realReturnPct == 2.5", eq(baselineOut.realReturnPct, 2.5), String(baselineOut.realReturnPct));
check("baseline: multiplier == 480（480 法则）", eq(baselineOut.multiplier, 480), String(baselineOut.multiplier));
check(
  "baseline: criticalValue == 1635200（2990×480 + 200000）",
  eq(baselineOut.criticalValue, 1635200),
  String(baselineOut.criticalValue),
);
check(
  "baseline: multiplierExact == 489.6（12×1.02÷0.025）",
  eq(baselineOut.multiplierExact, 489.6),
  String(baselineOut.multiplierExact),
);
check(
  "baseline: criticalValueExact == 1663904（2990×489.6 + 200000）",
  eq(baselineOut.criticalValueExact, 1663904),
  String(baselineOut.criticalValueExact),
);
check("baseline: monthlyExpense 回显 2990", eq(baselineOut.monthlyExpense, 2990), String(baselineOut.monthlyExpense));

// ---------------------------------------------------------------------------
// 3) calculate_baseline 极端溢出输入 → 报错不崩溃（M-04 ① checked 加法链承载）
//    手写 JSON 字面量（避免 JS 数字科学计数法字符串化歧义）
// ---------------------------------------------------------------------------
const overflowInput =
  '{"monthlyExpense":1000000000000000,"childCount":50000000000000,' +
  '"costPerChild":1000000000000000,"healthReserve":1000000000000000,' +
  '"majorInvestment":0,"nominalReturnPct":0.00000000004,"inflationPct":0}';
let overflowOut = null;
let overflowThrew = false;
try {
  overflowOut = JSON.parse(glue.calculate_baseline(overflowInput));
} catch (e) {
  overflowThrew = true;
}
check("baseline 溢出: 调用不抛异常", !overflowThrew, "导出层不得向外抛出");
check(
  "baseline 溢出: error 非空且含「溢出」",
  overflowOut !== null && typeof overflowOut.error === "string" && overflowOut.error.includes("溢出"),
  overflowOut ? String(overflowOut.error) : "无输出",
);
check(
  "baseline 溢出: criticalValue 安全值 0",
  overflowOut !== null && eq(overflowOut.criticalValue, 0),
  overflowOut ? String(overflowOut.criticalValue) : "无输出",
);

// ---------------------------------------------------------------------------
// 4) run_monte_carlo：固定种子小规模 → 确定性 + MDD 字段 + 样本路径形状
// ---------------------------------------------------------------------------
const mcInput =
  '{"currentAssets":500000,"annualSpend":35880,' +
  '"nominalReturnMeanPct":4.5,"nominalReturnStdPct":12,' +
  '"inflationMeanPct":2,"inflationStdPct":1,' +
  '"years":3,"paths":50,"seed":42}';
const mcRawA = glue.run_monte_carlo(mcInput);
const mcRawB = glue.run_monte_carlo(mcInput);
check("monte_carlo: 同 seed 同输入两次运行逐字节一致", eq(mcRawA, mcRawB), "可复现性铁律");
const mcOut = JSON.parse(mcRawA);
check("monte_carlo: error 为空", eq(mcOut.error, ""), String(mcOut.error));
check(
  "monte_carlo: MDD 三分位字段存在且 ∈ [0,1]",
  ["maxDrawdownP50", "maxDrawdownP75", "maxDrawdownP95"].every((k) => {
    const v = mcOut[k];
    return typeof v === "number" && v >= 0 && v <= 1;
  }),
  JSON.stringify({ p50: mcOut.maxDrawdownP50, p75: mcOut.maxDrawdownP75, p95: mcOut.maxDrawdownP95 }),
);
check("monte_carlo: samplePaths 共 50 条", Array.isArray(mcOut.samplePaths) && eq(mcOut.samplePaths.length, 50), String(mcOut.samplePaths?.length));
check(
  "monte_carlo: 每条样本路径长度 == years（3）",
  mcOut.samplePaths.every((p) => Array.isArray(p) && eq(p.length, 3)),
  "bridge.ts 固定口径：逐年年末值",
);
check(
  "monte_carlo: depletionProb ∈ [0,1]",
  typeof mcOut.depletionProb === "number" && mcOut.depletionProb >= 0 && mcOut.depletionProb <= 1,
  String(mcOut.depletionProb),
);

// ---------------------------------------------------------------------------
// 5) run_monte_carlo_bootstrap：固定种子可执行且成功
// ---------------------------------------------------------------------------
const bsInput =
  '{"currentAssets":500000,"annualSpend":35880,' +
  '"nominalReturnMeanPct":4.5,"nominalReturnStdPct":12,' +
  '"inflationMeanPct":2,"inflationStdPct":1,' +
  '"years":3,"paths":50,"seed":42,' +
  '"series":[-7.66,125.23,163.28,-65.31,95.95]}';
const bsRawA = glue.run_monte_carlo_bootstrap(bsInput);
const bsRawB = glue.run_monte_carlo_bootstrap(bsInput);
check("bootstrap: 同 seed 同输入两次运行逐字节一致", eq(bsRawA, bsRawB), "可复现性铁律");
const bsOut = JSON.parse(bsRawA);
check("bootstrap: error 为空（可执行）", eq(bsOut.error, ""), String(bsOut.error));
check(
  "bootstrap: samplePaths 共 50 条且每条长度 == 3",
  Array.isArray(bsOut.samplePaths) && eq(bsOut.samplePaths.length, 50) && bsOut.samplePaths.every((p) => eq(p.length, 3)),
  String(bsOut.samplePaths?.length),
);

// ---------------------------------------------------------------------------
// 6) simulate_accumulation：固定种子可执行且成功
// ---------------------------------------------------------------------------
const accInput =
  '{"currentAssets":500000,"monthlyIncome":8000,"monthlyExpense":2990,' +
  '"targetValue":1635200,' +
  '"nominalReturnMeanPct":4.5,"nominalReturnStdPct":12,' +
  '"inflationMeanPct":2,"inflationStdPct":1,' +
  '"years":3,"paths":50,"seed":42}';
const accRawA = glue.simulate_accumulation(accInput);
const accRawB = glue.simulate_accumulation(accInput);
check("accumulation: 同 seed 同输入两次运行逐字节一致", eq(accRawA, accRawB), "可复现性铁律");
const accOut = JSON.parse(accRawA);
check("accumulation: error 为空（可执行）", eq(accOut.error, ""), String(accOut.error));
check(
  "accumulation: fiProbability ∈ [0,1]",
  typeof accOut.fiProbability === "number" && accOut.fiProbability >= 0 && accOut.fiProbability <= 1,
  String(accOut.fiProbability),
);
check(
  "accumulation: samplePaths 共 50 条且每条长度 == 3",
  Array.isArray(accOut.samplePaths) && eq(accOut.samplePaths.length, 50) && accOut.samplePaths.every((p) => eq(p.length, 3)),
  String(accOut.samplePaths?.length),
);

// ---------------------------------------------------------------------------
// 7) estimate_pension 烟测（P22-A3 顺手补齐既有缺口——此前本契约无执行级冒烟块；
//    期望锚点 = docs/p1-spec.md §7 P-A（零增值口径）与 docs/p22a3-spec.md §3.1（增值
//    口径 50,000×1.02³⁰÷139 = 651.57、月养老金 3,133.89），全手推独立推导）
// ---------------------------------------------------------------------------
const pensionInput =
  '{"monthlyExpense":2990,"childCount":0,"costPerChild":580000,"healthReserve":200000,' +
  '"majorInvestment":0,"nominalReturnPct":4.5,"inflationPct":2,' +
  '"currentAge":30,"retireAge":60,"contribYears":30,"contribIndex":0.6,' +
  '"accountBalance":50000,"avgMonthlyWage":10343,"monthsDivisor":139}';
const pensionOut = JSON.parse(glue.estimate_pension(pensionInput));
check(
  "pension 缺省键: error 为空",
  eq(pensionOut.error, ""),
  String(pensionOut.error),
);
check(
  "pension 缺省键: pensionMonthly == 2842.03（零增值口径 P-A 锚，缺省 None 零漂移）",
  eq(pensionOut.pensionMonthly, 2842.03),
  String(pensionOut.pensionMonthly),
);
const pensionGrowthOut = JSON.parse(
  glue.estimate_pension(pensionInput.replace('"monthsDivisor":139}', '"monthsDivisor":139,"accountRatePct":2}')),
);
check(
  "pension accountRatePct:2 == 3133.89（增值口径；TS 契约别名键——真实发布 wasm 上 alias 生效）",
  eq(pensionGrowthOut.pensionMonthly, 3133.89),
  String(pensionGrowthOut.pensionMonthly),
);
const pensionZeroRaw = glue.estimate_pension(
  pensionInput.replace('"monthsDivisor":139}', '"monthsDivisor":139,"futureRatePct":0}'),
);
check(
  "pension futureRatePct:0 输出与缺省逐字节相等（数值等价；语义不同——0 = 显式不计息、缺省 = 旧口径）",
  eq(pensionZeroRaw, glue.estimate_pension(pensionInput)),
  "字节级等价断言",
);

// ---------------------------------------------------------------------------
// 收口
// ---------------------------------------------------------------------------
if (failures.length > 0) {
  console.error(`[check-wasm-smoke] 失败 ${failures.length}/${checks} 项：`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(
  `[check-wasm-smoke] 发布 wasm 冒烟 ${checks}/${checks} 项通过` +
    `（wasm 字节 ${wasmBytes.toLocaleString("en-US")} B；` +
    `calculate_baseline 锚点 / 溢出报错 / run_monte_carlo / run_monte_carlo_bootstrap / simulate_accumulation / estimate_pension 全执行）`,
);
