/**
 * English locale resource (key structure mirrors zh-CN.ts).
 * The key structure is the shared contract across the three locale resources (zh-CN / zh-Hant / en):
 * - Any key added or removed must be changed in all three files at the same time;
 * - {{xxx}} interpolation placeholder names must stay identical across all three;
 * - Source annotations from the data layer (long texts such as the note fields of
 *   taxTables / rentParams / regional) describe data provenance rather than UI copy;
 *   they are not localized for now and are presented in Simplified Chinese uniformly.
 */
const en = {
  app: {
    title: "Financial Freedom Planner",
    // L-15 (2026-12-09): browser tab title — App.tsx writes document.title on init and
    // language switch; the static <title> in index.html stays zh-CN as the pre-JS default.
    docTitle: "Financial Freedom Planner",
    currencyLabel: "Currency",
    colorBlindLabel: "Color-blind",
    colorBlindShort: "CB",
    themeToDark: "Switch to dark theme",
    themeToLight: "Switch to light theme",
    languageLabel: "Language",
    wasmFailed:
      "Failed to load the calculation core: {{message}}. The page remains browsable, but all computed results are unavailable for now; please refresh the page and try again, or make sure the wasm static assets were deployed intact.",
    renderError: "Something went wrong while rendering this area; click reload to recover. Inputs are kept on this page and reset to defaults after a reload.",
    reload: "Reload",
    currencyNotice:
      "Amounts are now shown converted at 1 CNY = {{rate}} {{code}} (rate as of: {{time}}); enter inputs in the display currency and they are written back to CNY automatically; all formulas are currency-agnostic.",
    currencyFallback:
      "Exchange rates are unavailable: only the currency symbol has switched and values remain in CNY terms; you can retry fetching later in the “Tax estimation and multi-currency check” panel.",
    footerDisclaimer:
      "This tool is based on public statistics and simplified assumptions and is for planning reference only; it does not constitute investment advice.",
    footerPrivacy:
      "Purely front-end local computation (Rust → WebAssembly); nothing is collected or uploaded.",
  },
  plan: {
    export: "Export",
    import: "Import",
    exported: "Plan file exported",
    imported: "Plan file imported",
    importFailed: "Import failed: unsupported file format or version",
    print: "Print",
  },
  // P20 batch 4 ④ printable report (docs/p20-spec.md §3.2/§3.4): 18 keys ×3 languages.
  // Consumed by PlanReport.tsx (assembled in the print-trigger frame) and the shared
  // assembly used by PlanFileActions / App; budget: report.title in the hard table
  // (A4 title-line guard), the other 17 keys in the long-text exemption note.
  report: {
    title: "Wealth Freedom Plan · Report",
    meta: "Generated {{time}} · computed locally · engine semantics and data dates: see Principles",
    dataNote: "Produced by the browser print pipeline; values match on-screen readings.",
    secParams: "Parameters",
    secFreedom: "Freedom baseline",
    secLife: "Life trajectory",
    secRisk: "Risk lab",
    secScenarios: "Scenario comparison",
    secAssumptions: "Key assumptions",
    secNotice: "Notice",
    thParam: "Parameter",
    thValue: "Value",
    mcNotRun: "Monte Carlo not run",
    noScenarios: "No saved scenarios",
    lifeNotReady: "Compute core not ready; try again later",
    secLifeEmpty: "No life-trajectory readings yet",
    openAria: "Plan report document",
    genFailed: "Report assembly failed; fell back to plain print",
  },
  units: {
    yuan: "yuan",
    yuanPerMonth: "/mo",
    yuanPerChild: "yuan/child",
    yuanPerYear: "yuan/year",
    yearUnit: "years",
    ageUnit: "yrs",
    wan: "×10k",
    wanUnit: "million CNY",
    localPerYear: "(local currency)/year",
  },
  field: {
    errorRange: "Please enter a value between {{min}} and {{max}}",
  },
  basic: {
    // P10fix E6：en 单行关键文案缩短（§11.1 键值变更②：F0 叶切换条段标签槽 ≤16 字符）
    outputTitle: "Results",
    liveUpdate: "Updates in real time as inputs change",
    invalidRealReturn:
      "The return isn’t above inflation, so no reference line can be computed: raise the yearly return or lower the inflation rate.",
    // P10fix E6 键值变更⑦：F2 摘要行 en ≤34（= ⌊(264−21)/7⌋，插值数字占位 W=21px）
    summaryPrefix: "Freedom line at current inputs ≈",
    summaryPartChild: "incl. child-raising reserve",
    summaryPartHealth: "incl. health reserve",
    summaryPartMajor: "incl. major-investment reserve",
    summarySuffixNone: ".",
    // 接管复核 L-02（2026-12-04）：旧句 "…buys 1 more of monthly spending." 缺货币单位
    // （中文原文「每多攒 480 元，每月可多花 1 元」），与中文同样显式带符号。
    // L-13（2026-12-05）：符号后留空格，与应用的金额写法（¥ 2,990.00）及前半句 ¥ 480 一致
    savePrefix: "Every additional ¥",
    saveSuffix: " saved buys ¥ 1 more per month.",
    rowMultiplier: "Expense × mult.",
    rowChildren: "Child reserve ({{children}})",
    rowHealth: "Health",
    rowMajor: "Major investment",
    rowTotal: "Total (ref.)",
    multTag: "covers {{n}} months of spending",
    multTagAria: "Multiplier reached {{mult}}: about {{n}} months of monthly spending covered",
    breakdownTitle: "Detailed breakdown",
    inputTitle: "Basic Parameters",
    monthlyExpense: "Monthly expense",
    monthlyExpenseTooltip:
      "Your average total monthly spending under your current lifestyle; it is the anchor of the whole reference line. The default is rounded from the NBS urban per-capita consumption figure.",
    planChildren: "Plan to have children",
    planChildrenHint:
      "When enabled, the cost of raising each child is added to the reference line as a lump sum",
    childCount: "Number of children",
    childCountTooltip:
      "How many children you plan to raise; each child's cost is counted separately.",
    childCountHint:
      "Cumulative child-raising cost for ages 0–17 (through the day before the 18th birthday); see “Cost per child”.",
    childCost: "Cost per child",
    childCostTooltip:
      "The total cost of raising one child to adulthood (report basis: cumulative for ages 0–17, through the day before the 18th birthday).",
    childCostHint:
      "The average cost per child typically drops about 15% with each additional child (ignored by default under the video claim); fold it in yourself if needed.",
    healthReserve: "Lifetime health reserve",
    healthReserveTooltip:
      "A lump sum set aside once for medical spending such as serious illness and long-term care; set it as you see fit.",
    majorInvestment: "Major one-time outlay",
    majorInvestmentTooltip:
      "One-time spending such as a home down payment or large education costs; it does not affect the “multiplier × monthly expense” part and is simply added on top.",
    majorInvestmentHint:
      "Planning to rent for good? Leave this blank and count your monthly rent in the monthly expense instead.",
    // P16 §5 de-jargon rewrite (key-level list; zh-CN baseline mirrored; net key count unchanged)
    coreParams: "Return & inflation assumptions (default 4.5% / 2%)",
    coreTab: "Return & inflation",
    reserveTab: "Kids · Health · Major",
    nominalReturn: "Yearly investment return",
    nominalReturnTooltip:
      "The annualized return on investments before inflation is removed — the figure investment products usually advertise.",
    inflation: "Inflation (per year)",
    inflationTooltip:
      "How fast prices rise each year; the higher inflation is, the less the same money buys in the future.",
    realReturn: "Return after inflation: ",
    multiplierLine: "Multiplier (× monthly expense): ",
    ruleOrigin:
      "With the default assumptions (return {{nominal}}, inflation {{inflation}}), every 480 of savings funds 1 of monthly spending — hence “480 Rule”.",
    multiplierExactLabel: "Exact multiplier",
    criticalExactLabel: "By exact formula",
    // P16 §5: fisherNote migrated to the insights block (render point out of the core page)
    formulaRow: "How the formula works",
  },
  anatomy: {
    varNote: "{{sym}} = {{name}}: contributes {{term}} to the formula",
    escHint: "Tap a term to see how it affects the result",
    lockedAria: "Now breaking down: {{name}}",
  },
  presets: {
    custom: "Custom",
    tagTitle: "Spending mix ({{total}} yuan/month in total)",
    note:
      "“Safe monthly spending” = investable assets × real return rate ÷ 12 (perpetual withdrawal basis: only returns are spent, principal is untouched); “Return leverage years” = 12 ÷ real return rate (= 480 multiplier ÷ 100), not the years until the assets run out — at the withdrawal level above, the assets never run out (this holds within the model’s assumptions; real-world sequence risk can break it — see the tip).",
    appliedHint: "Applied the “{{name}}” profile parameters",
    cancelHint: "Click again to cancel this profile; basic parameters will fall back to their defaults",
    cancelled: "Cancelled the “{{name}}” profile; basic parameters fell back to their defaults",
    names: {
      singleRenter: "Single",
      coupleNoKids: "No kids",
      familyOneKid: "One kid",
      zenFrugal: "Frugal",
    },
    breakdown: {
      food: "Food",
      housing: "Housing",
      transport: "Transport",
      communication: "Communication",
      other: "Other",
    },
    // P10 §7 新键（§3.4 子女预留折叠态文案：预设归因 / custom 态 +「启用」按钮）
    childFoldedPreset: "Child reserve off (preset)",
    childFolded: "Child reserve off",
    childEnable: "Enable",
  },
  progress: {
    assetsLabel: "Existing assets",
    assetsPlaceholder: "Not set",
    assetsTooltip:
      "Optional. The investable assets you have already saved up; once filled in, a progress ring relative to the reference line appears beside the big number.",
    ariaLabel: "Freedom gauge: existing assets are about {{pct}}% of the reference line",
    emptyHint: "Enter your existing assets to light up the first gauge tick",
  },
  advanced: {
    cardTitle: "Advanced estimates and formula rationale",
    syncSummarySynced: "{{count}} synced",
    syncSummaryEditable: "{{count}} editable",
    syncUnlock: "Unlock",
    groupPlan: "Life planning",
    groupHousing: "Housing & loans",
    groupAnalysis: "Analysis tools",
    tabsKbdHint: "Estimate panels: left/right arrow keys switch tabs; number keys 1/2/3 switch groups (inactive inside inputs)",
    reverseTitle: "Reverse estimation",
    // M-01 ⑤（docs/handover.md §9.4 第 6 项）：<480 en 页签短形态；完整名恒入可访问名
    reverseTitleShort: "Reverse",
    reverseDesc: "How much your existing assets can support per month",
    loanTitle: "Loan calculator",
    loanTitleShort: "Loan",
    loanDesc: "Monthly payment, total interest and amortization schedule",
    rentalTitle: "Buy and rent out",
    rentalTitleShort: "Rental",
    rentalDesc: "Annual net cash flow and payback period",
    // P10fix E6 键值变更④：槽条段/叶条段 en ≤16（§11.1 行 4；K1/R4 段标签承载）
    mcTitle: "Monte Carlo",
    mcTitleShort: "MC",
    mcDesc: "Depletion probability and wealth distribution",
    taxTitle: "Tax estimation",
    taxTitleShort: "Tax",
    taxDesc: "Multi-currency basis check",
    accumulationTitle: "Work-years simulation",
    accumulationTitleShort: "Work yrs",
    accumulationDesc: "How many years to reach your goal on a salary",
    pensionTitle: "Public pension",
    pensionTitleShort: "Pension",
    pensionDesc: "How much you can draw monthly after retirement",
    // P10fix E6 键值变更⑤：同上（K1 情景叶标签承载）
    scenarioTitle: "Scenarios",
    scenarioDesc: "Save named parameters and compare side by side",
    insightsTitle: "Formula rationale",
    insightsTitleShort: "Formula",
    insightsDesc: "Where 480 comes from: derivation, assumptions and sources",
  },
  atlas: {
    // WF-03 four-task navigation (docs/wf03-spec.md §6; 13 keys × 3 locales, identical key structure)
    nav: {
      label: "Task navigation",
      freedom: "Freedom target",
      freedomDesc: "How much do I need?",
      life: "Life timeline",
      lifeDesc: "When can I afford to retire?",
      risk: "Risk lab",
      riskDesc: "Can my plan survive change?",
      principles: "Rationale archive",
      principlesDesc: "Why is it calculated this way?",
      // M-01 ①（docs/handover.md §9.4 第 6 项）：一级导航 <480 en 短形态（补齐 P10fix
      // §11.2 降档序④预留给本行的门禁登记）；完整名恒由按钮 aria-label 承载
      freedomShort: "Freedom",
      lifeShort: "Life",
      riskShort: "Risk",
      principlesShort: "Basis",
    },
    pro: {
      label: "Pro mode",
      labelShort: "Pro",
      // P10fix E6 键值变更①：C2 desc 副行 en ≤35（§11.1 行 2，槽内宽 ≈248px @1366）
      desc: "Direct access to all nine panels",
      backLabel: "Back to task navigation",
    },
    // P16 §3-1: atlas.migrate.notice retired in all three locales (migration bubble
    // render point deleted; the tab subtitle already explains itself)
    // P10 §7 新键（L1 life 页 5 组新分段标签：规划 = 积累+养老组、资产 = 负债+收租组）
    lifeGroupPlan: "Planning",
    // M-01 ③：<480 en L1 分段短形态（资产组全称 "Assets" 自身即短，不设键）
    lifeGroupPlanShort: "Plan",
    lifeGroupAsset: "Assets",
    // P10 §7 新键（槽切换条通用两段标签：图 / 参数，跨 L4/K3/R4 复用）
    slotChart: "Charts",
    slotParams: "Parameters",
    // M-01 ④：<640 en L4 槽条段短形态（图段全称 "Charts" 自身即短，不设键）
    slotParamsShort: "Params",
    // 骨架修复轮新键（A1 显式回退横幅，红线 9——不支持零滚动的高度回退滚动并明示）
    scrollFallback: "Viewport height is limited — compact layout engaged.",
  },
  insights: {
    formulaTitle: "Formula derivation",
    formulaShort: "Assets = monthly expense × 12 ÷ real return rate (480 under the default parameters); see the tip for the full derivation.",
    // P16 R2: principles-page lead (no tip button in the expanded variant)
    formulaLead: "Assets = monthly expense × 12 ÷ real return rate (480 under the default parameters). The derivation:",
    formulaBody1:
      "The principal needed for an annual expense X is X ÷ r (r being the real annual return rate) — each year's actual returns on that principal exactly cover the expense while the principal stays untouched.",
    formulaBody2:
      "Substituting a monthly expense X as the annual expense 12X gives: assets = monthly expense × 12 ÷ r. When r = 2.5% (default nominal return 4.5% − inflation 2%), 12 ÷ 0.025 = 480: every 480 yuan of principal supports 1 yuan of monthly spending — hence the name “480 Rule”.",
    formulaBody3:
      "The total critical value then stacks three one-off reserves on top: number of children × cost per child + health reserve + major investment.",
    // P16 §5: fisherNote moved from the basic block (render point out of the core page;
    // hosted by the E1 formula derivation here; key migrated, net count unchanged)
    fisherNote:
      "The real return rate uses the exact Fisher relation (1+r_nom)/(1+π)−1; the approximation r≈r_nom−π is for teaching comparison only, and the gap between the two is ≈ π × the real return rate.",
    chainTitle: "The assumption chain: from deposit rates to the 480 multiplier",
    // 第 1 轮验收 F-03：en 概览句缩短——375 档 8 行×25.6px=205px 把页根顶出 docΔ=50/98；
    // <768 已回落 caption 12/18 档（global.css T-2 媒体收窄），缩短后 4 行承载。语义三
    // 要素保留：推导路径 / 行级出处与核证 / 「视频口径」不参与计算。zh/zh-Hant 沿用
    // 原句（375 档实测达标；p10fix-spec §11.1 先例：长度预算键值变更仅动 en）。
    // 第 3 轮验收 ZS-01：en 概览句与行标签再缩短——375×667 pro 公式原理 pane 可用高
    // 367px，chain p0 实测内容 410（dy=43）/p1 508（dy=141）。intro 压至 2 行（375 档
    // 12/18 caption ≈ 200 字符内 → 单行短句 + 行尾 tip 全文），行标签压至单行（en
    // 14px ≈ 34–40 字符/行 @375 列宽）。语义保留：推导路径 / 出处与核证 / 「视频口径」
    // 不参与计算；zh/zh-Hant 行标签 8–14 字符单行达标不动（p10fix-spec §11.1 仅动 en 先例）。
    chainIntro:
      "Assumptions build up top to bottom; each step lists source, year, terms and verification — “video claim” rows do not feed the tool.",
    chainDeposit1y: "1-year deposit rate",
    chainDeposit5y: "5-year deposit rate",
    chainCoreInflation: "Core inflation (end-2025)",
    chainSsf: "Social Security Fund avg. return",
    chainAnnuity: "Enterprise annuity avg. return",
    chainFeeDrag: "Fund-to-retail fee drag",
    chainNominal: "Nominal return (planning)",
    chainInflation: "Long-run inflation (planning)",
    chainReal: "Real return (nominal − inflation)",
    chainMultiplier: "Multiplier (12 ÷ real return)",
    tagOfficial: "Officially verified",
    tagMedia: "Media-verified",
    tagVideo: "Video claim",
    // P20 batch 3 (lens tip): 4th verification tier — FX offline snapshot (assumptions.ts
    // LensVerification "snapshot"; not part of the 3-tier system). Budget: exemption note
    // in check-i18n-budget (short label, not in the hard table).
    tagSnapshot: "Snapshot",
    anchorTitle: "Intuitive conversion anchors",
    // 第 3 轮验收 ZS-01：chain 锚点页 375×667 实测 dy=73（note 3 行 + 4 行锚点各 2 行）——
    // note 压至 2 行、锚点行压至单行（「→」结构保留，语义零丢失）。zh/zh-Hant 单行达标不动。
    anchorNote:
      "Arithmetic demos at a 480 multiplier (2.5% real return, CNY); your parameters apply, and the multiplier moves with the real return rate.",
    anchorExpense1: "Spending 10,000/mo → principal 4.8 million",
    anchorExpense2: "Spending 5,000/mo → principal 2.4 million",
    anchorAsset1: "48,000 on hand → +100 yuan per month",
    anchorAsset2: "+480 saved → +1 yuan per month",
    marketTitle: "Average market consumption reference (2025)",
    // 第 3 轮验收 ZS-01：data 条目 p0 实测 dy=19——marketNote 压至 2 行（口径三要素保留：
    // 人均消费口径 / 三大类目 / 2,990 默认值取自城镇数字）。
    marketNote:
      "Based on per-capita resident consumer spending (housing; health care; education, culture and recreation); the 2,990 yuan/month default is rounded from the urban figure.",
    childTitle: "Child-raising cost reference by city",
    childShort: "The national average is 538,000 yuan for ages 0–17 and about 680,000 through undergraduate graduation (report's original figures; see the tip for sources and corrections).",
    childNote1:
      "Original figures from the “China Fertility Cost Report (2024 edition)”: the national average for ages 0–17 is 538,000 yuan; raising a child through undergraduate graduation costs about 680,000 yuan; birth-order cost coefficients are 1 : 0.79 : 0.60 (about −21% for a second child and about −24% for a third);",
    childNote2:
      " it equals 6.3 times GDP per capita — the second highest among the countries listed in the report (behind only South Korea at 7.79 times).",
    childVideoNote1:
      "The original video claimed “580,000 nationally / 1 million in Beijing / 1.08 million in Shanghai / 430,000 in Guizhou as the lowest / about 15% lower for each additional child”, which does not match the report's original figures; the Guizhou number and the “2,543.84 yuan per month on average” could not be verified — this panel uses the report's original figures (the video claim is not adopted).",
    childVideoNote2:
      " The −15% in the “cost per child” hint is a conservative simplification of the video claim; for the report's basis, adjust it to −21% yourself.",
    healthTitle: "Medical spending reference",
    healthShort: "The video estimates were not independently verified; conservative range 150,000–500,000 (2024 price levels). See the tip for terms and conversions.",
    healthNote1:
      "“About 200,000 over a lifetime” and “150,000–300,000 in tier-2 cities / 300,000–600,000 in tier-1 cities” are estimates from the original video, not independently verified (conservative range 150,000–500,000, at 2024 price levels);",
    healthNote2:
      " as a no-discounting, equal-amount upper-bound reference: 6,454.4 yuan/year × 80 years ≈ 516,000 yuan — actual medical intensity shifts to later in life, so a young or middle-aged starting point can sit well below the cap.",
    strictTitle: "Strict vs. loose versions",
    strictBody:
      "Strict version: requires that assets never shrink (only actual returns are drawn on; principal stays untouched). It corresponds to the perpetual withdrawal basis of this tool's basic mode “financial freedom reference line” and of reverse estimation's “safe monthly spending”.",
    looseBody:
      "Loose version: allows assets to decline slowly in later years in exchange for higher spending today. It corresponds to the “threshold-band adjustment” and “percentage of balance” withdrawal strategies in the Monte Carlo panel — in the simulation you can watch the trade-off between depletion probability and end-of-period purchasing power.",
    evidenceTitle: "Data verification tag legend",
    evidenceShort: "Officially verified = read from the source page; media-verified = confirmed by 2+ independent outlets; video claim = not independently verified.",
    // P10 §7 新键（原理档案 5 条目标签 E1–E5；docs/p10-spec.md §1.4 P1）
    entryFormula: "Formula & terms",
    // M-01 ②（docs/handover.md §9.4 第 6 项）：<640 en P1 条目短形态；evidence 段
    // en 全称 "Evidence" 自身即短（其余四段短形态让位后内容宽恒可容），不设键
    entryFormulaShort: "Formula",
    entryChain: "Assumption chain",
    entryChainShort: "Basis",
    entryData: "Data & sources",
    entryDataShort: "Data",
    // P10fix E6 键值变更⑧：P1 条目标签 en ≤16（§11.1 行 8）
    entryEvidence: "Evidence",
    entryNotice: "Statements",
    entryNoticeShort: "Notice",
    evidenceNote1:
      "Tag legend: “officially verified” = read directly from the official source page; “media-verified” = an officially published figure confirmed consistent by two or more independent media outlets; “video claim” = seen only in the original video or an analytical assumption, with no independent authoritative source found.",
    evidenceNote2:
      " For each entry, the year and terms follow the inline annotation; the verification log is in docs/research-video-data.md.",
    // P11 §3.3 new keys (data freshness tiers + verification-restricted + E5 list; docs/p11-spec.md §3)
    freshnessSoft: "{{year}} vintage",
    freshnessHard: "Lags the latest official release",
    freshnessSoftDetail:
      "Based on official {{year}} data; next release ≈ {{due}}, reviewed {{checked}}.",
    freshnessHardDetail:
      "Authority released {{newValue}} on {{date}}; shown value: {{oldValue}} ({{year}} vintage).",
    freshnessRestricted:
      "Verification restricted: latest release unverified; archived figure shown.",
    freshnessListTitle: "Data freshness",
    // P20 批 1-B ② 模型卡 v0.2 七节结构化（删 modelBody / modelLimits；「已知限制」
    // 与 docs/handover.md §6 在册缺陷对齐：M-10 税表、敏感性单变量、长寿固定年限、养老金两层简化）
    modelTitle: "Model card · v0.2",
    modelPurpose: "Purpose: an educational planning and scenario-comparison tool; outputs help you understand the consequences of assumptions and are not the sole basis for real decisions.",
    modelMethod: "Method: deterministic cash-flow recursion with lifecycle assembly (incl. two-phase pension bridge); Monte Carlo with normal and historical bootstrap returns, three withdrawal strategies and sequence comparison.",
    modelIo: "Inputs and outputs: inputs cover household cash flow, ages, assets and debts, return/inflation assumptions, life events, tax and multi-currency; outputs cover deterministic paths, probability distributions, depletion and drawdown risk, and goal attainment with gaps.",
    modelBoundaries: "Boundaries: educational estimation for personal lifecycle planning; results are sensitive to inputs, and changed parameters or semantics make past readings incomparable (model changes must keep a version and regression cases).",
    modelKnownLimits: "Known limits: overseas tax tables (JP/SG/AU/CA) reflect 2025 and have restricted re-verification; sensitivity is single-variable; longevity risk uses fixed horizons, no life tables; pension is a two-layer simplification without crediting rate or base growth.",
    modelNotDo: "What this is not: not investment, tax or legal advice; no market forecasts, no product recommendations; no accounts, no backend, no data upload.",
    modelDataNote: "Data dates: every ledger value carries a verification level and freshness verdict; see the assumption chain for the three verification levels and the freshness list for per-file dates.",
    // P20 批 5 ⑤ 独立推导对账（E1 page 变体尾页；docs/p20-spec.md §4.2/§4.4）：骨架 9 键 +
    // 算例名 8 键。锚点数据层单源 src/data/reconciliation.ts（金额数字不入键）。
    reconTitle: "Independent reconciliation",
    reconIntro: "Each anchor is pinned by a repository gate assertion; the engine on this device recomputes it on demand. A difference within CNY 0.01 counts as a match.",
    reconInput: "Inputs",
    reconAnchor: "Hand-derived anchor",
    reconEngine: "On-device engine",
    reconMatch: "Match (within CNY 0.01)",
    reconMismatch: "Mismatch — do not trust these readings",
    reconRun: "Recompute on this device",
    reconRunning: "Recomputing…",
    reconCaseL1: "Case · early retirement with pension bridge",
    reconCaseL7: "Case · one-off home purchase delays FI",
    reconCaseL8: "Case · child-raising spend window",
    reconCaseL10: "Case · growing salary",
    reconCaseL11d: "Case · FI reached once pension counts (previously mis-reported a CNY 175,465.53 gap)",
    reconCaseL11f: "Case · depletion plan after stop-work",
    reconCaseL12: "Case · overlapping event years merged",
    reconCaseL13: "Case · combined scenario",
    // P20 批 2 ①（假设透镜三语基建；docs/p20-spec.md §1.2/§1.4）：骨架 6 + 台账 13×5 = 71 键。
    // en 短字段（value/source/year）直译、scope 一句；zh-CN 台账四字段与 insights.ts 被引用
    // 条目逐字相等，scripts/check-data.mjs 组 M 断言钉住（防双源漂移）。
    lens: {
      open: "Why this default? ({{name}})",
      title: "Default value rationale",
      sourceLabel: "Source",
      yearLabel: "Year / as-of",
      scopeLabel: "Basis",
      limitLabel: "Limits and caveats",
      // 1 monthly expense (INSIGHT_MARKET_ENTRIES[1])
      lensMonthlyExpense: {
        value: "CNY 2,989/mo (CNY 35,869/yr)",
        source: "National Bureau of Statistics, 2025 household income and consumption expenditure release (published 2026-01-19; read directly from the official source)",
        year: "2025",
        scope: "Urban-resident basis; the tool's default CNY 2,990/mo is rounded from this figure.",
        limit: "The monthly value is a derived division of the yearly figure (only yearly values are published); urban scope, not national.",
      },
      // 2 nominal return (chainNominal — verbatim-locked in zh-CN)
      lensNominalReturn: {
        value: "4%–4.5% (tool default 4.5%)",
        source: "Planning assumption (from the original video)",
        year: "—",
        scope: "An analytical assumption with no single authoritative source; the magnitude is consistent with the general range of long-run multi-asset returns.",
        limit: "A planning assumption, not a documented conclusion; adjust to your own portfolio and risk preference.",
      },
      // 3 inflation (chainInflation — verbatim-locked in zh-CN)
      lensInflation: {
        value: "2% (tool default 2.0%)",
        source: "Planning assumption (from the original video); verified realized values: NBS annual CPI (2022 +2.0%, 2023 +0.2%, 2024 +0.2%, 2025 flat)",
        year: "2022–2025",
        scope: "Four-year arithmetic mean ≈0.6%; the video's “about 2%” is above recent realized CPI — conservative (robust) as a long-range planning assumption.",
        limit: "Realized CPI has run well below the assumption in recent years — the gap points the safe way; re-evaluate in a high-inflation environment.",
      },
      // 4 cost per child (INSIGHT_CHILD_COST_REGIONS[0]; 580,000 erratum in limit)
      lensCostPerChild: {
        value: "CNY 538,000 (national average, ages 0–17)",
        source: "YuWa Population Research, China Child-raising Cost Report (2024 edition), cross-checked via media reprints",
        year: "2024",
        scope: "The report's original figure: national average cumulative cost of raising a child to 18 (ages 0–17); ≈CNY 680,000 through undergraduate graduation.",
        limit: "CNY 580,000, the tool default, is the video's working example — the 2024 report's national average is CNY 538,000; both stand deliberately: the example stays editable and is never silently replaced (data-dictionary §4 rule).",
      },
      // 5 health reserve (INSIGHT_HEALTH_ENTRIES[1])
      lensHealthReserve: {
        value: "≈CNY 200,000 lifetime (conservative range 150k–500k)",
        source: "Estimate from the original video",
        year: "2024 price level",
        scope: "A lifetime estimate — no official lifetime figure exists; equal-undiscounted upper reference: CNY 6,454.4/yr × 80 years ≈ 516k, and medical intensity shifts to later ages, so a young start can sit well below it.",
        limit: "Video claim, not independently verified — for understanding the assumption only; set your own amount based on health and care plans.",
      },
      // 6 major investment (engineering default, newly written)
      lensMajorInvestment: {
        value: "0 (default)",
        source: "No external source (engineering default)",
        year: "—",
        scope: "A one-off large outlay you enter yourself (home down payment, major education spend, etc.); 0 by default, so nothing is added to the reference line.",
        limit: "Engineering default with no external data source; the amount is entirely up to your own plan.",
      },
      // 7 child count (engineering default, newly written)
      lensChildCount: {
        value: "0 (default)",
        source: "No external source (engineering default)",
        year: "—",
        scope: "The first screen assumes no planned children; reference line = 2,990 × 480 + 200,000 (CNY 1,635,200).",
        limit: "Engineering default with no external data source; if you plan children, switch on “Plan children” and fill in the count and per-child cost.",
      },
      // 8 pension average wage (pensionParams.ts:57-62 note, compressed)
      lensPensionWage: {
        value: "CNY 10,787/mo (= CNY 129,441/yr ÷ 12, rounded)",
        source: "National Bureau of Statistics, 2025 average wages of urban unit employees (published 2026-05-15; read directly)",
        year: "2025",
        scope: "National urban non-private units average wage, derived monthly — the default for the pension formula's “average wage at pension basis”; a national anchor.",
        limit: "The private-sector figure (CNY 71,590/yr) is far lower, and each province/city sets its own pension base — adjust to the value published by your local authority.",
      },
      // 9 pension months divisor (pensionParams.ts:23-26, compressed)
      lensPensionMonths: {
        value: "Age 60 → 139 months",
        source: "Annex of State Council Document [2005] No. 38 (age-60 value cross-checked via MOHRSS public explainers)",
        year: "2005 annex",
        scope: "Months lookup table: age 60 → 139, 55 → 170, 50 → 195 (only the three selectable ages); editing the divisor by hand breaks the link.",
        limit: "Table fixed in 2005, not yet adjusted for the delayed-retirement reform; the 50/55 values are common table figures pending a check against the original regulation text.",
      },
      // 10 contribution index (defaults.ts:193 comment, compressed)
      lensContribIndex: {
        value: "0.6 (default)",
        source: "Contribution-base floor used by most provinces (compiled from local social-insurance rules)",
        year: "—",
        scope: "The contribution index is the average ratio of your contribution base to the local average wage; 0.6 ≈ contributing at 60% of it, 1.0 = exactly at it.",
        limit: "A simplification — actual determination is based on your individual contribution wage each year, per local social-insurance practice.",
      },
      // 11 return volatility σ (newly written planning assumption)
      lensReturnVol: {
        value: "Return σ 12% / inflation σ 1%",
        source: "Planning assumption (no single authoritative source)",
        year: "—",
        scope: "Annual volatility assumptions for the Monte Carlo / accumulation simulation (normal generation; the MC and accumulation panels share the values).",
        limit: "σ has no authoritative single source; 12% echoes long-run broad-equity volatility — not a forecast of future volatility.",
      },
      // 12 loan rate (defaults.ts:104 note quoted in the limit)
      lensLoanRate: {
        value: "3.9% APR",
        source: "Common-mortgage placeholder pending data review",
        year: "—",
        scope: "Default annual rate of the loan panel; the rental panel's loan rate shares the value.",
        limit: "Placeholder: a common-mortgage reference pending data-researcher calibration (defaults.ts note); set the rate from your actual loan contract.",
      },
      // 13 FX snapshot (defaults.ts:229/:232-246; snapshot tier)
      lensFxSnapshot: {
        value: "Offline FX snapshot (CNY base, six currencies)",
        source: "open.er-api.com public endpoint, pulled and verified",
        year: "Endpoint as-of 2026-11-20",
        scope: "Six currencies only; used as fallback when the live fetch fails or times out.",
        limit: "Frozen offline snapshot at implementation time — refresh rates for live values, and base exchange decisions on live rates.",
      },
    },
  },
  pension: {
    formulaNote:
      "Simplified two-tier formula: basic pension ≈ (average wage + average wage × contribution index) ÷ 2 × years × 1%; individual account = balance compounded at the future crediting rate (default 2%/yr, editable) until retirement ÷ months divisor. No year-by-year wage growth assumed; official historical rates 2016–2025 in the data ledger; excludes future contributions and in-drawdown interest (see the disclaimer below).",
    currentAge: "Current age",
    currentAgeTooltip:
      "Used to estimate the years until retirement; a years-to-retirement estimate only, and not a commitment of any social-insurance benefits.",
    retireAge: "Retirement age",
    retireAgeTooltip:
      "The age at which you expect to retire; the months divisor is linked by default to the lookup table (age 60 = 139, age 55 = 170, age 50 = 195 months), and editing “Months divisor” by hand breaks the link.",
    retireAgeDelayNote:
      "Official basis: male workers step up to 63 and female workers (original 55 / 50) to 58 / 55, fully in place by 2039; flexible early / late retirement of up to 3 years each; minimum contribution years reach 20 from 2039 — full details in the “Age you plan to stop working” tip.",
    targetRetireAge: "Age you plan to stop working",
    targetRetireAgeTooltip:
      "The age at which you plan to stop working (not the pension-claiming age). Under the statutory gradual retirement-age reform effective 2025-01-01 (docs/research-retirement-models.md §1; Measures released 2024-09-13): male workers step up from 60 to 63 and female workers (original 55) from 55 to 58 — one month later per 4-month birth cohort, capped at 36 months; female workers (original 50) step up from 50 to 55 — one month per 2-month cohort, capped at 60 months; fully in place by 2039. After meeting the minimum contribution years you may retire up to 3 years early (never below the original statutory age) or, by employer agreement, up to 3 years late (Art. 3); the minimum contribution years rise by 6 months each year from 2030, reaching 20 years in 2039 (Art. 2). The span between stopping work and claiming is the bridge period, which must be funded at full monthly expense.",
    bridgeTitle: "Bridge period (stopping work → claiming)",
    bridgeYearsLabel: "Bridge period (years)",
    bridgeFundingLabel: "Bridge period funding needed",
    bridgeNote:
      "Bridge period = from when you stop working to when the pension starts (no salary, no pension); fund it at 480-multiplier × full monthly expense. One-off reserves are counted once in the “after claiming” line below — the two segments together are the true total need (multiplier basis is conservative, it overspares).",
    contribYears: "Contribution years (through retirement)",
    contribYearsTooltip:
      "Your estimated cumulative contribution years by retirement (years already paid included); convert deemed contribution years yourself before entering them.",
    contribIndex: "Contribution base index",
    contribIndexTooltip:
      "The average ratio of your historical contribution base to the local average wage (a decimal: 0.6 ≈ contributing at 60% of the average wage, 1.0 = exactly the average). Most provinces floor it at 0.6 and cap it at 3.",
    accountBalance: "Estimated individual account balance",
    accountBalanceTooltip:
      "Your current estimate of the “pension insurance individual account balance”; look it up in the electronic social security card or your local social-insurance app and enter it here.",
    // P22-A3 individual-account crediting rate (future-years assumption, percentage
    // points; official history summary carried in the tip)
    accountRate: "Future crediting rate",
    accountRateTooltip:
      "Annual crediting-rate assumption for the individual account (applied to all not-yet-published years). Official history: 2016=8.31%, 2017=7.12%, 2018=8.29%, 2019=7.61%, 2020=6.04%, 2021=6.69%, 2022=6.12%, 2023=3.97%, 2024=2.62%, 2025=1.50%; the 2026 value awaits the annual MOHRSS / Ministry of Finance notice. Future years compound at this rate until retirement; pre-2016 years (provinces referenced ~2–3% deposit rates) and unpublished years use the same default. Historical rates do not enter the calculation — the balance you enter already includes historical accrual; the model does not rebuild history.",
    avgWage: "Average wage (benefit-computation basis)",
    avgWageTooltip:
      "The “previous year's average wage” in the basic pension formula; the default is an urban non-private-sector anchor — a different basis from provinces' annually published pension computation bases, so estimates may run high (see the attached note).",
    monthsDivisor: "Months divisor",
    monthsDivisorTooltip:
      "The divisor of the individual account pension (lookup-table basis: age 60 = 139, age 55 = 170, age 50 = 195 months); linked to the retirement age by default, and editing it by hand breaks the link.",
    monthsSyncedHint:
      "Months divisor is linked to retirement age via the data-layer lookup table; hand editing breaks the link.",
    monthsResync: "Re-link to retirement age",
    monthlyPension: "Estimated monthly pension",
    basicPart: "of which: basic pension",
    accountPart: "of which: individual account",
    yearsToRetire: "Years to retirement",
    monthsUsed: "Months divisor",
    monthsUnit: "months",
    adjustedTitle:
      "Adjusted reference line (after pension payments start)",
    adjustedExpense: "Adjusted monthly expense",
    adjustedCritical: "Adjusted financial-freedom reference line",
    coverage: "Pension coverage (monthly pension ÷ expense)",
    coverageNote:
      "Point estimate: wage growth / account appreciation not included. Coverage above 100% = pension covers the full monthly expense.",
    coverageFull:
      "The projected pension already covers all of your current monthly expense",
    disclaimer:
      "A simplified estimate, not social-insurance advice; actual benefits are subject to the computation by the social insurance agency.",
    estimateNotCertified:
      "A simplified estimate, not an official social-insurance ruling; policy and parameters as of 2025-12.",
    // P22 closeout: transitional-pension note for public-sector "middle generation"
    // (pre-2014-10 service counted as deemed contribution years — outside this formula)
    transitionalNote:
      "Public-sector employees who started work before October 2014 also receive a \"transitional pension\" (deemed contribution years) that this simplified formula does not include — estimates for that group run low; defer to the social-insurance agency's official computation.",
    // P22-A2 statutory retirement-age estimation row (birth date / group kept as
    // component-local state; key consumers in the PensionPanel params page 1 block)
    birthYear: "Birth year",
    birthMonth: "Birth month",
    genderGroup: "Gender group",
    genderMale: "Male",
    genderFemale55: "Female (55)",
    genderFemale50: "Female (50)",
    legalAgeResult:
      "From birth date: statutory claiming age {{years}}y {{months}}m (flexible {{min}}–{{max}}y)",
    fillLegalAge: "Fill in",
    notInRange: "Out of estimation range",
    legalAgeFloorTip:
      "No unified national months-divisor table exists for non-integer retirement ages (e.g. 60 years 3 months) — a policy gap. Fill claiming age uses the integer floor of the lookup table (60y3m counted as 60 → 139 months). Simplified estimate; actual benefits subject to official computation.",
    // P22-B B1 life-table tiers a/b (China Experience Life Table (2025), pension-class
    // business table — display-only INFO; empty-table first merge, rows render only
    // once LIFE_TABLE_READY after the backfill round; folding tier, not in budget)
    lifeExpectancyRef:
      "Life-table ref.: {{sexLabel}} age {{age}}, pension-class table life expectancy ≈ {{le}} years (to about age {{toAge}})",
    lifeTableNote:
      "Life-table basis: reference values come from the pension-class business table of the China Experience Life Table (2025) (NFRA Reg. 〔2025〕 No. 21, effective 2026-01-01) — an insured-population mortality basis, generally below the national average (longevity-leaning); treat as an upper-bound reference for longevity risk, not a median expectation. National comparison: life expectancy 78.6 years at the 2020 census. Not insurance or actuarial advice.",
    // P22-C early-vs-late three-card comparison (claim-age scan via calcPension;
    // seg third label claimCompareTitle into the hard budget row, the rest folding-tier)
    claimCompareTitle: "Claim compare",
    claimCompareIntro:
      "Monthly pension across the three elastic claiming ages (computed from current inputs): claiming earlier means a lower monthly amount over more years, claiming later means a higher monthly amount starting later — weigh your health and cash-flow needs.",
    compareEarliest: "Earliest claim",
    compareLegal: "At legal age",
    compareLatest: "Latest claim",
    claimCompareRun: "Compare ages",
  },
  // P22-B B2 personal pension account layer (independent third-pillar display block;
  // three field labels pp.annualContribution / pp.marginalRate / pp.returnPct are
  // hard budget rows [10,10,21], the rest are tooltips / readout labels / folding notes)
  pp: {
    title: "Personal pension (3rd pillar)",
    enable: "Show in this panel",
    annualContribution: "Annual contribution",
    annualContributionTooltip:
      "Amount you may contribute each year with pre-tax deduction (capped at CNY 12,000/year — MOF & STA Announcement 2024 No. 21; nationwide since MOHRSS Doc. 87 of 2024). Contributed at year-end and compounded at the return assumption until retirement; years actually contributed below the cap count at the actual amount.",
    marginalRate: "Marginal tax rate",
    marginalRateTooltip:
      "Your marginal income-tax bracket on wages (annual comprehensive-income table, 3%–45%, seven brackets — bracket selection, not income-derived). Annual tax saving = contribution × bracket (within-bracket basis); if a CNY 12,000 contribution moves you across a bracket boundary, the actual saving follows your annual reconciliation (the simple formula overestimates across brackets). For the 3% bracket: saving 3% is exactly offset by the 3% withdrawal tax and net advantage turns negative — your money is simply locked away, not worthwhile.",
    returnPct: "Return assumption",
    returnPctTooltip:
      "Assumed annualized return of the self-selected products (wealth / fund / savings / insurance) inside the personal pension account (default 2%, editable). An independent assumption — semantically distinct from the social-insurance individual-account crediting rate (official annual crediting by MOHRSS & MOF); never reused or linked. The account is locked until the retirement unlock point.",
    balanceAtRetire: "Balance at retirement",
    withdrawalTax: "Withdrawal tax (3%)",
    netAmount: "Net amount after tax",
    annualSaving: "Annual tax saving (within bracket)",
    totalSaving: "Contribution-phase tax savings",
    netAdvantage: "Net advantage (nominal total)",
    sixConditionsTip:
      "Only the primary case — reaching the basic-pension claiming age (unlock at retirement, flat 3% on the full amount) — is modeled. MOHRSS Doc. 39 of 2025 lists five more withdrawal cases: total loss of working ability, emigration, large out-of-pocket medical bills, 12+ months of unemployment benefits, subsistence allowance; assets are inheritable and monthly / installment / lump-sum withdrawal are interchangeable — the 3% rate is identical either way, only the timing differs; this tool does not model them individually.",
    caliberNote:
      "The personal pension is an independent third-pillar display block: EET taxation (pre-tax contributions / tax-deferred investment / flat 3% at withdrawal). Its results are not merged into the social-security pension or the coverage ratio above (two separate institutional bases never mixed); all values are nominal and undiscounted, and tax savings use the within-bracket simple basis (cross-bracket outcomes follow the annual reconciliation). Simplified estimate, not tax advice.",
  },
  common: {
    computing: "Computing…",
    nominalReturn: "Nominal return rate (annualized)",
    nominalReturnTooltip:
      "The annualized return on investments before inflation is removed.",
    inflation: "Inflation rate (annualized)",
    inflationTooltip: "How fast prices rise each year.",
    healthReserve: "Health reserve",
    healthReserveTooltip:
      "A lump sum set aside once for medical spending such as serious illness and long-term care.",
    majorInvestment: "Major investment",
    majorInvestmentTooltip:
      "One-time spending such as a home down payment or large education costs.",
    regionUrbanCn: "Urban China",
    swipeHint: "Swipe left / right to see all columns",
    // P10fix §11.2 deviation note (size-gate downgrade ①): the shared param-sync lock
    // triple reuses the existing mc.meanSync* keys verbatim (same wording; key-domain
    // unification under common.* registered for a later round). New-key count = 5.
  },
  reverse: {
    totalAssets: "Total existing assets",
    totalAssetsTooltip:
      "The total financial assets you currently have at your disposal (excluding your primary residence).",
    childReserve: "Children's reserve",
    childReserveTooltip:
      "Money set aside from total assets for child-raising and excluded from the “safe monthly spending” calculation.",
    syncButton: "Sync reserves and return assumptions with basic mode",
    investable: "Investable assets",
    sustainableMonthly: "Safe monthly spending",
    leverageYears: "Return leverage years",
    leverageTooltip:
      "Definition: 12 ÷ real return rate (in percentage points) = 480 multiplier ÷ 100; it measures how strongly the return rate leverages asset longevity. It does not mean “the assets will only last N years” — if you withdraw at the critical-principal level (i.e. the “safe monthly spending” amount), actual returns exactly cover all spending and the assets never run out (this holds within the model’s assumptions; real-world sequence risk can break this conclusion).",
    note: "“Safe monthly spending” = investable assets × real return rate ÷ 12 (perpetual withdrawal basis: only returns are spent, principal is untouched); “Return leverage years” = 12 ÷ real return rate (= 480 multiplier ÷ 100), not the years until the assets run out — at the withdrawal level above, the assets never run out (this holds within the model’s assumptions; real-world sequence risk can break it).",
    exampleLegend: "Worked examples (video-demonstration basis)",
    exampleA: "Example A: 6M − 1 child 700k − health 500k",
    exampleB: "Example B: 6M − 0 children − home 1.2M",
    exampleApplied:
      "“{{name}}” filled in; return assumptions synced to the default 4.5% − 2.0%; see the results below.",
    exampleNote:
      "Both worked examples come from the original video's demonstration (illustrative, not official documents): the video derives the target by straight division, “net investable amount ÷ 480 months”; this tool computes on the perpetual withdrawal basis (investable assets × real return rate ÷ 12), and under the default return assumptions (4.5% − 2.0%, i.e. 2.5% real) the two bases agree numerically.",
    exampleBNote:
      "For Example B the original video claimed a result of about 9,000 yuan/month (including an extra discount of about 10%, whose source could not be reconstructed); on the same basis this tool faithfully reports 10,000 yuan/month and is not adjusted down to 9,000.",
    perpetuityWarning:
      "The perpetual basis holds within the model’s assumptions (returns always positive, spending rising with the model); real-world sequence risk can break it — cf. Morningstar 2026: a 30-year horizon with a 90% success rate and 30%–50% equity portfolios gives a 3.9% starting safe withdrawal rate (fixed-real-spending baseline, excluding pensions and other external income; the yearly figures have drifted between 3.3% and 4.0% with market assumptions). That figure is based on U.S. market assumptions and is not a guarantee in any environment.",
    // P10 §7 新键（F8 反向卡双态切换「估算结果 ⇄ 编辑参数」；修订对照轮二⑧）
    viewResult: "Results",
    editParams: "Edit parameters",
  },
  loan: {
    principal: "Loan amount",
    principalTooltip:
      "The loan principal — the amount borrowed from the bank in one go.",
    annualRate: "Annual interest rate",
    annualRateTooltip:
      "The share of interest the bank charges per year; monthly rate = annual rate ÷ 12.",
    years: "Loan term (years)",
    yearsTooltip:
      "The number of years needed to pay off the whole loan; a longer term lowers the monthly payment but raises total interest.",
    yearsHint: "1 ~ {{max}} years (upper bound guarding against typos in the UI)",
    loanType: "Loan type",
    loanCommercial: "Commercial loan",
    loanHousingFund: "Housing provident fund loan",
    commercialHint:
      "Commercial loan rates move with the LPR and the added margin; please enter the latest quoted rate.",
    housingFundHint:
      "Housing provident fund rates are usually lower than commercial rates; please update “Annual interest rate” yourself to the latest rate published by your local housing fund center.",
    repayMethod: "Repayment method",
    repayMethodHint:
      "Equal payment (annuity): the same amount every month; equal principal: fixed principal every month, with the payment decreasing month by month",
    equalPayment: "Equal payment (annuity)",
    equalPrincipal: "Equal principal",
    monthlyPaymentFixed: "Monthly payment (fixed)",
    monthlyPaymentFirst: "First-month payment (decreasing month by month)",
    totalInterest: "Total interest",
    totalRepayment: "Total repayment",
    colPeriod: "Period",
    colPayment: "Payment",
    colPrincipal: "Principal",
    colInterest: "Interest",
    colRemaining: "Remaining principal",
    period: "Period {{n}}",
    rowsNote:
      "{{total}} periods in total; first 12 shown in detail. With equal principal payments keep decreasing; with annuity every payment is fixed.",
  },
  rental: {
    cityParams: "City parameters",
    cityParamsHint:
      "Selecting a city fills in that city's default holding costs (enter the property price / rent yourself)",
    tierPlaceholder: "Select a city group…",
    cityEmpty:
      "City parameter presets (rentParams.ts) are pending input from data researchers; all parameters below can be filled in manually, which does not affect the calculation.",
    tierHint:
      "{{tier}}: cities in this group — {{cities}}; reference gross rental yield range {{lo}}% ~ {{hi}}% (Numbeo, read 2026-11){{currencyNote}}",
    price: "Total property price",
    priceTooltip:
      "The full price of the home at purchase; both the loan and the down payment are based on it.",
    monthlyRent: "Monthly rent",
    monthlyRentTooltip:
      "The monthly rent the home can reliably fetch on the market.",
    downPayment: "Down payment ratio",
    downPaymentTooltip:
      "The share paid upfront at purchase; the rest is financed by the loan.",
    loanRate: "Loan rate (annualized)",
    loanRateTooltip:
      "The annualized mortgage rate; the monthly payment is computed with equal payment (annuity).",
    loanYears: "Loan term (years)",
    loanYearsTooltip: "The number of years needed to pay off the mortgage.",
    vacancy: "Vacancy rate",
    vacancyTooltip:
      "The share of the year the home cannot be rented out, losing rent in proportion.",
    maintenance: "Maintenance rate (annual)",
    maintenanceTooltip:
      "Yearly cost of repairs and upkeep, estimated as a percentage of the property price.",
    propertyFee: "Property management fee",
    propertyFeeTooltip:
      "The monthly management fee paid to the property manager.",
    otherCost: "Other annual holding costs",
    otherCostTooltip:
      "Other fixed yearly spending such as insurance and renovation amortization.",
    rentTax: "Rent tax rate",
    rentTaxTooltip:
      "The share of rental income paid as tax, computed on effective rent; enter 0 where rental income is not taxed.",
    monthlyPayment: "Monthly payment (equal payment)",
    annualNetCashFlow: "Annual net cash flow",
    paybackYears: "Static payback period",
    paybackNever:
      "Cash flow is not positive, so payback is not possible for now",
    breakdownTitle: "Annual Breakdown",
    breakdown: {
      loanAmount: "Loan amount",
      downPayment: "Down payment",
      annualGrossRent: "Annual gross rent",
      annualVacancyLoss: "Annual vacancy loss",
      annualEffectiveRent: "Annual effective rent",
      annualRentTax: "Annual rent tax",
      annualMaintenance: "Annual maintenance",
      annualPropertyFee: "Annual property fee",
      annualOtherCost: "Other annual costs",
      annualLoanPayment: "Annual loan payment",
    },
    currencyNote: "; note: the preset pricing currency is {{currency}}.",
    note: "Annual net cash flow = annual effective rent − rent tax − maintenance − property management fee − other holding costs − annual loan payment; static payback period = down payment ÷ annual net cash flow (home price changes and the opportunity cost of funds are not counted).",
    waterfallAria:
      "Rental annual cash-flow waterfall: from annual gross rent, deducted item by item through vacancy, taxes, maintenance, property fees, other costs and annual loan payments, down to annual net cash flow",
    waterfallNote:
      "Blue bars are the start / subtotal / end bars (readable from zero); green-up / red-down bars (blue / orange in the color-blind-friendly palette) are deduction bars; dashed lines connect each bar's cumulative level to the next. The down payment and the loan amount are one-off figures and are not part of the annual cash flow.",
  },
  tiers: {
    cnSection: "Chinese cities (Tier-1 to Tier-4)",
    intlSection: "International cities (grouped by GaWC 2024, not on the Chinese tier scale)",
    cnTier1: "Tier-1 cities",
    cnTier2: "Tier-2 cities",
    cnTier3: "Tier-3 cities",
    cnTier4: "Tier-4 cities",
    intlGlobal: "Intl · Global financial hubs",
    intlRegional: "Intl · Regional hubs",
    gradingNoteShort: "Chinese cities are grouped Tier-1 to Tier-4, international cities by GaWC 2024; defaults come from representative cities and can be fine-tuned.",
    gradingNote1:
      "Grading: Chinese cities are classified into Tier-1 to Tier-4 following the Yicai City Business Attractiveness Ranking conventions (strong tier-2 cities such as Chengdu and Wuhan are grouped as Tier-2); international cities differ from Chinese cities in living costs and tax systems, so they are NOT forced onto the Chinese four-tier scale — they are grouped by the GaWC 2024 classification:",
    gradingNote2:
      " Alpha++ and Alpha+ (New York / London / Tokyo / Singapore / Dubai) form \"Global financial hubs\", while Alpha and below / unclassified (Kuala Lumpur / Chiang Mai) form \"Regional hubs\". Group defaults come from the representative city of each group and can be fine-tuned manually.",
    representativeNote:
      "Group defaults use the representative city ({{city}}); fine-tune the parameters below for other cities.",
    cityJoiner: " / ",
    exampleJoiner: " / ",
  },
  city: {
    北京: "Beijing",
    上海: "Shanghai",
    深圳: "Shenzhen",
    广州: "Guangzhou",
    成都: "Chengdu",
    武汉: "Wuhan",
    东京: "Tokyo",
    纽约: "New York",
    伦敦: "London",
    新加坡: "Singapore",
    迪拜: "Dubai",
    珠海: "Zhuhai",
    海口: "Haikou",
    吉隆坡: "Kuala Lumpur",
    桂林: "Guilin",
    清迈: "Chiang Mai",
  },
  countries: {
    CN: "China",
    US: "United States",
    GB: "United Kingdom",
    DE: "Germany",
    JP: "Japan",
    SG: "Singapore",
    AU: "Australia",
    CA: "Canada",
  },
  mc: {
    currentAssets: "Current assets",
    currentAssetsTooltip:
      "Starting point of the simulation: the total investment assets you have now.",
    annualSpend: "Annual spending (base year)",
    annualSpendTooltip:
      "Total annual spending in the current (base) year; from year 1 on it rises each year by the inflation rate (year 1 spending already includes year 1's inflation sample).",
    annualSpendMismatchHint: "Differs from the Freedom tab monthly expense × 12 ({{value}}/year)",
    annualSpendSyncButton: "Sync to {{value}} (Freedom monthly expense × 12)",
    returnMean: "Mean nominal return rate",
    returnMeanTooltip:
      "The long-run average annualized return (not adjusted for inflation).",
    returnStd: "Nominal return std. dev.",
    returnStdTooltip:
      "How widely returns swing: the bigger it is, the wilder the market's ups and downs and the more extreme the good and bad years.",
    inflationMean: "Mean inflation rate",
    inflationMeanTooltip:
      "The long-run average pace of price increases.",
    inflationStd: "Inflation std. dev.",
    inflationStdTooltip: "How widely inflation swings.",
    years: "Simulation years",
    yearsTooltip: "How many years of the asset trajectory to simulate.",
    yearsHint: "1 ~ {{max}} years (upper bound guarding against typos in the UI)",
    paths: "Number of simulation paths",
    pathsTooltip:
      "How many randomized “life scripts” to simulate; more paths give steadier results but slower computation.",
    pathsHint: "1000 ~ 20000 paths (default 5000)",
    seed: "Random seed",
    seedTooltip:
      "The starting point of the random numbers: same seed + same inputs → fully reproducible results, handy for checking and sharing.",
    run: "Run simulation",
    running: "Simulation in progress…",
    depletionLabel:
      "Asset depletion probability (share of paths whose assets are ≤ 0 at any year-end)",
    medianTerminal: "Median terminal value",
    p5: "5th percentile (pessimistic)",
    p25: "25th percentile",
    p75: "75th percentile",
    p95: "95th percentile (optimistic)",
    pathsYears: "{{paths}} paths × {{years}} years",
    chartNote:
      "The horizontal axis is years and the vertical axis is in 10k CNY units; the five lines show year-by-year Monte Carlo percentiles — the thick line is the median (P50), green solid lines mark the 25th/75th percentiles (quartile band), grey thin lines mark the 10th/90th percentiles (outer band) — computed by sorting 50 representative sampled paths at each year. Same seed + same inputs → fully reproducible results (guaranteed by contract).",
    placeholder: "No simulation results yet — click “Run simulation” to get the depletion probability and the end-of-period wealth distribution.",
    emptySummary: "Will simulate {{paths}} paths × {{years}} yrs · mean {{mean}}% · vol {{std}}%",
    emptySummaryBootstrap: "Will simulate {{paths}} paths × {{years}} yrs · {{series}}",
    emptySteps: "Set parameters → run → inspect risk",
    companionLabel: "Say hello to the scale companion",
    returnMode: "Return mode",
    returnModeTooltip:
      "Normal parameters: sampling from a normal distribution of “mean ± standard deviation” (the classic approach). Historical bootstrap: random resampling with replacement (i.i.d.) from the real annual return series of the selected index, preserving the fat tails and skewness of real history while ignoring year order (serial correlation such as volatility clustering is not covered).",
    modeNormal: "Normal parameters",
    modeBootstrap: "Historical bootstrap",
    bootstrapModeNote:
      "In historical bootstrap mode, the “mean / std. dev. of nominal returns” take no part in the computation (the distribution is determined by the selected series); inflation is still sampled from a normal distribution.",
    seriesLabel: "Return series",
    seriesTooltip:
      "The index's annual return series used for bootstrapping (resampled with replacement, i.i.d.); see the tip details for the sample window, terms and source.",
    indexCsi300: "CSI 300 (China)",
    indexSp500: "S&P 500 (international)",
    // P11 §4 new series display names + bond coupon kind key (three locales isomorphic; existing seriesPriceOnly/seriesTotalReturn unchanged)
    indexCsi300Tr: "CSI 300 Total Return (China)",
    indexCba00101: "ChinaBond New Composite (bonds)",
    seriesNote:
      "{{name}}: annual returns for {{firstYear}}–{{lastYear}}, {{count}} samples ({{kind}}); source: {{source}}, fetched {{fetched}}",
    seriesPriceOnly:
      "Price index (dividends excluded; slightly understates total return)",
    seriesTotalReturn: "Total return (dividends reinvested)",
    seriesTotalCoupon: "Wealth terms (coupons reinvested monthly)",
    placeholderBootstrap: "No simulation results yet — pick a return series and click “Run simulation” to get the depletion probability and the end-of-period wealth distribution.",
    chartNoteBootstrap:
      "The horizontal axis is years and the vertical axis is in 10k CNY units; the chart shows {{count}} representative sampled paths (thin light lines) and the year-by-year median (thick line). Return samples are drawn with replacement (i.i.d., ignoring year order) from the selected index's annual series. Same seed + same inputs → fully reproducible results (guaranteed by contract).",
    strategy: "Withdrawal strategy",
    strategyFixed:
      "Fixed real spending (default)",
    strategyThreshold: "Threshold-band adjustment",
    strategyPercent: "Percentage of balance",
    thresholdExceedPct: "Over-band threshold",
    thresholdCutPct: "Withdrawal cut",
    thresholdFallPct: "Below-band threshold",
    thresholdRaisePct: "Withdrawal raise",
    thresholdNoCutYears: "Final no-cut years",
    thresholdFreeze: "Freeze raises in negative-return years",
    thresholdBandTooltip:
      "This year's withdrawal rate = last year's withdrawal amount ÷ start-of-year assets. When the rate drifts above the initial withdrawal rate by more than the “over-band threshold”, this year's spending is cut by the “withdrawal cut” and then re-indexed to inflation; when it falls below the initial rate by more than the “below-band threshold”, spending is raised by the “withdrawal raise”. Defaults: ±20% / ±10% (the literature's optimal solution — tighter thresholds or larger cuts do not further improve success rates).",
    thresholdFreezeTooltip:
      "If last year's return was negative and this year's withdrawal rate is above the initial withdrawal rate, the inflation raise is skipped for that year (a one-year nominal freeze, with no catch-up later).",
    percentRealReturn: "Real-return assumption",
    percentRealReturnTooltip:
      "The long-run real-return assumption used to amortize the current balance (annuitize it) out to the planning horizon; it defaults to “mean nominal return − mean inflation” ({{value}}%) and can be edited. Each percentage point added to the real-return assumption lifts the initial withdrawal rate by roughly 0.6–0.8 percentage points.",
    percentBoundTooltip:
      "Spending floor: this year's spending will not fall below this percentage of last year's withdrawal amount (0 = off; 95 is a common choice — once enabled, mid-horizon depletion can occur again). Spending cap: this year's spending will not exceed this percentage of the first year's actual amortized spending, inflated forward (0 = off).",
    percentFloor: "Spending floor (% of last year's withdrawal)",
    percentCap: "Spending cap (% of first year's actual amortized spending)",
    initialWithdrawalRate: "Initial withdrawal rate",
    initialWithdrawalRateTooltip:
      "Annual spending (base year) ÷ current assets; the threshold-band strategy anchors to it, and the percentage-of-balance strategy uses it jointly as the purchasing-power reference.",
    withdrawalP5: "Final-year withdrawal, 5th percentile (pessimistic)",
    withdrawalMedian: "Final-year withdrawal, median",
    withdrawalP95: "Final-year withdrawal, 95th percentile (optimistic)",
    strategyNoteShort:
      "The default and “fixed” both uplift spending with inflation (equivalent to fixed real spending); the legacy name “Fixed nominal” is retired. The threshold band uses the literature’s optimal ±20% / ±10%; percentage-of-balance never depletes by construction — purchasing-power risk shows in final-year withdrawals (see the tip).",
    strategyNote1:
      "Naming: the default and “fixed” strategies both uplift spending by the inflation sample each year (equivalent to fixed real purchasing power); the legacy name “Fixed nominal” is retired and the numbers never changed. Threshold band: the literature’s optimal parameters are ±20% / ±10% with no cuts in the final 15 years (tighter thresholds or larger cuts do not further improve success rates). Percentage of balance: the balance is amortized in real terms out to the planning horizon, so depletion is ruled out by construction — purchasing-power risk shows up in the final-year withdrawal percentiles.",
    strategyNote2:
      " Arithmetic anchor: with assets down 25%, the same withdrawal amount pushes the withdrawal rate from 4.00% up to 5.33% — this rebound of the withdrawal rate after bad years is at the core of how sequence risk transmits.",
    chartAria:
      "Monte Carlo simulation chart: {{paths}} paths simulated over {{years}} years, depletion probability {{prob}}%, median terminal value {{median}}",
    doneAria: "Simulation finished: depletion probability {{prob}}, median terminal value {{median}}",
    // P10 §7 新键（§4.3 MC 均值「跟随核心参数」锁标：aria / hint / 恢复联动按钮）
    meanSyncLockAria: "Follows core parameters; click to unlock",
    meanSyncHint: "Tracks the basic-mode core parameters; while locked, display and run values follow them",
    meanSyncRestore: "Restore core-parameter sync",
    // H-02 新键（2026-12-09：期初资产联动锁态 hint；锁标 aria / 恢复钮三语键复用
    // mc.meanSync* 同族——降档登记）
    assetsSyncHint: "Follows freedom-page assets, or the reference line when unset; unlock to edit",
    // P12 §3.1 MC panel keys (MDD readout row + tolerance; reuses mc namespace)
    drawdownTitle: "Max drawdown distribution",
    drawdownTolerance: "Drawdown tolerance %",
    drawdownBreach: "Breach probability",
    drawdownNote:
      "Measured on year-end values; larger intra-year drawdowns see the stress anchors",

  },
  pf: {
    // P12 §3.3 new keys (mirror of zh-CN; stressAnnualCmp intentional extension registered)
    title: "Portfolio",
    weightStock: "Stocks",
    weightBond: "Bonds",
    weightGold: "Gold",
    weightLinked: "Inflation-linked",
    weightSumOk: "Sum 100%",
    weightSumErr: "Sum {{sum}}% ≠ 100%",
    corrTitle: "Correlation (annual returns)",
    corrStockBond: "Stock × Bond",
    corrStockGold: "Stock × Gold",
    corrStockLinked: "Stock × Linked",
    corrBondGold: "Bond × Gold",
    corrBondLinked: "Bond × Linked",
    corrGoldLinked: "Gold × Linked",
    corrReset: "Reset correlation",
    corrTip:
      "n=21 annual observations (Fisher 95% CI [−0.72, +0.01]) — the point estimate is unstable; gold correlations use USD proxies; inflation-linked is a modeling construct (no investable domestic instrument). Defaults use point estimates and can be adjusted toward 0 (conservative diversification).",
    expReturn: "Portfolio μ",
    vol: "Portfolio σ",
    caliberPlan: "Planning assumptions",
    caliberHist: "Recalculated history",
    caliberTip:
      "Two calibers side by side: historical means are dominated by three extreme years and badly optimistic; planning defaults are conservative engineering values. Neither is an expected-return promise.",
    apply: "Apply to simulation",
    applyBootstrapBlock:
      "Bootstrap mode requires gold and inflation-linked weights to be 0 (no in-library series)",
    // F5 (P12 dual-acceptance round 1): gating note for the recalculated-history caliber —
    // reusing applyBootstrapBlock attributed the wrong state; same long-text wrapping tier
    // (exempt from the single-line budget, mirrors applyBootstrapBlock)
    histCaliberBlock:
      "Recalculated history does not apply to gold and inflation-linked (no in-library series)",
    stressTitle: "Historical stress scenarios",
    stress2008: "2008 (global financial crisis)",
    stress2020: "2020 (V-shaped shock)",
    stress2022: "2022 (stock-bond decline)",
    stressShock: "Shock year {{v}}",
    stressRecover: "≈{{years}} years to recover",
    stressUnrecovered: "Not recovered (≈{{gap}} from peak)",
    stressPeakValley: "Peak-to-trough {{v}}",
    stressRecoverMonths: "≈{{months}} months to recover",
    stressAnnualCmp: "Annual: {{a}} / {{b}} (no drawdown)",
    stressNote:
      "Returns only (no withdrawals/inflation); year-end drawdown — larger intra-year drawdowns: simulation leaf",
    doneAria: "Portfolio expectation {{mu}}, volatility {{sigma}}",
  },
  accumulation: {
    currentAssets: "Current assets",
    currentAssetsTooltip: "Starting point of the simulation: the total investment assets you have now.",
    monthlyIncome: "After-tax monthly income",
    monthlyIncomeTooltip:
      "Take-home monthly income (after-tax terms); monthly saving = income − expense, which can be negative.",
    monthlyExpense: "Monthly expense",
    monthlyExpenseTooltip:
      "Your average total monthly spending under the current lifestyle; it rises with inflation from year 1 on.",
    expenseMismatchHint: "Differs from the Freedom tab monthly expense ({{value}})",
    expenseSyncButton: "Sync to the Freedom tab monthly expense ({{value}})",
    targetValue: "Financial freedom target (base year)",
    targetValueTooltip:
      "The asset threshold for judging “reached”; it is raised year by year with inflation (year-t target = this value × the cumulative inflation factor).",
    syncButton: "Sync the critical value with basic mode",
    syncedHint:
      "The target is currently linked live to the basic mode's critical value; editing the target by hand breaks the link.",
    savingLine: "Current terms: monthly saving = {{income}} − {{expense}} = {{saving}} yuan/month",
    fiLabel: "Probability of reaching financial freedom",
    fiHint:
      "Share of paths whose assets at any year-end are ≥ that year's target (the target rises with inflation)",
    sustainYears: "Sustainability check years",
    sustainYearsTooltip:
      "After the target is reached, simulate N more years of withdrawing the full monthly expense (rising with inflation) and test survival; 0 = off. Reaching the target once ≠ staying wealthy: sequence risk can wreck the plan right after the goal is hit — the sustained success rate counts only paths that reach the target AND survive N years of withdrawals.",
    sustainedLabel: "Sustained success probability",
    sustainedHint: "Share of paths that reach the target and survive {{years}} years of withdrawals; N = 0 means not measured",
    yearsTitle:
      "First-hit year distribution (integer years, reaching paths only; “—” means no path reaches the target)",
    finalTitle: "End-of-period asset distribution (all paths)",
    chartNote:
      "The horizontal axis is years and the vertical axis is in 10k CNY units; thin light lines are {{count}} representative sampled paths, the thick line is the year-by-year median, the dashed line is the year-by-year target drawn at the mean inflation rate (each path's actual judgement uses its own inflation sample), and the solid line marks the base-year target. Same seed + same inputs → fully reproducible results (guaranteed by contract).",
    placeholder: "No simulation results yet — click “Run simulation” to get the probability of reaching the goal and the first-hit-year distribution.",
    targetLineLabel: "Target",
    medianNarrative: "Median path expected to reach the goal in year {{years}}",
    mode: "Simulation mode",
    modeForward: "Forward simulation",
    modeReverse: "Back-solve savings",
    yearsToTarget: "Target years",
    requiredSaving: "Required monthly saving",
    reverseNote:
      "Closed-form solution: a deterministic projection in which returns and inflation always equal their means, solving back for the monthly saving that makes year-{{years}} end-of-period assets exactly equal the inflation-adjusted target; a negative value means current assets are already ahead of the target and the goal can be reached with no further saving.",
    verify: "Monte Carlo verification",
    verifyResult:
      "Probability of reaching the goal within {{years}} years: {{pct}}% ({{paths}} paths, monthly saving = {{saving}})",
    verifyNote:
      "Verification reruns the Monte Carlo with “target years = {{years}}, monthly saving = {{saving}}”; the median path compounds at the geometric mean (≈ arithmetic mean − σ²/2), which usually lags the deterministic solution, so a success probability below 50% is normal — the gap is the cost of volatility.",
    chartAria:
      "Work-years accumulation simulation chart: {{paths}} paths simulated over {{years}} years, {{prob}}% probability of reaching the target",
  },
  seq: {
    title: "Sequence-risk comparison (deterministic)",
    // M-01 ④：<640 en L4 序列段短形态（「确定性」移入提示由既有 title/aria 承载）
    titleShort: "Seq. risk",
    modeRolling: "Rolling start years",
    modeReorder: "Three-order comparison",
    direction: "Cash-flow direction",
    directionWithdrawal: "Withdrawal basis",
    directionAccumulation: "Accumulation basis",
    windowYears: "Rolling window length (years)",
    initialRate: "Initial withdrawal rate",
    annualSaving: "Annual saving (deposited at year-end)",
    run: "Run comparison",
    fateBest: "Best (start year {{year}})",
    fateMedian: "Median",
    fateWorst: "Worst (start year {{year}})",
    terminalMultiple: "Terminal multiple",
    depletedYear: "Depleted in year {{year}}",
    originalOrder: "Original order",
    worstFirst: "Bad years first (ascending)",
    bestFirst: "Good years first (descending)",
    note1: "Deterministic simulation: returns are taken year by year from the selected series, inflation is set to 0 (nominal = real), and no random sampling is involved. Rolling-start mode: the sample contains only {{count}} rolling windows, so the conclusions are illustrative rather than statistically guaranteed;",
    note2: " three-order mode: ascending / descending merely reorders the returns (the geometric mean is unchanged), and every terminal-value difference comes from the ordering itself. Series provenance follows the data-layer annotations.",
    chartAria:
      "Sequence-risk fate curves: the best, median and worst year-by-year asset paths, {{count}} start-year windows × {{years}} years",
    doneAria: "Sequence comparison finished: best {{best}}, median {{median}}, worst {{worst}}",
    placeholder:
      "No comparison run yet — pick a series and a basis, then click “Run comparison” to see how different starting points lead to different terminal fates.",
  },
  scenario: {
    namePlaceholder: "Scenario name, e.g. Frugal edition",
    nameLabel: "Scenario name",
    save: "Save current parameters",
    saved: "Saved scenario “{{name}}”",
    saveFailedFull: "The scenario library is full (limit {{max}}); please delete scenarios you no longer need first",
    saveFailedStorage: "Save failed: the browser's local storage is unavailable or full",
    listTitle: "Saved scenarios ({{count}})",
    listEmpty: "No scenarios to compare yet — name and save the current parameters above, then load them side by side",
    load: "Load",
    loaded: "Loaded scenario “{{name}}”",
    delete: "Delete",
    deleteConfirm: "Delete this scenario? This cannot be undone.",
    deleted: "Deleted scenario “{{name}}”",
    versionMismatch: "Cannot load (version or data mismatch)",
    compareTitle: "Key metric comparison (recomputed per scenario by the deterministic calculation core)",
    // M-01 ⑥（docs/handover.md §9.4 第 6 项）：<640 en K3/K4 槽条段短形态
    compareTitleShort: "Compare",
    spendRowNote:
      "The first row, “Annual spending (base year)”, is each scenario's saved input (it only drives the Monte Carlo simulation); the remaining 8 rows are deterministic metrics recomputed per scenario and do not change with it — to compare depletion probabilities, load a scenario and run the simulation.",
    metricCritical: "Financial freedom reference line",
    metricRentalNet: "Rental net annual cash flow",
    metricPayback: "Rental payback period (years)",
    metricPension: "Estimated monthly pension",
    metricCoverage: "Pension coverage ratio",
    metricNetIncome: "After-tax annual income",
    metricSustainable: "Sustainable monthly spending",
    metricSaving: "Monthly saving (salary basis)",
    export: "Export image",
    exportNote: "Computed locally · Not investment advice",
    exportDone: "Comparison image exported",
    exportFailed: "Failed to export the comparison image",
    exportCsv: "Export CSV",
    exportCsvDone: "Comparison CSV exported",
    exportCsvFailed: "Failed to export CSV",
    csvMetricHeader: "Metric",
    overlaySwitch: "Scenario overlay",
    overlaySwitchShort: "Overlay",
    overlayLegendBase: "Baseline path",
    overlayLegendScenario: "Scenario path",
    overlayChartAria: "Baseline vs scenario “{{name}}” asset path overlay (x: age, y: closing assets)",
    overlayEmpty: "Overlay unavailable — save a scenario above first",
    baseColName: "Current inputs",
  },
  tax: {
    countryLabel: "Country / region",
    countryHint: "Tax tables are given in each country/region's local currency",
    grossIncome: "Pre-tax annual income (local currency)",
    grossIncomeTooltip:
      "Total annual pre-tax income, entered in the local currency of the selected country/region.",
    manualRate: "Simplified effective tax rate",
    manualRateHint:
      "With “Other” selected, you can enter a simplified effective tax rate by hand (tax actually paid ÷ pre-tax income)",
    manualRatePlaceholder: "e.g. 18 (i.e. 18%)",
    manualRateEmpty: "Enter an effective tax rate before computing.",
    manualRateApplied:
      "Taxed directly at a single flat rate of {{rate}} (no deductions).",
    disclaimer:
      "Built-in simplified tax rates based on the public 2025 tax brackets; not tax advice.",
    otherDisclaimer:
      "“Other” approximates with a manually entered effective rate and does not represent the country/region's actual tax system; {{disclaimer}}",
    tableMissing:
      "The tax table for “{{country}}” is pending input from data researchers (src/data/taxTables.ts is currently a placeholder empty array), so it cannot be computed yet; you can switch to “Other” and enter a simplified effective tax rate by hand.",
    taxableIncome: "Taxable income",
    taxAmount: "Annual tax",
    netIncome: "After-tax income",
    effectiveRate: "Effective tax rate",
    currencySectionTitle: "Multi-Currency and Regional Checks",
    other: "Other",
  },
  currency: {
    label: "Currency",
    hint: "After switching, global amounts use the corresponding symbol as a prefix; all formulas are currency-agnostic (multiplier × monthly expense holds in any currency)",
    refreshRates: "Refresh exchange rates",
    online: "Online fetch",
    offline: "Offline snapshot",
    rateUnavailable: "Exchange rates pending data",
    rateLine: "1 {{base}} ≈ {{rate}} {{target}}",
    sourceLine:
      "Source: {{source}}{{offlineNote}}; data as of: {{updated}}; fetched locally: {{fetchedAt}}{{note}}",
    offlineNote: " (offline snapshot; live fetch failed or timed out)",
    loadingRates: "Loading exchange rates…",
    cnyNotice:
      "Default parameters are given in CNY terms; after switching currencies, please adjust the values yourself.",
    benchmarkBelow:
      "Your monthly expense is clearly below the per-capita consumer spending level of {{region}} (about {{anchor}} yuan/month, per the National Bureau of Statistics for {{year}}); please confirm the definitions match (e.g. whether rent is included).",
    benchmarkAbove:
      "Your monthly expense is clearly above the per-capita consumer spending level of {{region}} (about {{anchor}} yuan/month, per the National Bureau of Statistics for {{year}}); please confirm whether the figure reflects a high-spending city.",
    benchmarkNoticePrefix: "Non-blocking notice: ",
    benchmarkInfoCny:
      "The deviation check is anchored to China's urban per-capita consumer spending (National Bureau of Statistics); it is advisory only and never blocks usage.",
    benchmarkEmpty:
      "The regional per-capita consumer spending reference (regional.ts) is still placeholder-empty data; the deviation check will turn on automatically once the data is filled in.",
    engelLabel: "Your Engel coefficient (optional)",
    engelHint:
      "Food spending ÷ total spending; a lower value usually indicates a higher standard of living",
    engelPlaceholder: "Optional, 0 ~ 1",
    engelEmpty: "Not filled in; optional to provide, for comparison.",
    engelNoBenchmark:
      "Your Engel coefficient is {{value}}; the typical regional range is pending data.",
    engelCompare:
      "Your Engel coefficient is {{value}}, {{position}} the typical range for {{region}} ({{lo}} ~ {{hi}}, {{year}} terms).",
    engelBelow: "below",
    engelAbove: "above",
    engelWithin: "within",
    noTimestamp: "Data unavailable",
  },
  sensitivity: {
    // P10fix E6 键值变更③：F3/F7/K1/L4/R4 槽条段 en ≤16（§11.1 行 4）
    title: "Sensitivity",
    // M-01 ⑦：<480 en hero 入口行短形态（320 档单词无法折行曾恒省略）
    titleShort: "Sens.",
    plusRow: "+{{pct}}%",
    minusRow: "−{{pct}}%",
    note: "At a given multiplier, the reference line moves linearly and proportionally with the monthly expense: for every {{pct}}% change in monthly expense the reference line moves by about {{delta}}; the children, health and major-investment reserves are unaffected by the monthly expense — the “appetite that can never be filled” shows up here exactly as how far the reference line rises.",
    unavailable:
      "The real return rate is ≤ 0, so the sensitivity cannot be computed (please adjust “Core Parameters”).",
    baseRefLabel: "Baseline reference line",
    chartAria:
      "Monthly-expense sensitivity tornado chart: the financial freedom reference lines for six monthly-expense levels, sorted by deviation in descending order, with the baseline reference line dashed",
    legendHigher: "Above baseline (harder to reach)",
    legendLower: "Below baseline (easier to reach)",
  },
  share: {
    copy: "Copy share link",
    copiedShort: "Copied",
    copyTooltip:
      "Encodes all of your current business inputs (UI preferences such as theme / language / currency excluded) into the link; anyone who opens the pasted link gets the exact same parameter set. The link content is reversible encoding (encoding ≠ encryption): anyone holding the link can read every business input — do not carry numbers you would not share.",
    copied: "Share link copied to the clipboard",
    copyFailed:
      "Copy failed: please update the app or browser and try again",
    restored: "All business inputs restored from the share link",
    restoreIgnored:
      "The share link content could not be recognized (ignored; default parameters are shown)",
    strategyLegacyNotice: "The legacy “inflation uplift” withdrawal basis in the old link has been merged into Fixed real spending (the two are numerically identical)",
  },
  life: {
    trajectoryTitle: "Trajectory overview",
    // M-01 ③：<480 en L1 人生轨迹分段短形态（资产组全称 "Assets" 自身即短，不设键）
    trajectoryTitleShort: "Summary",
    fiFirstYear: "FI first reached (mean path)",
    fiNotReached: "Not reached",
    fiAtStart: "Already met at the start",
    bridgeYears: "Bridge years",
    bridgeFunding: "Bridge funding needed",
    pensionMonthly: "Projected monthly pension",
    pensionStartAt: "Pension starts in year {{year}} (age {{age}})",
    finalAssets: "Deterministic final assets",
    depletedAt: "Depleted in year {{year}}",
    survived: "Not depleted",
    // P22-B B1 tier b (companion read at the depleted year, male/female pair on the
    // life-table basis — folding tier, not in budget)
    survivalAtDepleted:
      "Survival to that age: male {{pMale}} / female {{pFemale}} (from current age, life-table basis)",
    sameSeedRef: "Simulation ref.: {{label}}",
    caliberNote:
      "This timeline is one optimistic reference path where markets simply follow their average; the accumulation-simulation median is the typical outcome across thousands of random markets — usually later and more conservative. Plan with the median as your floor and this line as upside; sustainability caveats in the tip (first touch ≠ sustained).",
    caliberTooltip:
      "Full basis: timeline living expense, saving base and growth rates take the work-years panel mean parameters; the multiplier and pension amounts take the basic card and pension panel bases respectively (identical by default, diverging once either panel is edited). Bridge funding is pure living expense (480 multiplier); one-off reserves for children, health and major outlays count once and are not split into rows. When real return ≤ 0 the 480-multiplier family takes the contract error branch while the yearly timeline stays well-defined at r = i — withdrawals degrade to a 40-year linear real drawdown (display-layer basis) and accumulation to constant-real saving. Survival is judged on assets ≤ 0 — first touch ≠ sustained, sustained ≠ never fell below target. Life events only act on the timeline below; the basic card's one-off reserves only act on the 480 critical value — the two are independent and never offset each other. The survival pair is a static-saving basis and excludes income growth.",
    timelineLabel: "Event marks",
    pensionStartMark: "Pension starts",
    lensLabel: "Time lens (drag or use arrow keys to inspect year by year)",
    // L-03 (2026-12-09) reading-panel dedup: the read sentence drops {{value}} — the
    // amount lives solely in the structured "Closing assets" row (lensClosing).
    lensValueText: "Year {{year}}, age {{age}}",
    lensWithdrawal: "Annual withdrawal",
    lensClosing: "Closing assets",
    lensAfterDepleted: "Depleted — all later years stay at 0",
    // ---- P9 life events (docs/p9-spec.md §10 key budget) ----
    eventsTitle: "Life events",
    eventsTitleShort: "Events",
    // P10-F 修复轮（375×667 en life 溢出归因）：104 字符折三行（+54px）——缩至单行，
    // 语义由按钮就近承载；zh/zh-Hant 原文 CJK 37 字 ≤2 行不动。
    eventsEmpty: "No life events yet — add the first one below.",
    eventAdd: "Add event",
    eventCount: "{{count}} / 20",
    eventKindHome: "Home purchase",
    eventKindChild: "Child-raising",
    eventKindHealth: "Health phase",
    eventAge: "Age when it happens",
    eventEndAge: "End age",
    eventAmount: "Amount (at today's prices)",
    eventAnnualAmount: "Annual amount (at today's prices)",
    eventEndAgeError: "End age cannot be earlier than the start age",
    eventEdit: "Edit",
    eventDelete: "Delete",
    eventMarkHome: "Home purchase in year {{year}}",
    eventMarkChild: "Year {{year}} · child costs",
    eventMarkHealth: "Year {{year}} · health costs",
    ppMetLabel: "Purchasing-power met share ({{count}} retirement years)",
    ppGapLabel: "Purchasing-power cumulative gap (at today's prices)",
    ppNotMeasured: "Not measured",
    eventsAxisLabel: "Life event marks",
  },
  a11y: {
    skipToContent: "Skip to main content",
    resultAnnouncement: "Reference line updated: {{value}}",
    resultAnnouncementAssets: "Existing assets are about {{pct}}% of the reference line",
  },
};

export default en;
