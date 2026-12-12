#!/usr/bin/env node
/**
 * ============================================================================
 * 数据层校准断言（wf01-spec.md §4；校准清单 8 项中 ①②③⑥ 的机读镜像。
 * 零新依赖——esbuild 随 vite 在依赖树内，先例 scripts/check-share.mjs:33-40 /
 * scripts/check-currency.mjs；人读台账镜像 docs/data-dictionary.md，两处键一一映射）
 * ============================================================================
 *
 * 经 esbuild 转译后在 Node 内以 node:assert 断言十五组：
 *  A 消费口径——面板两环 2,456/29,476 与 2,989/35,869 在位、默认 2,990 取整口径注在位、
 *    三语 marketNote 同步、README 双语 2025 年口径落位（34,557/2,880 清零）；
 *  B 480 与首屏临界——12 ÷ 0.025 = 480 严格相等；2990×480+200,000 = 1,635,200 且
 *    与 ACCUMULATION_DEFAULTS.targetValue 全等；
 *  C MC 年支出——MONTE_CARLO_DEFAULTS.annualSpend = 2990×12 = 35,880；
 *  D 费雪双口径——近似 480（容差断言，见下偏差注）、精确 489.6、精确临界 1,663,904、
 *    realReturnAssumpPct = 4.5 − 2.0 = 2.5；
 *  E 预设自洽——四画像 breakdown 五项和 === monthlyExpense（4500/8000/11000/2000）、
 *    四画像 costPerChild === 580000；
 *  F 育儿双口径标注——defaults.ts costPerChild 行 ±2 行含「视频口径」、presets 一孩
 *    note 含 53.8 对照、展示层全国 53.8、三语 tooltip/hint 统一 0–17 且全键无 0–18 残留、
 *    README 默认值免责行含 53.8；
 *  G 社保环锚定——chainSsf value "7.39%" 与 official 同源、scope 含「至 2024 年末」
 *    与 7.62 更新口径、不含「最新」、insights 全文零收益承诺式命中；
 *  H 算例 B 更正——480 法则直除复算 10,000；三语 exampleBNote 差异注在位；
 *  I 假设区间标注——chainNominal 为 video 假设口径（禁「研究表明/历史平均」）、
 *    nominalReturnPct = 4.5、三语折叠头含 4.5%。
 *  N 对账算例（P20 批 5 ⑤）——RECON_CASES 结构在册、覆写键集 ⊆ defaults 切片键集、
 *    夹具纪律（社平工资 10,343 覆写线 / L11-D 产品默认线）、E1 段接线存在性。
 *  O 计发月数全表（P22-A1）——PENSION_MONTHS_TABLE 键集 = 40–70 连续整数 31 档、
 *    抽样五档（40/55/60/63/70）逐值对齐国发〔2005〕38号附表官方转载。
 *  P 延迟退休推演（P22-A2）——GENDER_GROUPS 三组元数据自洽（键序/原法定/目标/节奏/
 *    上限 = 年龄跨度×12/基准月/labelKey 三语在位）+ legalRetirementAge 七例逐值
 *    （期望值按《办法》第一条节奏算式独立推导，注释即推导式）+ 封顶边界双例 +
 *    弹性窗口三例（第三条：提前下限 = 原法定、延迟上限 = 法定整岁 + 3）+
 *    域外 null（早于各组基准月 / 超表尾 2099-12 / 出生月非法）。
 *  R 生命表（P22-B B1，置空态先行）——表键集两键 / e₀ 校准锚 81.1/85.4 / AGE_MAX
 *    在册 / 置空态显式 skip（打印「生命表待补采」，半成品入库 tripwire）或在库全量
 *    （行数相等 / qx 域校验 / 0 岁高 6–7 岁最低形态 / e₀ 方向+量级 ±2 / 判性 NaN
 *    契约）/ 性别映射三例 / @data-meta 四字段；
 *  S 个人养老金（P22-B B2）——cap 12,000 / 领取税 3%（21号公告直读）/
 *    MARGINAL_RATE_OPTIONS 与 T1 bands 派生同源七档 / defaults 切片钉住
 *    （enabled=false 零漂移 + 单源）/ estimatePersonalPension 闭式算例五值
 *    （486,816.95/14,604.51/472,212.44/21,395.49 + r=0 退化）/ 跨档精确算法勘误算例
 *    （T(40,000)=1,480、节税 640、净税差 280 + 同档简式一致例 1,200）/
 *    PensionPanel enabled 条件闸与主链路零并轨静态断言 / @data-meta 四字段。
 *
 * 独立推导纪律：全部数值期望在注释中写明算式（不许「魔法期望数」），可运行处直接运行。
 *
 * 与 wf01-spec §4 表的三处实施偏差（如实登记，台账 data-dictionary.md 同步）：
 *  1. 组 D 近似式：spec 写 `12/(0.045-0.02)===480` 严格相等，IEEE-754 实测为
 *     480.00000000000006（本会话 node -e 复算），严格相等不成立——按表内「（近似口径）」
 *     语义落 1e-9 容差断言；
 *  2. 组 A marketNote：en 文案为英文（"rounded from the urban figure"），断言按
 *     en 含 "rounded" 落锁（zh-CN/zh-Hant 仍断「取整」汉字）；
 *  3. 组 H exampleBNote：zh-Hant 为逐词繁体（「萬」非「万」），按 locale 分别断言。
 *
 * 用法：node scripts/check-data.mjs（或 npm run check:data）
 */
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { transformSync } from "esbuild";

// ---------------------------------------------------------------------------
// 1) 转译加载（纯数据模块零运行时依赖路径；deps：随主模块一并转译进同一临时目录的
//    运行时依赖。Node ESM 要求显式扩展名——defaults.ts 转译后保留的说明符
//    "./pensionParams" 按同相对路径改写为 "./pensionParams.mjs" 再落盘）
// ---------------------------------------------------------------------------
const tmpDirs = [];

/** 相对说明符 → .mjs 显式扩展名改写（Node ESM 显式扩展名要求；主模块与依赖同式处理——
 *  P20 批 5 组 N 起依赖代码同样改写：defaults.ts 作为 reconciliation.ts 的依赖入临时目录时，
 *  其自身 pensionParams/taxTables 说明符也须补扩展名） */
function rewriteSpecifiers(code) {
  return code
    .replace(/from "\.\/pensionParams"/g, 'from "./pensionParams.mjs"')
    // 骨架修复轮（F6）：taxTables 依赖说明符同步补 .mjs 扩展（Node ESM 显式扩展名）
    .replace(/from "\.\/taxTables"/g, 'from "./taxTables.mjs"')
    // P12 组 L：portfolio.ts 依赖 indexSeries——同款说明符重写（Node ESM 显式扩展名）
    .replace(/from "\.\/indexSeries"/g, 'from "./indexSeries.mjs"')
    // P20 批 5 组 N：reconciliation.ts 依赖 defaults——同款说明符重写
    .replace(/from "\.\/defaults"/g, 'from "./defaults.mjs"');
}

async function loadModule(rel, name, deps = []) {
  const dir = mkdtempSync(join(tmpdir(), `wf-check-data-${name}-`));
  tmpDirs.push(dir);
  for (const dep of deps) {
    const depSource = readFileSync(new URL(dep.rel, import.meta.url), "utf8");
    const { code: depCode } = transformSync(depSource, {
      loader: "ts",
      format: "esm",
      target: "es2020",
    });
    writeFileSync(join(dir, `${dep.name}.mjs`), rewriteSpecifiers(depCode), "utf8");
  }
  const source = readFileSync(new URL(rel, import.meta.url), "utf8");
  let { code } = transformSync(source, { loader: "ts", format: "esm", target: "es2020" });
  if (deps.length > 0) {
    code = rewriteSpecifiers(code);
  }
  const outFile = join(dir, `${name}.mjs`);
  writeFileSync(outFile, code, "utf8");
  return { mod: await import(pathToFileURL(outFile).href), dir };
}

function cleanup() {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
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

try {
  // ---------------------------------------------------------------------------
  // 2) 夹具与源码文本（README / 源码注释类断言只锚定文本落位，不执行）
  // ---------------------------------------------------------------------------
  const { mod: defaults } = await loadModule("../src/data/defaults.ts", "defaults", [
    { rel: "../src/data/pensionParams.ts", name: "pensionParams" },
    // 骨架修复轮（F6）：defaults 播种中国税表——taxTables 入 deps（defaults.ts 新增
    // `from "./taxTables"` 导入；转译产物为 ESM，须同目录携带该依赖）
    { rel: "../src/data/taxTables.ts", name: "taxTables" },
  ]);
  // P12 §3.4/§7.1：组合参数数据层（组 L 载体）——indexSeries 入 deps（portfolio.ts
  // 压力锚自库内具名序列派生，单一真源；loadModule 重写说明符见下方同款 replace）；
  // indexSeries 模块本体复用下方组 J 既有加载绑定（L3 复取同源复核）
  const { mod: portfolio } = await loadModule("../src/data/portfolio.ts", "portfolio", [
    { rel: "../src/data/indexSeries.ts", name: "indexSeries" },
  ]);
  const { mod: presets } = await loadModule("../src/data/presets.ts", "presets");
  const { mod: insights } = await loadModule("../src/data/insights.ts", "insights");

  const {
    BASELINE_DEFAULTS,
    MONTE_CARLO_DEFAULTS,
    MONTE_CARLO_STRATEGY_DEFAULTS,
    ACCUMULATION_DEFAULTS,
  } = defaults;
  const { PRESET_PROFILES } = presets;
  const {
    INSIGHT_CHAIN_STEPS,
    INSIGHT_MARKET_ENTRIES,
    INSIGHT_CHILD_COST_REGIONS,
    INSIGHT_HEALTH_ENTRIES,
  } = insights;

  const flats = {};
  for (const [locale, rel] of [
    ["zh-CN", "../src/i18n/locales/zh-CN.ts"],
    ["zh-Hant", "../src/i18n/locales/zh-Hant.ts"],
    ["en", "../src/i18n/locales/en.ts"],
  ]) {
    const { mod, dir } = await loadModule(rel, `i18n-${locale}`);
    flats[locale] = flatten(mod.default);
    rmSync(dir, { recursive: true, force: true });
  }

  const defaultsSource = readFileSync(new URL("../src/data/defaults.ts", import.meta.url), "utf8");
  const insightsSource = readFileSync(new URL("../src/data/insights.ts", import.meta.url), "utf8");
  const readmeZh = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const readmeEn = readFileSync(new URL("../README.en.md", import.meta.url), "utf8");

  // ---- 组 A 消费口径 -------------------------------------------------------
  // 独立推导：官方仅发布年值，折月 = 年值 ÷ 12 的派生算术（不得写成官方月度数据）。
  // 29,476 ÷ 12 = 2,456.333… → 面板展示 2,456 元/月
  // 35,869 ÷ 12 = 2,989.083… → 面板展示 2,989 元/月；默认 2,990 = 2,989 取整到十位
  assert.ok(Math.abs(29476 / 12 - 2456.3333) < 0.001, "断言 A0 失败：29476/12 应 ≈ 2456.33");
  assert.ok(Math.abs(35869 / 12 - 2989.0833) < 0.001, "断言 A0 失败：35869/12 应 ≈ 2989.08");
  const marketNat = INSIGHT_MARKET_ENTRIES[0];
  const marketUrb = INSIGHT_MARKET_ENTRIES[1];
  assert.ok(
    marketNat.value.includes("2,456") && marketNat.value.includes("29,476"),
    "断言 A1 失败：市场参考[0] 应含全国年值 29,476 与折月 2,456",
  );
  assert.ok(
    marketUrb.value.includes("2,989") && marketUrb.value.includes("35,869"),
    "断言 A2 失败：市场参考[1] 应含城镇年值 35,869 与折月 2,989",
  );
  assert.ok(
    marketUrb.scope.includes("2,990") && marketUrb.scope.includes("取整"),
    "断言 A3 失败：市场参考[1] scope 应注明默认 2,990 取整口径",
  );
  for (const locale of ["zh-CN", "zh-Hant"]) {
    const note = flats[locale]["insights.marketNote"];
    assert.ok(
      note.includes("2,990") && note.includes("取整"),
      `断言 A4 失败：${locale} marketNote 应含 2,990 与「取整」`,
    );
  }
  // 偏差注 2：en 文案为英文，"取整" 对应 "rounded"
  assert.ok(
    flats.en["insights.marketNote"].includes("2,990") &&
      flats.en["insights.marketNote"].includes("rounded"),
    "断言 A4 失败：en marketNote 应含 2,990 与 rounded",
  );
  for (const [tag, text] of [["zh", readmeZh], ["en", readmeEn]]) {
    assert.ok(
      text.includes("35,869"),
      `断言 A5 失败：README.${tag === "zh" ? "md" : "en.md"} 应含 2025 年城镇口径 35,869`,
    );
    assert.ok(
      !text.includes("34,557") && !text.includes("2,880"),
      `断言 A6 失败：README ${tag} 来源表 2024 年口径（34,557 / 2,880）应清零`,
    );
  }

  // ---- 组 B 480 与首屏临界 -------------------------------------------------
  // 独立推导：12 ÷ 0.025 = 480；2990 × 480 = 1,435,200；+200,000 = 1,635,200
  assert.equal(12 / 0.025, 480, "断言 B1 失败：12 ÷ 0.025 应严格等于 480");
  assert.equal(
    BASELINE_DEFAULTS.monthlyExpense * 480 + BASELINE_DEFAULTS.healthReserve,
    1_635_200,
    "断言 B2 失败：2990×480+200000 应 = 1,635,200",
  );
  assert.equal(
    ACCUMULATION_DEFAULTS.targetValue,
    BASELINE_DEFAULTS.monthlyExpense * 480 + BASELINE_DEFAULTS.healthReserve,
    "断言 B3 失败：ACCUMULATION targetValue 应与首屏临界值全等（1,635,200）",
  );

  // ---- 组 C MC 年支出 ------------------------------------------------------
  // 独立推导：2990 × 12 = 35,880（年支出基期值）
  assert.equal(
    MONTE_CARLO_DEFAULTS.annualSpend,
    2990 * 12,
    "断言 C1 失败：MC annualSpend 应 = 2990 × 12",
  );
  assert.equal(MONTE_CARLO_DEFAULTS.annualSpend, 35_880, "断言 C2 失败：MC annualSpend 应 = 35,880");

  // ---- 组 D 费雪双口径 -----------------------------------------------------
  // 独立推导：近似式 r ≈ n − i → 12 ÷ 0.025 = 480；精确式 (1+n)/(1+i) − 1 =
  // 1.045/1.02 − 1 ≈ 2.4509804%，12 ÷ 之 ≈ 489.6（实测 489.6000000000017）；
  // 精确临界 2990 × 489.6 + 200,000 ≈ 1,663,904（实测 1,663,904.0000000051，README:55 面板锚）。
  // 偏差注 1：IEEE-754 下 12/(0.045-0.02) = 480.00000000000006，严格相等不成立 → 1e-9 容差。
  assert.ok(
    Math.abs(12 / (0.045 - 0.02) - 480) < 1e-9,
    "断言 D1 失败：近似费雪乘数应 ≈ 480（容差 1e-9）",
  );
  assert.ok(
    Math.abs(12 / (1.045 / 1.02 - 1) - 489.6) < 0.01,
    "断言 D2 失败：精确费雪乘数应 ≈ 489.6",
  );
  assert.ok(
    Math.abs(2990 * (12 / (1.045 / 1.02 - 1)) + 200_000 - 1_663_904) < 1,
    "断言 D3 失败：精确口径临界值应 ≈ 1,663,904（README:55 面板锚）",
  );
  assert.equal(
    MONTE_CARLO_STRATEGY_DEFAULTS.percent.realReturnAssumpPct,
    BASELINE_DEFAULTS.nominalReturnPct - BASELINE_DEFAULTS.inflationPct,
    "断言 D4 失败：realReturnAssumpPct 应 = 4.5 − 2.0 = 2.5",
  );
  assert.equal(
    MONTE_CARLO_STRATEGY_DEFAULTS.percent.realReturnAssumpPct,
    2.5,
    "断言 D5 失败：realReturnAssumpPct 应 = 2.5",
  );

  // ---- 组 E 预设自洽 -------------------------------------------------------
  // 独立推导（presets.ts 注释和式）：
  //   1500+2000+400+100+500 = 4500；2800+3500+700+200+800 = 8000；
  //   4000+4500+800+250+1450 = 11000；900+600+150+50+300 = 2000
  const expectedExpense = [4500, 8000, 11000, 2000];
  PRESET_PROFILES.forEach((profile, i) => {
    const sum =
      profile.breakdown.food +
      profile.breakdown.housing +
      profile.breakdown.transport +
      profile.breakdown.communication +
      profile.breakdown.other;
    assert.equal(
      sum,
      profile.baseline.monthlyExpense,
      `断言 E1 失败：画像 ${profile.id} 消费构成五项和应 === monthlyExpense`,
    );
    assert.equal(
      profile.baseline.monthlyExpense,
      expectedExpense[i],
      `断言 E2 失败：画像 ${profile.id} monthlyExpense 应为 ${expectedExpense[i]}`,
    );
    assert.equal(
      profile.baseline.costPerChild,
      580_000,
      `断言 E3 失败：画像 ${profile.id} costPerChild 应保持示例值 580000`,
    );
  });

  // ---- 组 F 育儿双口径标注 -------------------------------------------------
  // 口径边界：报告 0–17 岁 = 抚养到刚年满 18 岁前（research-source-evidence §2）。
  const dLines = defaultsSource.split(/\r?\n/);
  const costIdx = dLines.findIndex((line) => line.includes("costPerChild: 580000"));
  assert.ok(costIdx !== -1, "断言 F1 失败：defaults.ts 应含 costPerChild: 580000 行");
  const costWindow = dLines.slice(Math.max(0, costIdx - 2), costIdx + 3).join("\n");
  assert.ok(
    costWindow.includes("视频口径"),
    "断言 F1 失败：defaults.ts costPerChild 行 ±2 行应含「视频口径示例值」标注",
  );
  const familyNote = PRESET_PROFILES.find((p) => p.id === "family_one_kid").note;
  assert.ok(
    familyNote.includes("53.8"),
    "断言 F2 失败：presets 一孩家庭 note 应含报告原文 53.8 万对照",
  );
  const natChild = INSIGHT_CHILD_COST_REGIONS.find((r) => r.region.includes("全国"));
  assert.equal(natChild.costWan, 53.8, "断言 F3 失败：展示层全国 0–17 岁平均应为 53.8 万");
  for (const [locale, flat] of Object.entries(flats)) {
    for (const key of ["basic.childCostTooltip", "basic.childCountHint"]) {
      assert.ok(
        flat[key].includes("0–17") && !flat[key].includes("0–18"),
        `断言 F4 失败：${locale}.${key} 应统一为 0–17 岁口径`,
      );
    }
    // 偏差注 3：zh-Hant 用「萬」，zh-CN 用「万」；en 用阿拉伯数字（见组 H 断言 H3）
    if (locale !== "en") {
      const wan = locale === "zh-Hant" ? "萬" : "万";
      assert.ok(
        flat["reverse.exampleBNote"].includes(`1.0 ${wan}`) &&
          flat["reverse.exampleBNote"].includes(`0.9 ${wan}`),
        `断言 H2 失败：${locale} exampleBNote 应含 1.0 与 0.9 差异注`,
      );
    }
    assert.ok(
      flat["basic.coreParams"].includes("4.5%"),
      `断言 I5 失败：${locale} coreParams 折叠头应含 4.5%`,
    );
    const joined = Object.values(flat).join("\n");
    assert.ok(
      !joined.includes("0–18"),
      `断言 F5 失败：${locale} 全键扁平扫描不应残留 0–18 口径句`,
    );
  }
  const readmeLines = readmeZh.split(/\r?\n/);
  const disclaimerIdx = readmeLines.findIndex((line) => line.includes("所有默认值"));
  assert.ok(disclaimerIdx !== -1, "断言 F6 失败：README.md 应含默认值免责行");
  assert.ok(
    readmeLines[disclaimerIdx].includes("53.8"),
    "断言 F6 失败：README.md 默认值免责行应含 53.8 报告原文对照",
  );

  // ---- 组 G 社保环锚定 -----------------------------------------------------
  // value 与 source 必须同源（2024 年报 → 7.39%）；更新口径 7.62%（2025 年报）另注，
  // 引用「最新」时用 7.62%——该写作指引落 data-dictionary.md，不入界面文案。
  const ssf = INSIGHT_CHAIN_STEPS.find((s) => s.labelKey === "insights.chainSsf");
  assert.equal(ssf.value, "7.39%", "断言 G1 失败：chainSsf value 应保持 7.39%（与 2024 年报同源）");
  assert.equal(ssf.verification, "official", "断言 G2 失败：chainSsf 核证等级应为 official");
  assert.ok(ssf.source.includes("2024"), "断言 G3 失败：chainSsf source 应为 2024 年度报告");
  assert.ok(
    ssf.scope.includes("至 2024 年末"),
    "断言 G4 失败：chainSsf scope 应补「至 2024 年末」时间边界",
  );
  assert.ok(ssf.scope.includes("7.62"), "断言 G5 失败：chainSsf scope 应含 2025 年报更新口径 7.62%");
  assert.ok(!ssf.scope.includes("最新"), "断言 G6 失败：chainSsf scope 不得出现「最新」（防与 7.39 并置过时表述）");
  // 负向正则：收益承诺式文案零命中（换行折叠为空格后全文扫描）
  const insightsJoined = insightsSource.replace(/\s+/g, " ");
  assert.ok(
    !/预期收益.*7\.39/.test(insightsJoined) &&
      !/7\.39.*你的/.test(insightsJoined) &&
      !insightsJoined.includes("帮你赚到"),
    "断言 G7 失败：insights 全文不得把 7.39% 与个人可得收益/收益承诺并置",
  );

  // ---- 组 H 算例 B 更正 ----------------------------------------------------
  // 独立推导（480 法则直除）：6,000,000 − 1,200,000 = 4,800,000；4,800,000 ÷ 480 = 10,000
  assert.equal((6_000_000 - 1_200_000) / 480, 10_000, "断言 H1 失败：算例 B 直除应为 10,000 元/月");
  // 三语差异注见组 F 循环内断言 H2（zh-CN「万」/ zh-Hant「萬」）；en 用阿拉伯数字：
  assert.ok(
    flats.en["reverse.exampleBNote"].includes("10,000") &&
      flats.en["reverse.exampleBNote"].includes("9,000"),
    "断言 H3 失败：en exampleBNote 应含 10,000 与 9,000 差异注",
  );

  // ---- 组 I 假设区间标注 ---------------------------------------------------
  // 4%–4.5% 是本工具保守假设区间、非文献结论（不得写「研究表明/历史平均」）；
  // 文献背景（句式 4）：美股长期实际 ~6.5%–7%、A 股 2005–2025 实际 ~8.1%。
  const nominal = INSIGHT_CHAIN_STEPS.find((s) => s.labelKey === "insights.chainNominal");
  assert.equal(nominal.verification, "video", "断言 I1 失败：chainNominal 应为 video 假设口径");
  assert.ok(nominal.source.includes("假设"), "断言 I2 失败：chainNominal source 应标「假设」");
  assert.ok(
    !nominal.scope.includes("研究表明") && !nominal.scope.includes("历史平均"),
    "断言 I3 失败：chainNominal scope 不得写「研究表明/历史平均」",
  );
  assert.equal(BASELINE_DEFAULTS.nominalReturnPct, 4.5, "断言 I4 失败：nominalReturnPct 应保持 4.5");
  // 断言 I5（三语 coreParams 含 4.5%）在组 F 循环内。

  // ===========================================================================
  // P11 扩展（docs/p11-spec.md §5）：组 J 序列溯源 + 组 K @data-meta 元数据。
  // A–I 组期望值零变化锁定；J/K 为纯新增，沿既有 esbuild 转译管道（零新依赖）。
  // ===========================================================================

  // ---- 组 J 序列溯源（三联：锚值 + 年份 + 来源；research-p11-series §4 同源） ----
  const { mod: indexSeries } = await loadModule("../src/data/indexSeries.ts", "indexSeries");
  const { INDEX_ORDER, INDEX_SERIES, seriesRange } = indexSeries;
  const indexSeriesSource = readFileSync(new URL("../src/data/indexSeries.ts", import.meta.url), "utf8");
  const shareSource = readFileSync(new URL("../src/services/share.ts", import.meta.url), "utf8");

  // J0 结构前置（防扩展半成品）
  const seriesIds = Object.keys(INDEX_SERIES);
  assert.deepEqual(
    INDEX_ORDER,
    seriesIds,
    "断言 J0-1 失败：INDEX_ORDER 应与 Object.keys(INDEX_SERIES) 全等（孤儿序列=静默死数据）",
  );
  for (const id of seriesIds) {
    // 白名单硬同步（share.ts 解码端唯一硬同步点；遗漏即携带该 id 的分享链接静默失效）
    assert.ok(
      shareSource.includes(`"${id}"`),
      `断言 J0-2 失败：share.ts 白名单应含 "${id}" 字面量（分享载荷硬同步）`,
    );
  }
  // 三语 flats 含每序列 nameKey/kindKey 指向的键（防裸键；静态键随数据字段走）
  for (const [locale, flat] of Object.entries(flats)) {
    for (const id of seriesIds) {
      const s = INDEX_SERIES[id];
      assert.ok(
        typeof flat[s.nameKey] === "string" && flat[s.nameKey].length > 0,
        `断言 J0-3 失败：${locale} 应含序列显示名键 ${s.nameKey}`,
      );
      assert.ok(
        typeof flat[s.kindKey] === "string" && flat[s.kindKey].length > 0,
        `断言 J0-4 失败：${locale} 应含序列口径键 ${s.kindKey}`,
      );
    }
  }
  // 有意偏差锁定（docs/p11-spec.md §2 登记项 8）：indexSeries 不放 @data-meta 注释块，
  // 时效机读走结构化字段 fetchedAt/sourceUrl（单一真源）——防后续误加注释块形成双写漂移
  assert.ok(
    !indexSeriesSource.includes("@data-meta"),
    "断言 J0-5 失败：indexSeries.ts 有意不放 @data-meta 注释块（规范 §2 有意偏差；双写必漂移）",
  );

  // J1 锚值（录入轮官方复算登记，禁占位；算式见各行注——「禁魔法期望数」纪律）
  //  csi300 2025 = 年末收盘 4,629.94 ÷ 上年末 3,934.91 − 1 = +17.66（行情历史接口，
  //    2026-11-25 复算；与 Wind 年末收盘口径转述 +17.66% 一致）
  //  csi300tr = 中证官网 H00300 年末收盘逐对比复算（2005 = 923.45 ÷ 1,000 − 1；2017 =
  //    4,918.52 ÷ 3,958.53 − 1 = +24.25；2024 = 5,642.60 ÷ 4,772.18 − 1 = +18.24；
  //    2025 = 6,826.62 ÷ 5,642.60 − 1 = +20.98——2017–2025 与 GuruFocus 年度表逐值一致）
  //  cba00101 = 中债官方查询平台 CBA00101 财富指标年末值复算（2002 = 103.577 ÷ 100 − 1 =
  //    +3.58；2008 = 128.3216 ÷ 116.1804 − 1 = +10.45；2013 = 142.3383 ÷ 142.7568 − 1 =
  //    −0.29；2024 = 247.3856 ÷ 229.9023 − 1 = +7.60；2025 = 248.9888 ÷ 247.3856 − 1 = +0.65）
  //  sp500long（C3）本轮缓置（§7.3-3 闸门裁决）：录入轮已完成 Damodaran 表实读
  //    （1972 = +18.76、2025 = +17.78，54 值；2025 与库内 sp500 17.88 差 0.10pp 为
  //    股息估计 vintage 差异，不调和）——落库轮直接按本注释锚值登记，禁占位。
  const PER_SERIES_ANCHORS = {
    csi300: [[2005, -7.66], [2008, -65.95], [2015, 5.58], [2024, 14.68], [2025, 17.66]],
    sp500: [[2005, 4.91], [2008, -37.0], [2020, 18.4], [2025, 17.88]],
    csi300tr: [[2005, -7.66], [2017, 24.25], [2024, 18.24], [2025, 20.98]],
    cba00101: [[2002, 3.58], [2008, 10.45], [2013, -0.29], [2024, 7.6], [2025, 0.65]],
  };
  for (const [id, anchors] of Object.entries(PER_SERIES_ANCHORS)) {
    const s = INDEX_SERIES[id];
    for (const [year, value] of anchors) {
      assert.equal(
        s.annualReturnsPct[year - s.firstYear],
        value,
        `断言 J1 失败：${id} ${year} 年锚值应为 ${value}（arr[year − firstYear] 严格相等）`,
      );
    }
  }

  // J2 年份（区间单一真源自证 + 样本数 + 2026 禁入 + 物理域）
  // 期望样本数（P11 实施轮终点态，C3 sp500long 缓置后四序列）：csi300=21（X1 2025 补录
  // 落地）、sp500=21、csi300tr=21、cba00101=24；sp500long=54 待落库轮补登（录入轮实读值
  // 见 J1 注）
  const COUNTS = { csi300: 21, sp500: 21, csi300tr: 21, cba00101: 24 };
  for (const id of seriesIds) {
    const s = INDEX_SERIES[id];
    const r = seriesRange(s);
    // seriesRange 三值与派生式恒等（单一真源自证；冗余落盘字段若引入即漂移暴露）
    assert.equal(r.start, s.firstYear, `断言 J2-1 失败：${id} range.start 应 = firstYear`);
    assert.equal(
      r.end,
      s.firstYear + s.annualReturnsPct.length - 1,
      `断言 J2-1 失败：${id} range.end 应 = firstYear + len − 1（end/count 永不落盘）`,
    );
    assert.equal(r.count, s.annualReturnsPct.length, `断言 J2-1 失败：${id} range.count 应 = len`);
    assert.equal(r.count, COUNTS[id], `断言 J2-2 失败：${id} 样本数应 = ${COUNTS[id]}`);
    assert.ok(
      r.end <= 2025,
      `断言 J2-3 失败：${id} 序列 end=${r.end} 应 ≤ 2025（2026 不完整年度禁入，indexSeries.ts:4 纪律）`,
    );
    for (const [year] of PER_SERIES_ANCHORS[id]) {
      assert.ok(
        year >= r.start && year <= r.end,
        `断言 J2-4 失败：${id} 锚年 ${year} 应 ∈ [${r.start}, ${r.end}]`,
      );
    }
    for (const v of s.annualReturnsPct) {
      assert.ok(
        Number.isFinite(v) && v > -100 && v < 1000,
        `断言 J2-5 失败：${id} 年度收益 ${v} 超出物理域 (−100, 1000)`,
      );
    }
  }

  // J3 来源（机构关键字 + 拉取日期 + kind 语义 + 溯源域名白名单）
  const SOURCE_KEYWORDS = {
    csi300: "行情历史",
    sp500: "Slickcharts",
    csi300tr: "中证指数",
    cba00101: "中国债券",
  };
  // 域名白名单（research-p11-series §4 J3 + 实施轮扩注：csi300 溯源走仓库原方法
  // 行情历史接口（indexSeries.ts 既有注释先例来源），故补 push2his.eastmoney.com——
  // 白名单扩注已在实施报告登记为对规范 §5 J3 表的偏差补充）
  const SOURCE_URL_HOSTS = [
    "csindex.com.cn",
    "chinabond.com.cn",
    "stern.nyu.edu",
    "gurufocus.cn",
    "slickcharts",
    "push2his.eastmoney.com",
  ];
  const buildDayIso = new Date().toISOString().slice(0, 10);
  for (const id of seriesIds) {
    const s = INDEX_SERIES[id];
    assert.ok(
      s.source.includes(SOURCE_KEYWORDS[id]),
      `断言 J3-1 失败：${id} source 应含机构关键字「${SOURCE_KEYWORDS[id]}」`,
    );
    assert.ok(
      /^\d{4}-\d{2}-\d{2}$/.test(s.fetchedAt),
      `断言 J3-2 失败：${id} fetchedAt="${s.fetchedAt}" 应匹配 YYYY-MM-DD`,
    );
    assert.ok(
      s.fetchedAt <= buildDayIso,
      `断言 J3-2 失败：${id} fetchedAt=${s.fetchedAt} 不应晚于构建日 ${buildDayIso}（防占位未来日期）`,
    );
    if (s.kind === "price") {
      assert.ok(s.note.includes("不含股息"), `断言 J3-3 失败：${id} kind=price ⇒ note 应含「不含股息」`);
    }
    if (s.kind === "total") {
      assert.ok(
        s.note.includes("含股息") || s.note.includes("含票息"),
        `断言 J3-3 失败：${id} kind=total ⇒ note 应含「含股息」或「含票息」（股债两族语义）`,
      );
    }
    if (s.sourceUrl !== undefined) {
      assert.ok(s.sourceUrl.includes("http"), `断言 J3-4 失败：${id} sourceUrl 应含 http`);
      assert.ok(
        SOURCE_URL_HOSTS.some((h) => s.sourceUrl.includes(h)),
        `断言 J3-4 失败：${id} sourceUrl 域名应命中白名单（${s.sourceUrl}）`,
      );
    }
  }

  // ---- 组 K @data-meta 元数据机读（承 research-p11-data-audit §4；正则读源文本，
  //      不经转译；types.ts 零数据项与 indexSeries.ts 字段路径不参与 K1/K4/K5） ----
  const META_FILES = ["defaults", "presets", "pensionParams", "insights", "regional", "rentParams", "taxTables"];
  const metaSources = {};
  for (const f of META_FILES) {
    metaSources[f] = readFileSync(new URL(`../src/data/${f}.ts`, import.meta.url), "utf8");
  }

  // K1：七文件源文本含 @data-meta 头块，必填键齐备（YEAR 可省略于混合文件；
  // CHECKED_AT / SOURCE_TYPE / EXPIRY 必填；NEXT_DUE 仅 EXPIRY 含 L1/L3 的文件必填）
  for (const f of META_FILES) {
    const src = metaSources[f];
    assert.ok(src.includes("@data-meta"), `断言 K1-1 失败：${f}.ts 应含 @data-meta 头块`);
    const headStart = src.indexOf("@data-meta");
    const headEnd = src.indexOf("*/", headStart);
    const head = src.slice(headStart, headEnd === -1 ? src.length : headEnd);
    assert.ok(/CHECKED_AT\s*[:=]/.test(head), `断言 K1-2 失败：${f}.ts 头块应含 CHECKED_AT`);
    assert.ok(/SOURCE_TYPE\s*[:=]/.test(head), `断言 K1-2 失败：${f}.ts 头块应含 SOURCE_TYPE`);
    assert.ok(/EXPIRY\s*[:=]/.test(head), `断言 K1-2 失败：${f}.ts 头块应含 EXPIRY`);
    const expiryLine = head.split(/\r?\n/).find((l) => /EXPIRY\s*[:=]/.test(l)) ?? "";
    if (/L1|L3/.test(expiryLine)) {
      assert.ok(
        /NEXT_DUE\s*[:=]/.test(head),
        `断言 K1-3 失败：${f}.ts EXPIRY 含 L1/L3，头块应含 NEXT_DUE（仅 L1/L3 必填）`,
      );
    }
  }

  // K2：逐个 CHECKED_AT 匹配 YYYY-MM 或 YYYY-MM-DD 且 ≤ 构建日（防占位未来日期）。
  // 偏差注（实施轮登记）：税表 T6/T7/T8/T9 在案查证轮仅月精度（2026-11，审计复核受限、
  // 不虚刷到日）——规范 §2 登记值本身即月精度，本断言按「月精度可、日精度须 ≤ 当日」执行。
  const checkedAtLines = [];
  for (const f of META_FILES) {
    for (const line of metaSources[f].split(/\r?\n/)) {
      if (!line.includes("CHECKED_AT")) continue;
      // 直接跟随 CHECKED_AT 键的日期（同行 NEXT_DUE 等其余键的日期不属 K2 管辖）
      const direct = [...line.matchAll(/CHECKED_AT[:=]\s*(\d{4}-\d{2}(?:-\d{2})?)/g)];
      if (direct.length > 0) {
        for (const m of direct) checkedAtLines.push([f, m[1]]);
      } else {
        // 聚合行（如 taxTables 头块「CHECKED_AT: T1–T5=2026-11-24；…」）：
        // 先剔除 NEXT_DUE 等键的日期再扫描，避免把发布窗口日期误当复核日期
        const cleaned = line.replace(/NEXT_DUE[:=]\s*\S+/g, "");
        for (const m of cleaned.matchAll(/(\d{4}-\d{2}(?:-\d{2})?)/g)) {
          checkedAtLines.push([f, m[1]]);
        }
      }
    }
  }
  assert.ok(checkedAtLines.length >= 7, "断言 K2-0 失败：七文件应至少各含一处 CHECKED_AT 日期");
  const buildNow = new Date();
  const buildDayNum = buildNow.getFullYear() * 10000 + (buildNow.getMonth() + 1) * 100 + buildNow.getDate();
  const buildMonthNum = buildNow.getFullYear() * 100 + (buildNow.getMonth() + 1);
  for (const [f, iso] of checkedAtLines) {
    const full = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    assert.ok(
      full || /^\d{4}-\d{2}$/.test(iso),
      `断言 K2-1 失败：${f}.ts CHECKED_AT=${iso} 应为 YYYY-MM 或 YYYY-MM-DD`,
    );
    const [y, m, d] = iso.split("-").map(Number);
    const v = full ? y * 10000 + m * 100 + d : y * 100 + m;
    assert.ok(
      v <= (full ? buildDayNum : buildMonthNum),
      `断言 K2-2 失败：${f}.ts CHECKED_AT=${iso} 不应晚于构建日 ${buildDayIso}`,
    );
  }

  // K3：L2 税表——内联 YEAR === 结构化 year 字段（转译加载对齐，逐表按出现顺序配对）；
  // 且 T1–T9 year ≥ 当前适用年度 − 1（US/DE 表升 2026 后既有边界即过）
  const { mod: taxTablesMod } = await loadModule("../src/data/taxTables.ts", "taxTablesMeta");
  const taxTablesSource = metaSources.taxTables;
  const inlineYears = [];
  for (const line of taxTablesSource.split(/\r?\n/)) {
    const m = line.match(/@data-meta.*?\bYEAR=(\d{4})\b/);
    if (m) inlineYears.push(Number(m[1]));
  }
  assert.equal(
    inlineYears.length,
    taxTablesMod.TAX_TABLES.length,
    `断言 K3-0 失败：税表内联 @data-meta YEAR 条数（${inlineYears.length}）应与表数（${taxTablesMod.TAX_TABLES.length}）一致`,
  );
  taxTablesMod.TAX_TABLES.forEach((tbl, i) => {
    assert.equal(
      inlineYears[i],
      tbl.year,
      `断言 K3-1 失败：${tbl.countryCode} 表内联 YEAR=${inlineYears[i]} 应与结构化 year=${tbl.year} 一致（L2 机读一致）`,
    );
  });
  const currentYear = buildNow.getFullYear();
  for (const tbl of taxTablesMod.TAX_TABLES) {
    assert.ok(
      tbl.year >= currentYear - 1,
      `断言 K3-2 失败：${tbl.countryCode} 表 year=${tbl.year} 应 ≥ 当前适用年度−1（${currentYear - 1}）`,
    );
  }

  // K4：L1/L3 类 CHECKED_AT 未超 §3 soft 阈值（超期即红——发布窗口管理机读化）。
  // 阈值表（research-p11-data-audit §3-L1/L3 逐项登记）：工资 >18 个月 / 年金 >15 个月 /
  // NBS 收支 >14 个月 / 世行 WDI 年度窗口 12 个月 / L3 滚动 >6 个月 / 快照豁免 hard（仍受 6 个月 soft）。
  // insights 头块 CHECKED_AT 取最紧 L1 阈值（年金 15 个月）；条目级窗口见各内联 NEXT_DUE。
  function monthsBetween(iso, now) {
    const [y, m, d] = iso.split("-").map(Number);
    return (now.getFullYear() * 12 + now.getMonth() + 1 + (now.getDate() - 1) / 31) - (y * 12 + m + ((d ?? 1) - 1) / 31);
  }
  const K4_RULES = [
    { file: "pensionParams", label: "工资锚点（NBS 年度工资）", months: 18 },
    { file: "insights", label: "年金摘要（最紧 L1 阈值）", months: 15 },
    { file: "regional", label: "世行 WDI 年度窗口", months: 12 },
    { file: "rentParams", label: "Numbeo 滚动窗口（L3）", months: 6 },
  ];
  for (const rule of K4_RULES) {
    const m = metaSources[rule.file].match(/CHECKED_AT[:=]\s*(\d{4}-\d{2}-\d{2})/);
    assert.ok(m, `断言 K4-0 失败：${rule.file}.ts 应含日精度 CHECKED_AT`);
    const age = monthsBetween(m[1], buildNow);
    assert.ok(
      age <= rule.months,
      `断言 K4 失败：${rule.file}.ts CHECKED_AT=${m[1]}（${rule.label}）距构建日 ${age.toFixed(1)} 个月，超过 ${rule.classLabel ?? ""}soft 阈值 ${rule.months} 个月`,
    );
  }
  // 快照豁免：defaults FX 内联（SOURCE_TYPE=snapshot，L3 快照类豁免 hard）仍受 6 个月 soft
  const fxMetaLine = metaSources.defaults
    .split(/\r?\n/)
    .find((l) => l.includes("@data-meta") && l.includes("SOURCE_TYPE=snapshot"));
  assert.ok(fxMetaLine, "断言 K4-1 失败：defaults.ts 应含 FX 快照内联 @data-meta");
  const fxFetched = fxMetaLine.match(/CHECKED_AT=(\d{4}-\d{2}-\d{2})/);
  assert.ok(fxFetched, "断言 K4-1 失败：FX 快照内联应含日精度 CHECKED_AT");
  assert.ok(
    monthsBetween(fxFetched[1], buildNow) <= 6,
    `断言 K4-1 失败：FX 快照 CHECKED_AT=${fxFetched[1]} 距今超 6 个月（L3 快照 soft 阈值）`,
  );

  // K5：NEXT_DUE 已过窗口且 CHECKED_AT 未刷新 → console.warn 提醒（非阻断，exit 0；
  // 与 K4 阻断档分级——当前全部 NEXT_DUE 均在窗口内，零告警）
  let k5Warnings = 0;
  for (const f of META_FILES) {
    const nd = metaSources[f].match(/NEXT_DUE[:=]\s*(\d{4}-\d{2})/);
    if (!nd) continue;
    const [ny, nm] = nd[1].split("-").map(Number);
    const dueEnd = new Date(ny, nm, 1); // 窗口月末次月 1 日 0 点 = 过窗
    if (buildNow >= dueEnd) {
      const chk = metaSources[f].match(/CHECKED_AT[:=]\s*(\d{4})-(\d{2})/);
      if (chk && Number(chk[1]) * 12 + Number(chk[2]) < ny * 12 + nm) {
        console.warn(
          `[check-data][K5] ${f}.ts @data-meta NEXT_DUE=${nd[1]} 已过窗口且 CHECKED_AT 未刷新——请复核官方新发布并采值（非阻断提醒）`,
        );
        k5Warnings += 1;
      }
    }
  }
  void k5Warnings; // 告警仅打印，不改变 exit code（K5 分级纪律）

  // K6：insights 内联 EXPIRY 与既有 verification 映射一致（official/media→L1、video→L4）；
  // YEAR 对齐仅在既有 year 字段为纯年份数字时断言（区间串「2007–2024」等跳过）。
  // 内联（EXPIRY= 等号式）与头块（EXPIRY: 冒号式）可区分——扫描行级等号式按出现顺序与
  // 条目数组（chain 10 → market 2 → child 4 → health 3，即文件声明序）逐一对齐。
  const inlineMetas = [];
  for (const line of insightsSource.split(/\r?\n/)) {
    const m = line.match(/@data-meta.*?\bEXPIRY=(L\d)/);
    if (m) {
      const y = line.match(/\bYEAR=(\d{4})\b/);
      inlineMetas.push({ expiry: m[1], year: y ? Number(y[1]) : null });
    }
  }
  const insightEntries = [
    ...INSIGHT_CHAIN_STEPS,
    ...INSIGHT_MARKET_ENTRIES,
    ...INSIGHT_CHILD_COST_REGIONS,
    ...INSIGHT_HEALTH_ENTRIES,
  ];
  assert.equal(
    inlineMetas.length,
    insightEntries.length,
    `断言 K6-0 失败：insights 内联 @data-meta 条数（${inlineMetas.length}）应与条目总数（${insightEntries.length}）一致`,
  );
  insightEntries.forEach((entry, i) => {
    const expected = entry.verification === "video" ? "L4" : "L1";
    assert.equal(
      inlineMetas[i].expiry,
      expected,
      `断言 K6-1 失败：insights 条目 ${i}（${entry.labelKey ?? entry.value}）EXPIRY=${inlineMetas[i].expiry} 应为 ${expected}（verification=${entry.verification ?? "child-cost(按 media 判 L1)"}）`,
    );
    if (/^\d{4}$/.test(entry.year ?? "")) {
      assert.equal(
        inlineMetas[i].year,
        Number(entry.year),
        `断言 K6-2 失败：insights 条目 ${i} 内联 YEAR 应与结构化 year（${entry.year}）对齐`,
      );
    }
  });

  // ---- 组 L 组合参数登记机读（P12 §7.1；A–K 零变化锁定）----
  // L1 相关矩阵域：六格 ρ∈[−1,1]、默认值/区间表与 §3.4 一致、对角恒 1（数据层常量）。
  // 默认值逐格登记推导：股债 −0.42（库内 csi300tr×cba00101 2005–2025 复算 corr=−0.4218
  // 两位登记，n=21）、股金 +0.14（Damodaran 金列 × 标普含股息 2005–2025 窗 +0.1418）、
  // 股挂 +0.1 / 债挂 +0.5 / 金挂 +0.1（工程参数）、债金 +0.3（C-3 钳制上沿——点估计
  // +0.32 落在建议区间 [−0.1,+0.3] 之外，区间自洽优先）。
  const CORR_EXPECT = [
    ["stockBond", -0.42, -0.6, 0],
    ["stockGold", 0.14, -0.2, 0.2],
    ["stockLinked", 0.1, 0, 0.3],
    ["bondGold", 0.3, -0.1, 0.3],
    ["bondLinked", 0.5, 0.3, 0.7],
    ["goldLinked", 0.1, 0, 0.3],
  ];
  assert.equal(
    portfolio.PORTFOLIO_CORR.length,
    6,
    "断言 L1-0 失败：相关矩阵应恰六格（上三角序）",
  );
  for (const [id, d, lo, hi] of CORR_EXPECT) {
    const entry = portfolio.PORTFOLIO_CORR.find((c) => c.id === id);
    assert.ok(entry, `断言 L1-1 失败：缺相关性格 ${id}`);
    assert.equal(entry.default, d, `断言 L1-2 失败：${id} 默认值应 = ${d}`);
    assert.ok(
      entry.default >= -1 && entry.default <= 1,
      `断言 L1-3 失败：${id} 默认值越 ρ 域 [−1,1]`,
    );
    assert.equal(entry.min, lo, `断言 L1-4 失败：${id} 区间下沿应 = ${lo}`);
    assert.equal(entry.max, hi, `断言 L1-5 失败：${id} 区间上沿应 = ${hi}`);
    assert.ok(
      entry.default >= entry.min && entry.default <= entry.max,
      `断言 L1-6 失败：${id} 默认值应落在自身编辑区间内`,
    );
  }
  assert.equal(
    portfolio.PORTFOLIO_CORR_DIAGONAL,
    1,
    "断言 L1-7 失败：对角恒 1（数学恒等，不可编）",
  );
  // 默认权重（A-2/A5b 唯一基准；评审 P3-⑦）：股 60 / 债 40 / 金 0 / 挂钩 0，Σ = 100
  assert.deepEqual(
    portfolio.PORTFOLIO_DEFAULT_WEIGHTS_PCT,
    [60, 40, 0, 0],
    "断言 L1-8 失败：默认权重应 = [60, 40, 0, 0]",
  );
  assert.equal(
    portfolio.PORTFOLIO_DEFAULT_WEIGHTS_PCT.reduce((a, b) => a + b, 0),
    100,
    "断言 L1-9 失败：默认权重 Σ 应恰为 100",
  );

  // L2 权重与预设域：四类 μ/σ 规划默认值逐值 + 历史复算对照值（注释载算式）。
  // 规划口径聚合推导（评审 P3-⑦ 预填 A-2 断言式）：默认权重 60/40 下
  // μ_p = 0.6×8.0 + 0.4×4.0 = 6.40；σ_p = √(0.36×12.0² + 0.16×3.5² +
  // 2×0.6×0.4×(−0.42)×12.0×3.5) = √(51.84+1.96−8.4672) = √45.3328 = 6.732964 → 6.73。
  // 历史复算口径（对照，自 indexSeries 对齐窗逐值复算 n=21）：股 19.56/53.26、债 4.21/3.39。
  const plan = portfolio.PORTFOLIO_CLASS_PARAMS.plan;
  const hist = portfolio.PORTFOLIO_CLASS_PARAMS.history;
  assert.deepEqual(
    [plan.stock.muPct, plan.stock.sigmaPct],
    [8.0, 12.0],
    "断言 L2-1 失败：股规划 μ/σ 应 = 8.0/12.0",
  );
  assert.deepEqual(
    [plan.bond.muPct, plan.bond.sigmaPct],
    [4.0, 3.5],
    "断言 L2-2 失败：债规划 μ/σ 应 = 4.0/3.5",
  );
  assert.deepEqual(
    [plan.gold.muPct, plan.gold.sigmaPct],
    [5.0, 20.0],
    "断言 L2-3 失败：金规划 μ/σ 应 = 5.0/20.0",
  );
  assert.deepEqual(
    [plan.linked.muPct, plan.linked.sigmaPct],
    [1.5, 4.0],
    "断言 L2-4 失败：挂钩规划 μ/σ 应 = 1.5/4.0",
  );
  assert.deepEqual(
    [hist.stock.muPct, hist.stock.sigmaPct],
    [19.56, 53.26],
    "断言 L2-5 失败：股历史复算 μ/σ 应 = 19.56/53.26（csi300tr 2005–2025 复算）",
  );
  assert.deepEqual(
    [hist.bond.muPct, hist.bond.sigmaPct],
    [4.21, 3.39],
    "断言 L2-6 失败：债历史复算 μ/σ 应 = 4.21/3.39（cba00101 2005–2025 复算）",
  );
  assert.equal(
    hist.gold === null && hist.linked === null,
    true,
    "断言 L2-7 失败：金/挂钩历史复算口径不适用（null 如实承载——无库内序列）",
  );

  // L3 压力锚跨表同源（评审 P0-3 修订：逐锚钉名源序列）：portfolio.ts 压力表库内
  // 同源值按年份对齐与具名序列逐值严格相等——2008 股 → csi300tr、2008 债 → cba00101、
  // 2022 股 → csi300（价格）、2022 债 → cba00101、2020 年度对照 → csi300 + cba00101
  // （数据层经 seriesValueByYear 自具名序列派生——单一真源，本断言按年份独立复取复核）。
  const byYear = (id, year) => {
    const s = indexSeries.INDEX_SERIES[id];
    return s.annualReturnsPct[year - s.firstYear];
  };
  const cards = Object.fromEntries(
    portfolio.PORTFOLIO_STRESS_CARDS.map((c) => [c.id, c]),
  );
  assert.equal(
    cards.s2008.shockReturnsPct[0],
    byYear("csi300tr", 2008),
    "断言 L3-1 失败：2008 股锚应与 csi300tr[2008] 严格相等（全收益口径）",
  );
  assert.equal(
    cards.s2008.shockReturnsPct[1],
    byYear("cba00101", 2008),
    "断言 L3-2 失败：2008 债锚应与 cba00101[2008] 严格相等",
  );
  assert.equal(
    cards.s2022.shockReturnsPct[0],
    byYear("csi300", 2022),
    "断言 L3-3 失败：2022 股锚应与 csi300[2022] 严格相等（价格口径——股类双口径系调研 §3.2 照录）",
  );
  assert.equal(
    cards.s2022.shockReturnsPct[1],
    byYear("cba00101", 2022),
    "断言 L3-4 失败：2022 债锚应与 cba00101[2022] 严格相等",
  );
  assert.deepEqual(
    cards.s2020.annualContrastPct,
    [byYear("csi300", 2020), byYear("cba00101", 2020)],
    "断言 L3-5 失败：2020 年度对照应与 csi300[2020]/cba00101[2020] 逐值严格相等（年度口径该情景无回撤对照）",
  );
  // 引擎恢复输入（P2-1 裁定：2008/2022 = 5.0% 年化 × 5 年上限；2020 披露卡 0 = 不走引擎）
  assert.deepEqual(
    [cards.s2008.recoveryAnnualRatePct, cards.s2008.recoveryMaxYears],
    [5.0, 5],
    "断言 L3-6 失败：2008 恢复引擎输入应 = 5.0/5（默认 60/40 下 9 年 > 5 年上限 → 引擎 −1 哨兵）",
  );
  assert.deepEqual(
    [cards.s2022.recoveryAnnualRatePct, cards.s2022.recoveryMaxYears],
    [5.0, 5],
    "断言 L3-7 失败：2022 恢复引擎输入应 = 5.0/5（默认 60/40 下 k=3 收复）",
  );

  // L4 溯源：source 关键字、fetchedAt 格式与 ≤ 构建日、样本量披露串在位、恢复未完成
  // 两处登记在位（哨兵 −1 或等价标记 + 距峰百分数）。
  const pfMeta = portfolio.PORTFOLIO_META_NOTE;
  for (const kw of ["中证指数", "中国债券", "Damodaran", "财政部"]) {
    assert.ok(
      pfMeta.source.includes(kw) || portfolio.LINKED_CLASS_REF_ANCHOR.source.includes(kw),
      `断言 L4-1 失败：组合参数溯源应含关键字「${kw}」`,
    );
  }
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(pfMeta.fetchedAt), "断言 L4-2 失败：fetchedAt 应匹配 YYYY-MM-DD");
  assert.ok(
    pfMeta.fetchedAt <= buildDayIso,
    `断言 L4-2 失败：fetchedAt=${pfMeta.fetchedAt} 不应晚于构建日 ${buildDayIso}`,
  );
  assert.ok(pfMeta.sampleSize.includes("n=21"), "断言 L4-3 失败：样本量披露应含「n=21」");
  assert.ok(pfMeta.fisher.includes("Fisher"), "断言 L4-3 失败：区间披露应含「Fisher」");
  assert.ok(
    pfMeta.fisher.includes("-0.72") || pfMeta.fisher.includes("−0.72"),
    "断言 L4-3 失败：Fisher 区间披露应在位",
  );
  // 恢复未完成两处（2008/2022 数据层距峰；哨兵由引擎 recoveryYears = −1 承载、数据层
  // 以 gapFromPeakPct 非空 = 未收复态标记）
  assert.equal(cards.s2008.gapFromPeakPct, -8.9, "断言 L4-4 失败：2008 距峰 −8.9% 应登记在位");
  assert.equal(cards.s2022.gapFromPeakPct, -5.6, "断言 L4-4 失败：2022 距峰 −5.6% 应登记在位");
  assert.equal(cards.s2020.gapFromPeakPct, null, "断言 L4-4 失败：2020 披露卡无距峰（恢复完成）");
  assert.equal(cards.s2020.recoverMonths, 3, "断言 L4-5 失败：2020 披露卡恢复约 3 个月应在位");
  assert.equal(
    portfolio.LINKED_CLASS_REF_ANCHOR.tenYearRealYieldPct,
    2.79,
    "断言 L4-6 失败：挂钩类参照锚 10Y 实际收益率 +2.79% 应登记在位（2026-11-27 官方直读）",
  );

  // L5 台账同步：data-dictionary.md 含组合参数表登记行（readFileSync 字面量断言——
  // 文件内容断言机制沿组 K readFileSync 同式成立；data-dictionary.md 读取系本组首例、
  // 非既有先例——评审 P3-⑥ 勘误）。
  const dataDict = readFileSync(new URL("../docs/data-dictionary.md", import.meta.url), "utf8");
  assert.ok(
    dataDict.includes("组合参数台账（src/data/portfolio.ts"),
    "断言 L5-1 失败：data-dictionary.md 应含组合参数台账登记行",
  );
  assert.ok(
    dataDict.includes("PORTFOLIO_CORR") && dataDict.includes("PORTFOLIO_STRESS_CARDS"),
    "断言 L5-2 失败：台账行应含相关矩阵与压力锚点表登记名",
  );

  // ===========================================================================
  // P20 批 2 扩展（docs/p20-spec.md §1.6 ①②；A–L 零变化锁定）：组 M 台账三语一致性。
  // assumptions.ts 只存键不存值，zh-CN 台账四字段与 insights.ts 被引用条目双源并存——
  // 本组即防双源漂移硬闸（insights.ts 数据层本体 P20 轮零改动）。
  // P20 批 3 扩展（§1.6 ③，2026-12-10）：M3 宿主接线存在性（批 2 留的占位注释在此兑现）。
  // ===========================================================================

  // ---- 组 M 假设透镜台账三语一致性 ----------------------------------------
  const { mod: assumptions } = await loadModule("../src/data/assumptions.ts", "assumptions");
  const LENS_REGISTRY = assumptions.LENS_REGISTRY;
  const zhFlat = flats["zh-CN"];
  // labelKey → 条目映射（chainRef 唯一合法指向 = INSIGHT_CHAIN_STEPS 的 labelKey 空间；
  // market/child/health 条目无 labelKey 字段，登记表对三者不设 chainRef）
  const chainByLabelKey = new Map(INSIGHT_CHAIN_STEPS.map((s) => [s.labelKey, s]));
  for (const [lensId, entry] of Object.entries(LENS_REGISTRY)) {
    if (!entry.chainRef) continue;
    // 断言 M1（①）：每个 chainRef 指向的 insights 条目存在
    assert.ok(
      chainByLabelKey.has(entry.chainRef),
      `断言 M1 失败：${lensId}.chainRef=${entry.chainRef} 应指向 insights.ts INSIGHT_CHAIN_STEPS 既有条目`,
    );
    // 断言 M2（②）：zh-CN value/source/year/scope 与被引用条目字段逐字相等
    // （防双源漂移硬闸；limit 不在断言内——insights 条目无 limit 字段，属透镜新写文案）
    const lensPrefix = `insights.lens.${lensId}.`;
    for (const field of ["value", "source", "year", "scope"]) {
      assert.equal(
        zhFlat[lensPrefix + field],
        chainByLabelKey.get(entry.chainRef)[field],
        `断言 M2 失败：${lensPrefix}${field} 应与 insights.ts ${entry.chainRef} 的 ${field} 字段逐字相等（防双源漂移；润色需求回 insights.ts 改源）`,
      );
    }
  }
  // 断言 M3（③ lens id 与宿主接线存在性）：源码字面匹配，check-param-sync.mjs 机制 B
  // 同风格（readFileSync + 正则计数，每条附宿主 file 注；摘除/改名任一 lensId 即判挂）。
  // 七宿主分布（spec §1.2 触发位）：BasicCalculator 首屏七参数；ReversePanel 反向卡
  // 同名字段与基线卡同源共用同一透镜（totalAssets/childReserve 在 LENS_REGISTRY 无同源
  // 条目，不接线——spec §1.2「反向卡同名字段（复用同一 lensId）」同口径）；Pension 三
  // 字段；MC/Accumulation σ 两字段同挂 lensReturnVol；LoanPanel 利率。
  // lensFxSnapshot 专属档按 spec §1.2「只挂引用句、不加触发器」：不入接线断言，以 M3-3
  // 负断言钉「六宿主零 lensFxSnapshot 触发器字面量」（CurrencySection 引用句挂载为
  // 零触发器、零布局变化的后续登记项，不属本断言管辖）。
  const LENS_HOST_FILES = [
    ["../src/components/BasicCalculator.tsx", { lensMonthlyExpense: 1, lensNominalReturn: 1, lensInflation: 1, lensChildCount: 1, lensCostPerChild: 1, lensHealthReserve: 1, lensMajorInvestment: 1 }],
    ["../src/components/advanced/ReversePanel.tsx", { lensHealthReserve: 1, lensMajorInvestment: 1, lensNominalReturn: 1, lensInflation: 1 }],
    ["../src/components/advanced/PensionPanel.tsx", { lensContribIndex: 1, lensPensionWage: 1, lensPensionMonths: 1 }],
    ["../src/components/advanced/MonteCarloPanel.tsx", { lensReturnVol: 2 }],
    ["../src/components/advanced/AccumulationPanel.tsx", { lensReturnVol: 2 }],
    ["../src/components/advanced/LoanPanel.tsx", { lensLoanRate: 1 }],
  ];
  for (const [hostRel, expected] of LENS_HOST_FILES) {
    const hostSrc = readFileSync(new URL(hostRel, import.meta.url), "utf8");
    // M3-1：值域合法——宿主源码出现的每个 lensId 字面量 ∈ LENS_REGISTRY 13 条键
    for (const literal of hostSrc.match(/lensId="([^"]+)"/g) ?? []) {
      const id = literal.slice('lensId="'.length, -1);
      assert.ok(
        Object.hasOwn(LENS_REGISTRY, id),
        `断言 M3-1 失败：${hostRel} 出现非法 lensId 字面量 ${literal}（不在 LENS_REGISTRY 13 条值域内）`,
      );
    }
    // M3-2：逐条接线计数（存在性 + 数量双钉——同一透镜多字段接线如 σ 两处不漏）
    for (const [lensId, count] of Object.entries(expected)) {
      const hits = (hostSrc.match(new RegExp(`lensId="${lensId}"`, "g")) ?? []).length;
      assert.equal(
        hits,
        count,
        `断言 M3-2 失败：${hostRel} 应恰有 ${count} 处 lensId="${lensId}" 接线（实测 ${hits}——摘除/改名即挂）`,
      );
    }
    // M3-3：snapshot 档零触发器（spec §1.2：汇率快照区不加触发器）
    assert.ok(
      !hostSrc.includes('lensId="lensFxSnapshot"'),
      `断言 M3-3 失败：${hostRel} 不得挂 lensFxSnapshot 触发器（spec §1.2：快照区只挂引用句、零触发器）`,
    );
  }

  // ===========================================================================
  // P20 批 5 扩展（docs/p20-spec.md §4.2/§4.6；A–M 零变化锁定）：组 N 对账算例
  // （src/data/reconciliation.ts RECON_CASES——锚点单一事实来源，check-lifecycle.mjs 与
  // 原理档案 E1「独立推导对账」段双消费者）。
  //  N0 结构在册——8 条、id 序逐字、算例名键三语在位；
  //  N1 覆写键集 ⊆ 对应 defaults 切片键集（防错别字键静默无效——check-lifecycle.mjs
  //     :139-152 夹具漂移哨兵同思想）＋ opts 键域白名单；
  //  N2 夹具纪律——L1/L7/L8/L10/L12/L13 全子运行显式覆写社平工资 10343（算例①/⑦手算锚
  //     输入线，check-lifecycle.mjs SCENARIO_OVERRIDES 同构）；L11-D 产品默认 10,787 不覆写
  //     （覆写恒空）；L11-F 纯函数缝（timelinePure）无 PensionInputs 切片——工资覆写对其
  //     结构性不适用（pensionAnnual 为显式输入，锚点与社平工资零耦合）；
  //  N3 页面接线存在性——InsightsPanel E1 段渲染 RECON_CASES（源码字面锚，
  //     check-param-sync.mjs 机制 B 同风格；摘除接线即挂）。
  // ===========================================================================
  const { mod: recon } = await loadModule("../src/data/reconciliation.ts", "reconciliation", [
    { rel: "../src/data/defaults.ts", name: "defaults" },
    { rel: "../src/data/pensionParams.ts", name: "pensionParams" },
    { rel: "../src/data/taxTables.ts", name: "taxTables" },
  ]);
  const RECON_LIST = recon.RECON_CASES;
  // ---- N0 结构在册 ----
  assert.equal(RECON_LIST.length, 8, "断言 N0-1 失败：RECON_CASES 第一批应恰 8 条");
  assert.deepEqual(
    RECON_LIST.map((c) => c.id),
    ["L1", "L7", "L8", "L10", "L11D", "L11F", "L12", "L13"],
    "断言 N0-2 失败：RECON_CASES id 序应逐字在册（顺序 = E1 段展示顺序）",
  );
  for (const locale of ["zh-CN", "zh-Hant", "en"]) {
    for (const c of RECON_LIST) {
      const label = flats[locale][c.labelKey];
      assert.ok(
        typeof label === "string" && label.length > 0,
        `断言 N0-3 失败：${locale} 应含算例名键 ${c.labelKey}（防裸键）`,
      );
    }
  }
  // ---- N1 覆写键集 ⊆ defaults 切片键集 ----
  const RECON_DEFAULT_SLICES = {
    base: BASELINE_DEFAULTS,
    accum: ACCUMULATION_DEFAULTS,
    pension: defaults.PENSION_DEFAULTS,
    loan: defaults.LOAN_DEFAULTS,
    rental: defaults.RENTAL_DEFAULTS,
  };
  const LIFECYCLE_OPTS_KEYS = ["salaryGrowthPct", "minLivingAnnual"];
  for (const c of RECON_LIST) {
    if (c.engine !== "lifecycle") continue;
    for (const [run, over] of Object.entries(c.variants)) {
      for (const [slice, patch] of Object.entries(over)) {
        const real = RECON_DEFAULT_SLICES[slice];
        if (!real) {
          // lifeEvents / opts 非 defaults 数值切片：opts 走键域白名单，lifeEvents 结构由
          // check-lifecycle 实跑承载（事件体不存金额，E1 裁定）
          if (slice === "opts") {
            for (const k of Object.keys(patch)) {
              assert.ok(
                LIFECYCLE_OPTS_KEYS.includes(k),
                `断言 N1-O 失败：${c.id}/${run}.opts.${k} 不在 LifecycleOpts 键域白名单`,
              );
            }
          }
          continue;
        }
        for (const k of Object.keys(patch)) {
          assert.ok(
            Object.hasOwn(real, k),
            `断言 N1 失败：${c.id}/${run}.${slice}.${k} 不在 defaults ${slice} 切片键集（错别字键会静默无效——夹具漂移哨兵同思想）`,
          );
        }
      }
    }
  }
  // ---- N2 夹具纪律（两条输入线并存互不污染） ----
  const RECON_WAGE_CASES = ["L1", "L7", "L8", "L10", "L12", "L13"];
  for (const c of RECON_LIST) {
    if (c.engine !== "lifecycle") continue;
    for (const [run, over] of Object.entries(c.variants)) {
      const wage = over.pension?.avgMonthlyWage;
      if (RECON_WAGE_CASES.includes(c.id)) {
        assert.equal(
          wage, 10343,
          `断言 N2-1 失败：${c.id}/${run} 应覆写社平工资 10343（算例手算锚输入线；产品锚点 10,787 不经本覆写）`,
        );
      } else {
        assert.equal(
          wage, undefined,
          `断言 N2-2 失败：${c.id}/${run} 不得覆写社平工资（L11-D 产品默认 10,787 直取 defaults 真值——两条输入线互不污染）`,
        );
      }
    }
  }
  const reconL11D = RECON_LIST.find((c) => c.id === "L11D");
  assert.ok(reconL11D && reconL11D.engine === "lifecycle", "断言 N2-3 前置：L11-D 应为 lifecycle 算例");
  for (const [run, over] of Object.entries(reconL11D.variants)) {
    assert.equal(
      Object.keys(over).length, 0,
      `断言 N2-3 失败：L11-D/${run} 覆写应为空对象（产品默认态用例 = defaults 真值展开）`,
    );
  }
  const reconL11F = RECON_LIST.find((c) => c.id === "L11F");
  assert.ok(reconL11F && reconL11F.engine === "timelinePure", "断言 N2-4 失败：L11-F 应为纯函数缝算例（timelinePure，零 wasm）");
  assert.deepEqual(
    Object.values(reconL11F.variants).map((a) => a.pensionAnnual),
    [0, 20000],
    "断言 N2-5 失败：L11-F 两子运行 pensionAnnual 应 = 0 / 20,000（显式输入——无 PensionInputs 切片，工资覆写结构性不适用）",
  );
  // ---- N3 页面接线存在性（源码字面锚） ----
  const insightsPanelSrc = readFileSync(
    new URL("../src/components/advanced/InsightsPanel.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(
    insightsPanelSrc.includes("RECON_CASES.map("),
    "断言 N3-1 失败：InsightsPanel 应以 RECON_CASES.map 逐条渲染对账算例（E1 段接线存在性——摘除即挂）",
  );
  assert.ok(
    insightsPanelSrc.includes("RECON_CASES.length"),
    "断言 N3-2 失败：InsightsPanel 对账分块应以 RECON_CASES.length 为高桌面整页档（接线存在性）",
  );
  assert.ok(
    insightsPanelSrc.includes("insights.reconTitle") &&
      insightsPanelSrc.includes("insights.reconRun") &&
      insightsPanelSrc.includes("insights.reconMatch") &&
      insightsPanelSrc.includes("insights.reconMismatch"),
    "断言 N3-3 失败：InsightsPanel 应消费 reconTitle/reconRun/reconMatch/reconMismatch 键（对账段挂载存在性）",
  );

  // ===========================================================================
  // P22 批 A1 扩展（计发月数全表采值；A–N 零变化锁定）：组 O 计发月数对照表机读。
  //  O1 键集 = 40–70 连续整数（31 档，缺档/多档/乱序即挂——退休年龄联动查表天然
  //     依赖逐岁键完整，联动消费方 PensionPanel/wasm 提交/分享编码同取
  //     effectiveMonthsDivisor 单一口径函数，表扩档零改动即生效）；
  //  O2 抽样档值断言（40/55/60/63/70 五档，2026-12-10 联网采值轮：gov.cn
  //     国发〔2015〕2号附件全表转载 + 吉林省政府信息公开附件 PDF 两份官方件
  //     31 档逐字一致，上海人社局热点回应（60=139、45=216）与开源实现 10 锚点印证）。
  // ===========================================================================
  const { mod: pensionParamsO } = await loadModule("../src/data/pensionParams.ts", "pensionParamsO");
  const monthsTable = pensionParamsO.PENSION_MONTHS_TABLE;
  // ---- O1 键集连续性（数字键按 JS 对象键序天然升序枚举，直接与 40…70 序列比对） ----
  assert.deepEqual(
    Object.keys(monthsTable).map(Number),
    Array.from({ length: 31 }, (_, i) => 40 + i),
    "断言 O1 失败：PENSION_MONTHS_TABLE 键集应为 40–70 连续整数 31 档（官方全表逐岁；缺档/多档即挂）",
  );
  // ---- O2 抽样档值（任务采样集 40/55/60/63/70；期望值 = 国发〔2005〕38号附表官方转载值） ----
  const MONTHS_SAMPLES = { 40: 233, 55: 170, 60: 139, 63: 117, 70: 56 };
  for (const [age, months] of Object.entries(MONTHS_SAMPLES)) {
    assert.equal(
      monthsTable[age],
      months,
      `断言 O2 失败：计发月数 ${age} 岁档应 = ${months}（国发〔2005〕38号附表官方转载值，pensionParams.ts 表注 SOURCE 双官方源）`,
    );
  }

  // ===========================================================================
  // P22 批 A2 扩展（法定退休年龄推演接线；A–O 零变化锁定）：组 P 延迟退休推演机读。
  // 复用组 O 已转译的 pensionParams 模块绑定（同一临时产物，零二次 esbuild）。
  //  P0 元数据自洽——GENDER_GROUPS 三组键序逐字、第一条原文参数（原法定/目标/节奏/
  //     上限 = 年龄跨度×12/基准月 = 各组改革前末批 1964-12 / 1969-12 / 1974-12）、
  //     labelKey 三语在位（防裸键）；
  //  P1 七例逐值断言 + 封顶边界双例（期望值按《办法》第一条节奏算式独立推导——
  //     n = 出生月相对基准月的月数差，delay = min(ceil(n ÷ batch), cap)，
  //     age = 原法定 + delay；与决定附件三张逐月对照表口径一致，不许从实现反抄）；
  //  P2 弹性窗口三例（第三条原文：提前最长 3 年且不低于原法定 → elasticMin = 原法定；
  //     延迟最长不超过 3 年、自本人法定退休年龄起算，原文无目标年龄封顶 →
  //     elasticMax = 法定整岁 + 3）；
  //  P3 域外 null 断言（早于各组基准月 → 改革前无渐进表；晚于表尾 2099-12 →
  //     本世纪日历边界；出生月非法 → 防御性域校验）。
  // ===========================================================================
  const GROUPS = pensionParamsO.GENDER_GROUPS;
  const legalAge = pensionParamsO.legalRetirementAge;
  // ---- P0 元数据自洽 ----
  assert.deepEqual(
    Object.keys(GROUPS),
    ["male", "female55", "female50"],
    "断言 P0-1 失败：GENDER_GROUPS 键序应逐字在册（male / female55 / female50——决定附《办法》第一条三分类）",
  );
  // [键, 原法定, 目标, 节奏(月/批), 上限(月), 基准年, 基准月]——全部出自第一条原文 +
  // 基准月 = 2025-01-01 改革时仍按原年龄退休的末批（男 1964-12 / 女55 组 1969-12 /
  // 女50 组 1974-12）；上限恒 = (目标 − 原法定) × 12（63−60=3×12=36、58−55=36、55−50=5×12=60）
  const GROUP_SELF = [
    ["male", 60, 63, 4, 36, 1964, 12],
    ["female55", 55, 58, 4, 36, 1969, 12],
    ["female50", 50, 55, 2, 60, 1974, 12],
  ];
  for (const [key, orig, target, batch, cap, baseY, baseM] of GROUP_SELF) {
    const g = GROUPS[key];
    assert.equal(g.originalAge, orig, `断言 P0-2 失败：${key}.originalAge 应 = ${orig}（第一条原文原法定年龄）`);
    assert.equal(g.targetAge, target, `断言 P0-3 失败：${key}.targetAge 应 = ${target}（第一条原文目标法定年龄）`);
    assert.equal(g.batchMonths, batch, `断言 P0-4 失败：${key}.batchMonths 应 = ${batch}（第一条「每${batch === 4 ? "四" : "二"}个月延迟一个月」）`);
    assert.equal(g.capMonths, cap, `断言 P0-5 失败：${key}.capMonths 应 = ${cap}`);
    assert.equal(
      (target - orig) * 12,
      cap,
      `断言 P0-6 失败：${key} 延迟上限自洽——(目标 ${target} − 原法定 ${orig}) × 12 应恰 = capMonths ${cap}（渐进封顶即到达目标年龄）`,
    );
    assert.equal(g.baseYear, baseY, `断言 P0-7 失败：${key}.baseYear 应 = ${baseY}（改革前末批基准月）`);
    assert.equal(g.baseMonth, baseM, `断言 P0-8 失败：${key}.baseMonth 应 = ${baseM}（改革前末批基准月）`);
  }
  for (const locale of ["zh-CN", "zh-Hant", "en"]) {
    for (const g of Object.values(GROUPS)) {
      const label = flats[locale][g.labelKey];
      assert.ok(
        typeof label === "string" && label.length > 0,
        `断言 P0-9 失败：${locale} 应含组标签键 ${g.labelKey}（防裸键）`,
      );
    }
  }
  // ---- P1 七例逐值（推导式逐例注释在案；封顶边界另附双例） ----
  // 例1 男 1964-12（基准月本身）：n = (1964−1964)×12 + (12−12) = 0 → ceil(0/4) = 0
  //     → 60 岁 + 0 个月（改革前末批，按原法定 60 周岁整退休）
  // 例2 男 1965-01：n = (1965−1964)×12 + (1−12) = 1 → ceil(1/4) = 1 → 60 岁 + 1 个月
  //     （首个延迟批，2025-02 起领——官方对照表首行口径）
  // 例3 男 1965-04：n = (1965−1964)×12 + (4−12) = 4 → ceil(4/4) = 1 → 60 岁 + 1 个月
  //     （1965-01–04 同属第 1 个四月出生批——官方对照表「1965年1月至4月 → 60岁1个月」；
  //      任务底稿草稿值「+2月」与节奏算式不符，独立推导后否决，见汇报偏离登记）
  // 例4 男 1976-09：n = (1976−1964)×12 + (9−12) = 141 → ceil(141/4) = 36（141/4 = 35.25 进位）
  //     → 60×12 + 36 = 63 岁 + 0 个月（封顶边界——首批 63 岁整）
  // 例5 女55 组 1970-09（基准月 1969-12）：n = (1970−1969)×12 + (9−12) = 9
  //     → ceil(9/4) = 3 → 55 岁 + 3 个月（1970-09–12 同批；任务底稿草稿值「+5月类」
  //       需 n = 17–20 即 1971-05–08 批，与 1970-09 不符，否决）
  // 例6 女50 组 1981-01（基准月 1974-12，每 2 个月一批）：n = (1981−1974)×12 + (1−12) = 73
  //     → ceil(73/2) = 37 → 50×12 + 37 = 53 岁 + 1 个月（任务底稿草稿值「50 岁 + 5 月类」
  //       需 n = 9–10 即 1975-09/10 批，与 1981-01 不符，否决）
  // 例7 女50 组 1988-06：n = (1988−1974)×12 + (6−12) = 162 → ceil(162/2) = 81
  //     → min(81, 60) = 60 → 55 岁 + 0 个月（封顶区——1984-11 及以后出生恒 55 周岁整）
  const LEGAL_CASES = [
    { group: "male", y: 1964, m: 12, years: 60, months: 0 },
    { group: "male", y: 1965, m: 1, years: 60, months: 1 },
    { group: "male", y: 1965, m: 4, years: 60, months: 1 },
    { group: "male", y: 1976, m: 9, years: 63, months: 0 },
    { group: "female55", y: 1970, m: 9, years: 55, months: 3 },
    { group: "female50", y: 1981, m: 1, years: 53, months: 1 },
    { group: "female50", y: 1988, m: 6, years: 55, months: 0 },
  ];
  for (const c of LEGAL_CASES) {
    const r = legalAge(c.y, c.m, c.group);
    assert.ok(r, `断言 P1 前置失败：${c.group} ${c.y}-${c.m} 应在推演域内（返回非 null）`);
    assert.equal(
      r.ageYears,
      c.years,
      `断言 P1 失败：${c.group} ${c.y}-${String(c.m).padStart(2, "0")} 推演整岁应 = ${c.years}（推导式见 LEGAL_CASES 上方逐例注释）`,
    );
    assert.equal(
      r.ageMonths,
      c.months,
      `断言 P1 失败：${c.group} ${c.y}-${String(c.m).padStart(2, "0")} 推演余月应 = ${c.months}（推导式见 LEGAL_CASES 上方逐例注释）`,
    );
  }
  // 封顶边界前一月双例（与例4/例7 合看即封顶起算月的左边界）：
  // 男 1976-08：n = 144 − 4 = 140 → 140/4 = 35 整除不进位 → ceil = 35 → 62 岁 + 11 个月
  //   （尚未封顶——封顶自 1976-09 批起；任务底稿「1976-05 后 63 岁封顶」中 1976-05
  //    n = 137 → ceil(137/4) = 35 → 62 岁 11 个月亦未封顶，草稿边界否决）
  const malePreCap = legalAge(1976, 8, "male");
  assert.ok(malePreCap, "断言 P1-附1 前置失败：男 1976-08 应在推演域内");
  assert.deepEqual(
    [malePreCap.ageYears, malePreCap.ageMonths],
    [62, 11],
    "断言 P1-附1 失败：男 1976-08 应 = 62 岁 11 个月（n=140，ceil(140/4)=35 未封顶——封顶自 1976-09 批起）",
  );
  // 女50 组 1984-10：n = 120 − 2 = 118 → ceil(118/2) = 59 → 54 岁 + 11 个月
  //   （尚未封顶——封顶自 1984-11 批起，n = 119 → ceil = 60）
  const f50PreCap = legalAge(1984, 10, "female50");
  assert.ok(f50PreCap, "断言 P1-附2 前置失败：女50 组 1984-10 应在推演域内");
  assert.deepEqual(
    [f50PreCap.ageYears, f50PreCap.ageMonths],
    [54, 11],
    "断言 P1-附2 失败：女50 组 1984-10 应 = 54 岁 11 个月（n=118，ceil(118/2)=59 未封顶——封顶自 1984-11 批起）",
  );
  // ---- P2 弹性窗口（第三条原文：elasticMin = 原法定硬下限；elasticMax = 法定整岁 + 3，
  //      延迟自本人法定退休年龄起算、原文无目标年龄封顶——任务底稿「不越目标界」表述
  //      对延迟侧与原文的差异点，按原文实现并登记偏离） ----
  // 例A 男 1965-01：法定 60 岁 1 个月 → elasticMin = 60（原法定）、elasticMax = 60 + 3 = 63
  // 例B 男 1990-06：n = (1990−1964)×12 + (6−12) = 306 → ceil(306/4) = 77 → min(77, 36) = 36
  //   → 法定 63 岁 0 个月（已达目标）→ elasticMin = 60、elasticMax = 63 + 3 = 66
  //   （法定已达目标 63 后弹性延迟仍可 +3 至 66——第三条「延迟最长不超过三年」以本人
  //    法定为基准，无目标封顶）
  // 例C 女50 组 1981-01：法定 53 岁 1 个月 → elasticMin = 50、elasticMax = 53 + 3 = 56
  const ELASTIC_CASES = [
    { group: "male", y: 1965, m: 1, min: 60, max: 63 },
    { group: "male", y: 1990, m: 6, min: 60, max: 66 },
    { group: "female50", y: 1981, m: 1, min: 50, max: 56 },
  ];
  for (const c of ELASTIC_CASES) {
    const r = legalAge(c.y, c.m, c.group);
    assert.ok(r, `断言 P2 前置失败：${c.group} ${c.y}-${c.m} 应在推演域内`);
    assert.equal(
      r.elasticMin,
      c.min,
      `断言 P2 失败：${c.group} ${c.y}-${c.m} elasticMin 应 = ${c.min}（第三条：提前最长 3 年且不低于原法定 ${c.min} 周岁）`,
    );
    assert.equal(
      r.elasticMax,
      c.max,
      `断言 P2 失败：${c.group} ${c.y}-${c.m} elasticMax 应 = ${c.max}（第三条：延迟最长不超过 3 年，自本人法定退休年龄起算）`,
    );
  }
  // ---- P3 域外 null ----
  assert.equal(
    legalAge(1964, 11, "male"),
    null,
    "断言 P3-1 失败：男 1964-11（早于基准月 1964-12）应返回 null（改革前无渐进表）",
  );
  assert.equal(
    legalAge(1969, 11, "female55"),
    null,
    "断言 P3-2 失败：女55 组 1969-11（早于基准月 1969-12）应返回 null（改革前无渐进表）",
  );
  assert.equal(
    legalAge(1974, 11, "female50"),
    null,
    "断言 P3-3 失败：女50 组 1974-11（早于基准月 1974-12）应返回 null（改革前无渐进表）",
  );
  assert.equal(
    legalAge(2100, 1, "male"),
    null,
    "断言 P3-4 失败：男 2100-01（超出推演表尾 2099-12）应返回 null（本世纪日历边界）",
  );
  assert.equal(legalAge(1980, 0, "male"), null, "断言 P3-5 失败：出生月 0 应返回 null（防御性域校验）");
  assert.equal(legalAge(1980, 13, "male"), null, "断言 P3-6 失败：出生月 13 应返回 null（防御性域校验）");

  // ===========================================================================
  // P22 批 A3 扩展（个人账户记账利率接入；A–P 零变化锁定）：组 Q 记账利率机读。
  //  （p22a3-spec §4.6 计划落「新组 P」——组 P 已被 P22-A2 延迟退休推演占用，
  //   按字母序顺延为组 Q，语义逐条照 spec：键集 / 采样 / rateAt 判性 / 锚年 / 元数据）
  //  Q1 ACCOUNT_CREDIT_RATES 键集 = 2016–2025 连续 10 档（官方年度发布制 2016 起，
  //     缺档/多档/乱序即挂）；
  //  Q2 采样值断言（2016/2019/2022/2024/2025 五档——含任务底稿错位风险最高的
  //     2019=7.61 / 2022=6.12 两档；期望值 = 人社部、财政部年度通知双开源仓库
  //     交叉一致值，p22a3-spec §2.1 表，取证 > 底稿）；
  //  Q3 rateAt 总域判性：2016 命中表 / 2015（制度前）与 2026（未发布段）返回缺省 2
  //     （§2.4 总域裁定——三段共用一个假设字段）；
  //  Q4 PENSION_RATE_ANCHOR_YEAR = 2026 在册（§2.2 锚定裁定；禁动态时钟由
  //     静态常量承载）；
  //  Q5 PE3 @data-meta 四字段在位（K 组机制同款：CHECKED_AT / NEXT_DUE /
  //     SOURCE_TYPE / EXPIRY——取 ACCOUNT_CREDIT_RATES 定义之前的最近 @data-meta 块）。
  // ===========================================================================
  const rates = pensionParamsO.ACCOUNT_CREDIT_RATES;
  const rateAtFn = pensionParamsO.rateAt;
  // ---- Q1 键集连续性（数字键按 JS 对象键序天然升序枚举，O1 同款机制） ----
  assert.deepEqual(
    Object.keys(rates).map(Number),
    Array.from({ length: 10 }, (_, i) => 2016 + i),
    "断言 Q1 失败：ACCOUNT_CREDIT_RATES 键集应为 2016–2025 连续整数 10 档（年度发布制；缺档/多档即挂）",
  );
  // ---- Q2 采样值（底稿错位风险最高的 2019/2022 两档必含；取证 > 底稿裁定见 spec §2.1） ----
  const RATE_SAMPLES = { 2016: 8.31, 2019: 7.61, 2022: 6.12, 2024: 2.62, 2025: 1.5 };
  for (const [year, ratePct] of Object.entries(RATE_SAMPLES)) {
    assert.equal(
      rates[year],
      ratePct,
      `断言 Q2 失败：记账利率 ${year} 年应 = ${ratePct}%（人社部、财政部年度通知口径，pensionParams.ts PE3 SOURCE 双源交叉）`,
    );
  }
  // ---- Q3 rateAt 总域判性（历史命中 / 制度前缺省 / 未发布缺省） ----
  assert.equal(rateAtFn(2016), 8.31, "断言 Q3-1 失败：rateAt(2016) 应命中历史表 8.31");
  assert.equal(rateAtFn(2025), 1.5, "断言 Q3-2 失败：rateAt(2025) 应命中历史表 1.5");
  assert.equal(rateAtFn(2015), 2, "断言 Q3-3 失败：rateAt(2015) 制度前应返回缺省 2（§2.4 总域裁定）");
  assert.equal(rateAtFn(2026), 2, "断言 Q3-4 失败：rateAt(2026) 未发布段应返回缺省 2（§2.4 总域裁定）");
  // ---- Q4 锚年常量在册 ----
  assert.equal(
    pensionParamsO.PENSION_RATE_ANCHOR_YEAR,
    2026,
    "断言 Q4 失败：PENSION_RATE_ANCHOR_YEAR 应 = 2026（利率窗口锚年工程锚，禁动态时钟）",
  );
  // ---- Q5 PE3 @data-meta 四字段在位（K 组机制：定位 ACCOUNT_CREDIT_RATES 之前最近块） ----
  {
    const src = readFileSync(new URL("../src/data/pensionParams.ts", import.meta.url), "utf8");
    const anchor = src.indexOf("ACCOUNT_CREDIT_RATES");
    assert.ok(anchor > 0, "断言 Q5 前置失败：pensionParams.ts 应含 ACCOUNT_CREDIT_RATES");
    const blockStart = src.lastIndexOf("@data-meta", anchor);
    const blockEnd = src.indexOf("*/", blockStart);
    const block = src.slice(blockStart, blockEnd === -1 ? src.length : blockEnd);
    assert.ok(/CHECKED_AT\s*[:=]/.test(block), "断言 Q5-1 失败：PE3 @data-meta 块应含 CHECKED_AT");
    assert.ok(/NEXT_DUE\s*[:=]/.test(block), "断言 Q5-2 失败：PE3 @data-meta 块应含 NEXT_DUE（L1 年度发布制必填）");
    assert.ok(/SOURCE_TYPE\s*[:=]\s*official/.test(block), "断言 Q5-3 失败：PE3 @data-meta 块应含 SOURCE_TYPE: official");
    assert.ok(/EXPIRY\s*[:=]/.test(block) && /PE3\s*=\s*L1/.test(block), "断言 Q5-4 失败：PE3 @data-meta 块应含 EXPIRY（PE3=L1 年度发布制）");
  }

  // ===========================================================================
  // P22-B 批 B1 扩展（第四套《经验生命表(2025)》结构先行；A–Q 零变化锁定）：
  // 组 R 生命表机读（p22b-spec §2.2/§2.4）。
  //  置空态裁定（§2.1 取证登记）：官方双渠道附件缺位实锤（gov.cn content_7046318
  //  通知页零附件链接 + NFRA docId 1231212 静态 JSON attachmentInfoVOList: []）→
  //  B1 先落结构/常量/纯函数（置空态合入，禁单源入库），逐值由补采脚本
  //  （scripts/fetch-life-table-2025.mjs）双独立转载逐值交叉后整表替换。
  //  R0 表键集恰两键（male/female——多键/少键/改名即挂）；
  //  R1 e₀ 校准锚常量（男 81.1 / 女 85.4，编制方解读直读）+ AGE_MAX = 105 在册；
  //  R2–R6 数据在库断言（置空态显式 skip 并打印「生命表待补采」——结构先行可合入）；
  //  R7 性别映射纯函数（male→male、female55/female50→female——制度组与生物学
  //     性别分表正交）；
  //  R8 生命表 @data-meta 四字段在位（YEAR/CHECKED_AT/NEXT_DUE/SOURCE_TYPE——
  //     K 组机制同款：定位 LIFE_TABLE_2025 之前最近块）。
  // ===========================================================================
  const lifeTable = pensionParamsO.LIFE_TABLE_2025;
  const lifeMax = pensionParamsO.LIFE_TABLE_AGE_MAX;
  const lifeE0 = pensionParamsO.LIFE_TABLE_ANCHOR_E0;
  const lifeReady = pensionParamsO.LIFE_TABLE_READY;
  const lifeTableSexOfFn = pensionParamsO.lifeTableSexOf;
  const lifeExpectancyFn = pensionParamsO.lifeExpectancy;
  const survivalProbabilityFn = pensionParamsO.survivalProbability;
  // ---- R0 表键集（JS 对象键序逐字断言） ----
  assert.deepEqual(
    Object.keys(lifeTable),
    ["male", "female"],
    "断言 R0 失败：LIFE_TABLE_2025 键集应逐字为 male / female 两键（分性别两表，多键/改名即挂）",
  );
  // ---- R1 e₀ 校准锚 + 末档常量（空表阶段先钉常量本身；数据在库后的方向+量级断言在 R5） ----
  assert.equal(lifeE0.male, 81.1, "断言 R1-1 失败：LIFE_TABLE_ANCHOR_E0.male 应 = 81.1（编制方解读校准锚，2026-12-11 直读）");
  assert.equal(lifeE0.female, 85.4, "断言 R1-2 失败：LIFE_TABLE_ANCHOR_E0.female 应 = 85.4（编制方解读校准锚）");
  assert.equal(
    lifeMax,
    105,
    "断言 R1-3 失败：LIFE_TABLE_AGE_MAX 应 = 105（第三套 0–105 惯例外推的提案默认；补采按实采末档校正时本断言随实采改值并登记）",
  );
  // ---- R2–R6 数据在库断言（置空态 skip 分支） ----
  if (lifeReady) {
    // R2 两表行数相等且 = MAX+1、逐岁键集连续（数组索引天然有序，直接比长度 + 序列）
    assert.equal(
      lifeTable.male.length,
      lifeMax + 1,
      "断言 R2-1 失败：男性表行数应 = LIFE_TABLE_AGE_MAX + 1（0…MAX 逐岁 106 值）",
    );
    assert.equal(
      lifeTable.female.length,
      lifeMax + 1,
      "断言 R2-2 失败：女性表行数应 = LIFE_TABLE_AGE_MAX + 1（两表行数必须相等）",
    );
    // R3 qx 全表域校验：∈ (0,1)（末档允许闭 1——开放区间按闭 1 收口，数据层函数同口径）
    for (const sex of ["male", "female"]) {
      for (let age = 0; age <= lifeMax; age++) {
        const qx = lifeTable[sex][age];
        const ok = age < lifeMax ? qx > 0 && qx < 1 : qx > 0 && qx <= 1;
        assert.ok(
          ok,
          `断言 R3 失败：${sex} 表 ${age} 岁 qx = ${qx} 越域（域 (0,1)；末档允许 = 1）`,
        );
      }
    }
    // R4 形态断言：0 岁较高 + 6–7 岁最低（补采流程④采样形态——argmin(qx over 1..40)
    //   应落 {6, 7}；且 0 岁 qx 显著高于最低点 ≥ 2 倍，防「表填平了」的假数据）
    let minAge = -1;
    for (let age = 1; age <= 40; age++) {
      if (minAge === -1 || lifeTable.male[age] < lifeTable.male[minAge]) minAge = age;
    }
    assert.ok(
      minAge === 6 || minAge === 7,
      `断言 R4-1 失败：男性表 1–40 岁 qx 最低点应落 6–7 岁（实测 ${minAge} 岁——编制解读「0 岁较高 / 6–7 岁最低」形态）`,
    );
    assert.ok(
      lifeTable.male[0] >= 2 * lifeTable.male[minAge],
      `断言 R4-2 失败：男性表 0 岁 qx（${lifeTable.male[0]}）应 ≥ 最低点（${lifeTable.male[minAge]}）2 倍（婴儿死亡率形态）`,
    );
    // R5 e₀ 方向 + 量级双档校准（§2.2 置信度表）：养老类表死亡率下调 → e₀ 方向应 ≥
    //   解读值；解读值未标注业务表归属 → 量级 ±2 岁封顶（紧等值 ±0.1 变体已否决 §2.5）
    for (const sex of ["male", "female"]) {
      const e0 = lifeExpectancyFn(sex, 0);
      assert.ok(
        Number.isFinite(e0),
        `断言 R5-0 失败：lifeExpectancy(${sex}, 0) 应为有限数（表在库 + 函数良态）`,
      );
      assert.ok(
        e0 >= lifeE0[sex],
        `断言 R5-1 失败：${sex} 表 e₀ = ${e0} 应 ≥ 编制方解读值 ${lifeE0[sex]}（养老类表死亡率下调 → 方向断言）`,
      );
      assert.ok(
        e0 <= lifeE0[sex] + 2,
        `断言 R5-2 失败：${sex} 表 e₀ = ${e0} 应 ≤ 解读值 ${lifeE0[sex]} + 2 岁（量级防歧义）`,
      );
    }
    // R6 判性行：survivalProbability to ≤ from → 1（三例）+ 单调递减 + 域外 NaN
    assert.equal(survivalProbabilityFn("male", 30, 30), 1, "断言 R6-1 失败：to = from 应返回 1（恒等退化）");
    assert.equal(survivalProbabilityFn("male", 40, 30), 1, "断言 R6-2 失败：to < from 应返回 1（反向退化）");
    assert.equal(survivalProbabilityFn("male", 0, 0), 1, "断言 R6-3 失败：0→0 应返回 1");
    const p10 = survivalProbabilityFn("male", 30, 40);
    const p30 = survivalProbabilityFn("male", 30, 60);
    const p60 = survivalProbabilityFn("male", 30, 90);
    assert.ok(p10 > p30 && p30 > p60 && p60 > 0 && p10 < 1, "断言 R6-4 失败：生存概率应随目标年龄单调递减且 ∈ (0,1)（30→40/60/90 三点抽查）");
    assert.ok(
      Number.isNaN(lifeExpectancyFn("male", -1)) && Number.isNaN(lifeExpectancyFn("male", lifeMax + 1)) && Number.isNaN(lifeExpectancyFn("male", 30.5)),
      "断言 R6-5 失败：lifeExpectancy 域外（负岁 / 越 MAX / 非整数）应返回 NaN（判性契约）",
    );
    assert.ok(
      Number.isNaN(survivalProbabilityFn("male", lifeMax, lifeMax + 1)) && Number.isNaN(survivalProbabilityFn("male", 0, lifeMax + 1)),
      "断言 R6-6 失败：survivalProbability 越表尾目标应返回 NaN（末档后无表值承载）",
    );
    console.log("[check:data][组 R] 生命表数据在库：R2–R6 全量断言通过（行数/域校验/形态/e₀ 方向+量级/判性）。");
  } else {
    // 置空态 tripwire：两表必须均为空（length 0）——若出现「单表有值 / 行数不足 / 行数
    // 不等」的半成品入库（单源未交叉或截断），在此响亮挂起（禁单源入库纪律的机读承载）
    assert.equal(
      lifeTable.male.length,
      0,
      "断言 R2-前置 失败：置空态下男性表应为空数组（length 0）——检测到半成品入库（单源未双转载交叉或行数不足/不等，禁单源入库纪律）",
    );
    assert.equal(
      lifeTable.female.length,
      0,
      "断言 R2-前置 失败：置空态下女性表应为空数组（length 0）——同上",
    );
    assert.ok(
      Number.isNaN(lifeExpectancyFn("male", 30)),
      "断言 R6-置空 失败：置空态下 lifeExpectancy 应返回 NaN（NaN 契约——UI 据此零渲染）",
    );
    assert.ok(
      Number.isNaN(survivalProbabilityFn("female", 30, 60)),
      "断言 R6-置空 失败：置空态下 survivalProbability 应返回 NaN（NaN 契约）",
    );
    console.log("[check:data][组 R] 生命表置空态：逐岁 qx 待补采（官方附件缺位——双独立转载交叉后入库，禁单源；R2–R6 显式 skip）。生命表待补采");
  }
  // ---- R7 性别映射纯函数（制度组 → 生物学表键） ----
  assert.equal(lifeTableSexOfFn("male"), "male", "断言 R7-1 失败：male 组应映射男性表");
  assert.equal(lifeTableSexOfFn("female55"), "female", "断言 R7-2 失败：female55 组应映射女性表（制度组与分性别表正交）");
  assert.equal(lifeTableSexOfFn("female50"), "female", "断言 R7-3 失败：female50 组应映射女性表");
  // ---- R8 生命表 @data-meta 四字段在位（K 组机制同款） ----
  {
    const src = readFileSync(new URL("../src/data/pensionParams.ts", import.meta.url), "utf8");
    const anchor = src.indexOf("LIFE_TABLE_2025");
    assert.ok(anchor > 0, "断言 R8 前置失败：pensionParams.ts 应含 LIFE_TABLE_2025");
    const blockStart = src.lastIndexOf("@data-meta", anchor);
    const blockEnd = src.indexOf("*/", blockStart);
    const block = src.slice(blockStart, blockEnd === -1 ? src.length : blockEnd);
    assert.ok(/YEAR\s*[:=]\s*2025/.test(block), "断言 R8-1 失败：生命表 @data-meta 块应含 YEAR: 2025");
    assert.ok(/CHECKED_AT\s*[:=]/.test(block), "断言 R8-2 失败：生命表 @data-meta 块应含 CHECKED_AT");
    assert.ok(/NEXT_DUE\s*[:=]/.test(block), "断言 R8-3 失败：生命表 @data-meta 块应含 NEXT_DUE（官方附件盯防窗必填）");
    assert.ok(/SOURCE_TYPE\s*[:=]\s*official/.test(block), "断言 R8-4 失败：生命表 @data-meta 块应含 SOURCE_TYPE: official（official-双转载前缀命中）");
  }

  // ===========================================================================
  // P22-B 批 B2 扩展（个人养老金账户层；A–R 零变化锁定）：组 S 机读
  // （p22b-spec §3.2/§3.3/§3.6——独立显示层零锚点波及，本组只断数据层与 UI 闸）。
  //  S1 cap / tax 常量（21号公告一/三原文直读值）；
  //  S2 MARGINAL_RATE_OPTIONS 七档与 T1 bands 派生同源（税率族单源，禁第三处硬编码）；
  //  S3 defaults.PERSONAL_PENSION_DEFAULTS 钉住（enabled=false 零漂移 + 值与常量
  //     单源——defaults 不做值导入，两处一致性由本组承载）；
  //  S4 estimatePersonalPension 闭式算例（n=30、C=12,000、r=2% 五值 + r=0 退化分支）；
  //  S5 跨档精确算法（§3.3 勘误算例 640/280 + 同档合法域简式一致例）；
  //  S6 enabled=false 零渲染 UI 闸存在性（PensionPanel 源码静态断言）；
  //  S7 @data-meta 四字段在位（cap 块）。
  // ===========================================================================
  const { mod: ppParams } = await loadModule("../src/data/personalPensionParams.ts", "personalPensionParams", [
    { rel: "../src/data/taxTables.ts", name: "taxTables" },
  ]);
  // T1 真源独立再载（同组 K 元数据轮 taxTablesMeta 同款——S2 断言的本源对照面）
  const { mod: taxTablesS } = await loadModule("../src/data/taxTables.ts", "taxTablesS");
  // ---- S1 官方常量 ----
  assert.equal(
    ppParams.PERSONAL_PENSION_ANNUAL_CAP_CNY,
    12000,
    "断言 S1-1 失败：年缴上限应 = 12,000 元/年（21号公告一「按照12000元/年的限额标准…据实扣除」原文直读）",
  );
  assert.equal(
    ppParams.PERSONAL_PENSION_WITHDRAWAL_TAX_PCT,
    3,
    "断言 S1-2 失败：领取税率应 = 3%（21号公告三「单独按照3%的税率计算缴纳个人所得税」原文直读）",
  );
  // ---- S2 边际税率选项族与 T1 bands 派生同源 ----
  const cnTable = taxTablesS.TAX_TABLES.find((tbl) => tbl.countryCode === "CN");
  assert.ok(cnTable, "断言 S2 前置失败：taxTables 应含 CN 表");
  const cnRatesPct = cnTable.bands.map((band) => Math.round(band.rate * 100));
  assert.deepEqual(
    ppParams.MARGINAL_RATE_OPTIONS,
    cnRatesPct,
    "断言 S2-1 失败：MARGINAL_RATE_OPTIONS 应与 T1 CN bands（rate×100）逐档同源（税率族单源裁定）",
  );
  assert.deepEqual(
    ppParams.MARGINAL_RATE_OPTIONS,
    [3, 10, 20, 25, 30, 35, 45],
    "断言 S2-2 失败：MARGINAL_RATE_OPTIONS 应逐字为七档 [3,10,20,25,30,35,45]（综合所得税率表，修表随 T1 同步）",
  );
  // ---- S3 defaults 切片钉住（enabled=false 零漂移 + 单源） ----
  assert.equal(
    defaults.PERSONAL_PENSION_DEFAULTS.enabled,
    false,
    "断言 S3-1 失败：PERSONAL_PENSION_DEFAULTS.enabled 应 = false（缺省 = 现状零漂移家族纪律——块隐藏、全链零漂移）",
  );
  assert.equal(
    defaults.PERSONAL_PENSION_DEFAULTS.annualContribution,
    ppParams.PERSONAL_PENSION_ANNUAL_CAP_CNY,
    "断言 S3-2 失败：默认年缴应与 PERSONAL_PENSION_ANNUAL_CAP_CNY 单源相等（顶格 12,000）",
  );
  assert.equal(
    defaults.PERSONAL_PENSION_DEFAULTS.annualContribution,
    defaults.LIMITS.annualContribution.max,
    "断言 S3-3 失败：默认年缴应与 LIMITS.annualContribution.max 单源相等（域上限 = cap = 12,000）",
  );
  assert.ok(
    ppParams.MARGINAL_RATE_OPTIONS.includes(defaults.PERSONAL_PENSION_DEFAULTS.marginalTaxRatePct),
    "断言 S3-4 失败：默认边际税率档（10）应在 MARGINAL_RATE_OPTIONS 七档内（3% 档人群净优势为负，不默认推荐）",
  );
  assert.equal(
    defaults.PERSONAL_PENSION_DEFAULTS.returnPct,
    2,
    "断言 S3-5 失败：默认账户收益率假设应 = 2（独立假设字段 returnPct，不复用 accountRatePct 语义——§3.4 裁定）",
  );
  // ---- S4 闭式算例（§3.2 手算先行：期望值全部注释即推导式，禁实现反抄） ----
  // 推导：FV = 12,000 × (1.02³⁰ − 1) ÷ 0.02 = 12,000 × 40.568079205… = 486,816.95（round2）；
  // 领取税 = round2(486,816.95 × 3%) = 14,604.51；净额 = round2(486,816.95 − 14,604.51) = 472,212.44；
  // 年节税（10% 档内）= 12,000 × 10% = 1,200；节税合计 = 1,200 × 30 = 36,000；
  // 净优势 = 36,000 − 14,604.51 = 21,395.49
  const ppEst = ppParams.estimatePersonalPension(
    { enabled: true, annualContribution: 12000, marginalTaxRatePct: 10, returnPct: 2 },
    30,
  );
  const PP_CASES = [
    ["balanceAtRetire", 486816.95, "FV = 12,000 × (1.02³⁰ − 1) ÷ 0.02 = 12,000 × 40.568079205"],
    ["withdrawalTax", 14604.51, "领取税 = round2(FV × 3%)（21号公告三全额计税基数）"],
    ["netAmount", 472212.44, "净额 = round2(FV − 领取税)"],
    ["annualSaving", 1200, "年节税 = 12,000 × 10%（档内简式）"],
    ["totalSaving", 36000, "节税合计 = 1,200 × 30 年（名义不折现）"],
    ["netAdvantage", 21395.49, "净优势 = 36,000 − 14,604.51"],
  ];
  for (const [key, expected, how] of PP_CASES) {
    assert.ok(
      Math.abs(ppEst[key] - expected) < 0.01,
      `断言 S4 失败：estimatePersonalPension.${key} 应 = ${expected}（实测 ${ppEst[key]}；推导：${how}）`,
    );
  }
  assert.equal(ppEst.years, 30, "断言 S4-附 失败：缴费年数应 = 30（入参直通）");
  // r = 0 退化分支：FV = C × n = 12,000 × 30 = 360,000；税 = 10,800；净 = 349,200
  const ppEstR0 = ppParams.estimatePersonalPension(
    { enabled: true, annualContribution: 12000, marginalTaxRatePct: 10, returnPct: 0 },
    30,
  );
  assert.equal(ppEstR0.balanceAtRetire, 360000, "断言 S4-r0 失败：r = 0 应退化 FV = C × n = 360,000（§3.2 闭式 r=0 分支）");
  assert.equal(ppEstR0.withdrawalTax, 10800, "断言 S4-r0 失败：r = 0 领取税 = 360,000 × 3% = 10,800");
  assert.equal(ppEstR0.netAmount, 349200, "断言 S4-r0 失败：r = 0 净额 = 349,200");
  // ---- S5 跨档精确算法（§3.3 勘误算例，任务书简式证伪的三方一致值） ----
  // T(t) 分段式：T(40,000) = 36,000×3% + 4,000×10% = 1,080 + 400 = 1,480
  //             （互证：全额累进 40,000×10% − 速算扣除 2,520 = 1,480）
  // T(28,000) = 28,000×3% = 840；当期节税 = 1,480 − 840 = 640（= 8,000×3% + 4,000×10%）
  // 净税差 = 640 − 12,000×3% = 280（任务书简式 12,000×(10%−3%) = 840 高估 560，不采）
  assert.equal(ppParams.annualTaxAt(40000), 1480, "断言 S5-1 失败：annualTaxAt(40,000) 应 = 1,480（T1 分段式 = 全额累进 − 速算扣除双法互证）");
  assert.equal(ppParams.annualTaxAt(28000), 840, "断言 S5-2 失败：annualTaxAt(28,000) 应 = 840（首档 3% 全额）");
  assert.equal(ppParams.annualTaxSavingExact(40000, 12000), 640, "断言 S5-3 失败：跨档当期节税应 = 640（T(40,000) − T(28,000)；分段式 8,000×3% + 4,000×10% 两法互证）");
  assert.equal(
    ppParams.annualTaxSavingExact(40000, 12000) - 12000 * 0.03,
    280,
    "断言 S5-4 失败：净税差应 = 640 − 360 = 280（领取税按节税口径 3%×C 对照——任务书简式 840 高估 560 的勘误承载）",
  );
  // 同档合法域：t = 60,000、C = 12,000（t 与 t−C 同落 10% 档）→ 精确 = 简式 = 1,200
  assert.equal(ppParams.annualTaxSavingExact(60000, 12000), 1200, "断言 S5-5 失败：同档（t 与 t−C 同落 10% 档）当期节税应 = 1,200 = 简式 C×10%（简式合法域对照例）");
  // ---- S6 enabled=false 零渲染 UI 闸 + 独立显示不进主链路（静态断言——源码锚） ----
  {
    const panelSrc = readFileSync(new URL("../src/components/advanced/PensionPanel.tsx", import.meta.url), "utf8");
    assert.ok(
      panelSrc.includes("personalPension.enabled ? ("),
      "断言 S6-1 失败：PensionPanel 应含 personalPension.enabled 条件渲染闸（默认关态零字段零读数——静态承载）",
    );
    assert.ok(
      panelSrc.includes("estimatePersonalPension(personalPension"),
      "断言 S6-2 失败：PensionPanel 应消费 estimatePersonalPension（独立显示层数据层接线存在性）",
    );
    // 主链路零并轨（§3.5 裁定 A 静态承载）：calcPension 提交帧（= estimate_pension 入参
    // 装配点）不得携带 personalPension 展开键——独立切片并入即漂移 coverageRatio 语义
    const calcCall = panelSrc.match(/calcPension\(\{[^]*?\}\),/);
    assert.ok(calcCall, "断言 S6-3 前置失败：PensionPanel 应含 calcPension 提交帧");
    assert.ok(
      !calcCall[0].includes("personalPension"),
      "断言 S6-3 失败：calcPension 提交帧不得携带 personalPension（独立显示层不进 estimate_pension 主链路——§3.5 裁定 A）",
    );
  }
  // ---- S7 @data-meta 四字段在位（cap 块——K 组机制同款） ----
  {
    const src = readFileSync(new URL("../src/data/personalPensionParams.ts", import.meta.url), "utf8");
    const anchor = src.indexOf("PERSONAL_PENSION_ANNUAL_CAP_CNY");
    assert.ok(anchor > 0, "断言 S7 前置失败：personalPensionParams.ts 应含 PERSONAL_PENSION_ANNUAL_CAP_CNY");
    const blockStart = src.lastIndexOf("@data-meta", anchor);
    const blockEnd = src.indexOf("*/", blockStart);
    const block = src.slice(blockStart, blockEnd === -1 ? src.length : blockEnd);
    assert.ok(/YEAR\s*[:=]\s*2024/.test(block), "断言 S7-1 失败：cap @data-meta 块应含 YEAR: 2024（87号文全面实施年度）");
    assert.ok(/CHECKED_AT\s*[:=]/.test(block), "断言 S7-2 失败：cap @data-meta 块应含 CHECKED_AT");
    assert.ok(/NEXT_DUE\s*[:=]/.test(block), "断言 S7-3 失败：cap @data-meta 块应含 NEXT_DUE");
    assert.ok(/SOURCE_TYPE\s*[:=]\s*official/.test(block), "断言 S7-4 失败：cap @data-meta 块应含 SOURCE_TYPE: official");
    assert.ok(/EXPIRY\s*[:=]\s*L2/.test(block), "断言 S7-5 失败：cap @data-meta 块应含 EXPIRY: L2（法规限额修法即 hard）");
  }

  cleanup();
  console.log(
    "[check-data] 十九组断言全部通过：消费口径/480/年支出/费雪/预设/育儿标注/社保环/算例B/假设区间 + 序列溯源（J：结构/锚值/年份/来源）+ 元数据（K：头块/日期/税表年度/阈值/条目映射）+ 组合参数（L：矩阵域/预设/跨表同源/溯源/台账）+ 台账三语一致性（M：chainRef 存在 / zh-CN 逐字相等 / 宿主接线存在性）+ 对账算例（N：结构在册 / 覆写键集 / 夹具纪律 / 接线存在性）+ 计发月数全表（O：键集连续 / 五档抽样）+ 延迟退休推演（P：元数据自洽 / 七例逐值 / 封顶边界 / 弹性窗口 / 域外 null）+ 记账利率（Q：键集连续 / 五档抽样 / rateAt 判性 / 锚年在册 / PE3 元数据）+ 生命表（R：置空态显式 skip 或在库全量 / e₀ 锚 / 性别映射 / 元数据）+ 个人养老金（S：cap/3% 官方常量 / 税率族单源 / defaults 钉住 / 闭式算例 / 跨档勘误 / UI 零渲染闸 / 元数据）",
  );
} catch (e) {
  cleanup();
  throw e;
}
