/**
 * 社保养老金参数数据层（中国城镇职工基本养老保险口径，简化估算）。
 * 数值口径与来源以注释为准；查证记录见 docs/p1-spec.md §0。
 * 界面文案在 i18n pension.* 键空间；本文件注释为数据口径（不入 i18n）。
 */

/**
 * 官方延迟退休参数表（docs/research-retirement-models.md §1 逐条引录）。
 * P22-A2 升格裁定（推翻 p7-spec §0.2「不做动态推演默认起领年龄」排除——原排除
 * 在此登记作废）：本参数表自纯注释升格为类型化数据（GENDER_GROUPS）+ 纯函数
 * （legalRetirementAge），推演只做「建议 + 填入领取」——填入领取写 retireAge
 * （法定领取年龄=计发月数联动真源，联动中自动回表值；wasm 零改动；P7 落点 i18n
 * pension.retireAgeDelayNote 压缩提示保留不动）；targetRetireAge（停工年龄）手填
 * 零触碰：
 * - 法源：《全国人民代表大会常务委员会关于实施渐进式延迟法定退休年龄的决定》
 *   （2024-09-13 通过，2025-01-01 施行）附《国务院关于渐进式延迟法定退休年龄的
 *   办法》，第一/三条原文 2026-12-11 直读核对（gov.cn content_6974294）；
 * - 渐进节奏（第一条原文）：自 2025-01-01 起，男职工与原 55 女职工「法定退休年龄
 *   每四个月延迟一个月」，分别逐步延迟至 63 / 58 周岁；原 50 女职工「每二个月
 *   延迟一个月」逐步延迟至 55 周岁。编码式（n = 出生月相对基准月的月数差；基准月
 *   = 各组改革前末批：男 1964-12、女55 组 1969-12、女50 组 1974-12）：
 *   delay = min(ceil(n ÷ batchMonths), capMonths)——男/女55 组 batch = 4、上限
 *   36 个月，女50 组 batch = 2、上限 60 个月。封顶出生月由此独立复推：男 1976-09
 *   及以后恒 63（n = 141 → ceil = 36）、女55 组 1981-09 及以后恒 58、女50 组
 *   1984-11 及以后恒 55（n = 119 → ceil = 60）——与决定附件三张逐月对照表口径一致；
 * - 弹性窗口（第三条原文）：达到最低缴费年限可自愿弹性提前，提前最长 3 年且不得
 *   低于原法定年龄（男 60 / 女55 组 55 / 女50 组 50）——即 elasticMin；与单位
 *   协商一致可弹性延迟，延迟最长不超过 3 年（自本人法定退休年龄起算，原文无目标
 *   年龄封顶）——即 elasticMax = 法定整岁 + 3；
 * - 最低缴费年限（《办法》第二条）：2030-01-01 起由 15 年逐步提高至 20 年、
 *   每年提高 6 个月，2039 年起为 20 年（本轮不建模，注释在册）；
 * 推演法定年龄不越目标界（capMonths 封顶保证 ageYears ≤ targetAge）；本表不影响
 * PENSION_MONTHS_TABLE 的全表计发月数联动（国发〔2005〕38 号附表口径；非整岁
 * 计发月数属政策真空，一键填入取整岁下限查表，UI FieldTip 显式声明）。
 */
/**
 * @data-meta
 *   CHECKED_AT: 2026-12-11   // P22-A2 升格轮：决定/办法原文直读 + 逐月对照口径双源交叉
 *   NEXT_DUE: 2039-02        // 三组渐进节奏 2039-01 全部到位（此后出生恒目标年龄）；无在途修订动议
 *   SOURCE_TYPE: official
 *   EXPIRY: 延迟退休节奏=L2（制度表，修法即 hard——判据类别见 research-p11-data-audit §3）
 *   SOURCE:
 *     - 全国人大常委会决定 + 国务院《办法》第一/三条原文
 *       （www.gov.cn/yaowen/liebiao/202409/content_6974294.htm，2026-12-11 直读）
 *     - 四部门政策解读（节奏印证：www.gov.cn/zhengce/202409/content_6974508.htm）
 *     - 基准月/封顶出生月独立复推（ceil 节奏算式）与 ZnS77/fire-calculator
 *       docs/养老金规则.md 对照表逐值交叉一致
 */
/** 三个法定退休年龄人群组（决定附《办法》第一条三分类；labelKey → i18n pension.gender* 键空间） */
export type PensionGenderGroup = "male" | "female55" | "female50";

export interface GenderGroupMeta {
  /** 组键（与 GENDER_GROUPS 记录键一致；UI 三选 options 的 value 取此值） */
  key: PensionGenderGroup;
  /** i18n 组标签键（pension.genderMale / genderFemale55 / genderFemale50） */
  labelKey: string;
  /** 原法定退休年龄（整岁；弹性提前硬下限——《办法》第三条） */
  originalAge: number;
  /** 目标法定退休年龄（整岁；渐进延迟封顶到达值，2039 年到位） */
  targetAge: number;
  /** 每多少个出生月延迟 1 个月（第一条「每四个月／每二个月延迟一个月」） */
  batchMonths: number;
  /** 延迟上限（月；恒 = (targetAge − originalAge) × 12） */
  capMonths: number;
  /** 基准月出生年（该月出生仍按原法定年龄退休——改革前末批，n = 0） */
  baseYear: number;
  /** 基准月月份（1–12） */
  baseMonth: number;
}

export const GENDER_GROUPS: Readonly<Record<PensionGenderGroup, GenderGroupMeta>> = {
  male: {
    key: "male",
    labelKey: "pension.genderMale",
    originalAge: 60,
    targetAge: 63,
    batchMonths: 4,
    capMonths: 36,
    baseYear: 1964,
    baseMonth: 12,
  },
  female55: {
    key: "female55",
    labelKey: "pension.genderFemale55",
    originalAge: 55,
    targetAge: 58,
    batchMonths: 4,
    capMonths: 36,
    baseYear: 1969,
    baseMonth: 12,
  },
  female50: {
    key: "female50",
    labelKey: "pension.genderFemale50",
    originalAge: 50,
    targetAge: 55,
    batchMonths: 2,
    capMonths: 60,
    baseYear: 1974,
    baseMonth: 12,
  },
};

/** 法定退休年龄推演结果形状。ageMonths > 0 即非整岁（如 60 岁 3 个月）——非整岁档的
 * 计发月数无官方表档（政策真空），填入领取取整岁下限 ageYears 查
 * PENSION_MONTHS_TABLE，面板 FieldTip 显式声明该近似。 */
export interface LegalRetirementAge {
  /** 推演法定退休年龄整岁部分（≤ targetAge——capMonths 封顶保证不越目标界） */
  ageYears: number;
  /** 余月（0–11） */
  ageMonths: number;
  /** 弹性最早整岁（= 原法定年龄——《办法》第三条提前硬下限） */
  elasticMin: number;
  /** 弹性最晚整岁（= ageYears + 3——第三条延迟上限自本人法定退休年龄起算） */
  elasticMax: number;
}

/** 法定退休年龄推演（决定附《办法》第一条节奏 + 第三条弹性窗口的纯函数化；
 * wasm 零改动——本函数只产「建议 + 一键填入」，targetRetireAge 手填值仍是计算
 * 唯一真源）。域外返回 null（由 UI 显式「不在推演范围」）：出生早于各组基准月
 * （改革前无渐进表）；晚于 2099-12 表尾（本世纪日历边界）；或输入月份非法。 */
export function legalRetirementAge(
  birthYear: number,
  birthMonth: number,
  group: PensionGenderGroup,
): LegalRetirementAge | null {
  const meta = GENDER_GROUPS[group];
  if (!meta || !Number.isInteger(birthYear) || !Number.isInteger(birthMonth)) return null;
  if (birthMonth < 1 || birthMonth > 12) return null;
  const n = (birthYear - meta.baseYear) * 12 + (birthMonth - meta.baseMonth);
  if (n < 0 || birthYear > 2099) return null;
  const delayMonths = Math.min(Math.ceil(n / meta.batchMonths), meta.capMonths);
  const totalMonths = meta.originalAge * 12 + delayMonths;
  const ageYears = Math.floor(totalMonths / 12);
  return {
    ageYears,
    ageMonths: totalMonths % 12,
    elasticMin: meta.originalAge,
    elasticMax: ageYears + 3,
  };
}
/**
 * @data-meta
 *   CHECKED_AT: 2026-12-10   // PE1 全表采值轮刷新（两份官方全表转载逐值对齐，见下表注 SOURCE）
 *   NEXT_DUE: 2027-06        // 人社部「修订个人账户计发月数」盯防窗口（截至 2026-12-10 无新表发布，现行表仍有效）
 *   SOURCE_TYPE: official
 *   EXPIRY: PE1=L2（制度表，修法即 hard——判据类别见 research-p11-data-audit §3）
 *   SOURCE:
 *     - 国发〔2005〕38号附表现行全表 40–70 岁（gov.cn 国发〔2015〕2号附件逐字转载，2015-01-14）
 *     - 吉林省政府信息公开附件 PDF（xxgk.jl.gov.cn，全表与 gov.cn 转载逐字一致）
 */
/** 计发月数对照表（键 = 退休年龄整数，官方全表 40–70 岁逐岁 31 档；值 = 月数）。
 * 2026-12-10 联网采值轮：抽样 40/55/60/63/70 五档在来源间逐值一致后全表入库，每档
 * 值均由下列两份官方全表转载承载——
 * - 源 A（国务院文件附件）：gov.cn《国务院关于机关事业单位工作人员养老保险制度改革
 *   的决定》（国发〔2015〕2号）附件「个人账户养老金计发月数表」，即国发〔2005〕38号
 *   附表的官方逐字转载：www.gov.cn/zhengce/content/2015-01/14/content_9394.htm；
 * - 源 B（省级官方文件附件）：吉林省政府信息公开 PDF
 *   xxgk.jl.gov.cn/szf/gkml/201812/W020170717334413836105.pdf，与源 A 全表 31 档逐字一致；
 * - 印证源：上海市人社局热点回应（rsj.sh.gov.cn，2021-09-13：口径 40–70 岁、
 *   60 岁 = 139、45 岁病退算例 = 216）与开源实现锚点对账（ZnS77/fire-calculator 等
 *   10 锚点一致）。47 岁档两份官方件均印 207（开源转载有称「原表 208」者，与官方
 *   原件不符，不采）；71 岁以上无官方表值，联动回落用户手填值（既有口径）。 */
export const PENSION_MONTHS_TABLE: Record<number, number> = {
  40: 233,
  41: 230,
  42: 226,
  43: 223,
  44: 220,
  45: 216,
  46: 212,
  47: 207,
  48: 204,
  49: 199,
  50: 195,
  51: 190,
  52: 185,
  53: 180,
  54: 175,
  55: 170,
  56: 164,
  57: 158,
  58: 152,
  59: 145,
  60: 139,
  61: 132,
  62: 125,
  63: 117,
  64: 109,
  65: 101,
  66: 93,
  67: 84,
  68: 75,
  69: 65,
  70: 56,
};

/** 计发月数生效值：联动中按退休年龄查对照表，对照表未收录或已解除联动时用用户手填值。
 * 唯一口径函数——面板显示 / wasm 提交 / 分享链接编码三处必须取同一值
 * （分享链接联动态须携带面板所见表值，发送/接收两侧所见一致），禁止各处内联重推 */
export function effectiveMonthsDivisor(
  monthsDivisor: number,
  retireAge: number,
  monthsSynced: boolean,
): number {
  const tableMonths = PENSION_MONTHS_TABLE[retireAge];
  return monthsSynced && tableMonths ? tableMonths : monthsDivisor;
}

/**
 * @data-meta
 *   YEAR: 2025               // PE2 = 2025 年度城镇非私营平均工资口径；PE1 为制度表（年份省略）
 *   CHECKED_AT: 2026-11-24   // PE2 采值轮刷新（NBS 2025 年工资发布核实）
 *   NEXT_DUE: 2027-05        // NBS 年度工资发布窗口（约 5–6 月）
 *   SOURCE_TYPE: official
 *   EXPIRY: PE2=L1；PE1=L2（制度表，修法即 hard——判据类别见 research-p11-data-audit §3）
 *   SOURCE:
 *     - 国家统计局《2025年城镇单位就业人员年平均工资情况》，stats.gov.cn，2026-05-15
 *     - 国发〔2005〕38号附表（PE1 计发月数；人社部公开解读报道独立印证）
 */
// @data-meta YEAR=2025 CHECKED_AT=2026-11-24 SOURCE_TYPE=official EXPIRY=L1 NEXT_DUE=2027-05
/** 计发口径社会平均工资锚点（元/月）。
 * 来源：国家统计局 2026-05-15 发布《2025年城镇单位就业人员年平均工资情况》——
 * 2025 年全国城镇非私营单位就业人员年平均工资 129,441 元（名义增长 4.3%）；
 * 129,441 ÷ 12 = 10,786.75 → 取整 10,787。
 * 私营单位口径为 71,590 元/年（约 5,966 元/月），显著更低——用户应按所在省市
 * 养老金计发基数自行修改。2026-11-24 查证（官方原文直读）。 */
export const PENSION_AVG_WAGE_ANCHOR_CNY = 10787;

/** 数据口径说明（简中，页面上以只读提示展示）。
 * P22-A1 口径语义修正：本锚点为城镇非私营口径，与各省年度公布的「养老金计发基数」
 * 并非同一口径——计发基数年度涨幅（2025 年各省约 1%–3%）低于工资涨幅，按本锚点
 * 估算的结果因此偏高。锚点数值与来源不变（10,787 / NBS 2026-05-15 发布）。 */
export const PENSION_WAGE_SOURCE_NOTE =
  "国家统计局：2025 年全国城镇非私营单位就业人员年平均工资 129,441 元（2026-05-15 发布）。" +
  "此锚点为城镇非私营口径，与各省年度公布的「养老金计发基数」不同——计发基数年度涨幅" +
  "（2025 年各省约 1%–3%）低于工资涨幅，按本锚点估算的结果因此偏高，" +
  "请按当地人社部门公布的计发基数修改。简化估算，不构成社保咨询。";

/**
 * @data-meta
 *   CHECKED_AT: 2026-12-11   // PE3 采值轮：2016–2024 双开源仓库逐值交叉 + 年度文号（p22-research 备忘录 §3）；2025 = 1.50 执行口径再抽核（多家独立媒体转载一致，部级原文待补）
 *   NEXT_DUE: 2027-07        // 人社部、财政部年度通知发布窗口（约年中公布上年度记账利率），届时补采 2026 年度值
 *   SOURCE_TYPE: official
 *   EXPIRY: PE3=L1（年度发布制——发布机制 = 人社部、财政部年度通知，2017-04《统一和规范职工养老保险个人账户记账利率办法》确立；判据类别见 research-p11-data-audit §3）
 *   SOURCE:
 *     - 2016–2024：gogodo/yanglaojisuan account-rates.ts 与 ZnS77/fire-calculator
 *       docs/养老金规则.md 两独立开源仓库逐值交叉一致且逐年带文号（人社部、财政部
 *       年度通知：2016=8.31/2017=7.12/2018=8.29/2019=7.61/2020=6.04/2021=6.69/
 *       2022=6.12/2023=3.97/2024=2.62）；FDU-INS 表 2016=8.51% 与双源矛盾，不采
 *     - 2025 = 1.50：执行口径单点（2026-01 多家独立媒体转载一致；中置信——
 *       部级原文复核前不参与任何算路，见 rateAt 注）
 */
/** 个人账户记账利率官方历史表（键 = 日历年，值 = 百分数如 8.31）。
 * 全国统一记账利率自 2016 年起由人社部、财政部逐年公布（此前各省参考一年期存款
 * 利率约 2%–3%，无全国表）。表存百分数数值不存小数——与 nominalReturnPct 等
 * 既有百分点字段族口径一致，换算只在 rateAt / Rust 消费点做一次。
 * 锚定裁定（P22-A3 §2.2）：利率路径按日历年锚定，锚年 = PENSION_RATE_ANCHOR_YEAR；
 * 增值窗口 = 锚年+1 … 锚年+n（n = yearsToRetire ≥ 1）→ 历史表域 [2016, 2025] 与
 * 窗口 [2027, +∞) 交集为空——历史值在当前锚下结构性不进算路（用户填的是已计入
 * 历史增值的当前余额，模型不重建历史）。表尾越贴近当前年，「窗口年份全落未发布段」
 * 的标量精确性前提越稳；PE3 NEXT_DUE 注释显式声明：表内新增未来年份值不改变任何
 * 算路（锚年推进触碰表尾新值时需把「逐年利率向量」入契约，P22-B/P23 候选扩展）。 */
export const ACCOUNT_CREDIT_RATES: Readonly<Record<number, number>> = {
  2016: 8.31,
  2017: 7.12,
  2018: 8.29,
  2019: 7.61,
  2020: 6.04,
  2021: 6.69,
  2022: 6.12,
  2023: 3.97,
  2024: 2.62,
  2025: 1.5,
};

/** 利率窗口锚年（工程锚，@data-meta 随 PE3 年度轮维护）。禁止 Date.now()——全仓
 * 确定性铁律（逐字节可复现断言族）下，动态时钟会让全部锚点随日历漂移。 */
export const PENSION_RATE_ANCHOR_YEAR = 2026;

/** 未来记账利率缺省值（百分点）——「未来年份 / 制度前年份 / 未发布年份」三段共用的
 * 单一假设（§2.4 总域裁定）。取值依据：2024 实际 2.62 / 2025 实际 1.50 的中枢 ≈ 2；
 * 行业共识低值带 1.5%–2.5%（p22-research 备忘录 §3）。 */
export const PENSION_DEFAULT_ACCOUNT_RATE_PCT = 2;

/** 记账利率取值（总域纯函数，P22-A3 §2.4）：year ∈ [2016, 2025] 查官方历史表；
 * year ≤ 2015（制度前——全国统一记账利率 2016 年才逐年公布，此前各省参考存款利率
 * 约 2%–3%，与缺省同量级）与 year ≥ 2026（未发布段）一律返回未来缺省 2。
 * 当前锚下 ≤2015 与 ≥2026 之外的历史段在算路中结构性不可达（§2.2 证明），本函数
 * 供 tooltip 摘要 / 数据台账 / 单测引用与未来「逐年利率向量」契约扩展复用。 */
export function rateAt(year: number): number {
  const historical = ACCOUNT_CREDIT_RATES[year];
  return historical ?? PENSION_DEFAULT_ACCOUNT_RATE_PCT;
}

// ============================================================================
// P22-B B1：第四套《中国人身保险业经验生命表（2025）》养老类业务表
// （金规〔2025〕21号，2026-01-01 施行；展示 INFO 级——两落点零模型语义变化、
// 零锚点漂移，p22b-spec §2.4：不进 estimate_pension / assembleTimeline /
// TimelineArgs 契约；c/d 档经爆炸半径评估否决本批、登记 P23 候选）
// ============================================================================

/**
 * @data-meta
 *   YEAR: 2025               // 第四套《中国人身保险业经验生命表（2025）》
 *   CHECKED_AT: 2026-12-11   // B1 施工轮补采跑批日（scripts/fetch-life-table-2025.mjs：
 *                            //   双官方渠道附件缺位实锤复认 → 表置空态先行合入）
 *   NEXT_DUE: 2027-06        // 官方附件盯防窗（半年滚动：金规〔2025〕21号施行后协会/
 *                            //   监管官网附件发布轮，每次探测后顺延；L2 制度表——
 *                            //   附件发布/修表即 hard 补采，判据类别见 research-p11-data-audit §3）
 *   SOURCE_TYPE: official-双转载（官方附件缺位实锤登记；逐值落库须双独立转载交叉，禁单源）
 *   SOURCE:
 *     - 金规〔2025〕21号通知原文（gov.cn content_7046318 + NFRA docId 1231212，
 *       2026-12-11 直读：四类表结构、养老类业务表适用条款三(一)「两全保险、年金保险
 *       以生存保障责任为主的，应当采用养老类业务表」、施行日 2026-01-01、108号废止；
 *       双渠道附件均缺位——通知页零附件链接、NFRA 静态 JSON attachmentInfoVOList: []）
 *     - 编制与解读（《保险理论与实践》2026年第1辑，中国保险学会转载，2026-12-11 直读）：
 *       e₀ 校准锚 男 81.1 / 女 85.4、采集规模 3,633 款/9.1 亿件/1,297 万条、
 *       观察期 2018–2021 趋势调整至 2024-12-31、养老类业务表 = 95% CI 下限 + 下调死亡率、
 *       高龄外推起点 81–85 岁选点、粗发生率 0–85 岁
 *     - 逐岁 qx：未取得（补采后按双独立转载逐值交叉落库；双源不一致即中止登记——
 *       scripts/fetch-life-table-2025.mjs 补采流程②，采样报告归档仓外 tmp-sweepdrv）
 */
/** 生命表性别两键（生物学性别分表——非 PensionGenderGroup 退休制度人群组；
 *  制度组→表键映射见 lifeTableSexOf）。 */
export type LifeTableSex = "male" | "female";

/** 分性别逐岁 qx（死亡率，小数 0–1 精算原生单位——有意不存千分率：与
 *  ACCOUNT_CREDIT_RATES「存百分数」裁定不同族并登记，qx 无用户输入面是纯数据表，
 *  避免消费点二次换算；index = 整岁年龄 0…LIFE_TABLE_AGE_MAX；lx 不入库——l 链在
 *  lifeExpectancy 内递推，只存 qx 一份真源防 qx/lx 双源漂移）。
 *  **置空态先行**（p22b-spec §2.2）：数组 [] 时 lifeExpectancy / survivalProbability
 *  返回 NaN、LIFE_TABLE_READY = false，两档展示零渲染（结构/常量/函数先行可合入）；
 *  补采脚本双源交叉产出后整表替换（0…105 逐岁 106 值，实采末档不同则同步改
 *  LIFE_TABLE_AGE_MAX 并刷新组 R 断言）。 */
export const LIFE_TABLE_2025: Readonly<Record<LifeTableSex, readonly number[]>> = {
  male: [],
  female: [],
};

/** 表末档整岁年龄（提案默认 = 第三套 0–105 惯例外推，中置信；补采按实采末档校正——
 *  组 R 按本常量核对而非硬编码 105，实采 0–100/0–106 皆按实采登记）。 */
export const LIFE_TABLE_AGE_MAX = 105;

/** e₀ 校准锚（编制方解读：0 岁预期余命 男 81.1 / 女 85.4——注意其为第四套整体口径，
 *  未必等于养老类业务表；养老类表死亡率被下调 → e₀ 方向应 ≥ 解读值。组 R 校准断言
 *  按「方向断言 + 量级 ±2 岁」双档设计，不做紧等值——紧等值 ±0.1 变体已否决，
 *  p22b-spec §2.5）。 */
export const LIFE_TABLE_ANCHOR_E0 = { male: 81.1, female: 85.4 } as const;

/** 生命表数据就绪（确定性派生常量——表置空态 / 行数不一致 / 行数 ≠ MAX+1 均为
 *  false；两档 UI 消费方据此零渲染。禁 Date.now()——全仓确定性铁律，本常量是
 *  编译期静态判定，逐字节可复现）。 */
export const LIFE_TABLE_READY =
  LIFE_TABLE_2025.male.length > 0 &&
  LIFE_TABLE_2025.female.length > 0 &&
  LIFE_TABLE_2025.male.length === LIFE_TABLE_2025.female.length &&
  LIFE_TABLE_2025.male.length === LIFE_TABLE_AGE_MAX + 1;

/** 退休制度人群组 → 生命表表键映射（纯函数；female55 / female50 两个退休制度组共用
 *  女性表——生命表只有生物学性别两表，与退休年龄制度分组正交）。 */
export function lifeTableSexOf(group: PensionGenderGroup): LifeTableSex {
  return group === "male" ? "male" : "female";
}

/** 预期余命 e_age = Σ_{k=0..MAX−age} l_{age+k} ÷ l_age（l 链由 qx 递推：l₀ = 1、
 *  l_{x+1} = l_x × (1 − qx_x)；末档开放区间按 qx 闭 1 处理——l_{MAX+1} = 0 显式置零，
 *  补采入库时末档 qx 存 0–1 皆可，本函数统一收口）。
 *  域外 age → NaN 契约（调用方显式判性，rateAt 先例同族）：非整数 / 越 [0, MAX] /
 *  表置空态或形状不一致一律 NaN。确定性纯函数——禁读时钟、禁读全局态。 */
export function lifeExpectancy(sex: LifeTableSex, age: number): number {
  const table = LIFE_TABLE_2025[sex];
  if (!Number.isInteger(age) || age < 0 || age > LIFE_TABLE_AGE_MAX) return NaN;
  if (table.length !== LIFE_TABLE_AGE_MAX + 1) return NaN;
  // l 链递推（连乘即可——确定性、无 pow 要求）；逐值域校验 (0,1)（末档允许闭 1）
  const l = new Array<number>(LIFE_TABLE_AGE_MAX + 2);
  l[0] = 1;
  for (let x = 0; x <= LIFE_TABLE_AGE_MAX; x++) {
    const qx = table[x];
    const valid = x < LIFE_TABLE_AGE_MAX ? qx > 0 && qx < 1 : qx > 0 && qx <= 1;
    if (!valid) return NaN;
    l[x + 1] = x < LIFE_TABLE_AGE_MAX ? l[x] * (1 - qx) : 0;
  }
  let sum = 0;
  for (let k = age; k <= LIFE_TABLE_AGE_MAX; k++) sum += l[k];
  return sum / l[age];
}

/** 到龄生存概率 P(to 存活 | from 存活) = ∏_{x=from..to−1} (1 − qx_x)。
 *  to ≤ from → 1（含相等的恒等退化）；域外 → NaN 契约：非整数 / 任一端越 [0, MAX] /
 *  表置空态或形状不一致一律 NaN（from = MAX 时 to > from 即域外 → NaN，
 *  末档后的存活概率无表值承载）。确定性纯函数。 */
export function survivalProbability(sex: LifeTableSex, fromAge: number, toAge: number): number {
  const table = LIFE_TABLE_2025[sex];
  if (!Number.isInteger(fromAge) || !Number.isInteger(toAge)) return NaN;
  if (fromAge < 0 || fromAge > LIFE_TABLE_AGE_MAX || toAge < 0 || toAge > LIFE_TABLE_AGE_MAX) return NaN;
  if (toAge <= fromAge) return 1;
  if (table.length !== LIFE_TABLE_AGE_MAX + 1) return NaN;
  let p = 1;
  for (let x = fromAge; x < toAge; x++) {
    const qx = table[x];
    // 参与连乘的段全为闭区间内段（x < toAge ≤ MAX → x < MAX），qx 域 (0,1)
    if (!(qx > 0 && qx < 1)) return NaN;
    p *= 1 - qx;
  }
  return p;
}

/** 社保养老金面板输入（业务切片，分享链接可携带；乘数与附加预留取自基础参数卡当前值） */
export interface PensionInputs {
  /** 当前年龄（16–70，整数） */
  currentAge: number;
  /** 预期退休年龄（40–75，整数；计发月数默认按对照表联动） */
  retireAge: number;
  /**
   * 想停止工作的年龄（P7/P0-1；与 retireAge 语义区分：retireAge = 金额驱动的
   * 预期退休年龄——校验、计发月数联动、yearsToRetire；本字段 = 停工时间口径——
   * 只驱动桥接期 bridgeYears / bridgeFundingNeeded，不参与任何金额计算）
   */
  targetRetireAge: number;
  /** 预期截至退休的累计缴费年限（0–50，整数；含已缴，不含视同缴费折算） */
  contribYears: number;
  /** 平均缴费基数指数（小数形式：0.6 ≈ 按社平工资 60% 缴费，1.0 = 恰好等于社平） */
  contribIndex: number;
  /** 个人账户余额估计（元；可在电子社保卡/当地社保 App 查询） */
  accountBalance: number;
  /** 未来记账利率假设（百分点，[0, 10]，默认 2）；应用于全部未发布年份——历史官方值
   * 见 ACCOUNT_CREDIT_RATES，当前锚下不进算路（pensionParams.ts §2.2 裁定注） */
  accountRatePct: number;
  /** 计发口径社会平均工资（元/月；默认取 PENSION_AVG_WAGE_ANCHOR_CNY） */
  avgMonthlyWage: number;
  /** 计发月数（默认按 PENSION_MONTHS_TABLE 随退休年龄联动，手动修改即解除） */
  monthsDivisor: number;
}
