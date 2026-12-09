/**
 * 共享参数单源化有效输入派生（P10fix §3.2；docs/p10fix-spec.md §3 全量普查 14 字段）。
 *
 * 纯函数模块：零 React / zustand / DOM / 存储依赖（Node 可直载——scripts/
 * check-param-sync.mjs 的前置条件，§6.1）。单源化全部是 UI 显示层派生锁定
 * （§8 红线 1）：锁态（组级布尔标志 true，store businessDefaults 默认值）下显示层
 * 取核心参数（freedom 输入卡 baseline 切片）派生直显、运行提交帧同帧解析覆盖，
 * 零面板切片写入；解锁 = 显式动作，同时把当刻核心值落入面板切片（unlock*Patch
 * 快照函数，消除「解锁即见旧值」错位——mcMeansSynced unlockMeans 五要素模板
 * ③，useCalculatorStore / MonteCarloPanel 先例同构）。
 *
 * 派生口径（§3.2 表）：
 * - effectiveReverse：childReserve = childCount × costPerChild（childCount = 0 → 0，
 *   字段恒在不隐藏）；healthReserve / majorInvestment / nominalReturnPct /
 *   inflationPct 直取 baseline 同名值（普查 #1–#5 = 原手动同步钮集合）。
 * - effectiveMonteCarlo：annualSpend = monthlyExpense × 12（普查 #10，收编
 *   MonteCarloPanel 内联派生式）；两均值同 mcMeansSynced 机制（普查 #11/#12）；
 *   currentAssets 资产联动（H-02 裁定落地 2026-12-09，推翻 p10fix §3.2 原普查 #13
 *   「不联动」裁定）：monteCarloSyncOptions.assets 在位（mcAssetsSynced 锁态）时以
 *   resolveMcAssets 三态解析值覆盖——①已填「已有资产」（freedom 页
 *   progressInputs.currentAssets > 0）→ 取已有资产；②未填（0 = 未填写哨兵语义，
 *   defaults.ts PROGRESS_DEFAULTS、进度环隐藏口径）→ 取自由刻度参考线
 *   criticalValue（语义：假设攒到目标后退休，评估该计划可持续性）；③解锁
 *   （assets 缺省 undefined）→ 切片原值直通。参考线 criticalValue 是 wasm 派生
 *   输出（calculate_baseline），非 baseline 输入字段——故解析值由调用方传入
 *   options.assets，本模块不做任何异步/引擎依赖（保持 Node 直载纪律）。
 * - effectiveAccumulationSim：monthlyExpense 直取 baseline（普查 #6）；两均值同上
 *   （普查 #8/#9）。targetValue 联动（普查 #7 accumulationTargetSynced）不迁移、
 *   本模块零触碰；currentAssets（普查 #14）维持原「不联动」裁定——仅 #13（MC 侧）
 *   经 H-02 推翻，积累面板切片与自由刻度资产语义异名不属重复，保持直通。
 */
import type {
  AccumulationInput,
  BaselineInput,
  MonteCarloInput,
  ReverseEstimateInput,
} from "../wasm/bridge";

/** effectiveReverse 的锁定态覆盖集（五重复字段；totalAssets 不在其中——非重复字段） */
export type ReverseSyncPatch = Pick<
  ReverseEstimateInput,
  "childReserve" | "healthReserve" | "majorInvestment" | "nominalReturnPct" | "inflationPct"
>;

/** 解锁快照：当刻核心值落 reverse 切片（unlockMeans 语义同构③） */
export function reverseUnlockPatch(baseline: BaselineInput): ReverseSyncPatch {
  return {
    childReserve: baseline.childCount * baseline.costPerChild,
    healthReserve: baseline.healthReserve,
    majorInvestment: baseline.majorInvestment,
    nominalReturnPct: baseline.nominalReturnPct,
    inflationPct: baseline.inflationPct,
  };
}

/** 反向估算有效输入：reverseSynced = true → 五字段取 baseline 派生直显；false → 切片原值 */
export function effectiveReverse(
  reverse: ReverseEstimateInput,
  baseline: BaselineInput,
  reverseSynced: boolean,
): ReverseEstimateInput {
  if (!reverseSynced) return reverse;
  return { ...reverse, ...reverseUnlockPatch(baseline) };
}

/** MC 有效输入选项：means = mcMeansSynced（普查 #11/#12）、spend = mcSpendSynced（普查 #10）、
 *  assets = H-02 资产联动的当刻解析值（mcAssetsSynced 锁态由调用方经 resolveMcAssets
 *  预解析后传入；undefined/缺省 = 解锁态切片直通——三态③） */
export interface MonteCarloSyncOptions {
  means: boolean;
  spend: boolean;
  /** H-02：锁态资产解析值（resolveMcAssets 输出）；缺省 = 不覆盖切片原值 */
  assets?: number;
}

/**
 * H-02 资产联动三态解析（纯函数，独立推导的唯一处——check-param-sync 锚 #13 直载断言）：
 *  ① 已填已有资产（progressAssets > 0）→ 直接取值（用户显式输入优先）；
 *  ② 未填（0 = 未填写哨兵语义）→ 自由刻度参考线 criticalValue（假设攒到目标后退休，
 *     评估该计划可持续性）；参考线未就绪/退化（null / 非有限 / ≤ 0——乘数族错误分支
 *     criticalValue = 0，bridge.ts 契约）→ 保持切片原值（不猜值，AccumulationPanel
 *     effectiveTarget「预览未就绪取面板输入」同口径）；
 *  ③ 解锁态不走本函数（调用方以 opts.assets = undefined 直通切片）。
 */
export function resolveMcAssets(
  progressAssets: number,
  criticalValue: number | null,
  sliceAssets: number,
): number {
  if (progressAssets > 0) return progressAssets;
  if (criticalValue !== null && Number.isFinite(criticalValue) && criticalValue > 0) return criticalValue;
  return sliceAssets;
}

/** H-02 解锁快照：当刻资产解析值落入 MC 切片（unlockMeans 语义同构③——解锁动作同时
 *  把显示中的解析值落入切片，消除「解锁即见旧值」错位；单字段快照独立成函数与
 *  reverseUnlockPatch 同列，派生口径单一出处） */
export function unlockAssetsPatch(resolvedAssets: number): Pick<MonteCarloInput, "currentAssets"> {
  return { currentAssets: resolvedAssets };
}

/** 蒙特卡洛有效输入：锁定键取派生值；未锁定键保持面板切片原值（互不覆盖）。
 *  P10fix 尺寸门禁降档登记（§9.2 ① 同类）：MC/Acc 的解锁快照补丁不设模块导出——
 *  解锁 handler 内联当刻核心值字面量（MC unlockMeans 为 P10 既有内联式原样保留）；
 *  H-02 例外：unlockAssetsPatch 为单字段快照函数（解析值依赖异步参考线预览，
 *  无法内联字面量，模块导出承载——check-param-sync 机制 B 接线断言）。
 *  反向五字段派生算式唯一处仍为 reverseUnlockPatch（禁两处重推纪律不变）。 */
export function effectiveMonteCarlo(
  mc: MonteCarloInput,
  baseline: BaselineInput,
  opts: MonteCarloSyncOptions,
): MonteCarloInput {
  let out = mc;
  if (opts.spend) out = { ...out, annualSpend: baseline.monthlyExpense * 12 };
  if (opts.means) {
    out = { ...out, nominalReturnMeanPct: baseline.nominalReturnPct, inflationMeanPct: baseline.inflationPct };
  }
  if (opts.assets !== undefined) out = { ...out, currentAssets: opts.assets };
  return out;
}

/** 打工积累有效输入选项：expense = accExpenseSynced（普查 #6）、means = accMeansSynced（普查 #8/#9） */
export interface AccumulationSyncOptions {
  expense: boolean;
  means: boolean;
}

/** 打工积累有效输入：锁定键取 baseline 派生；targetValue / currentAssets 不在耦合集
 *  （普查 #7 不迁移零变化、#14 不联动裁定——本函数输出对两键恒等直通） */
export function effectiveAccumulationSim(
  acc: AccumulationInput,
  baseline: BaselineInput,
  opts: AccumulationSyncOptions,
): AccumulationInput {
  let out = acc;
  if (opts.expense) out = { ...out, monthlyExpense: baseline.monthlyExpense };
  if (opts.means) {
    out = { ...out, nominalReturnMeanPct: baseline.nominalReturnPct, inflationMeanPct: baseline.inflationPct };
  }
  return out;
}
