/**
 * 场景分享链接：业务输入切片 ⇄ URL hash 的编解码（编解码为纯函数；
 * 末尾两个 DOM 辅助服务于复制动作）。
 *
 * - 切片范围：基础 / 反向 / 贷款 / 收租 / 蒙特卡洛（含收益模式与序列 id）/ 打工 /
 *   税务 / 进度环 / 养老金；不含主题 / 语言 / 色盲 / 币种等界面偏好（契约见
 *   docs/p1-spec.md §6.0）。
 * - 编码：{ v: 版本号, ...切片 } → JSON 字符串 → base64url（+/ → -_、去填充 =）。
 *   JSON 值全部为数值与 ASCII 枚举（不含中文），btoa/atob 安全；若未来引入
 *   非 ASCII 值，必须先改造为 TextEncoder 编码，不得直接沿用本实现。
 * - 解码：任何形状不符 / 版本不符 / 超长 / base64 或 JSON 解析失败 → 返回 null
 *   （调用方静默忽略并提示）；数值字段要求有限数，枚举字段要求成员命中；
 *   不做部分恢复——半套参数比默认值更危险。
 * - 往返一致：decode(encode(x)) 对合法 x 恒等（验收见 docs/p1-spec.md §6.4）。
 */
import type {
  AccumulationInput,
  AmortizeInput,
  BaselineInput,
  EstimateTaxInput,
  MonteCarloInput,
  PercentStrategyParams,
  RentalAnalysisInput,
  ReverseEstimateInput,
  ThresholdStrategyParams,
  WithdrawalStrategy,
} from "../wasm/bridge";
import type { PensionInputs } from "../data/pensionParams";
import type { PersonalPensionInputs } from "../data/personalPensionParams";
import type { IndexId, MonteCarloReturnMode } from "../data/indexSeries";
import type { LifeEventInput } from "./finance";

/** P9 事件条数上限（与 UI LIMITS 同值；防滥用思想同 MAX_PAYLOAD_CHARS，docs/p9-spec.md §6.3-3） */
const MAX_LIFE_EVENTS = 20;

/** 分享链接版本（切片形状或字段语义变更时递增；解码端仅接受当前版本）。
 * v10：ShareState 新增第 22 键 personalPension（P22-B B2 个人养老金账户层切片入载荷
 *   ——第三支柱独立显示层的业务输入切片，enabled/年缴/边际税率档/累积利率假设四键；
 *   不入载荷则接收方个人养老金显示回落默认关态，发送方所见 ≠ 接收方所得，违反本文件
 *   纪律）。解码端逐键严格校验：personalPension 须为普通对象、enabled 严格布尔、
 *   annualContribution/marginalTaxRatePct/returnPct 三数值 numSlice（缺任一键 → 整体
 *   null，禁止部分恢复——v4 键清单同款纪律）；编码端无条件写四键（enabled=false 时
 *   三数值仍随载荷携带——形状恒定，portfolioEnabled v8 先例）。v9 及更早链接与情景库
 *   存档一次性失效，需重新生成/重存——延续 v1→…→v9 既有决策（形状变更即递增、
 *   版本单点闸自动承载、无迁移代码）；
 * v9：pension 切片新增 accountRatePct（P22-A3 个人账户记账利率——未来年份假设利率，
 *   百分点、数据层默认 2；不入载荷则接收方个人账户养老金按旧零增值口径失真，发送方
 *   所见 ≠ 接收方所得，违反本文件纪律）。解码端严格数值校验（numSlice 缺键即整体
 *   null，禁止部分恢复——v4 键清单同款纪律）；v8 及更早链接与情景库存档一次性失效，
 *   需重新生成/重存——延续 v1→…→v8 既有决策（形状变更即递增、版本单点闸自动承载、
 *   无迁移代码）；
 * v8：ShareState 新增四键 portfolioEnabled / portfolioWeightsPct / portfolioCorrPct /
 *   drawdownTolerancePct（P12 组合构建器新业务输入面——权重/相关矩阵/回撤容忍阈值；
 *   不入载荷则接收方 MC 输入失真（发送方组合应用值不同步），违反「发送方所见 =
 *   接收方所得」纪律）。编码端无条件写四键（portfolioEnabled=false 时权重/相关仍随
 *   载荷携带——形状恒定，解码端校验面最简）；解码端逐键严格校验：portfolioEnabled
 *   严格布尔；portfolioWeightsPct 须为 4 元素数组、逐元 0–100 非负整数百分点且 Σ 恰
 *   100（严格相等，整数域内可精确判定——引擎 portfolio.rs 同整数域）；
 *   portfolioCorrPct 须为 6 元素数组、逐元有限数且 |ρ| ≤ 1（小数承载）；
 *   drawdownTolerancePct 有限数 0–100（0 = 未启用）；任一不符 → 整体 null（禁止
 *   部分恢复）。压力情景零载荷键（三卡输入为数据层常量 + 当前权重，无用户输入面
 *   ——C-4/§3.1 裁决）。v7 及更早链接与情景库存档一次性失效，需重新生成/重存
 *   ——延续 v1→…→v7 既有决策（形状变更即递增、版本单点闸自动承载、无迁移代码）；
 * v7：ShareState 新增第 14–17 键 reverseSynced / mcSpendSynced / accExpenseSynced /
 *   accMeansSynced（P10fix §3.4 共享参数单源化四组级口径标志——布尔，业务输入切片的
 *   一部分；不入载荷则接收方会在锁态派生显示下看到 payload 里的旧面板值，发送方所见
 *   ≠ 接收方所得，违反本文件纪律）。解码端逐键严格布尔校验：缺键 / 非 true|false →
 *   整体 null（禁止部分恢复）；v6 及更早链接与情景库存档一次性失效，需重新生成/重存
 *   ——延续 v1→…→v6 既有决策（形状变更即递增、版本单点闸自动承载、无迁移代码）；
 * v6：ShareState 新增第 13 键 mcMeansSynced（P10 §4 MC 回报均值/通胀均值「跟随核心参数」
 *   口径标志——布尔，业务输入切片的一部分；不入载荷则接收方会在锁态显示下看到 payload
 *   里的旧均值，发送方所见 ≠ 接收方所得，违反本文件纪律）。解码端严格布尔校验：
 *   缺键 / 非 true|false → 整体 null（禁止部分恢复）；v5 及更早链接与情景库存档一次性
 *   失效，需重新生成/重存——延续 v1→v2→v3→v4→v5 既有决策（形状变更即递增、版本单点闸
 *   自动承载、无迁移代码）；
 * v5：ShareState 新增第 12 键 lifeEvents（P9 人生事件切片入载荷——事件是业务输入切片，
 *   不入载荷则分享/情景库发送方与接收方轨迹静默失真，违反「发送方所见 = 接收方所得」；
 *   必填键、缺键 → 整体 null，空事件 = []；healthPhase 的 label 为 UI 本地态「存而不传」
 *   字段：编码端剥除（btoa 非 Latin1 抛异常，P9 不启动 TextEncoder 改造）、解码端置
 *   缺省空串）；v4 链接与情景库存档一次性失效，需重新生成/重存——延续 v1→v2→v3→v4
 *   既有决策（ShareState 形状变更即递增，版本单点闸自动承载、无迁移代码）；
 * v4：pension 切片新增 targetRetireAge、accumulation 切片新增 sustainYears
 *   （P7/P0-1 / P0-2 修复）；v3 及更早链接与情景库存档一次性失效，需重新生成/
 *   重存——延续 v1→v2、v2→v3 既有决策（见下文先例）；另：解码端把外来/未来载荷的
 *   "inflation_uplift"（P0-3 支取策略正名）规范化为 "fixed"（语义相同、并入即可，
 *   DecodeResult.strategyNormalizedFromLegacy 携带一次性提示信号——映射而非拒绝，
 *   避免恢复后 store 持有 UI 枚举外值）；
 * v3：monteCarlo 切片新增 strategy / threshold / percent 字段（P2 支取策略，docs/p2-spec.md §4.1）；
 * v2 及更早链接按既有「损坏回落默认 + 提示」口径处理（发布影响：v3 上线后全部存量 v2 及更早
 * 链接一次性失效，需重新生成分享链接——延续 v1 → v2 升级的既有决策，见本注释先例）；
 * v2：pension.monthsDivisor 编码值改为「联动态取面板所见表值」（effectiveMonthsDivisor
 * 口径），发送方所见与接收方所得一致；v1 链接按损坏处理（静默回落默认 + 提示） */
export const SHARE_LINK_VERSION = 10;

/** hash 前缀（#s=<payload>） */
const HASH_PREFIX = "#s=";

/** 载荷长度上限（防滥用；超出按损坏处理） */
const MAX_PAYLOAD_CHARS = 8192;

/** 分享切片（与 store 各业务切片一一对应；v5 新增第 12 键 lifeEvents） */
export interface ShareState {
  baseline: BaselineInput;
  reverse: ReverseEstimateInput;
  loan: AmortizeInput;
  rental: RentalAnalysisInput;
  monteCarlo: MonteCarloInput;
  monteCarloReturnMode: MonteCarloReturnMode;
  monteCarloSeriesId: IndexId;
  tax: EstimateTaxInput;
  accumulation: AccumulationInput;
  /** 进度环输入（切片仅此一个数值） */
  progressCurrentAssets: number;
  pension: PensionInputs;
  /** P9 人生事件切片（v5；必填键——缺键 → 整体 null 禁止部分恢复；空事件 = []。
   *  healthPhase 的 label 仅 UI 本地态：编码端剥除、解码端置缺省空串，不入载荷） */
  lifeEvents: LifeEventInput[];
  /** P10 §4 MC 均值口径标志（v6 新增第 13 键；必填，严格布尔——缺键/非布尔 → 整体 null） */
  mcMeansSynced: boolean;
  /** P10fix v7 新增第 14–17 键：共享参数单源化四组级口径标志（必填，严格布尔——
   *  缺键/非布尔 → 整体 null；口径见 src/store/effectiveInputs.ts 与 store 注释） */
  reverseSynced: boolean;
  mcSpendSynced: boolean;
  accExpenseSynced: boolean;
  accMeansSynced: boolean;
  /** P12 v8 新增四键：组合构建器业务输入面（必填，逐键严格校验——任一不符 →
   *  整体 null；编码端无条件写四键，portfolioEnabled=false 时权重/相关仍随载荷
   *  携带（形状恒定）；压力情景零载荷键——三卡输入为数据层常量 + 当前权重） */
  /** 组合参数随链接恢复开关（严格布尔） */
  portfolioEnabled: boolean;
  /** 四类权重（百分点整数域 0–100，Σ=100 严格相等 + 逐域校验——引擎
   *  portfolio.rs 同整数域）：[股, 债, 金, 通胀挂钩] */
  portfolioWeightsPct: number[];
  /** 上三角相关六格（小数承载，域 [−1,1]）：[股债, 股金, 股挂, 债金, 债挂, 金挂] */
  portfolioCorrPct: number[];
  /** 回撤容忍阈值（0–100，0 = 未启用；>0 时随 monteCarlo 切片进引擎入参） */
  drawdownTolerancePct: number;
  /** P22-B v10 新增第 22 键：个人养老金账户层切片（独立显示层——不进任何引擎契约；
   *  编码端无条件写四键，enabled=false 时三数值仍随载荷携带；解码端 enabled 严格
   *  布尔 + 三数值 numSlice，缺任一键 → 整体 null） */
  personalPension: PersonalPensionInputs;
}

interface SharePayload extends ShareState {
  /** 版本号 */
  v: number;
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格布尔取键（P10fix v7）：值恰为 true|false 才收录，否则整体 null（缺键/类型
 *  不符一律 null——禁止部分恢复口径的逐键承载；freezeOnLoss 同款布尔判定） */
type SyncFlagKey = "mcMeansSynced" | "reverseSynced" | "mcSpendSynced" | "accExpenseSynced" | "accMeansSynced";
function strictBoolAll(obj: Record<string, unknown>, keys: readonly SyncFlagKey[]): Pick<ShareState, SyncFlagKey> | null {
  const out = {} as Pick<ShareState, SyncFlagKey>;
  for (const k of keys) {
    const v = obj[k];
    if (v !== true && v !== false) return null;
    out[k] = v;
  }
  return out;
}

function toBase64Url(s: string): string {
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): string | null {
  try {
    const t = s.replace(/-/g, "+").replace(/_/g, "/");
    return atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  } catch {
    return null;
  }
}

/** 取 payload 中的切片对象（须为普通对象）；不符返回 null */
function sliceOf(obj: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const v = obj[key];
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

/** 逐键校验数值切片：keys 全部为有限数才返回键值表，否则 null */
function numSlice(obj: Record<string, unknown>, keys: string[]): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const k of keys) {
    const v = obj[k];
    if (!isNum(v)) return null;
    out[k] = v;
  }
  return out;
}

/** 编码分享切片 → base64url 载荷（不含 #s= 前缀）。
 * P9（§6.3-2 硬红线）：healthPhase 的 label 在编码端剥除——btoa 对非 Latin1 字符抛异常，
 * 中文 label 一旦入载荷即破 btoa 链；「存而不传」字段逐字登记（store 保留、编码端剥除、
 * 解码端置缺省空串）。事件数组其余键全键编码，不引入短键映射层。 */
export function encodeShareState(state: ShareState): string {
  const payload: SharePayload = {
    v: SHARE_LINK_VERSION,
    ...state,
    lifeEvents: state.lifeEvents.map((ev) => {
      if (ev.kind !== "healthPhase") return ev;
      const { label: _stripped, ...rest } = ev;
      return rest;
    }),
  };
  return toBase64Url(JSON.stringify(payload));
}

/** 解析完整 hash（或裸载荷）→ 分享切片；任何不符返回 null */
/** decodeShareState 的返回：state = 恢复切片；strategyNormalizedFromLegacy =
 * 「载荷携带了历史/未来的支取策略名 inflation_uplift、已并入固定实际支出」
 * 一次性提示信号（不入 share 载荷、不入情景存档、resetEpoch 语义不变） */
export interface DecodeResult {
  state: ShareState;
  strategyNormalizedFromLegacy: boolean;
}

export function decodeShareState(hash: string): DecodeResult | null {
  const raw = hash.startsWith(HASH_PREFIX) ? hash.slice(HASH_PREFIX.length) : hash;
  if (raw === "" || raw.length > MAX_PAYLOAD_CHARS) return null;
  const json = fromBase64Url(raw);
  if (json === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (obj["v"] !== SHARE_LINK_VERSION) return null;

  const baseline = numSlice(
    sliceOf(obj, "baseline") ?? {},
    ["monthlyExpense", "childCount", "costPerChild", "healthReserve", "majorInvestment", "nominalReturnPct", "inflationPct"],
  );
  const reverse = numSlice(
    sliceOf(obj, "reverse") ?? {},
    ["totalAssets", "childReserve", "healthReserve", "majorInvestment", "nominalReturnPct", "inflationPct"],
  );
  const loanObj = sliceOf(obj, "loan");
  const loanNums = loanObj
    ? numSlice(loanObj, ["principal", "annualRatePct", "years"])
    : null;
  const method = loanObj?.["method"];
  const rental = numSlice(
    sliceOf(obj, "rental") ?? {},
    ["price", "downPaymentPct", "loanAnnualRatePct", "loanYears", "monthlyRent", "vacancyRatePct", "maintenanceAnnualRatePct", "propertyFeeMonthly", "otherAnnualCost", "rentTaxRatePct"],
  );
  const mcObj = sliceOf(obj, "monteCarlo") ?? {};
  const monteCarloNums = numSlice(
    mcObj,
    ["currentAssets", "annualSpend", "nominalReturnMeanPct", "nominalReturnStdPct", "inflationMeanPct", "inflationStdPct", "years", "paths", "seed"],
  );
  // 支取策略（v3 新增）：缺省按 "fixed"；非三枚举之一 → 整体损坏返回 null（§4.1 逐字）
  // 支取策略（v3 起新增）：缺省按 "fixed"；P7/P0-3 解码端规范化——外来/未来载荷的
  // "inflation_uplift"（正名）映射为 "fixed"（语义相同、并入即可；映射而非拒绝、
  // 非原样保留：避免恢复后 store 持有 UI 枚举外值——Radio 无选中态、策略注按错误
  // 分支渲染）。编码端 store 永不产出该值（Radio value 恒 "fixed"），合法往返
  // 不受影响；规范化发生时经 DecodeResult.strategyNormalizedFromLegacy 上报一次性提示。
  const strategyRaw = mcObj["strategy"];
  let strategy: WithdrawalStrategy = strategyRaw === undefined ? "fixed" : (strategyRaw as WithdrawalStrategy);
  let strategyNormalizedFromLegacy = false;
  if (strategy === "inflation_uplift") {
    strategy = "fixed";
    strategyNormalizedFromLegacy = true;
  } else if (strategy !== "fixed" && strategy !== "threshold" && strategy !== "percent") {
    return null;
  }
  let threshold: ThresholdStrategyParams | undefined;
  let percent: PercentStrategyParams | undefined;
  if (strategy === "threshold") {
    // threshold 必须为对象且五个数值字段全为有限数、freezeOnLoss 严格为布尔，否则 null
    const tRaw = mcObj["threshold"];
    if (typeof tRaw !== "object" || tRaw === null || Array.isArray(tRaw)) return null;
    const tRec = tRaw as Record<string, unknown>;
    const tNums = numSlice(tRec, ["exceedPct", "cutPct", "fallPct", "raisePct", "noCutLastYears"]);
    if (!tNums) return null;
    const freeze = tRec["freezeOnLoss"];
    if (freeze !== true && freeze !== false) return null;
    threshold = {
      exceedPct: tNums["exceedPct"],
      cutPct: tNums["cutPct"],
      fallPct: tNums["fallPct"],
      raisePct: tNums["raisePct"],
      noCutLastYears: tNums["noCutLastYears"],
      freezeOnLoss: freeze,
    };
  }
  if (strategy === "percent") {
    // percent 必须为对象且三个数值字段全为有限数，否则 null
    const pRaw = mcObj["percent"];
    if (typeof pRaw !== "object" || pRaw === null || Array.isArray(pRaw)) return null;
    const pNums = numSlice(pRaw as Record<string, unknown>, [
      "realReturnAssumpPct",
      "floorPctOfLastYear",
      "capPctOfInitialReal",
    ]);
    if (!pNums) return null;
    percent = {
      realReturnAssumpPct: pNums["realReturnAssumpPct"],
      floorPctOfLastYear: pNums["floorPctOfLastYear"],
      capPctOfInitialReal: pNums["capPctOfInitialReal"],
    };
  }
  // strategy = "fixed" 时两嵌套对象可缺省可忽略：不写入解码结果（缺省策略不消费新参数）
  const monteCarlo: MonteCarloInput = {
    ...(monteCarloNums as unknown as Pick<
      MonteCarloInput,
      | "currentAssets"
      | "annualSpend"
      | "nominalReturnMeanPct"
      | "nominalReturnStdPct"
      | "inflationMeanPct"
      | "inflationStdPct"
      | "years"
      | "paths"
      | "seed"
    >),
    strategy,
    ...(threshold !== undefined ? { threshold } : {}),
    ...(percent !== undefined ? { percent } : {}),
  };
  const returnMode = obj["monteCarloReturnMode"];
  const seriesId = obj["monteCarloSeriesId"];
  const taxObj = sliceOf(obj, "tax");
  const taxNums = taxObj ? numSlice(taxObj, ["grossAnnualIncome", "standardDeduction"]) : null;
  const bandsRaw = taxObj?.["bands"];
  const accumulation = numSlice(
    sliceOf(obj, "accumulation") ?? {},
    ["currentAssets", "monthlyIncome", "monthlyExpense", "targetValue", "nominalReturnMeanPct", "nominalReturnStdPct", "inflationMeanPct", "inflationStdPct", "years", "paths", "seed", "sustainYears"], // v4：+sustainYears（缺任一键 → 整体 null，禁止部分恢复）
  );
  const progress = obj["progressCurrentAssets"];
  const pension = numSlice(
    sliceOf(obj, "pension") ?? {},
    // v9：+accountRatePct（P22-A3 记账利率；缺任一键 → 整体 null，禁止部分恢复）
    ["currentAge", "retireAge", "targetRetireAge", "contribYears", "contribIndex", "accountBalance", "avgMonthlyWage", "monthsDivisor", "accountRatePct"], // v4：+targetRetireAge（同上）
  );
  // ---- P22-B v10：personalPension 切片必填键解码 ----
  // enabled 严格布尔（缺键/非 true|false → 整体 null，mcMeansSynced 同款布尔口径）+
  // 三数值 numSlice（缺任一键 → 整体 null，禁止部分恢复）；数值域 [0,12000]/枚举/[0,10]
  // 不在解码端复检——与 pension 切片 numSlice 同口径（isNum 有限数即收，业务域由
  // UI LIMITS 承载），切片对象本身非普通对象 → 整体 null
  const ppObj = sliceOf(obj, "personalPension");
  const ppEnabled = ppObj?.["enabled"];
  if (ppEnabled !== true && ppEnabled !== false) return null;
  const personalPensionNums = numSlice(ppObj ?? {}, [
    "annualContribution",
    "marginalTaxRatePct",
    "returnPct",
  ]);
  // ---- P9 v5：lifeEvents 必填键解码（§6.3-3）----
  // 缺键 / 非数组 / 条数 > 20 → 整体 null；逐条校验（违反任一 → 整体 null，禁止部分恢复）：
  // kind 非三枚举之一（枚举校验同款 ：247-249）、数值全 isNum（:72-74）、amount/annualAmount < 0
  // （负值损坏——rate < 0 先例 ：256）、age 非整数或出 [16, 120]、endAge ∉ [age, 120]、
  // id 非非空 string；healthPhase 解码端置 label 缺省空串（「存而不传」，§6.3-2）。
  const eventsRaw = obj["lifeEvents"];
  let lifeEvents: LifeEventInput[] | null = null;
  if (Array.isArray(eventsRaw) && eventsRaw.length <= MAX_LIFE_EVENTS) {
    lifeEvents = [];
    for (const e of eventsRaw) {
      if (typeof e !== "object" || e === null || Array.isArray(e)) { lifeEvents = null; break; }
      const rec = e as Record<string, unknown>;
      const id = rec["id"];
      const age = rec["age"];
      const kind = rec["kind"];
      if (typeof id !== "string" || id === "") { lifeEvents = null; break; }
      if (!isNum(age) || !Number.isInteger(age) || age < 16 || age > 120) { lifeEvents = null; break; }
      if (kind === "homePurchase") {
        const amount = rec["amount"];
        if (!isNum(amount) || amount < 0) { lifeEvents = null; break; }
        lifeEvents.push({ id, kind, age, amount });
      } else if (kind === "childBirth") {
        lifeEvents.push({ id, kind, age });
      } else if (kind === "healthPhase") {
        const endAge = rec["endAge"];
        const annualAmount = rec["annualAmount"];
        if (!isNum(endAge) || !Number.isInteger(endAge) || endAge < age || endAge > 120) { lifeEvents = null; break; }
        if (!isNum(annualAmount) || annualAmount < 0) { lifeEvents = null; break; }
        lifeEvents.push({ id, kind, age, endAge, annualAmount, label: "" });
      } else {
        lifeEvents = null;
        break;
      }
    }
  }

  if (!baseline || !reverse || !loanNums || !rental || !monteCarloNums || !taxNums || !accumulation || !pension || !personalPensionNums || !lifeEvents) {
    return null;
  }
  // ---- P10 v6 + P10fix v7：五口径标志必填键严格布尔校验（任一缺键 / 非 true|false →
  //      整体 null，禁止部分恢复；与 freezeOnLoss 同款布尔口径）----
  const syncFlags = strictBoolAll(obj, [
    "mcMeansSynced",
    "reverseSynced",
    "mcSpendSynced",
    "accExpenseSynced",
    "accMeansSynced",
  ]);
  if (syncFlags === null) return null;
  // ---- P12 v8：组合四键必填键严格校验（任一不符 → 整体 null，禁止部分恢复）----
  const portfolio = decodePortfolioKeys(obj);
  if (portfolio === null) return null;
  if (!isNum(progress)) return null;
  if (method !== "equal_payment" && method !== "equal_principal") return null;
  if (returnMode !== "normal" && returnMode !== "bootstrap") return null;
  // P11 序列扩展：白名单四 id（C3 sp500long 本轮缓置，§7.3-3；下轮落库时补第五字面量。
  // 与 src/data/indexSeries.ts INDEX_ORDER 硬同步——check:data 组 J0 逐 id 断言本条件串
  // 含该 id 字面量；旧 id 永不改名，旧链接解码行为不变）
  if (seriesId !== "csi300" && seriesId !== "sp500" && seriesId !== "csi300tr" && seriesId !== "cba00101") return null;
  if (!Array.isArray(bandsRaw)) return null;
  const bands: { lower: number; rate: number }[] = [];
  for (const b of bandsRaw) {
    if (typeof b !== "object" || b === null || Array.isArray(b)) return null;
    const lower = (b as Record<string, unknown>)["lower"];
    const rate = (b as Record<string, unknown>)["rate"];
    if (!isNum(lower) || !isNum(rate) || rate < 0) return null;
    bands.push({ lower, rate });
  }

  const state: ShareState = {
    baseline: baseline as unknown as BaselineInput,
    reverse: reverse as unknown as ReverseEstimateInput,
    loan: { ...(loanNums as unknown as { principal: number; annualRatePct: number; years: number }), method },
    rental: rental as unknown as RentalAnalysisInput,
    monteCarlo,
    monteCarloReturnMode: returnMode,
    monteCarloSeriesId: seriesId,
    tax: { ...(taxNums as unknown as { grossAnnualIncome: number; standardDeduction: number }), bands },
    accumulation: accumulation as unknown as AccumulationInput,
    progressCurrentAssets: progress,
    pension: pension as unknown as PensionInputs,
    // v10：个人养老金切片（enabled 布尔 + 三数值校验已完成——组装时并键）
    personalPension: { ...personalPensionNums, enabled: ppEnabled } as unknown as PersonalPensionInputs,
    lifeEvents, // v5：事件切片（校验已完成，label 已置缺省空串）
    ...syncFlags, // v6+v7：五口径标志（严格布尔校验已完成——mcMeansSynced + 单源化四键）
    portfolioEnabled: portfolio.enabled, // v8：组合四键（校验已完成——布尔 + 权重整数域 + 相关域 + 阈值域）
    portfolioWeightsPct: portfolio.weightsPct,
    portfolioCorrPct: portfolio.corrPct,
    drawdownTolerancePct: portfolio.drawdownTolerancePct,
  };
  return { state, strategyNormalizedFromLegacy };
}

/** P12 v8 组合四键严格校验（禁止部分恢复——任一不符返回 null）：
 *  - portfolioEnabled：严格 true|false；
 *  - portfolioWeightsPct：4 元素数组、逐元有限数且为 0–100 非负整数百分点、Σ 恰 100
 *    （严格相等——整数域内精确可判定，引擎 portfolio.rs 同整数域）；
 *  - portfolioCorrPct：6 元素数组、逐元有限数且 |ρ| ≤ 1（小数承载）；
 *  - drawdownTolerancePct：有限数 0–100（0 = 未启用）。 */
function decodePortfolioKeys(obj: Record<string, unknown>): {
  enabled: boolean;
  weightsPct: number[];
  corrPct: number[];
  drawdownTolerancePct: number;
} | null {
  const enabled = obj["portfolioEnabled"];
  if (enabled !== true && enabled !== false) return null;
  const weightsRaw = obj["portfolioWeightsPct"];
  if (!Array.isArray(weightsRaw) || weightsRaw.length !== 4) return null;
  const weightsPct: number[] = [];
  let sum = 0;
  for (const w of weightsRaw) {
    if (!isNum(w) || !Number.isInteger(w) || w < 0 || w > 100) return null;
    sum += w;
    weightsPct.push(w);
  }
  if (sum !== 100) return null;
  const corrRaw = obj["portfolioCorrPct"];
  if (!Array.isArray(corrRaw) || corrRaw.length !== 6) return null;
  const corrPct: number[] = [];
  for (const r of corrRaw) {
    if (!isNum(r) || r < -1 || r > 1) return null;
    corrPct.push(r);
  }
  const tol = obj["drawdownTolerancePct"];
  if (!isNum(tol) || tol < 0 || tol > 100) return null;
  return { enabled, weightsPct, corrPct, drawdownTolerancePct: tol };
}

/** 由载荷构造完整分享 URL */
export function buildShareUrl(payload: string): string {
  return `${window.location.origin}${window.location.pathname}${HASH_PREFIX}${payload}`;
}

/** 复制到剪贴板：Clipboard API 优先，失败回退 execCommand（file:// 等非安全上下文） */
export async function copyShareUrl(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
