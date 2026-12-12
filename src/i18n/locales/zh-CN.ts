/**
 * 简体中文语言资源（基准键表）。
 * 键结构是三份语言资源（zh-CN / zh-Hant / en）的共同契约：
 * - 任何键的增删必须三份文件同步修改；
 * - {{xxx}} 插值占位符名必须三份保持一致；
 * - 数据层的来源注释（taxTables / rentParams / regional 的 note 等长文本）
 *   属数据口径而非界面文案，暂不纳入多语言，统一以简中呈现；例外：透镜台账键
 *   （insights.lens.*）自 P20 起三语，数据层本体仍简中，一致性由 check-data 断言
 *   （P20 惯例推翻登记，scripts/check-data.mjs 组 M 钉住）。
 */
const zhCN = {
  app: {
    title: "财富自由规划工具",
    // L-15（2026-12-09）：浏览器标签页标题——App.tsx 随 i18n 初始化与语言切换写
    // document.title；index.html 静态 <title> 保持简中不动（JS 生效前的默认，与 PWA
    // manifest 一致）。键值暂与 app.title 同文：顶栏品牌名与标签页标题各持一键，
    // 日后分道改值互不牵连。
    docTitle: "财富自由规划工具",
    currencyLabel: "币种",
    colorBlindLabel: "色盲友好配色",
    colorBlindShort: "色盲",
    themeToDark: "切换到深色主题",
    themeToLight: "切换到浅色主题",
    languageLabel: "语言",
    wasmFailed:
      "计算核心加载失败：{{message}}。页面可正常浏览，但所有计算结果暂不可用；请刷新页面重试，或确认部署时 wasm 静态资源完整。",
    renderError: "页面渲染出现异常，该区域暂时不可用；点击重新加载恢复（已输入的参数保存于本页，刷新后恢复默认）。",
    reload: "重新加载",
    currencyNotice:
      "金额已按 1 人民币 = {{rate}} {{code}} 换算展示（汇率时点：{{time}}）；输入以展示币种填写、自动回写为人民币口径；所有公式与币种无关。",
    currencyFallback:
      "汇率暂不可用：仅切换货币符号，数值保持人民币口径；可稍后在「税务估算与多币种校验」面板重试获取。",
    footerDisclaimer: "本工具基于公开统计与简化假设，仅为规划参考，不构成投资建议。",
    footerPrivacy: "纯前端本地计算（Rust → WebAssembly），不采集、不上传任何数据。",
  },
  plan: {
    export: "导出",
    import: "导入",
    exported: "计划文件已导出",
    imported: "计划文件已导入",
    importFailed: "无法导入：文件格式或版本不受支持",
    print: "打印",
  },
  // P20 批 4 ④ 可打印报告（docs/p20-spec.md §3.2/§3.4）：18 键 ×3 语。消费侧 =
  // PlanReport.tsx（打印触发帧组装）+ PlanFileActions / App（共用组装函数）；预算登记：
  // report.title 入 check-i18n-budget 硬表（A4 标题行实测守成），其余 17 键入长文多行
  // 折行档豁免注（A4 报告文档宽度非 320 槽版面单行约束）。
  report: {
    title: "财富自由规划 · 计划报告",
    meta: "生成时间 {{time}} · 本地计算 · 引擎口径与数据时点见原理档案",
    dataNote: "本报告由浏览器打印管线生成，数值与屏幕读数同源。",
    secParams: "参数汇总",
    secFreedom: "自由刻度",
    secLife: "人生轨迹",
    secRisk: "风险实验室",
    secScenarios: "情景对比",
    secAssumptions: "关键假设",
    secNotice: "声明",
    thParam: "参数",
    thValue: "数值",
    mcNotRun: "未运行蒙特卡洛模拟",
    noScenarios: "无已存情景",
    lifeNotReady: "计算核心未就绪，请稍后重试",
    secLifeEmpty: "人生轨迹暂无读数",
    openAria: "计划报告文档",
    genFailed: "报告组装失败，已回退为普通打印",
  },
  units: {
    yuan: "元",
    yuanPerMonth: "元/月",
    yuanPerChild: "元/孩",
    yuanPerYear: "元/年",
    yearUnit: "年",
    ageUnit: "岁",
    wan: "万",
    wanUnit: "万元",
    localPerYear: "（本币）/年",
  },
  field: {
    errorRange: "请输入 {{min}} ~ {{max}} 范围内的数值",
  },
  basic: {
    outputTitle: "财富自由参考线（480 法则基线）",
    liveUpdate: "随输入实时更新",
    invalidRealReturn:
      "回报不高于通胀时无法算出参考线：请调高年回报率或调低通胀率。",
    summaryPrefix: "按当前参数，财富自由参考线约为",
    summaryPartChild: "含育儿预留",
    summaryPartHealth: "含健康预留",
    summaryPartMajor: "含重大投入预留",
    summarySuffixNone: "。",
    savePrefix: "每多攒",
    saveSuffix: "元，每月可多花 1 元。",
    rowMultiplier: "月开销 × 乘数",
    rowChildren: "育儿预留（{{children}} 孩）",
    rowHealth: "健康预留",
    rowMajor: "重大投入",
    rowTotal: "合计（参考线）",
    multTag: "省下 {{n}} 个月的量",
    multTagAria: "乘数达到 {{mult}}：相当于省下 {{n}} 个月的月开销",
    breakdownTitle: "构成明细",
    inputTitle: "基础参数",
    monthlyExpense: "每月开销",
    monthlyExpenseTooltip: "你在当前生活方式下的平均每月总支出，是整条参考线的锚点。默认值参考国家统计局城镇居民人均消费支出口径取整。",
    planChildren: "计划要孩子",
    planChildrenHint: "开启后每孩抚养成本一次性计入参考线",
    childCount: "孩子数量",
    childCountTooltip: "计划抚养的孩子人数；每人成本单独计入。",
    childCountHint: "0–17 岁累计抚养成本口径（养至刚年满 18 岁前），见「单孩成本」。",
    childCost: "单孩成本",
    childCostTooltip: "把一个孩子养到成年（报告口径为 0–17 岁累计，即养至刚年满 18 岁前）所需的总花费。",
    childCostHint: "多孩平均成本通常每多一孩约降 15%（视频口径默认忽略），可自行折算。",
    healthReserve: "终身健康预留",
    healthReserveTooltip: "为大病、长期护理等医疗支出一次性预留的金额，按需自定。",
    majorInvestment: "买房等重大投入",
    majorInvestmentTooltip: "购房首付、大额教育等一次性支出；不影响「乘数 × 月开销」部分，只做叠加。",
    majorInvestmentHint: "计划一直租房？可不填本项，将月租金计入每月开销。",
    // P16 §5 去术语改写（键级清单 zh-CN 基准；en / zh-Hant 同步；净键数变化 = 0）：
    // 核心页只说人话，术语（名义/实际/费雪/公式式）与完整口径归 principles 原理档案页
    coreParams: "回报与通胀假设（默认 4.5% / 2%）",
    coreTab: "回报与通胀",
    reserveTab: "子女·健康·买房",
    nominalReturn: "年投资回报率（未扣物价上涨）",
    nominalReturnTooltip: "投资在未剔除通货膨胀时的年化收益率，即理财产品通常展示的数字。",
    inflation: "通胀率（每年）",
    inflationTooltip: "物价每年上涨的速度；通胀越高，同样的钱未来能买到的越少。",
    realReturn: "扣除通胀后的回报率：",
    multiplierLine: "乘数（月开销的倍数）：",
    ruleOrigin:
      "按默认假设（回报 {{nominal}}、通胀 {{inflation}}），每 480 元本金支撑 1 元月开销——「480 法则」由此得名。",
    multiplierExactLabel: "更精确的乘数",
    criticalExactLabel: "按精确公式的参考线",
    // P16 §5：fisherNote 随「渲染点出核心页」迁 principles 区（键随迁，净 0）；
    // formulaRow 去术语改写
    formulaRow: "公式怎么算",
  },
  anatomy: {
    varNote: "{{sym}}＝{{name}}：该项贡献 {{term}}",
    escHint: "点击词条，看每一项怎么影响结果",
    lockedAria: "当前解构：{{name}}",
  },
  presets: {
    custom: "自定义",
    tagTitle: "消费构成（合计 {{total}} 元/月）",
    note:
      "「每月可放心花费」= 可投资资产 × 实际回报率 ÷ 12（永续提取口径：只动用收益、不动本金）；「回报杠杆年限」= 12 ÷ 实际回报率（= 480 乘数 ÷ 100），并非资产耗尽年限——在上述提取水平下资产永不耗尽（该结论在模型假设内成立；实际序列风险可破坏它，见提示）。",
    appliedHint: "已应用「{{name}}」画像参数",
    cancelHint: "再次点击取消该画像，基础参数将回落默认值",
    cancelled: "已取消「{{name}}」画像，基础参数回落默认值",
    names: {
      singleRenter: "单身租房",
      coupleNoKids: "无孩夫妻",
      familyOneKid: "一孩家庭",
      zenFrugal: "佛系低欲望",
    },
    breakdown: {
      food: "吃",
      housing: "住",
      transport: "行",
      communication: "通讯",
      other: "其他",
    },
    // P10 §7 新键（§3.4 子女预留折叠态文案：预设归因 / custom 态 +「启用」按钮）
    childFoldedPreset: "子女预留未启用（预设）",
    childFolded: "子女预留未启用",
    childEnable: "启用",
  },
  progress: {
    assetsLabel: "已有资产（选填）",
    assetsPlaceholder: "未填写",
    assetsTooltip: "你目前已经攒下的可投资资产；填写后在大字号旁展示相对参考线的进度环。",
    ariaLabel: "自由刻度进度环：已有资产约为参考线的 {{pct}}%",
    emptyHint: "填入已有资产，点亮第一档刻度",
  },
  advanced: {
    cardTitle: "高级估算与公式原理",
    syncSummarySynced: "已同步 {{count}} 项",
    syncSummaryEditable: "{{count}} 项可编辑",
    syncUnlock: "解除同步",
    groupPlan: "人生规划",
    groupHousing: "购房金融",
    groupAnalysis: "分析工具",
    tabsKbdHint: "估算面板：左右方向键切换标签；数字键 1/2/3 切换分组（输入框内不生效）",
    reverseTitle: "反向估算",
    // M-01 ⑤（docs/handover.md §9.4 第 6 项）：<480 en 页签短形态键；中文值 = 既有
    // 完整中文文案（短形态仅 html[lang="en"] 窄档渲染，zh 恒显完整标签，键集三语一致）
    reverseTitleShort: "反向估算",
    reverseDesc: "已有资产能支撑每月花多少",
    loanTitle: "贷款计算",
    loanTitleShort: "贷款计算",
    loanDesc: "月供、总利息与摊销表",
    rentalTitle: "买房收租",
    rentalTitleShort: "买房收租",
    rentalDesc: "年度净现金流与回本年限",
    mcTitle: "蒙特卡洛模拟",
    mcTitleShort: "蒙特卡洛模拟",
    mcDesc: "耗尽概率与财富分布",
    taxTitle: "税务估算",
    taxTitleShort: "税务估算",
    taxDesc: "多币种口径校验",
    accumulationTitle: "打工模拟",
    accumulationTitleShort: "打工模拟",
    accumulationDesc: "靠工资攒到目标需要多少年",
    pensionTitle: "社保养老金",
    pensionTitleShort: "社保养老金",
    pensionDesc: "退休后每月能领多少",
    scenarioTitle: "多情景对比",
    scenarioDesc: "命名保存参数并排对比",
    insightsTitle: "公式原理",
    insightsTitleShort: "公式原理",
    insightsDesc: "480 从哪里来：推导、假设与出处",
  },
  atlas: {
    // WF-03 四任务导航（docs/wf03-spec.md §6；13 键 ×3 语，键结构三语同构；
    // nav.* 兼作切换条 role=tab 可见名与页头标题，desc 为副行披露）
    nav: {
      label: "任务导航",
      freedom: "自由刻度",
      // M-01 ①（docs/handover.md §9.4 第 6 项）：一级导航 <480 en 短形态键——P10fix
      // §11.2 降档序④预留行随渲染接线补齐；中文值 = 完整中文文案（zh 恒显完整标签，
      // hasShortForm 判等后不引入包装 span）
      freedomShort: "自由刻度",
      freedomDesc: "我需要多少钱",
      life: "人生轨迹",
      lifeShort: "人生轨迹",
      lifeDesc: "我何时有机会退休",
      risk: "风险实验室",
      riskShort: "风险实验室",
      riskDesc: "我的计划承受得住变化吗",
      principles: "原理档案",
      principlesShort: "原理档案",
      principlesDesc: "为什么这样计算",
    },
    pro: {
      label: "专业模式",
      labelShort: "专业模式",
      desc: "原九面板工具直达入口",
      backLabel: "返回任务导航",
    },
    // P16 §3-1：migrate.notice 键三语退役（迁移气泡渲染点已删，App.tsx 原 :356-360；
    // C2 页签副行已自解释——p16-audit §7-C）
    // P10 §7 新键（L1 life 页 5 组新分段标签：规划 = 积累+养老组、资产 = 负债+收租组）
    lifeGroupPlan: "规划",
    // M-01 ③：<480 en L1 人生轨迹分段短形态（资产组 en 全称 "Assets" 自身即短，不设键）
    lifeGroupPlanShort: "规划",
    lifeGroupAsset: "资产",
    // P10 §7 新键（槽切换条通用两段标签：图 / 参数，跨 L4/K3/R4 复用）
    slotChart: "图表",
    slotParams: "参数",
    // M-01 ④：<640 en L4 槽条段短形态（图段 en 全称 "Charts" 自身即短，不设键）
    slotParamsShort: "参数",
    // 骨架修复轮新键（A1 显式回退横幅，红线 9——不支持零滚动的高度回退滚动并明示）
    scrollFallback: "视口高度有限，已切换紧凑视图。",
  },
  insights: {
    formulaTitle: "公式推导",
    formulaShort: "资产 = 月开销 × 12 ÷ 实际回报率（默认参数下乘数为 480）；推导与出处见提示。",
    // P16 三方验收 R2：原理档案页变体导语（全文展开态无提示钮，formulaShort 的
    // 「见提示」指向落空——R2 low finding；公式本体同值，仅去提示指向句）
    formulaLead: "资产 = 月开销 × 12 ÷ 实际回报率（默认参数下乘数为 480）。推导如下：",
    formulaBody1:
      "每年开销 X 需要的本金 = X ÷ r（r 为实际年回报率）——靠这笔本金每年的实际收益恰好覆盖开销、本金不动。",
    formulaBody2:
      "月开销 X 换算成年开销 12X 代入，即：资产 = 月开销 × 12 ÷ r。当 r = 2.5%（默认名义回报 4.5% − 通胀 2%）时，12 ÷ 0.025 = 480：每 480 元本金支撑 1 元月开销，「480 法则」由此得名。",
    formulaBody3: "总临界值再叠加三笔一次性预留：孩子数 × 单孩成本 + 健康预留 + 重大投入。",
    // P16 §5：fisherNote 自 basic 区随迁（渲染点出核心页，本页 E1 公式推导承载；
    // 键随迁 principles 区，净 0）
    fisherNote:
      "实际回报率按精确费雪式 (1+r_nom)/(1+π)−1 计算；近似式 r≈r_nom−π 仅供教学对照，两者差 ≈ π×实际回报率。",
    chainTitle: "假设链条：从存款利率到乘数 480",
    chainIntro:
      "回报假设的推导路径如下（数值自上而下逐步抬升）；每条附来源、年份、口径与核证等级——「视频口径」条目不参与本工具计算，仅供理解假设来源。",
    chainDeposit1y: "一年期定存挂牌利率",
    chainDeposit5y: "五年期定存挂牌利率",
    chainCoreInflation: "核心通胀（2025 年末时点）",
    chainSsf: "社保基金年均投资回报",
    chainAnnuity: "企业年金年均投资回报",
    chainFeeDrag: "基金到散户的综合损耗",
    chainNominal: "普通人名义回报（规划假设）",
    chainInflation: "长期通胀（规划假设）",
    chainReal: "长期实际回报（名义 − 通胀）",
    chainMultiplier: "对应乘数（12 ÷ 实际回报率）",
    tagOfficial: "官方核证",
    tagMedia: "媒体核证",
    tagVideo: "视频口径",
    // P20 批 3 ①：核证 Tag 第四档（assumptions.ts LensVerification snapshot 专属档——
    // FX 汇率快照不属三级核证体系；预算登记见 check-i18n-budget 豁免注，短标签不入硬表）
    tagSnapshot: "快照",
    anchorTitle: "直观换算锚点",
    anchorNote:
      "以下锚点按乘数 480（实际回报 2.5%）的算术演示给出，人民币口径；实际参数可自行调整，乘数随实际回报率变化。",
    anchorExpense1: "月开支 1 万 → 需要本金 480 万",
    anchorExpense2: "月开支 5,000 → 需要本金 240 万",
    anchorAsset1: "已有本金 4.8 万 → 每月可多花 100 元",
    anchorAsset2: "每多攒 480 元 → 每月可多花 1 元",
    marketTitle: "市场平均消费参考（2025 年）",
    marketNote:
      "口径为居民人均消费支出，含居住、医疗保健、教育文化娱乐三大类；本工具默认月开销 2,990 元/月即参考城镇口径取整。",
    childTitle: "分城市育儿成本参考",
    childShort: "0–17 岁全国平均 53.8 万元、养育至本科毕业约 68 万元（报告原文值，出处与勘误见提示）。",
    childNote1:
      "《中国生育成本报告（2024 版）》原文值：0–17 岁全国平均 53.8 万元；养育至本科毕业约 68 万元；孩次成本系数 1 : 0.79 : 0.60（二孩约 −21%、三孩约 −24%）；",
    childNote2: "相当于人均 GDP 的 6.3 倍，为报告所列国家中第二高（仅次于韩国 7.79 倍）。",
    childVideoNote1:
      "原视频称「全国 58 万 / 北京 100 万 / 上海 108 万 / 贵州 43 万最低 / 每多一孩约降 15%」，与报告原文不一致；贵州数值与「月均 2,543.84 元」未能复核——本面板采用报告原文值（视频口径不采纳）。",
    childVideoNote2: "「单孩成本」提示中的 −15% 为视频口径的保守简化，如需按报告口径可自行按 −21% 折算。",
    healthTitle: "医疗支出参考",
    healthShort: "视频估算未独立查证；保守区间 15–50 万（2024 年价格水平），口径与折算见提示。",
    healthNote1:
      "「一辈子约 20 万」「二线 15–30 万 / 一线 30–60 万」均为原视频估算、未独立查证（保守区间 15–50 万，2024 年价格水平）；",
    healthNote2:
      "等额不折现上限参考：6,454.4 元/年 × 80 年 ≈ 51.6 万，实际就医强度随年龄后移，中青年起点可明显低于上限。",
    strictTitle: "严格版与宽松版口径",
    strictBody:
      "严格版：要求资产永不缩水（只动用实际收益、不动本金）。对应本工具基础模式「财富自由参考线」与反向估算「每月可放心花费」的永续提取口径。",
    looseBody:
      "宽松版：允许资产在后期缓慢下降，换取更高的当期开销。对应蒙特卡洛面板「阈值带调整」与「余额比例」两类支取策略——可在模拟中观察耗尽概率与末年购买力的权衡。",
    evidenceTitle: "数据核证标注说明",
    evidenceShort: "官方核证 = 直读原文；媒体核证 = 两家以上独立媒体一致；视频口径 = 未独立查证。",
    // P10 §7 新键（原理档案 5 条目标签 E1–E5；docs/p10-spec.md §1.4 P1）
    entryFormula: "公式与口径",
    // M-01 ②（docs/handover.md §9.4 第 6 项）：<640 en P1 条目短形态键；中文值 = 完整
    // 中文（evidence 段 en 全称已短，三语同不设键）
    entryFormulaShort: "公式与口径",
    entryChain: "假设链条",
    entryChainShort: "假设链条",
    entryData: "数据与来源",
    entryDataShort: "数据与来源",
    entryEvidence: "医疗与证据",
    entryNotice: "声明",
    entryNoticeShort: "声明",
    evidenceNote1:
      "标注说明：「官方核证」= 官方原文页面已直读；「媒体核证」= 官方发布数字经两家及以上独立媒体转载核对一致；「视频口径」= 仅见于原视频或属分析假设、未找到独立权威来源。",
    evidenceNote2: "各条年份与口径以行内标注为准；查证记录见 docs/research-video-data.md。",
    // P11 §3.3 新键（数据时效三档 + 复核受限 + E5 清单；docs/p11-spec.md §3）
    freshnessSoft: "数据为 {{year}} 年度口径",
    freshnessHard: "该数据已落后官方最新发布",
    freshnessSoftDetail: "本值基于 {{year}} 年度官方数据，最新发布窗口约 {{due}}；复核于 {{checked}}。",
    freshnessHardDetail: "官方已于 {{date}} 发布 {{newValue}}，当前展示值为 {{oldValue}}（{{year}} 年度）。",
    freshnessRestricted: "复核受限：最新官方发布未能核验，以在案口径展示",
    freshnessListTitle: "数据时效清单",
    // P20 批 1-B ② 模型卡 v0.2 七节结构化（删 modelBody / modelLimits；「已知限制」
    // 与 docs/handover.md §6 在册缺陷对齐：M-10 税表、敏感性单变量、长寿固定年限、养老金两层简化）
    modelTitle: "模型卡 · v0.2",
    modelPurpose: "用途与定位：个人教育性规划与情景比较工具；输出用于理解假设后果，不作为现实决策的唯一依据。",
    modelMethod: "方法：确定性现金流递推与生命周期装配（含养老金两段式桥接）；蒙特卡洛支持正态与历史自助两种回报生成、三类支取策略与序列对照。",
    modelIo: "输入与输出：输入包括家庭现金流、年龄、资产负债、回报与通胀假设、人生事件、税务与多币种；输出包括确定性轨迹、概率分布、耗尽与回撤风险、目标达成率与缺口。",
    modelBoundaries: "适用边界：面向个人生命周期规划的教育性测算；结果对输入假设敏感，参数或口径变更会使历史读数不可比（模型变更必须保留版本与回归算例）。",
    modelKnownLimits: "已知限制：境外税表（JP/SG/AU/CA）为 2025 口径且复核受限；敏感性为单变量分析；长寿风险以固定年限表达、未接入生命表；养老金为两层简化公式，不含记账利率与计发基数增长。",
    modelNotDo: "不做什么：不构成投资、税务或法律建议；不预测市场、不推荐任何产品；无账户体系、无后端，不上传任何数据。",
    modelDataNote: "数据时点：全部台账数值带核证等级与时效判据；三级核证说明见「假设链条」，逐文件时效见「数据时效清单」。",
    // P20 批 5 ⑤ 独立推导对账（E1 page 变体尾页；docs/p20-spec.md §4.2/§4.4）：骨架 9 键 +
    // 算例名 8 键。锚点数据层单源 src/data/reconciliation.ts（金额数字不入键——数字承载于
    // 数据层 fields[].anchor 与 inputNote）；check-i18n-budget 登记留待收口轮。
    reconTitle: "独立推导对账",
    reconIntro: "锚点由仓库门禁逐条断言钉住；本机实测由你打开页面时的计算核心当场复算，差值 ≤ 0.01 元视为一致。",
    reconInput: "输入",
    reconAnchor: "独立推导锚点",
    reconEngine: "本机引擎实测",
    reconMatch: "一致（差 ≤ 0.01 元）",
    reconMismatch: "不一致——请勿采信本页读数",
    reconRun: "复算本机引擎",
    reconRunning: "复算中…",
    reconCaseL1: "算例 · 提前退休与养老金桥接",
    reconCaseL7: "算例 · 大额购房推迟达标",
    reconCaseL8: "算例 · 育儿支出窗口",
    reconCaseL10: "算例 · 收入逐年增长",
    reconCaseL11d: "算例 · 养老金计入后达标（修复前曾误报缺口 175,465.53 元）",
    reconCaseL11f: "算例 · 停工后的耗尽计划",
    reconCaseL12: "算例 · 事件重叠年合并",
    reconCaseL13: "算例 · 全要素组合",
    // P20 批 2 ①（假设透镜三语基建；docs/p20-spec.md §1.2/§1.4）：骨架 6 + 台账 13×5 = 71 键。
    // 台账 value/source/year/scope（chainRef 指向者）与 insights.ts 被引用条目逐字相等——
    // scripts/check-data.mjs 组 M 断言钉住（防双源漂移）；预算登记：lens.open 入
    // check-i18n-budget 硬表插值档，其余 70 键入长文多行折行档豁免注。
    lens: {
      open: "查看「{{name}}」的默认值依据",
      title: "默认值依据",
      sourceLabel: "来源",
      yearLabel: "年份 / 时点",
      scopeLabel: "口径",
      limitLabel: "局限与注意",
      // 1 月开销——zh-CN 逐字取 insights.ts INSIGHT_MARKET_ENTRIES[1]
      lensMonthlyExpense: {
        value: "2,989 元/月（35,869 元/年）",
        source: "国家统计局《2025 年居民收入和消费支出情况》（2026-01-19 发布，官方原文已直读）",
        year: "2025",
        scope: "城镇居民口径；本工具默认月开销 2,990 元/月即参考此口径取整",
        limit: "折月值为年值 ÷ 12 的派生算术（官方仅发布年值）；城镇口径非全国口径",
      },
      // 2 名义回报——zh-CN 逐字取 insights.ts chainNominal（组 M 断言范围）
      lensNominalReturn: {
        value: "4%–4.5%（本工具默认 4.5%）",
        source: "规划假设（原视频）",
        year: "—",
        scope: "无单一权威来源的分析性假设；量级与多资产组合长期历史收益的一般区间一致",
        limit: "分析性规划假设，非文献结论；请按自身组合与风险偏好调整",
      },
      // 3 通胀——zh-CN 逐字取 insights.ts chainInflation（组 M 断言范围）
      lensInflation: {
        value: "2%（本工具默认 2.0%）",
        source: "规划假设（原视频）；已核证实际值：国家统计局历年 CPI（2022 +2.0%、2023 +0.2%、2024 +0.2%、2025 全年持平）",
        year: "2022–2025",
        scope: "四年算术均值 ≈0.6%；视频的「约 2%」高于近年实际，作为长期规划假设属偏保守（稳健方向）",
        limit: "近年实际 CPI 显著低于假设，偏差方向保守（稳健）；高通胀环境下需重新评估",
      },
      // 4 单孩成本——取值源 INSIGHT_CHILD_COST_REGIONS[0]（53.8 万）；580,000 勘误入 limit
      lensCostPerChild: {
        value: "53.8 万元（0–17 岁全国平均）",
        source: "育娲人口研究《中国生育成本报告（2024 版）》（经央广网转述核证）",
        year: "2024",
        scope: "报告原文值：0–17 岁累计抚养成本全国平均；养育至本科毕业约 68 万元",
        limit: "本工具默认 580,000 元为视频口径示例值（报告原文为 53.8 万）——两者有意并存：示例值可编辑，禁静默替换（data-dictionary §4 禁则）",
      },
      // 5 健康预留——zh-CN 逐字取 insights.ts INSIGHT_HEALTH_ENTRIES[1]
      lensHealthReserve: {
        value: "约 20 万（保守区间 15–50 万）",
        source: "原视频估算",
        year: "2024 年价格水平",
        scope: "终身口径估算，无官方终身支出口径；等额不折现上限参考：6,454.4 元/年 × 80 年 ≈ 51.6 万，实际就医强度随年龄后移，中青年起点可明显低于上限",
        limit: "视频口径未独立查证，仅供理解假设来源；请按自身健康状况与就医计划修改",
      },
      // 6 重大投入——工程默认，新写（无外部来源）
      lensMajorInvestment: {
        value: "0 元（默认值）",
        source: "无外部来源（工程默认）",
        year: "—",
        scope: "购房首付、大额教育等一次性支出预留，由用户自行填写；默认 0 即不计入参考线",
        limit: "工程默认，无外部数据来源；金额完全按个人计划填写",
      },
      // 7 孩子数——工程默认，新写（首屏参考线 = 2,990 × 480 + 200,000）
      lensChildCount: {
        value: "0 个（默认值）",
        source: "无外部来源（工程默认）",
        year: "—",
        scope: "首屏默认不计划要孩子；参考线口径 = 2,990 × 480 + 200,000（1,635,200 元）",
        limit: "工程默认，无外部数据来源；计划要孩子时开启「计划要孩子」并填写孩子数量与单孩成本",
      },
      // 8 社平工资锚——zh 取 pensionParams.ts:57-62 注释口径压缩
      lensPensionWage: {
        value: "10,787 元/月（129,441 元/年 ÷ 12 取整）",
        source: "国家统计局《2025 年城镇单位就业人员年平均工资情况》（2026-05-15 发布，官方原文直读）",
        year: "2025",
        scope: "全国城镇非私营单位年平均工资折月锚点；基础养老金「计发口径社会平均工资」默认值",
        limit: "私营单位口径 71,590 元/年（约 5,966 元/月）显著更低；各省市养老金计发基数不同，请按当地人社部门公布值修改",
      },
      // 9 计发月数——zh 取 pensionParams.ts:23-26 压缩
      lensPensionMonths: {
        value: "60 岁 → 139 个月",
        source: "国发〔2005〕38 号附表（60 岁档经人社部公开解读报道独立印证）",
        year: "2005（附表口径）",
        scope: "计发月数对照表：60 岁 139 / 55 岁 170 / 50 岁 195（仅收录面板可选三档；手动修改计发月数即解除联动）",
        limit: "2005 年表定口径未随延迟退休调整；50/55 岁档为通行表值，待对照法规原文复核",
      },
      // 10 缴费基数指数——zh 取 defaults.ts:193 注释压缩
      lensContribIndex: {
        value: "0.6（默认值）",
        source: "多数省份缴费基数下限口径（各地社保缴费规则整理）",
        year: "—",
        scope: "缴费基数指数 = 历年缴费基数相对当地社平工资的平均倍数；0.6 ≈ 按社平的 60% 缴费，1.0 = 恰好等于社平",
        limit: "按本人缴费工资核定的简化口径；实际核定以当地社保经办机构口径为准",
      },
      // 11 回报波动 σ——新写规划假设（σ 无权威单一来源入 limit）
      lensReturnVol: {
        value: "回报 σ 12% / 通胀 σ 1%",
        source: "规划假设（无单一权威来源）",
        year: "—",
        scope: "蒙特卡洛与积累模拟的年度波动率假设（正态生成口径；MC 与积累面板两处同值）",
        limit: "σ 无权威单一来源；12% 量级参照宽基股指长期波动，不代表未来实际波动",
      },
      // 12 贷款利率——zh 取 defaults.ts:104 注释原文入局限
      lensLoanRate: {
        value: "3.9%（年利率）",
        source: "常见房贷参考占位值（待数据研究员校准）",
        year: "—",
        scope: "贷款测算面板默认年利率；买房收租面板贷款利率同值",
        limit: "占位值：利率/年限为常见房贷参考，待数据研究员校准；请按实际贷款合同利率修改",
      },
      // 13 汇率快照——zh 取 defaults.ts:229/:232-246（snapshot 专属档）
      lensFxSnapshot: {
        value: "离线汇率快照（CNY 基准，六币种）",
        source: "open.er-api.com 公开端点实拉核验",
        year: "接口时点 2026-11-20",
        scope: "仅收录 CURRENCIES 六币种；实时获取失败或超时时回退使用",
        limit: "离线快照随实施时点冻结；刷新汇率可获取实时值，换汇决策请以实时汇率为准",
      },
    },
  },
  pension: {
    formulaNote:
      "简化两层公式：基础养老金 ≈（社平工资 + 社平工资 × 缴费基数指数）÷ 2 × 缴费年限 × 1%；个人账户养老金 = 账户余额按未来记账利率（默认 2%/年，可改）复利至退休后 ÷ 计发月数。社平工资与缴费指数不做逐年增长假设；历史官方利率 2016–2025 见台账；不含未来缴费增量与领取段利息（简化口径，见下方免责）。",
    currentAge: "当前年龄",
    currentAgeTooltip: "用于推算距退休的年数；仅做年限推算，不构成任何社保待遇承诺。",
    retireAge: "退休年龄",
    retireAgeTooltip:
      "预期办理退休的年龄；计发月数默认按对照表联动（60 岁 = 139、55 岁 = 170、50 岁 = 195 个月），手动修改「计发月数」即解除联动。",
    retireAgeDelayNote:
      "官方口径：男职工延迟至 63 岁、女职工（原 55/50）58/55 岁，2039 年到位；弹性提前/延迟各 ≤3 年，最低缴费年限 2039 年起 20 年——全文见「想停止工作的年龄」提示。",
    targetRetireAge: "想停止工作的年龄",
    targetRetireAgeTooltip:
      "你计划停止工作的年龄（非领取养老金年龄）。官方延迟退休口径（docs/research-retirement-models.md §1，《办法》2024-09-13 受权发布）：2025-01-01 起渐进式延迟——男职工 60→63 岁、女（原 55）55→58 岁，每 4 个月出生批次延迟 1 个月、上限 36 个月；女（原 50）50→55 岁，每 2 个月出生批次延迟 1 个月、上限 60 个月；2039 年到位。达到最低缴费年限后可弹性提前最多 3 年（不低于原法定年龄），协商一致可弹性延迟最多 3 年（第三条）；2030 年起最低缴费年限每年提高 6 个月、2039 年起为 20 年（第二条）。停工早于起领的年数即桥接期，须按全额月开销备资。",
    bridgeTitle: "停工 → 起领桥接段",
    bridgeYearsLabel: "桥接期年数",
    bridgeFundingLabel: "桥接期需备资金",
    bridgeNote:
      "桥接期 = 停工年龄到养老金起领年龄之间（无工资、无养老金），按 480 乘数 × 全额月开销备资；一次性预留（健康/子女/重大投入）已计入下方「领取后」参考线、不在桥接段重复计入，两段相加即真实总需；乘数口径对有限年限支取偏保守（多备）。",
    contribYears: "缴费年限（截至退休）",
    contribYearsTooltip: "预期截至退休的累计缴费年限估计（含已缴）；视同缴费年限请自行折算后填写。",
    contribIndex: "缴费基数指数",
    contribIndexTooltip:
      "历年缴费基数相对当地社平工资的平均倍数（小数：0.6 ≈ 按社平的 60% 缴费，1.0 = 恰好等于社平）。多数省份下限 0.6、上限 3。",
    accountBalance: "个人账户余额估计",
    accountBalanceTooltip:
      "当前「养老保险个人账户储存额」估计值；可在电子社保卡 / 当地社保 App 查询后填入。",
    // P22-A3 个人账户记账利率（未来年份假设，百分点；历史官方摘要随提示携带）
    accountRate: "未来记账利率",
    accountRateTooltip:
      "个人账户每年的记账利率假设（应用于全部未发布年份）。官方历史值：2016=8.31%、2017=7.12%、2018=8.29%、2019=7.61%、2020=6.04%、2021=6.69%、2022=6.12%、2023=3.97%、2024=2.62%、2025=1.50%；2026 年度值待人社部、财政部年度通知发布。未来年份按此假设复利至退休；2016 年前（各省参考一年期存款利率约 2%–3%）与未发布年份同走本缺省值。历史利率不参与计算——填入的余额已含历史增值，模型不重建历史。",
    avgWage: "计发口径社会平均工资",
    avgWageTooltip:
      "基础养老金公式中的「上年度社平工资」；默认为城镇非私营口径锚点，与各省「养老金计发基数」口径不同、估算结果或偏高（口径差异见随附说明）。",
    monthsDivisor: "计发月数",
    monthsDivisorTooltip:
      "个人账户养老金的除数（附表口径：60 岁 139、55 岁 170、50 岁 195 个月）；默认按退休年龄联动，手动修改即解除。",
    monthsSyncedHint: "计发月数当前按退休年龄联动数据层对照表；手动修改即解除联动。",
    monthsResync: "恢复按退休年龄联动",
    monthlyPension: "预计月养老金",
    basicPart: "其中：基础养老金",
    accountPart: "其中：个人账户养老金",
    yearsToRetire: "距退休年限",
    monthsUsed: "计发月数",
    monthsUnit: "个月",
    adjustedTitle:
      "养老金领取后·调整后参考线",
    adjustedExpense: "调整后月开销",
    adjustedCritical: "调整后财富自由参考线",
    coverage: "养老金覆盖率（月养老金 ÷ 月开销）",
    coverageNote:
      "估算为退休时点值：未含社平工资增长与账户增值；覆盖率超过 100% 表示养老金已覆盖全部月开销。",
    coverageFull: "预计养老金已覆盖当前全部月开销",
    disclaimer: "简化估算，不构成社保咨询；实际待遇以社保经办机构核算为准。",
    estimateNotCertified: "本页为简化估算，非社保经办核定结果；政策与参数口径截至 2025-12。",
    // P22 收尾：机关事业单位「中人」过渡性养老金口径提示（简化公式不含视同缴费年限折算）
    transitionalNote:
      "2014 年 10 月前参加机关事业单位工作的人员另有「过渡性养老金」（视同缴费年限折算），本页简化公式未包含——该人群估算结果偏低，请以社保经办机构核算为准。",
    // P22-A2 法定退休年龄推演行（出生年月/性别组为组件本地态；键消费点见 PensionPanel 参数页 1 推演块）
    birthYear: "出生年",
    birthMonth: "出生月",
    genderGroup: "性别组",
    genderMale: "男职工",
    genderFemale55: "女（原55）",
    genderFemale50: "女（原50）",
    legalAgeResult:
      "推演法定领取年龄：{{years}} 岁 {{months}} 个月（弹性提前至 {{min}} 岁、弹性延迟至 {{max}} 岁）",
    fillLegalAge: "填入领取",
    notInRange: "不在推演范围",
    legalAgeFloorTip:
      "非整岁（如 60 岁 3 个月）退休的计发月数暂无全国统一表档，属政策真空；填入领取按整岁下限查表（60 岁 3 个月按 60 岁 → 139 个月）。简化估算，实际以经办核定为准。",
    // P22-B B1 生命表 a/b 档（第四套《经验生命表(2025)》养老类业务表，金规〔2025〕21号
    // ——展示 INFO 级零算路；表置空态先行合入，补采后行随 LIFE_TABLE_READY 渲染；
    // 键消费点见 PensionPanel 推演块参考行；两键均折行档不入预算）
    lifeExpectancyRef:
      "生命表参考：{{sexLabel}} {{age}} 岁按养老类业务表预期余命约 {{le}} 年（至约 {{toAge}} 岁）",
    lifeTableNote:
      "生命表口径注：参考值来自《中国人身保险业经验生命表（2025）》养老类业务表（金规〔2025〕21号，2026-01-01 施行），为保险人群经验死亡率口径——整体低于国民平均（偏长寿），宜作长寿风险上限参考而非中位预期；国民对照：七普人均预期寿命 78.6 岁（2020）。不构成保险或精算建议。",
    // P22-C 提前 vs 延迟三卡对比（领取年龄扫描 calcPension 现算；段标题入 seg 第三档
    // ——claimCompareTitle 入预算硬档，其余折行档/短标签豁免）
    claimCompareTitle: "领取对比",
    claimCompareIntro:
      "弹性窗口内三种领取年龄的月养老金对比（按当前参数现算）：最早领取月额低但领取年数长，最晚领取月额高但起步晚——结合自身健康状况与用款节奏选择。",
    compareEarliest: "最早领取",
    compareLegal: "法定领取",
    compareLatest: "最晚领取",
    claimCompareRun: "测算对比",
  },
  // P22-B B2 个人养老金账户层（第三支柱独立显示块，键消费点见 PensionPanel 结果槽尾
  // 独立块；pp.annualContribution / pp.marginalRate / pp.returnPct 三字段标签入
  // check-i18n-budget 硬行 [10,10,21]，其余键为 tooltip / 读数标签 / 折行注豁免档）
  pp: {
    title: "个人养老金（第三支柱）",
    enable: "计入本面板显示",
    annualContribution: "年缴金额",
    annualContributionTooltip:
      "每年可缴存并税前扣除的金额（限额 12,000 元/年——财政部、税务总局公告 2024年第21号；人社部发〔2024〕87号起全国实施）。按年末缴入、按收益率假设复利积累至退休；当年实际缴存低于限额时按实际额计入。",
    marginalRate: "边际税率档",
    marginalRateTooltip:
      "你工资薪金适用的个税边际税率档（综合所得年度税率表 3%–45% 七档，档位选择而非按收入推算）。年节税 = 年缴 × 本档税率（档内简式口径）；若 12,000 元缴费使你跨过税率档边界，实际节税以汇算清缴为准（跨档简式会高估）。边际税率 3% 档人群：节税 3% 恰被领取税 3% 抵消、净优势为负——纯锁流动性，不划算。",
    returnPct: "账户收益率假设",
    returnPctTooltip:
      "个人养老金账户内自选产品（理财/基金/储蓄/保险）的年化收益率假设（默认 2%，可调）。独立假设字段——与社保个人账户记账利率（人社部、财政部官方年度计息）语义不同源，不复用、不联动；账户封闭至退休时点解锁。",
    balanceAtRetire: "退休时点账户余额",
    withdrawalTax: "领取税（3%）",
    netAmount: "税后可领净额",
    annualSaving: "年节税（档内）",
    totalSaving: "缴费期节税合计",
    netAdvantage: "净优势（名义合计）",
    sixConditionsTip:
      "本工具只建模主情形「达到领取基本养老金年龄」（退休时点解锁、全额单独按 3% 计税）。人社部发〔2025〕39号另列五种领取情形：完全丧失劳动能力、出国（境）定居、大额医药自付、领失业金满 12 个月、低保；资产可继承，按月/分次/一次性可变更——税率恒 3% 与方式无关，仅时点不同，本工具不逐一建模。",
    caliberNote:
      "个人养老金为独立第三支柱显示层：EET 税制（缴费税前扣除 / 投资暂不征税 / 领取单独按 3% 计税）。测算结果不并入上方社保养老金与覆盖率口径（两个制度口径不混合）；全部为名义值不折现，节税为档内简式（跨档以汇算清缴实际为准）。简化估算，不构成税务建议。",
  },
  common: {
    computing: "计算中…",
    nominalReturn: "名义回报率（年化）",
    nominalReturnTooltip: "投资在未剔除通货膨胀时的年化收益率。",
    inflation: "通胀率（年化）",
    inflationTooltip: "物价每年上涨的速度。",
    healthReserve: "健康预留",
    healthReserveTooltip: "为大病、长期护理等医疗支出一次性预留的金额。",
    majorInvestment: "重大投入",
    majorInvestmentTooltip: "购房首付、大额教育等一次性支出。",
    regionUrbanCn: "中国城镇",
    swipeHint: "左右滑动查看全部列",
    // P10fix §11.2 偏差登记（尺寸门禁降档序① 扩展）：共享参数单源化四组级布尔的锁标
    // aria / hint / 恢复钮三语键未新增 common.paramSync*——全部复用既有 mc.meanSync*
    // 三键（语义同文：跟随基础模式核心参数 / 点击解锁 / 恢复跟随核心参数，键值零改动；
    // 键域归属 common.* 待后续统一轮登记迁移）。A12 新键计数 = 5（atlas.nav.*Short）。
  },
  reverse: {
    totalAssets: "已有总资产",
    totalAssetsTooltip: "你目前拥有的可支配金融资产总额（不含自住房）。",
    childReserve: "子女预留",
    childReserveTooltip: "从总资产中划出、不参与「每月可花」计算的育儿专项资金。",
    syncButton: "与基础模式同步预留与回报假设",
    investable: "可投资资产",
    sustainableMonthly: "每月可放心花费",
    leverageYears: "回报杠杆年限",
    leverageTooltip:
      "契约口径：12 ÷ 实际回报率（百分点）= 480 乘数 ÷ 100，衡量回报率对资产寿命的杠杆；并非「资产只够花 N 年」——按临界值本金水平提取（即「每月可放心花费」），实际收益恰好覆盖全部支出，资产永不耗尽（在模型假设内成立；实际序列风险可破坏该结论）。",
    note: "「每月可放心花费」= 可投资资产 × 实际回报率 ÷ 12（永续提取口径：只动用收益、不动本金）；「回报杠杆年限」= 12 ÷ 实际回报率（= 480 乘数 ÷ 100），并非资产耗尽年限——在上述提取水平下资产永不耗尽（该结论在模型假设内成立；实际序列风险可破坏它）。",
    exampleLegend: "演示算例（视频推演口径）",
    exampleA: "算例 A：600 万 − 1 孩 70 万 − 健康 50 万",
    exampleB: "算例 B：600 万 − 0 孩 − 房 120 万",
    exampleApplied: "已填入「{{name}}」，回报假设同步为默认 4.5% − 2.0%；结果见下方。",
    exampleNote:
      "两个算例来自原视频的推演（演示口径，非官方文件）：视频的期望值按「净可投资额 ÷ 480 月」直除；本工具按永续提取口径计算（可投资资产 × 实际回报率 ÷ 12），默认回报假设（4.5% − 2.0%，实际 2.5%）下两种口径数值一致。",
    exampleBNote:
      "算例 B 原视频称结果约 0.9 万/月（含约 10% 的额外折让，来源无法复算）；本工具按同一口径如实给出 1.0 万/月，不按 0.9 万修正。",
    perpetuityWarning:
      "永续口径在模型假设内成立（实际回报恒正、支出随模型上行）；真实序列风险可破坏该结论——参照 Morningstar 2026 年度研究：30 年期、90% 成功率、股票权重 30%–50% 组合的起始安全支取率为 3.9%（固定实际支取基线，排除养老金等外部收入；历年数值随市场假设在 3.3%–4.0% 间浮动）。该数值基于美国市场假设，不构成任何环境下的保证值。",
    // P10 §7 新键（F8 反向卡双态切换「估算结果 ⇄ 编辑参数」；修订对照轮二⑧）
    viewResult: "估算结果",
    editParams: "编辑参数",
  },
  loan: {
    principal: "贷款金额",
    principalTooltip: "贷款本金，即一次性从银行借入的金额。",
    annualRate: "年利率",
    annualRateTooltip: "银行按年收取的利息比例；月利率 = 年利率 ÷ 12。",
    years: "贷款年限",
    yearsTooltip: "还清全部贷款所需的年数；年限越长，月供越低但总利息越高。",
    yearsHint: "1 ~ {{max}} 年（界面防误输入上限）",
    loanType: "贷款类型",
    loanCommercial: "商业贷款",
    loanHousingFund: "公积金贷款",
    commercialHint: "商业贷款利率随 LPR 与加点变化，请按最新报价填写。",
    housingFundHint: "公积金贷款利率通常低于商业贷款，请按当地公积金中心公布的最新利率自行修改「年利率」。",
    repayMethod: "还款方式",
    repayMethodHint: "等额本息：每月还款额固定；等额本金：每月本金固定、月供逐月递减",
    equalPayment: "等额本息",
    equalPrincipal: "等额本金",
    monthlyPaymentFixed: "每月月供（固定）",
    monthlyPaymentFirst: "首月月供（逐月递减）",
    totalInterest: "总利息",
    totalRepayment: "还款总额",
    colPeriod: "期次",
    colPayment: "月供",
    colPrincipal: "其中本金",
    colInterest: "其中利息",
    colRemaining: "剩余本金",
    period: "第 {{n}} 期",
    rowsNote: "共 {{total}} 期，此处展示前 12 期明细；等额本金后续每期月供递减、等额本息每期固定。",
  },
  rental: {
    cityParams: "城市参数",
    cityParamsHint: "选中即填充该城市的持有成本默认值（房价 / 租金请按实际填写）",
    tierPlaceholder: "选择城市分组…",
    cityEmpty: "城市参数预设（rentParams.ts）待数据研究员填充；以下参数均可手动填写，不影响计算。",
    tierHint:
      "{{tier}}：组内城市 {{cities}}；参考毛租金收益率区间 {{lo}}% ~ {{hi}}%（Numbeo，2026-11 读取）{{currencyNote}}",
    price: "房屋总价",
    priceTooltip: "购房时房屋的全部价格，贷款与首付都基于它计算。",
    monthlyRent: "月租金",
    monthlyRentTooltip: "该房屋在市场上能稳定获得的每月租金。",
    downPayment: "首付比例",
    downPaymentTooltip: "购房时一次性支付的比例，其余部分走贷款。",
    loanRate: "贷款利率（年化）",
    loanRateTooltip: "房贷的年化利率，按等额本息计算月供。",
    loanYears: "贷款年限",
    loanYearsTooltip: "房贷还清所需的年数。",
    vacancy: "空置率",
    vacancyTooltip: "一年中租不出去的时间占比，会按比例损失租金。",
    maintenance: "维护费率（年）",
    maintenanceTooltip: "每年用于房屋维修保养的成本，按房价的百分比估算。",
    propertyFee: "物业费",
    propertyFeeTooltip: "每月支付给物业的管理费。",
    otherCost: "其他年化持有成本",
    otherCostTooltip: "保险、装修摊销等每年固定发生的其他支出。",
    rentTax: "租金税率",
    rentTaxTooltip: "出租收入需要缴纳的税费比例，按有效租金计；无租金税地区可填 0。",
    monthlyPayment: "月供（等额本息）",
    annualNetCashFlow: "年度净现金流",
    paybackYears: "静态回本年限",
    paybackNever: "现金流非正，暂无法回本",
    breakdownTitle: "年度明细拆解",
    breakdown: {
      loanAmount: "贷款金额",
      downPayment: "首付",
      annualGrossRent: "年毛租金",
      annualVacancyLoss: "年空置损失",
      annualEffectiveRent: "年有效租金",
      annualRentTax: "年租金税负",
      annualMaintenance: "年维护成本",
      annualPropertyFee: "年物业费",
      annualOtherCost: "其他年化成本",
      annualLoanPayment: "年供款",
    },
    currencyNote: "；注意：预设计价币种为 {{currency}}。",
    note: "年度净现金流 = 年有效租金 − 租金税 − 维护费 − 物业费 − 其他持有成本 − 年供款；静态回本年限 = 首付 ÷ 年净现金流（未计房价涨跌与资金机会成本）。",
    waterfallAria:
      "收租年度现金流瀑布图：从年毛租金经空置、税费、维护、物业、其他成本与年供款逐项扣减到年净现金流",
    waterfallNote:
      "蓝色为起点 / 小计 / 终点柱（从零起可读数），绿涨 / 红跌（色盲友好模式下蓝 / 橙）为扣减柱，虚线连接前后柱的累计位；首付与贷款金额为一次性金额，不入年度现金流。",
  },
  tiers: {
    cnSection: "中国城市（按一线 ~ 四线分档）",
    intlSection: "国际城市（按 GaWC 2024 分组，不套用国内四档）",
    cnTier1: "一线城市",
    cnTier2: "二线城市",
    cnTier3: "三线城市",
    cnTier4: "四线城市",
    intlGlobal: "国际 · 全球金融中心",
    intlRegional: "国际 · 区域中心",
    gradingNoteShort: "中国城市按一线 ~ 四线分档，国际城市按 GaWC 2024 归组；默认值取代表城市，可手动微调。",
    gradingNote1:
      "分级口径：中国城市按一线 ~ 四线分档，参照第一财经·新一线城市研究所历年榜单与通行口径整理（成都、武汉等强二线城市归入二线档）；国际城市与国内城市生活成本与税制不同，不套用国内四档，按 GaWC（全球化与世界城市研究网络）2024 年分级归组——",
    gradingNote2:
      "Alpha++ 与 Alpha+（纽约 / 伦敦 / 东京 / 新加坡 / 迪拜）归入「全球金融中心」，Alpha 及以下 / 未入榜（吉隆坡 / 清迈）归入「区域中心」。分组默认值取代表城市数据，可手动微调。",
    representativeNote: "分组默认值取代表城市（{{city}}）数据；如需其他城市口径，请手动微调下方参数。",
    cityJoiner: " / ",
    exampleJoiner: " / ",
  },
  city: {
    北京: "北京",
    上海: "上海",
    深圳: "深圳",
    广州: "广州",
    成都: "成都",
    武汉: "武汉",
    东京: "东京",
    纽约: "纽约",
    伦敦: "伦敦",
    新加坡: "新加坡",
    迪拜: "迪拜",
    珠海: "珠海",
    海口: "海口",
    吉隆坡: "吉隆坡",
    桂林: "桂林",
    清迈: "清迈",
  },
  countries: {
    CN: "中国",
    US: "美国",
    GB: "英国",
    DE: "德国",
    JP: "日本",
    SG: "新加坡",
    AU: "澳大利亚",
    CA: "加拿大",
  },
  mc: {
    currentAssets: "当前资产",
    currentAssetsTooltip: "模拟起点：你现在拥有的投资资产总额。",
    annualSpend: "年支出（基期）",
    annualSpendTooltip:
      "当前（基期）年度总支出；自第 1 年起每年按通胀率上行（第 1 年支出即含第 1 年通胀样本）。",
    annualSpendMismatchHint: "与自由刻度「每月开销」×12（{{value}}/年）不一致",
    annualSpendSyncButton: "同步为 {{value}}（自由刻度每月开销 ×12）",
    returnMean: "名义回报率均值",
    returnMeanTooltip: "长期平均年化收益率（未剔除通胀）。",
    returnStd: "名义回报率标准差",
    returnStdTooltip: "收益的波动幅度：越大说明市场起伏越剧烈，极端好坏行情越多。",
    inflationMean: "通胀率均值",
    inflationMeanTooltip: "长期平均物价上涨速度。",
    inflationStd: "通胀率标准差",
    inflationStdTooltip: "通胀的波动幅度。",
    years: "模拟年限",
    yearsTooltip: "模拟未来多少年的资产走势。",
    yearsHint: "1 ~ {{max}} 年（界面防误输入上限）",
    paths: "模拟路径数",
    pathsTooltip: "用随机行情模拟多少条「人生剧本」；路径越多结果越稳定，计算越慢。",
    pathsHint: "1000 ~ 20000 条（默认 5000）",
    seed: "随机种子",
    seedTooltip: "随机数起点：同一种子 + 相同输入 → 结果完全可复现，便于核对与分享。",
    run: "运行模拟",
    running: "模拟计算中…",
    depletionLabel: "资产耗尽概率（任一年末资产 ≤ 0 的路径占比）",
    medianTerminal: "中位数终值",
    p5: "第 5 百分位（悲观）",
    p25: "第 25 百分位",
    p75: "第 75 百分位",
    p95: "第 95 百分位（乐观）",
    pathsYears: "{{paths}} 条 × {{years}} 年",
    chartNote:
      "横轴为年份、纵轴单位为「万」；图中五条线为蒙特卡洛模拟的逐年分位——粗线为中位数（P50）、绿色实线为第 25/75 百分位（四分位带）、灰色细线为第 10/90 百分位（ outer band），基于 50 条代表性抽样路径逐年排序计算。同一种子 + 相同输入 → 结果完全可复现（契约保证）。",
    placeholder: "还没有模拟结果——点击「运行模拟」，即可得到耗尽概率与期末财富分布。",
    emptySummary: "将模拟 {{paths}} 条路径 × {{years}} 年 · 均值 {{mean}}% · 波动 {{std}}%",
    emptySummaryBootstrap: "将模拟 {{paths}} 条路径 × {{years}} 年 · {{series}}",
    emptySteps: "设置参数 → 运行模拟 → 查看风险",
    companionLabel: "和刻度伙伴打招呼",
    returnMode: "收益模式",
    returnModeTooltip:
      "正态参数：按「均值 ± 标准差」的正态分布抽样（经典口径）。历史自助抽样：从所选指数的真实年度收益序列中有放回随机重抽（i.i.d.），保留真实历史的肥尾与偏度，但忽略年份顺序（不覆盖波动聚集等序列相关性）。",
    modeNormal: "正态参数",
    modeBootstrap: "历史自助抽样",
    bootstrapModeNote:
      "历史自助抽样模式下，「名义回报率均值 / 标准差」不参与计算（分布由所选序列决定）；通胀仍按正态分布抽样。",
    seriesLabel: "收益序列",
    seriesTooltip: "用于自助抽样的指数年度收益序列（有放回重抽，i.i.d.）；样本区间、口径与来源见提示详情。",
    indexCsi300: "沪深300（中国）",
    indexSp500: "标普500（国际）",
    // P11 §4 新序列显示名 + 债类口径键（三语同构；既有 seriesPriceOnly/seriesTotalReturn 零改动）
    indexCsi300Tr: "沪深300全收益（中国）",
    indexCba00101: "中债新综合财富（债券）",
    seriesNote: "{{name}}：{{firstYear}}–{{lastYear}} 年年度收益率，共 {{count}} 个样本（{{kind}}）；来源：{{source}}，拉取于 {{fetched}}",
    seriesPriceOnly: "价格指数（不含股息，略低估总回报）",
    seriesTotalReturn: "总回报（含股息再投资）",
    seriesTotalCoupon: "财富口径（含票息按月再投资）",
    placeholderBootstrap: "还没有模拟结果——选好收益序列后点击「运行模拟」，即可得到耗尽概率与期末财富分布。",
    chartNoteBootstrap:
      "横轴为年份、纵轴单位为「万」；图中展示 {{count}} 条代表性抽样路径（浅色细线）与逐年中位数（粗线）。收益样本取自所选指数年度序列的有放回重抽（i.i.d.，忽略年份顺序）。同一种子 + 相同输入 → 结果完全可复现（契约保证）。",
    strategy: "支取策略",
    strategyFixed:
      "固定实际支出（默认）",
    strategyThreshold: "阈值带调整",
    strategyPercent: "余额比例",
    thresholdExceedPct: "超带阈值",
    thresholdCutPct: "降支幅度",
    thresholdFallPct: "低于带阈值",
    thresholdRaisePct: "升支幅度",
    thresholdNoCutYears: "末段不降支年数",
    thresholdFreeze: "负收益年冻结上调",
    thresholdBandTooltip:
      "当年支取率 = 上年支取额 ÷ 年初资产。偏离初始支取率超过「超带阈值」时按「降支幅度」下调当年支出并接通胀，低于「低于带阈值」时按「升支幅度」上调；默认 ±20% / ±10%（文献最优解：更小的阈值或更大的降支幅度不再改善成功率）。",
    thresholdFreezeTooltip:
      "上一年回报为负且当年支取率高于初始支取率时，当年不进行通胀上调（名义冻结一年，无补涨）。",
    percentRealReturn: "实际回报假设",
    percentRealReturnTooltip:
      "把当前余额按年金化摊还到规划终点所用的长期实际回报假设；默认取「名义回报率均值 − 通胀率均值」（{{value}}%），可手动修改。实际回报假设每高 1 个百分点，初始支取约抬升 0.6–0.8 个百分点。",
    percentBoundTooltip:
      "支出地板：当年支出不低于上年支取额的该百分比（0 = 关闭，常见取 95；开启后重新可能出现中途耗尽）。支出上限：当年支出不超过首年实际摊还支出随通胀上行值的该百分比（0 = 关闭）。",
    percentFloor: "支出地板（占上年支取额 %）",
    percentCap: "支出上限（占首年实际摊还支出 %）",
    initialWithdrawalRate: "初始支取率",
    initialWithdrawalRateTooltip:
      "年支出（基期）÷ 当前资产；阈值带策略以它为锚定基准，余额比例型与它共同构成购买力参照。",
    withdrawalP5: "末年支取额第 5 百分位（悲观）",
    withdrawalMedian: "末年支取额中位数",
    withdrawalP95: "末年支取额第 95 百分位（乐观）",
    strategyNoteShort:
      "缺省与 fixed 均按通胀上调（等价固定实际支出），历史名「固定名义」已弃用；阈值带取文献最优参数 ±20% / ±10%；余额比例构造上不破产，购买力风险看末年支取额（全文见提示）。",
    strategyNote1:
      "支取策略正名：缺省与 fixed 均为按通胀样本逐年上调（等价固定实际购买力支出），历史名「固定名义」已弃用——数值口径从未改变。阈值带：文献最优参数 ±20% / ±10% / 末段 15 年不降支（更小的阈值或更大的降支幅度不再改善成功率）。余额比例：按实际口径年金化摊还到规划终点，构造上不破产，购买力风险看「末年支取额」分位数。",
    strategyNote2:
      "算术锚：资产 −25% 时同额支取的支取率由 4.00% 升至 5.33%——坏年前期的支取率反弹是序列风险传导的核心。",
    chartAria:
      "蒙特卡洛模拟图：{{paths}} 条路径模拟 {{years}} 年，耗尽概率 {{prob}}%、中位终值 {{median}}",
    doneAria: "模拟完成：资产耗尽概率 {{prob}}，中位终值 {{median}}",
    // P10 §7 新键（§4.3 MC 均值「跟随核心参数」锁标：aria / hint / 恢复联动按钮）
    meanSyncLockAria: "跟随核心参数，点击解锁",
    meanSyncHint: "跟随基础模式核心参数；锁态显示与运行值随核心参数同步",
    meanSyncRestore: "恢复跟随核心参数",
    // H-02 新键（2026-12-09：期初资产联动锁态 hint；锁标 aria / 恢复钮三语键复用
    // mc.meanSync* 同族——降档登记）
    assetsSyncHint: "跟随自由刻度已有资产；未填写时取参考线；解锁后可自填",
    // P12 §3.1 MC 面板四键（MDD 读数行 + 容忍阈值；复用 mc 命名空间）
    drawdownTitle: "最大回撤分布",
    drawdownTolerance: "回撤容忍阈值 %",
    drawdownBreach: "超限概率",
    drawdownNote: "按年末值计，年内更大回撤见压力情景",

  },
  pf: {
    // P12 §3.3 新键族（38 键 ×3 语 = 114 条 + stressAnnualCmp 有意扩键 1 条——A-4
    // 「2020 年度对照必注」的可执行承载，登记于实施报告 deliberate；命名空间 pf.
    // 短前缀——键名即 dist 成本，C-1 协同）
    title: "组合构建器",
    weightStock: "股票",
    weightBond: "债券",
    weightGold: "黄金",
    weightLinked: "通胀挂钩",
    weightSumOk: "合计 100%",
    weightSumErr: "合计 {{sum}}% ≠ 100%",
    corrTitle: "相关性（年度收益）",
    corrStockBond: "股 × 债",
    corrStockGold: "股 × 金",
    corrStockLinked: "股 × 挂钩",
    corrBondGold: "债 × 金",
    corrBondLinked: "债 × 挂钩",
    corrGoldLinked: "金 × 挂钩",
    corrReset: "恢复默认相关性",
    corrTip:
      "样本量 n=21（Fisher 95% 区间 [−0.72, +0.01]），点估计不稳定；金列为美元口径代理（黄金全球定价）；通胀挂钩为建模构念（境内无可投标的）。默认值取点估计，可向 0 方向调整（保守分散假设）。",
    expReturn: "组合期望 μ",
    vol: "组合波动 σ",
    caliberPlan: "规划假设口径",
    caliberHist: "历史复算口径",
    caliberTip:
      "双口径并列：历史均值受三个极端年支配严重偏乐观，规划默认为保守工程值；均非「预期收益」承诺。",
    apply: "应用到模拟叶",
    applyBootstrapBlock: "自助模式要求黄金与通胀挂钩权重为 0（无库内序列）",
    // F5（P12 双验收第 1 轮）：历史复算门控口径句——原复用 applyBootstrapBlock 系错
    // 状态归属（用户不在自助模式）；与 applyBootstrapBlock 同为长文折行档（豁免登记）
    histCaliberBlock: "历史复算口径对黄金与通胀挂钩不适用（无库内序列）",
    stressTitle: "历史压力情景",
    stress2008: "2008 型（全球金融危机）",
    stress2020: "2020 型（疫情 V 型）",
    stress2022: "2022 型（股债同跌）",
    stressShock: "冲击年 {{v}}",
    stressRecover: "约 {{years}} 年收复",
    stressUnrecovered: "至今未收复（距峰约 {{gap}}）",
    stressPeakValley: "年内峰谷 {{v}}",
    stressRecoverMonths: "约 {{months}} 个月收复",
    stressAnnualCmp: "年度口径对照 {{a}} / {{b}}（该情景年度无回撤）",
    stressNote: "纯收益口径（不含支取与通胀）；回撤按年末值计，年内更大回撤见模拟叶压力锚",
    doneAria: "组合期望 {{mu}}、波动 {{sigma}}",
  },
  accumulation: {
    currentAssets: "当前资产",
    currentAssetsTooltip: "模拟起点：你现在拥有的投资资产总额。",
    monthlyIncome: "税后月收入",
    monthlyIncomeTooltip: "到手月收入（税后口径）；月储蓄 = 月收入 − 月支出，可为负。",
    monthlyExpense: "月支出",
    monthlyExpenseTooltip: "当前生活方式下平均每月总支出；自第 1 年起随通胀上行。",
    expenseMismatchHint: "与自由刻度「每月开销」（{{value}}）不一致",
    expenseSyncButton: "同步为自由刻度每月开销（{{value}}）",
    targetValue: "财富自由目标值（基期）",
    targetValueTooltip: "判定「达成」的资产门槛；判定时按通胀逐年上调（第 t 年目标 = 该值 × 累计通胀因子）。",
    syncButton: "与基础模式同步临界值",
    syncedHint: "目标值当前与基础模式临界值实时联动；手动修改目标值即解除联动。",
    savingLine: "当前口径：月储蓄 = {{income}} − {{expense}} = {{saving}} 元/月",
    fiLabel: "财富自由达成概率",
    fiHint: "任一年末资产 ≥ 当年目标（目标随通胀上行）的路径占比",
    sustainYears: "存续验证年数",
    sustainYearsTooltip:
      "达标后再模拟 N 年「按全额月支出（随通胀上行）支取」的存续判定；0 = 关闭。首触达标 ≠ 达标后可持续：序列风险可在达标后立刻击穿计划——持续成功率只统计「达标且 N 年内存续」的路径。",
    sustainedLabel: "持续成功概率",
    sustainedHint: "达标且达标后 {{years}} 年支取存续的路径占比；N = 0 表示未度量",
    yearsTitle: "首达年限分布（整数年，仅统计达成路径；「—」表示无达成路径）",
    finalTitle: "期末资产分布（全部路径）",
    chartNote:
      "横轴为年份、纵轴单位为「万」；浅色细线为 {{count}} 条代表性抽样路径，粗线为逐年中位数，虚线为按通胀均值绘制的逐年目标（各路径的实际判定使用其自身通胀样本），实线为基期目标。同一种子 + 相同输入 → 结果完全可复现（契约保证）。",
    placeholder: "还没有模拟结果——点击「运行模拟」，即可得到达成概率与首达年限分布。",
    targetLineLabel: "目标",
    medianNarrative: "中位预计第 {{years}} 年达成",
    mode: "模拟模式",
    modeForward: "正向模拟",
    modeReverse: "反推储蓄",
    yearsToTarget: "目标年限",
    requiredSaving: "所需月储蓄",
    reverseNote:
      "闭式解口径：按「回报与通胀恒等于均值」的确定性推演，令第 {{years}} 年末资产恰好等于随通胀上行的目标值，反解所需月储蓄；负值表示当前资产已超前于目标、无需储蓄即可达成。",
    verify: "蒙特卡洛验证",
    verifyResult:
      "{{years}} 年内达成概率 {{pct}}%（{{paths}} 条路径，月储蓄 = {{saving}}）",
    verifyNote:
      "验证按「目标年限 = {{years}}、月储蓄 = {{saving}}」重跑蒙特卡洛；中位路径按几何均值复利（≈ 算术均值 − σ²/2），通常慢于确定性口径，达成概率低于 50% 属正常——差额即波动成本。",
    chartAria:
      "打工积累模拟图：{{paths}} 条路径模拟 {{years}} 年，达成目标概率 {{prob}}%",
  },
  seq: {
    title: "序列风险对照（确定性）",
    // M-01 ④：<640 en L4 序列段短形态键；中文值 = 完整中文
    titleShort: "序列风险对照（确定性）",
    modeRolling: "起点滚动",
    modeReorder: "三序对照",
    direction: "现金流方向",
    directionWithdrawal: "支取口径",
    directionAccumulation: "积累口径",
    windowYears: "滚动窗长（年）",
    initialRate: "初始支取率",
    annualSaving: "年储蓄（年末入金）",
    run: "运行对照",
    fateBest: "最好（起点 {{year}}）",
    fateMedian: "中位",
    fateWorst: "最差（起点 {{year}}）",
    terminalMultiple: "期末倍数",
    depletedYear: "第 {{year}} 年耗尽",
    originalOrder: "原始顺序",
    worstFirst: "坏年在前（升序）",
    bestFirst: "好年在前（降序）",
    note1:
      "确定性模拟：回报逐年取自所选序列、通胀置 0（名义 = 实际），无随机抽样。起点滚动模式：样本滚动窗口仅 {{count}} 个，结论为演示性质而非统计保证；",
    note2:
      "三序对照模式：升序 / 降序仅改变收益顺序（几何均值不变），期末差异全部来自顺序本身。序列口径沿用数据层标注。",
    chartAria:
      "序列风险命运曲线：最好、中位、最差三条逐年资产路径，{{count}} 个起点窗口 × {{years}} 年",
    doneAria: "序列对照完成：最好 {{best}}，中位 {{median}}，最差 {{worst}}",
    placeholder: "还没有运行对照——选好序列与口径后点击「运行对照」，即可看到不同起点的终值命运差异。",
  },
  scenario: {
    namePlaceholder: "情景名称，如：省吃版",
    nameLabel: "情景名称",
    save: "保存当前参数",
    saved: "已保存情景「{{name}}」",
    saveFailedFull: "场景库已满（上限 {{max}} 个），请先删除不再需要的情景",
    saveFailedStorage: "保存失败：浏览器本地存储不可用或已满",
    listTitle: "已保存情景（{{count}}）",
    listEmpty: "还没有对比情景——在上方命名保存当前参数，即可载入并排对比",
    load: "载入",
    loaded: "已载入情景「{{name}}」",
    delete: "删除",
    deleteConfirm: "确认删除该情景？删除后不可恢复。",
    deleted: "已删除情景「{{name}}」",
    versionMismatch: "无法载入（版本或数据不符）",
    compareTitle: "关键指标对比（确定性计算核心逐景复算）",
    // M-01 ⑥（docs/handover.md §9.4 第 6 项）：<640 en K3/K4 槽条段短形态键；中文值 = 完整中文
    compareTitleShort: "关键指标对比（确定性计算核心逐景复算）",
    spendRowNote:
      "首行「年支出（基期）」为各情景保存时的输入值（仅驱动蒙特卡洛模拟）；其余 8 行为确定性指标复算，不随该值变化——需比较耗尽概率时，可载入情景后运行蒙特卡洛。",
    metricCritical: "财富自由参考线",
    metricRentalNet: "收租年净现金流",
    metricPayback: "收租回本年限",
    metricPension: "预计月养老金",
    metricCoverage: "养老金覆盖率",
    metricNetIncome: "税后年收入",
    metricSustainable: "可持续月开销",
    metricSaving: "月储蓄（打工口径）",
    export: "导出图片",
    exportNote: "本地计算 · 不构成投资建议",
    exportDone: "对比图片已导出",
    exportFailed: "导出图片失败",
    exportCsv: "导出 CSV",
    exportCsvDone: "对比表 CSV 已导出",
    exportCsvFailed: "导出 CSV 失败",
    csvMetricHeader: "指标",
    overlaySwitch: "情景叠影",
    overlaySwitchShort: "情景叠影",
    overlayLegendBase: "基准路径",
    overlayLegendScenario: "情景路径",
    overlayChartAria: "基准与情景「{{name}}」资产路径叠影图（横轴年龄，纵轴期末资产）",
    overlayEmpty: "叠影暂不可用——先在上方保存情景",
    baseColName: "当前参数",
  },
  tax: {
    countryLabel: "国家 / 地区",
    countryHint: "税表按各国家/地区本币口径给出",
    grossIncome: "税前年收入（本币）",
    grossIncomeTooltip: "按所选国家/地区的本币口径填写的年度税前总收入。",
    manualRate: "简化有效税率",
    manualRateHint: "选「其他」时可手动输入简化的有效税率（实际缴税 ÷ 税前收入）",
    manualRatePlaceholder: "如 18（即 18%）",
    manualRateEmpty: "请先输入有效税率后再计算。",
    manualRateApplied: "按单档税率 {{rate}} 直接计税（无扣除额）。",
    disclaimer: "内置简化税率表，基于 2025 年公开税档，不构成税务建议。",
    otherDisclaimer: "「其他」使用手动有效税率近似，不代表该国/地区真实税制；{{disclaimer}}",
    tableMissing:
      "「{{country}}」税表数据待数据研究员填充（src/data/taxTables.ts 当前为占位空数组），暂无法计算；可改选「其他」手动输入简化有效税率。",
    taxableIncome: "应纳税所得额",
    taxAmount: "年税额",
    netIncome: "税后收入",
    effectiveRate: "有效税率",
    currencySectionTitle: "多币种与区域校验",
    other: "其他",
  },
  currency: {
    label: "币种",
    hint: "切换后全局金额前缀使用对应符号；所有公式与币种无关（乘数 × 月开销在任意币种下成立）",
    refreshRates: "刷新汇率",
    online: "在线获取",
    offline: "离线快照",
    rateUnavailable: "汇率待数据填充",
    rateLine: "1 {{base}} ≈ {{rate}} {{target}}",
    sourceLine:
      "来源：{{source}}{{offlineNote}}；数据时间：{{updated}}；本地获取：{{fetchedAt}}{{note}}",
    offlineNote: "（离线快照，实时获取失败或超时）",
    loadingRates: "汇率加载中…",
    cnyNotice: "默认参数以人民币口径给出，切换币种后请自行调整数值。",
    benchmarkBelow:
      "你的月开销明显低于{{region}}人均消费水平（约 {{anchor}} 元/月，{{year}} 年国家统计局口径），请确认口径一致（如是否含房租）。",
    benchmarkAbove:
      "你的月开销明显高于{{region}}人均消费水平（约 {{anchor}} 元/月，{{year}} 年国家统计局口径），请确认数值是否为高消费城市口径。",
    benchmarkNoticePrefix: "非阻断提示：",
    benchmarkInfoCny: "偏离检测按中国城镇人均消费口径（国家统计局）为锚，仅作提示、不阻断使用。",
    benchmarkEmpty: "区域人均消费参考（regional.ts）暂为占位空数据，偏离检测将在数据填充后自动启用。",
    engelLabel: "你的恩格尔系数（选填）",
    engelHint: "食品支出 ÷ 总支出，数值越低通常代表生活水平越高",
    engelPlaceholder: "选填，0 ~ 1",
    engelEmpty: "未填写，可选提供用于对照。",
    engelNoBenchmark: "你的恩格尔系数为 {{value}}；区域典型区间待数据填充。",
    engelCompare: "你的恩格尔系数为 {{value}}，{{position}}{{region}}典型区间 {{lo}} ~ {{hi}}（{{year}} 年口径）。",
    engelBelow: "低于",
    engelAbove: "高于",
    engelWithin: "处于",
    noTimestamp: "数据不可用",
  },
  sensitivity: {
    title: "月开销敏感性",
    // M-01 ⑦：<480 en hero 入口行短形态键；中文值 = 完整中文
    titleShort: "月开销敏感性",
    plusRow: "+{{pct}}%",
    minusRow: "−{{pct}}%",
    note: "同一乘数下参考线与月开销线性同比例：月开销每变动 {{pct}}%，参考线约变动 {{delta}}；育儿、健康与重大投入预留不受月开销影响——「欲壑难填」在这里就是参考线的抬升幅度。",
    unavailable: "当前实际回报率 ≤ 0，无法计算敏感性（请调整「核心参数」）。",
    baseRefLabel: "基准参考线",
    chartAria:
      "月开销敏感性龙卷风图：六档月开销对应的财富自由参考线，按偏离幅度降序排列，虚线为基准参考线",
    legendHigher: "高于基准（更难达成）",
    legendLower: "低于基准（更易达成）",
  },
  share: {
    copy: "复制分享链接",
    copiedShort: "已复制",
    copyTooltip:
      "把当前全部业务输入（不含主题 / 语言 / 币种等界面偏好）编码进链接；粘贴给他人打开即为同一套参数。链接内容为可逆编码（编码 ≠ 加密），任何拿到链接的人可读出全部业务输入——请勿在链接中携带不愿公开的数字。",
    copied: "分享链接已复制到剪贴板",
    copyFailed: "复制失败：请更新应用或浏览器后重试",
    restored: "已从分享链接恢复全部业务输入",
    restoreIgnored: "分享链接内容无法识别（已忽略，显示默认参数）",
    strategyLegacyNotice: "旧链接的「通胀上调」支取口径已并入固定实际支出（两者数值口径相同）",
  },
  life: {
    trajectoryTitle: "轨迹总览",
    // M-01 ③：<480 en L1 人生轨迹分段短形态键；中文值 = 完整中文
    trajectoryTitleShort: "轨迹总览",
    fiFirstYear: "FI 首达年（均值路径）",
    fiNotReached: "未达成",
    fiAtStart: "期初已达标",
    bridgeYears: "桥接年数",
    bridgeFunding: "桥接期需备资金",
    pensionMonthly: "预计月养老金",
    pensionStartAt: "第 {{year}} 年起领（{{age}} 岁）",
    finalAssets: "确定性期末资产",
    depletedAt: "第 {{year}} 年耗尽",
    survived: "未耗尽",
    // P22-B B1 档 b「到龄生存概率」（耗尽年并置读数，男/女双值生命表口径——折行档不入预算）
    survivalAtDepleted:
      "同龄生存概率：男 {{pMale}} / 女 {{pFemale}}（自当前年龄起算，生命表口径）",
    sameSeedRef: "随机模拟参考：{{label}}",
    // L-14（2026-12-09）：补「径」——早先为迁就文案预算硬砍的缺字回补（本键为长文
    // 折行档，不入单行预算表，加一字无门禁影响）。
    caliberNote:
      "这是「一切按市场平均走」的一条乐观参考路径；打工模拟的中位数是千次随机市场下的多数结局，通常更晚更保守——建议以中位数为底线、本线为参考；存续口径详见提示（首触 ≠ 持续）。",
    caliberTooltip:
      "口径全文：时间线生活费、储蓄基流与增长率取打工积累面板均值参数，乘数与养老金金额取基础参数卡与养老面板各自口径（默认同源，分面板修改后各自生效）；桥接备资为纯生活费口径（480 乘数），育儿、健康与重大投入一次性预留单次计入、不拆行；实际回报 ≤ 0 时 480 乘数族走契约错误分支，而年度时间线在 r = i 下仍良态可算——支取退化为 40 年线性实耗（展示层口径）、积累退化为储蓄定速实际积累；存续判定按资产 ≤ 0 口径——首触 ≠ 持续，存续 ≠ 未跌破目标。人生事件只作用于下方时间线，基础参数卡的一次性预留只作用于 480 临界值，两者独立、不自动抵扣；存续双指标为静态储蓄口径，不含收入增长。",
    timelineLabel: "事件标记",
    pensionStartMark: "养老金起领",
    lensLabel: "时间透镜（拖动或按方向键查看逐年明细）",
    // L-03（2026-12-09）读数面板去重：读句（轨 aria-valuetext 与面板旁注同一模板）
    // 去掉 {{value}}——金额唯一承载为面板「期末资产」结构化数值行（lensClosing），
    // 三语同构；LifeLensTrack 传入的 value 插值参数随之闲置（i18next 忽略多余插值键）。
    lensValueText: "第 {{year}} 年，{{age}} 岁",
    lensWithdrawal: "当年支取",
    lensClosing: "期末资产",
    lensAfterDepleted: "已耗尽——此后各年恒为 0",
    // ---- P9 人生事件（docs/p9-spec.md §10 键预算；22 新键之一部分） ----
    eventsTitle: "人生事件",
    eventsTitleShort: "人生事件",
    eventsEmpty: "还没有人生事件——添加第一条，购房、育儿或医疗阶段将在时间线中生效",
    eventAdd: "添加事件",
    eventCount: "{{count}} / 20",
    eventKindHome: "购房",
    eventKindChild: "育儿",
    eventKindHealth: "医疗阶段",
    eventAge: "发生年龄",
    eventEndAge: "结束年龄",
    eventAmount: "金额（按当前物价）",
    eventAnnualAmount: "每年金额（按当前物价）",
    eventEndAgeError: "结束年龄不能早于发生年龄",
    eventEdit: "编辑",
    eventDelete: "删除",
    eventMarkHome: "第 {{year}} 年购房",
    eventMarkChild: "第 {{year}} 年 · 育儿支出",
    eventMarkHealth: "第 {{year}} 年 · 医疗支出",
    ppMetLabel: "购买力达标率（{{count}} 个退休年）",
    ppGapLabel: "购买力累计缺口（按当前物价）",
    ppNotMeasured: "未度量",
    eventsAxisLabel: "人生事件标记",
  },
  a11y: {
    skipToContent: "跳转到主内容",
    resultAnnouncement: "参考线已更新：{{value}}",
    resultAnnouncementAssets: "已有资产约为参考线的 {{pct}}%",
  },
};

export default zhCN;
