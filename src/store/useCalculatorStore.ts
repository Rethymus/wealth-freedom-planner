/**
 * 全局计算器状态（zustand）。
 * 各高级面板输入初值均引用 src/data/defaults.ts，避免双处维护默认值。
 */
import { create } from "zustand";
import {
  ACCUMULATION_DEFAULTS,
  BASELINE_DEFAULTS,
  LOAN_DEFAULTS,
  MONTE_CARLO_DEFAULTS,
  PERSONAL_PENSION_DEFAULTS,
  PENSION_DEFAULTS,
  PROGRESS_DEFAULTS,
  RENTAL_DEFAULTS,
  REVERSE_ESTIMATE_DEFAULTS,
  TAX_ESTIMATE_DEFAULTS,
  THEME_STORAGE_KEY,
  PREFS_STORAGE_KEY,
  readInitialTheme,
  readInitialPrefs,
} from "../data/defaults";
import type { ProgressInputs, ThemeMode } from "../data/defaults";
import type { PensionInputs } from "../data/pensionParams";
import type { PersonalPensionInputs } from "../data/personalPensionParams";
import { effectiveMonthsDivisor } from "../data/pensionParams";
import type { IndexId, MonteCarloReturnMode } from "../data/indexSeries";
import { PRESET_PROFILES } from "../data/presets";
import type { PresetId } from "../data/presets";
import {
  PORTFOLIO_CORR,
  PORTFOLIO_DEFAULT_WEIGHTS_PCT,
} from "../data/portfolio";
import type { PortfolioInputs } from "../data/portfolio";
import { decodeShareState } from "../services/share";
import type { ShareState } from "../services/share";
import type { LifeEventInput } from "../services/finance";
import type {
  AccumulationInput,
  AmortizeInput,
  BaselineInput,
  EstimateTaxInput,
  MonteCarloInput,
  RentalAnalysisInput,
  ReverseEstimateInput,
} from "../wasm/bridge";

/** 主题模式（浅色 / 深色；定义于 defaults.ts——readInitialTheme 与 resolveThemeTokens
 * 以它为签名，此处重导出作为 store 状态的外部键，保持单一事实来源） */
export type { ThemeMode };

/** 显式主题切换持久化：只有显式切换动作写入 localStorage；系统推导出的初始值不落盘
 * （未做选择前每次访问仍跟随系统偏好，设计规范 2.11）。存储不可用时静默——仅影响下次访问 */
function persistTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* 忽略持久化失败（主题仍在当前会话生效） */
  }
}

/** 界面偏好（展示币种 + 色盲友好开关）持久化：与 persistTheme 同口径——只有显式选择
 * 动作（切换币种 / 切换开关 / 恢复默认）写入 localStorage。存储不可用时静默——仅影响下次访问 */
function persistPrefs(currency: CurrencySetting, colorBlindFriendly: boolean): void {
  try {
    window.localStorage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({ display: currency.display, colorBlindFriendly }),
    );
  } catch {
    /* 忽略持久化失败（偏好仍在当前会话生效） */
  }
}

/** 币种设置 */
export interface CurrencySetting {
  /** 计价基准币种（输入金额所属币种，ISO 4217） */
  base: string;
  /** 展示换算币种（ISO 4217） */
  display: string;
}

interface CalculatorState {
  /** 基础计算输入（480 法则） */
  baselineInputs: BaselineInput;
  /** 当前生效的画像预设；"custom" = 用户手动修改过任一基础字段 */
  activePresetId: PresetId | "custom";
  /** 自由刻度输入（currentAssets = 0 视为未填写，进度环隐藏） */
  progressInputs: ProgressInputs;
  /** 反向估算面板输入 */
  reverseInputs: ReverseEstimateInput;
  /** 贷款测算面板输入 */
  loanInputs: AmortizeInput;
  /** 买房收租面板输入 */
  rentalInputs: RentalAnalysisInput;
  /** 蒙特卡洛面板输入 */
  monteCarloInputs: MonteCarloInput;
  /** P12 组合构建器业务输入切片（新业务输入面 → share v8 载荷四键之一组）：
   *  四类权重（百分点整数域）+ 上三角相关六格（小数域 [−1,1]）；
   *  应用动作写 monteCarloInputs 两均值并置 mcMeansSynced=false（解锁——组合应用值
   *  是用户显式输入面，不得被基线联动覆盖） */
  portfolioInputs: PortfolioInputs;
  setPortfolioInputs: (patch: Partial<PortfolioInputs>) => void;
  /** P12 组合参数随链接恢复开关（share v8 键；默认 true；无 UI 开关——形状恒定承载
   *  「发送方所见 = 接收方所得」，编码端无条件写四键） */
  portfolioEnabled: boolean;
  setPortfolioEnabled: (v: boolean) => void;
  /** 税务估算面板输入 */
  taxInputs: EstimateTaxInput;
  /** 打工积累模拟面板输入 */
  accumulationInputs: AccumulationInput;
  /** 目标值是否与基础模式临界值实时联动（手动修改目标值即置 false） */
  accumulationTargetSynced: boolean;
  /** 社保养老金面板输入 */
  pensionInputs: PensionInputs;
  /** P22-B B2 个人养老金账户层输入（第三支柱独立切片——share v10 personalPension
   *  四键；独立显示层不进主链路，p22b-spec §3.5 裁定 A：不进 estimate_pension /
   *  assembleTimeline / TimelineArgs 契约，只经 PensionPanel 独立块消费） */
  personalPensionInputs: PersonalPensionInputs;
  setPersonalPensionInputs: (patch: Partial<PersonalPensionInputs>) => void;
  /** P9 人生事件切片（显式增删改、零自动播种——写入路径白名单恰五处：本三动作 +
   *  applyShareState（v5 载荷）+ businessDefaults 回落空数组；applyPreset / clearPreset
   *  不触碰事件，docs/p9-spec.md §1.5 零播种铁律） */
  lifeEvents: LifeEventInput[];
  /** 添加一条人生事件（id 由调用方生成，scenarios.ts:96 先例同式） */
  addLifeEvent: (ev: LifeEventInput) => void;
  /** 按 id 局部更新一条人生事件 */
  updateLifeEvent: (id: string, patch: Partial<LifeEventInput>) => void;
  /** 按 id 删除一条人生事件 */
  removeLifeEvent: (id: string) => void;
  setPensionInputs: (patch: Partial<PensionInputs>) => void;
  /** 计发月数是否与退休年龄联动对照表（手动修改即置 false） */
  pensionMonthsSynced: boolean;
  setPensionMonthsSynced: (v: boolean) => void;
  /** 蒙特卡洛收益模式（正态参数 / 历史自助抽样；业务口径，随分享链接携带） */
  monteCarloReturnMode: MonteCarloReturnMode;
  setMonteCarloReturnMode: (v: MonteCarloReturnMode) => void;
  /** P10 §4 MC 回报均值/通胀均值口径标志：true = 跟随核心参数派生锁定（显示层取
   *  baselineInputs 两值直显、运行提交帧同帧解析覆盖，锁态零 monteCarloInputs 写入）；
   *  false = 显式解锁独立（解锁动作同时把当刻核心值落入面板切片）。默认 true，
   *  入 businessDefaults 清单；不入 localStorage（业务输入不落盘纪律），解锁态跨会话
   *  仅经分享链接 / 情景存档携带（share v6 载荷键 mcMeansSynced）。先例同形：
   *  accumulationTargetSynced / pensionMonthsSynced（零新交互词汇） */
  mcMeansSynced: boolean;
  setMcMeansSynced: (v: boolean) => void;
  /** P10fix §3.2 共享参数单源化四组级布尔（mcMeansSynced 五要素模板推广；普查 #1–#10、
   *  #8/#9，docs/p10fix-spec.md §3.1/§3.2）：true = 跟随核心参数派生锁定（显示层取
   *  baseline 派生直显、运行提交帧同帧解析覆盖，锁态零面板切片写入——派生口径统一在
   *  src/store/effectiveInputs.ts 纯函数模块）；false = 显式解锁独立（解锁动作同时把
   *  当刻核心值落入面板切片，快照消除「解锁即见旧值」错位）。
   *  四标志全部默认 true 入 businessDefaults 清单；不入 localStorage（业务输入不落盘
   *  纪律，mcMeansSynced 注释原文），跨会话仅经分享链接 / 情景存档携带（share v7
   *  载荷第 14–17 键）。普查 #13/#14 currentAssets 不联动（语义异名裁定）、#7
   *  accumulationTargetSynced / pensionMonthsSynced 不迁移零变化。
   *  setter 合一（尺寸门禁降档登记）：setSyncFlag(key, v) 单动作承载四标志写入口径，
   *  key 白名单 = 四键联合类型（mcMeansSynced 既有专用 setter 原样保留）。 */
  /** 反向估算五字段（reverse 切片：子女预留/健康预留/重大投入/回报/通胀——原手动同步钮集合） */
  reverseSynced: boolean;
  /** 蒙特卡洛年支出（= baseline 月开销 ×12 派生收编） */
  mcSpendSynced: boolean;
  /** 打工积累月开销（直取 baseline 同名值） */
  accExpenseSynced: boolean;
  /** 打工积累两均值（同 mcMeansSynced 机制） */
  accMeansSynced: boolean;
  /** H-02（2026-12-09 裁定落地）：蒙特卡洛期初资产联动——true（默认）= 跟随自由刻度
   *  解析（已填「已有资产」取 progressInputs.currentAssets；未填 0 = 未填写哨兵 → 取
   *  基础模式参考线 criticalValue，wasm 派生、面板经基线预览消费；解析口径单源在
   *  effectiveInputs.ts resolveMcAssets，锁态零 monteCarloInputs 写入）；false =
   *  显式解锁独立（解锁动作同时把当刻解析值落入切片，unlockAssetsPatch 快照同构③）。
   *  分享恢复（applyShareState）：mcAssetsSynced 不入载荷（share.ts / 版本闸本轮零
   *  触碰）——按「切片资产 ≠ 联动解析值 → 显式自填」在恢复帧推断（详见该处登记）。
   *  与五组级布尔同族（默认 true 入 businessDefaults、不入 localStorage） */
  mcAssetsSynced: boolean;
  setSyncFlag: (
    key: "reverseSynced" | "mcSpendSynced" | "accExpenseSynced" | "accMeansSynced" | "mcAssetsSynced",
    v: boolean,
  ) => void;
  /** 自助抽样收益序列选择 */
  monteCarloSeriesId: IndexId;
  setMonteCarloSeriesId: (v: IndexId) => void;
  /** 币种设置 */
  currency: CurrencySetting;
  /** 色盲友好模式（开启后涨跌语义色替换为 Okabe–Ito 蓝/橙） */
  colorBlindFriendly: boolean;
  /** P7/P0-3 一次性提示（瞬态，不入 share 载荷 / 不入情景存档 / resetEpoch 语义不变）：
   *  旧链接或外来载荷携带正名前的支取策略名 inflation_uplift、解码端已并入 fixed 时置位；
   *  关闭提示或切换策略即清除 */
  strategyLegacyNotice: boolean;
  clearStrategyLegacyNotice: () => void;
  /** 业务输入重置纪元：损坏分享链接回落默认时递增，组件以 key 重挂载刷新
   *  Arco InputNumber 在用户编辑后不跟随受控值的内部态（见验收 P1-2/Q3-2） */
  resetEpoch: number;
  /** 主题（已解析两态值：无存储首访跟随系统偏好，显式切换后持久化值优先；
   * 运行期间不监听操作系统级切换——不做 "system" 三态的取舍见设计规范 2.11） */
  theme: ThemeMode;

  setBaselineInputs: (patch: Partial<BaselineInput>) => void;
  /** 应用画像预设：以 presets.ts 的 5 个基础字段整体覆盖 baselineInputs 对应键 */
  applyPreset: (id: PresetId) => void;
  /** 取消画像：5 个画像覆盖字段整体回落 BASELINE_DEFAULTS，activePresetId 回 "custom"。 */
  clearPreset: () => void;
  setProgressInputs: (patch: Partial<ProgressInputs>) => void;
  setReverseInputs: (patch: Partial<ReverseEstimateInput>) => void;
  setLoanInputs: (patch: Partial<AmortizeInput>) => void;
  setRentalInputs: (patch: Partial<RentalAnalysisInput>) => void;
  setMonteCarloInputs: (patch: Partial<MonteCarloInput>) => void;
  setTaxInputs: (patch: Partial<EstimateTaxInput>) => void;
  setAccumulationInputs: (patch: Partial<AccumulationInput>) => void;
  setAccumulationTargetSynced: (v: boolean) => void;
  setCurrency: (patch: Partial<CurrencySetting>) => void;
  toggleColorBlindFriendly: () => void;
  /** 显式设置主题并持久化（UI 偏好；resetAll 不重置主题） */
  setTheme: (theme: ThemeMode) => void;
  /** 翻转主题并持久化 */
  toggleTheme: () => void;
  /** 从分享 hash 恢复全部业务输入切片；payload 非法/版本不符时不动任何切片并返回 false */
  applyShareState: (hash: string) => boolean;
  /** 装配当前全部业务输入为分享切片（docs/p2-spec.md §4.3：BasicCalculator 内联装配
   *  原样上移为 store 方法，分享按钮与场景库保存共用；含 effectiveMonthsDivisor 联动口径） */
  buildShareState: () => ShareState;
  /** 恢复全部默认值 */
  resetAll: () => void;
  /** 业务输入切片恢复默认（不含币种 / 色盲开关等界面偏好）：同文档粘贴损坏分享链接时回落默认 */
  resetBusinessInputs: () => void;
}

/** 业务输入默认值工厂：初始态 / resetAll / resetBusinessInputs 三处共用同一份清单防漂移；
 * 每次调用产生全新嵌套对象（zustand 状态不可变替换，不得共享嵌套引用）。
 * 不含界面偏好（币种 / 色盲开关）——它们是持久化偏好，不随业务重置走 */
function businessDefaults() {
  return {
    baselineInputs: { ...BASELINE_DEFAULTS },
    activePresetId: "custom" as PresetId | "custom",
    progressInputs: { ...PROGRESS_DEFAULTS },
    reverseInputs: { ...REVERSE_ESTIMATE_DEFAULTS },
    loanInputs: { ...LOAN_DEFAULTS },
    rentalInputs: { ...RENTAL_DEFAULTS },
    monteCarloInputs: { ...MONTE_CARLO_DEFAULTS },
    portfolioInputs: defaultPortfolioInputs(),
    portfolioEnabled: true,
    taxInputs: { ...TAX_ESTIMATE_DEFAULTS },
    accumulationInputs: { ...ACCUMULATION_DEFAULTS },
    accumulationTargetSynced: true,
    pensionInputs: { ...PENSION_DEFAULTS },
    // P22-B B2 个人养老金切片：默认 enabled=false（块隐藏、全链零漂移——PERSONAL_PENSION_
    // DEFAULTS 注释原文），展示层独立切片不进任何引擎入参
    personalPensionInputs: { ...PERSONAL_PENSION_DEFAULTS },
    // P9 事件切片：恒空数组（零自动播种铁律——无示例事件、无演示数据、无「帮你填一条」）
    lifeEvents: [],
    pensionMonthsSynced: true,
    monteCarloReturnMode: "normal" as MonteCarloReturnMode,
    monteCarloSeriesId: "csi300" as IndexId,
    mcMeansSynced: true,
    // P10fix §3.2：共享参数单源化四组级布尔，默认全 true（锁态派生锁定）
    reverseSynced: true,
    mcSpendSynced: true,
    accExpenseSynced: true,
    accMeansSynced: true,
    // H-02：资产联动默认锁定（与五组级布尔同族默认）
    mcAssetsSynced: true,
    strategyLegacyNotice: false,
  };
}

/** 币种默认值：初始态与 resetAll 共用，防两处字面量漂移（base 固定 CNY，仅展示币种可换） */
const DEFAULT_CURRENCY: CurrencySetting = { base: "CNY", display: "CNY" };

/** P12 组合构建器默认输入：权重 60/40/0/0（§3.4 默认权重）+ 相关矩阵六格默认值
 *  （PORTFOLIO_CORR 单源派生——数据层与 store 两处字面量漂移禁绝） */
function defaultPortfolioInputs(): PortfolioInputs {
  return {
    weightsPct: [...PORTFOLIO_DEFAULT_WEIGHTS_PCT],
    corrPct: PORTFOLIO_CORR.map((c) => c.default) as PortfolioInputs["corrPct"],
  };
}

/** P10fix v7：单源化四口径标志的载荷 ⇄ 状态映射（buildShareState 装配与 applyShareState
 *  恢复共用同一键序——发送方所见 = 接收方所得；与 mcMeansSynced「随载荷恢复」同口径） */
function syncFlagsOf(src: Pick<ShareState, "reverseSynced" | "mcSpendSynced" | "accExpenseSynced" | "accMeansSynced">) {
  return {
    reverseSynced: src.reverseSynced,
    mcSpendSynced: src.mcSpendSynced,
    accExpenseSynced: src.accExpenseSynced,
    accMeansSynced: src.accMeansSynced,
  };
}

/** 界面偏好初始值：只在模块加载时读一次存储（展示币种 + 色盲友好开关，均带合法性校验） */
const initialPrefs = readInitialPrefs();

export const useCalculatorStore = create<CalculatorState>()((set, get) => ({
  ...businessDefaults(),
  currency: { ...DEFAULT_CURRENCY, display: initialPrefs.display },
  colorBlindFriendly: initialPrefs.colorBlindFriendly,
  resetEpoch: 0,
  theme: readInitialTheme(), // 两态 + 系统初始值（存储命中即用，否则 matchMedia 推导一次）

  // 任何经字段 onChange 的写入都切回「自定义」；只有 applyPreset 整体写入才标记对应画像
  setBaselineInputs: (patch) =>
    set((state) => ({
      baselineInputs: { ...state.baselineInputs, ...patch },
      activePresetId: "custom",
    })),
  applyPreset: (id) =>
    set((state) => {
      const profile = PRESET_PROFILES.find((p) => p.id === id);
      if (!profile) return {};
      return {
        baselineInputs: { ...state.baselineInputs, ...profile.baseline },
        activePresetId: id,
        // 外部整体写入 bump resetEpoch：强制重挂载受 Arco InputNumber 受控回写缺陷
        // 影响的字段（用户编辑后内部文本不再跟随受控值）——p4-spec §14.10 备案落实
        // （验收 T2-1 复现：预设应用后字段显示冻结于末次键入值）
        resetEpoch: state.resetEpoch + 1,
      };
    }),
  /** 取消画像：5 个画像覆盖字段整体回落 BASELINE_DEFAULTS，activePresetId 回 "custom"。
   *  nominalReturnPct / inflationPct 不在画像覆盖范围，保持当前值不动；progressInputs
   *  等其他切片不动。与 applyPreset 同为整体写入语义：预设写入是覆盖，取消就是回退。
   *  回落默认值（而非保留当前值）的理由：①「自定义」Tag 与数值真实一致（状态标签诚实）；
   *  ② 与 resetAll 的基础字段终态、新访客默认态三者同值（终态可预期）；
   *  ③ 画像写入 = 5 字段整体覆盖 → 取消 = 5 字段整体回退（语义对称）。
   *  bump resetEpoch（p4-spec §14.10 备案一行，验收 T2-1 复现后落实）：外部整体写入
   *  需重挂载字段以刷新组件库 InputNumber 编辑后不跟随受控值的内部态。 */
  clearPreset: () =>
    set((state) => ({
      baselineInputs: {
        ...state.baselineInputs,
        monthlyExpense: BASELINE_DEFAULTS.monthlyExpense,
        childCount: BASELINE_DEFAULTS.childCount,
        costPerChild: BASELINE_DEFAULTS.costPerChild,
        healthReserve: BASELINE_DEFAULTS.healthReserve,
        majorInvestment: BASELINE_DEFAULTS.majorInvestment,
      },
      activePresetId: "custom" as const,
      resetEpoch: state.resetEpoch + 1,
    })),
  setProgressInputs: (patch) =>
    set((state) => ({ progressInputs: { ...state.progressInputs, ...patch } })),
  setReverseInputs: (patch) =>
    set((state) => ({ reverseInputs: { ...state.reverseInputs, ...patch } })),
  setLoanInputs: (patch) =>
    set((state) => ({ loanInputs: { ...state.loanInputs, ...patch } })),
  setRentalInputs: (patch) =>
    set((state) => ({ rentalInputs: { ...state.rentalInputs, ...patch } })),
  setMonteCarloInputs: (patch) =>
    set((state) => ({ monteCarloInputs: { ...state.monteCarloInputs, ...patch } })),
  // P12 组合切片 setter（逐字段浅合并；数组整体替换）
  setPortfolioInputs: (patch) =>
    set((state) => ({ portfolioInputs: { ...state.portfolioInputs, ...patch } })),
  setPortfolioEnabled: (v) => set({ portfolioEnabled: v }),
  setTaxInputs: (patch) =>
    set((state) => ({ taxInputs: { ...state.taxInputs, ...patch } })),
  setAccumulationInputs: (patch) =>
    set((state) => ({ accumulationInputs: { ...state.accumulationInputs, ...patch } })),
  setAccumulationTargetSynced: (v) => set({ accumulationTargetSynced: v }),
  setPensionInputs: (patch) =>
    set((state) => ({ pensionInputs: { ...state.pensionInputs, ...patch } })),
  // P22-B B2：个人养老金切片 setter（逐字段浅合并，setPensionInputs 同构）
  setPersonalPensionInputs: (patch) =>
    set((state) => ({ personalPensionInputs: { ...state.personalPensionInputs, ...patch } })),
  // P9 人生事件三动作（零自动播种白名单内的写入路径；事件属业务输入切片，
  // resetAll / resetBusinessInputs 经 businessDefaults() 回落空数组）
  addLifeEvent: (ev) => set((state) => ({ lifeEvents: [...state.lifeEvents, ev] })),
  updateLifeEvent: (id, patch) =>
    set((state) => ({
      lifeEvents: state.lifeEvents.map((e) => (e.id === id ? ({ ...e, ...patch } as LifeEventInput) : e)),
    })),
  removeLifeEvent: (id) =>
    set((state) => ({ lifeEvents: state.lifeEvents.filter((e) => e.id !== id) })),
  setPensionMonthsSynced: (v) => set({ pensionMonthsSynced: v }),
  // P10 §4：MC 均值口径标志。锁态（true）不写 monteCarloInputs 两字段——显示与运行
  // 提交帧均从 baselineInputs 派生（MonteCarloPanel 同帧解析，先例 accumulationTargetSynced）
  setMcMeansSynced: (v) => set({ mcMeansSynced: v }),
  // P10fix §3.2：共享参数单源化四组级布尔 setter（合一动作；mcMeansSynced 专用 setter
  // 先例同形）。锁态（true）零面板切片写入——显示与运行提交帧均经 effectiveInputs.ts
  // 派生；解锁（false）由面板显式动作同时落当刻核心值快照
  setSyncFlag: (key, v) => set({ [key]: v } as Partial<CalculatorState>),
  setMonteCarloReturnMode: (v) => set({ monteCarloReturnMode: v }),
  setMonteCarloSeriesId: (v) => set({ monteCarloSeriesId: v }),
  clearStrategyLegacyNotice: () => set({ strategyLegacyNotice: false }),
  setCurrency: (patch) =>
    set((state) => {
      const currency = { ...state.currency, ...patch };
      persistPrefs(currency, state.colorBlindFriendly);
      return { currency };
    }),
  toggleColorBlindFriendly: () =>
    set((state) => {
      const colorBlindFriendly = !state.colorBlindFriendly;
      persistPrefs(state.currency, colorBlindFriendly);
      return { colorBlindFriendly };
    }),
  setTheme: (theme) => {
    persistTheme(theme);
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === "dark" ? "light" : "dark";
      persistTheme(next);
      return { theme: next };
    }),
  applyShareState: (hash) => {
    // P7：decodeShareState 返回 DecodeResult { state, strategyNormalizedFromLegacy }——
    // state 为恢复切片；规范化信号仅置瞬态标志（不入载荷 / 不入存档、resetEpoch 不变）
    const decoded = decodeShareState(hash);
    if (!decoded) return false;
    // H-02（2026-12-09 裁定）：mcAssetsSynced 不入载荷（share.ts / 版本闸本轮零触碰、
    // v8 形状不变）——恢复帧按「切片资产 ≠ 联动解析值 → 视为显式自填（false）」推断，
    // 防止联动覆盖分享值。联动解析值恢复帧可同步判定的只有「已填已有资产」一态
    // （resolveMcAssets 态①：progressCurrentAssets > 0 → 解析值 = 已有资产本身）：
    //  - 切片 ≠ 已有资产 → 发送方显式自填（mcAssetsSynced = false，切片原值呈现）；
    //  - 切片 == 已有资产 → 联动为恒等（发送方 buildShareState 已把锁态解析值入链）
    //    → 保持联动（true）。
    // 「未填」（0 哨兵）态的联动解析值 = 参考线 criticalValue，是 wasm 异步派生输出、
    // 恢复帧不可同步判定 → 保持联动默认（未填时联动语义即发送方锁态所见值；发送方
    // 解锁自填且未填已有资产的边角情形接受退化——自填值不随载荷携带，恢复后跟随
    // 参考线，handover §6.7 独立推导登记）。锁态切片在发送方从不被写入（联动铁律），
    // 故未填 + 切片 ≠ 参考线 不构成「显式自填」证据。
    const restoredAssets = decoded.state.monteCarlo.currentAssets;
    const restoredProgressAssets = decoded.state.progressCurrentAssets;
    const mcAssetsSynced = !(restoredProgressAssets > 0 && restoredAssets !== restoredProgressAssets);
    set({
      baselineInputs: decoded.state.baseline,
      activePresetId: "custom", // 画像 id 非业务输入，不随链接恢复
      reverseInputs: decoded.state.reverse,
      loanInputs: decoded.state.loan,
      rentalInputs: decoded.state.rental,
      monteCarloReturnMode: decoded.state.monteCarloReturnMode,
      monteCarloSeriesId: decoded.state.monteCarloSeriesId,
      mcMeansSynced: decoded.state.mcMeansSynced, // P10 v6：MC 均值口径标志随链接恢复（发送方所见 = 接收方所得）
      // P10fix v7：单源化四口径标志随链接恢复（与 mcMeansSynced 同口径——随载荷恢复标志
      // 本身；与下方 accumulationTargetSynced/pensionMonthsSynced 恢复 false 的历史口径
      // 不同，两套口径并存登记，旧两键本轮零改动——p10fix-spec §3.4 偏差登记）
      ...syncFlagsOf(decoded.state),
      // H-02：资产联动标志不入载荷——恢复帧按切片资产 vs 联动解析值推断（见上方登记）
      mcAssetsSynced,
      // P12 v8：组合四键随链接整体恢复（载荷校验已完成；组合权重/相关为发送方显式
      // 输入面——不随链接恢复即发送方所见 ≠ 接收方所得）；monteCarlo 切片以载荷值
      // 恢复，drawdownTolerancePct 0 = 未启用 → 不落键（引擎 (0,100] 域校验拒 0）
      portfolioInputs: {
        weightsPct: [...decoded.state.portfolioWeightsPct] as PortfolioInputs["weightsPct"],
        corrPct: [...decoded.state.portfolioCorrPct] as PortfolioInputs["corrPct"],
      },
      portfolioEnabled: decoded.state.portfolioEnabled,
      monteCarloInputs: {
        ...decoded.state.monteCarlo,
        ...(decoded.state.drawdownTolerancePct > 0
          ? { drawdownTolerancePct: decoded.state.drawdownTolerancePct }
          : {}),
      },
      taxInputs: decoded.state.tax,
      accumulationInputs: decoded.state.accumulation,
      accumulationTargetSynced: false, // 目标值以链接携带的原值呈现，不联动
      progressInputs: { currentAssets: decoded.state.progressCurrentAssets },
      pensionInputs: decoded.state.pension,
      // P22-B v10：个人养老金切片随分享整体恢复（enabled 严格布尔 + 三数值 numSlice
      // 校验已在 decode 完成，缺键/形状不符整体 null 禁止部分恢复）
      personalPensionInputs: decoded.state.personalPension,
      // P9 v5 载荷：事件切片随分享整体恢复（缺键/形状不符由 decode 整体 null 拒绝，
      // 禁止部分恢复——share.ts:12-13 纪律）
      lifeEvents: decoded.state.lifeEvents,
      pensionMonthsSynced: false,
      strategyLegacyNotice: decoded.strategyNormalizedFromLegacy,
    });
    return true;
  },
  // 分享切片装配（原 BasicCalculator 内联逻辑上移，行为不变）：
  // 联动态的计发月数以面板所见表值入链（发送方所见 = 接收方所得，验收 Q3-3）；
  // 口径与 PensionPanel 的 effectiveMonths 同一函数，禁止两处内联重推
  buildShareState: () => {
    const s = get();
    return {
      baseline: s.baselineInputs,
      reverse: s.reverseInputs,
      loan: s.loanInputs,
      rental: s.rentalInputs,
      // H-02：mcAssetsSynced 锁态且已填已有资产时，把当刻联动解析值（= 已有资产，
      // resolveMcAssets 态①同步可判定部分）写入载荷 monteCarlo 切片——接收端无法从
      // 载荷重算锁态显示值（参考线 criticalValue 是 wasm 派生输出，非载荷键；本键又
      // 不入载荷），「发送方所见 = 接收方所得」只能经切片值承载。未填（0 哨兵）态
      // 不可同步判定 → 切片原样（接收端保持联动默认，恢复后显示参考线——见
      // applyShareState 登记）。有意偏离 P10fix「锁态派生值不入载荷」先例（该先例
      // 以载荷标志 + baseline 重算承载；本键无载荷标志，偏差随 H-02 独立推导登记）
      monteCarlo:
        s.mcAssetsSynced && s.progressInputs.currentAssets > 0
          ? { ...s.monteCarloInputs, currentAssets: s.progressInputs.currentAssets }
          : s.monteCarloInputs,
      monteCarloReturnMode: s.monteCarloReturnMode,
      monteCarloSeriesId: s.monteCarloSeriesId,
      mcMeansSynced: s.mcMeansSynced, // P10 v6：口径标志入载荷（锁态派生值随 baseline 入链，两处一致）
      // P10fix v7：单源化四口径标志入载荷（第 14–17 键；发送方所见 = 接收方所得，
      // 锁态派生值不单独入载荷——随 baseline 切片入链）
      ...syncFlagsOf(s),
      // P12 v8：组合四键入载荷（编码端无条件写——portfolioEnabled=false 时权重/相关
      // 仍随载荷携带，形状恒定；权重/相关取面板切片现值、阈值 0 = 未启用口径归一）
      portfolioEnabled: s.portfolioEnabled,
      portfolioWeightsPct: [...s.portfolioInputs.weightsPct],
      portfolioCorrPct: [...s.portfolioInputs.corrPct],
      drawdownTolerancePct: s.monteCarloInputs.drawdownTolerancePct ?? 0,
      tax: s.taxInputs,
      accumulation: s.accumulationInputs,
      progressCurrentAssets: s.progressInputs.currentAssets,
      lifeEvents: s.lifeEvents, // P9 v5：事件入载荷（发送方所见 = 接收方所得，docs/p9-spec.md §6.2）
      pension: {
        ...s.pensionInputs,
        monthsDivisor: effectiveMonthsDivisor(
          s.pensionInputs.monthsDivisor,
          s.pensionInputs.retireAge,
          s.pensionMonthsSynced,
        ),
      },
      // P22-B v10：个人养老金四键无条件写入载荷（enabled=false 时三数值仍随载荷携带
      // ——形状恒定、解码端校验面最简，portfolioEnabled v8 先例同款）
      personalPension: s.personalPensionInputs,
    };
  },
  resetAll: () => {
    // 恢复默认同样落盘（显式动作写入口径），避免下次访问复活旧偏好
    persistPrefs(DEFAULT_CURRENCY, false);
    set({
      ...businessDefaults(),
      currency: { ...DEFAULT_CURRENCY },
      colorBlindFriendly: false,
    });
  },
  /** 业务输入切片恢复默认（不含界面偏好）：同文档粘贴损坏分享链接时回落默认，
   * 与「新标签打开损坏链接」终态一致（分享 hash 处理见 App.tsx） */
  resetBusinessInputs: () => set((s) => ({ ...businessDefaults(), resetEpoch: s.resetEpoch + 1 })),
}));
