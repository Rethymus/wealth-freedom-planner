#!/usr/bin/env node
/**
 * ============================================================================
 * 功能正确性门禁（docs/p16-spec.md §6.2；审计 F 承载）。零新依赖——组装同款
 * check-zero-scroll.mjs：playwright-core 经仓库外驱动目录 createRequire 引入、
 * ms-playwright 缓存探测 chrome.exe、spawn serve-dist.mjs <cwd>/dist <port> 自起
 * 静态服务（退出即关：finally kill；零外部进程依赖）。驱动缺失 → SKIPPED exit 0
 * （不虚报 PASS）；有 driver 而有断言失败 → exit 1。
 * ----------------------------------------------------------------------------
 * 视口三形态（§6.2）：1536×758（双栏）/ 1093×508（堆叠）/ 320×568（紧凑堆叠）。
 * 流程：逐视口打开 freedom → 逐核心参数改值并 Enter（月开销 2990→5000、名义回报率
 * 4.5→6、通胀率 2→3、计划要孩子开启 + 单孩成本改值、健康预留 200000→300000、重大
 * 投入 0→100000）→ 每次改值后 1.5s 窗内断言三读数一致：
 *   1. hero（.wf-big-number）== 独立推导值；
 *   2. 说明句（.wf-output-line 容器全文）数值 == 独立推导值；
 *   3. 明细「合计（参考线）」== 独立推导值；「按精确公式的参考线」行 == 费雪推导值。
 * 窗语义 = 窗内达到一致即通过（DEBOUNCE_MS=300 + 动效 slow=360ms → 改值后 ~900ms
 * 内三读数稳定；改值窗轮询 ≥5 次，出现读数 == 推导值即通过）。
 * 独立推导（从表单实读值算，不硬编码默认值；两组实测对账见 p16-spec §6.2）：
 *   realPct = nomPct − infPct；mult = 1200 / realPct；
 *   critical = expense × mult + (childCount > 0 ? childCount × childCost : 0) + health + major；
 *   fisherPct = ((1 + nom/100) / (1 + inf/100) − 1) × 100；
 *   exact = expense × 1200 / fisherPct + 同上预留。
 * 已有资产轮为回归步骤（评审注记）：资产 0→50000 改写 progressInputs.currentAssets，
 * 不进 calcBaseline(baseline) 输入——hero / 明细合计 / 说明句预期读数不变；断言口径
 * = 三读数与改值前一致（防未来误把资产接进基线推导的回归步骤，非恒真空转）。
 * 叶切换复测：双栏档全轮完成后缩放视口跨 1200 边界（1536→1093）再复测改值一致性
 * （覆盖 P16 §1 重绑链路），再跨回（1093→1536）复测一步，最后 320×568 紧凑堆叠档
 * 复测一轮。明细读数在堆叠档经入口行切「构成明细」槽页读取（明细分页逐页收集），
 * 读毕切回「基础参数」；窗内轮询对象为 hero + 说明句（明细数据与 hero 同源
 * data.criticalValue/criticalValueExact 同帧更新，读数窗语义登记于实施报告）。
 * 接管复核 H-06（2026-12-05）两段页级断言：人生轨迹页 FI 首达年 == 对照引擎（esbuild
 * 打包 finance.ts + 真实 wasm，吃表单实读值 + defaults.ts 产品默认值）两点；情景对比表
 * 基准列跟随核心参数、已存情景列冻结两点（独立算式对照）。对照引擎未就绪 → 显式判挂。
 * P19 ⓪ H-07（2026-12-05，⓪-2 扩档）：情景对比表在 risk / pro 两宿主共 9 态（含
 * 矮视口、320×568 中英、480×640 中档、375×553 极矮档）逐页翻到底，9 行都可达、
 * 每页槽不溢出、分页器与表行不越槽、下一页按钮真实可命中，且逐页等待 ≥750ms 后
 * 应用溢出哨兵（<html data-wf-leak>）保持安静。
 *
 * 用法：node scripts/check-functional.mjs（不新增 npm scripts 条目，§8-C1）
 */
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import net from "node:net";
import { build } from "esbuild";

/** 驱动目录（env 可覆盖；缺省仓库外 scratch） */
const DRV_DIR = process.env.WF_SWEEP_DRV || "F:/ZCodeData/tmp-sweepdrv";

/** ms-playwright 缓存根（Windows %LOCALAPPDATA%；其余平台 ~/.cache） */
function msPlaywrightRoot() {
  const local = process.env.LOCALAPPDATA;
  if (local && existsSync(join(local, "ms-playwright"))) return join(local, "ms-playwright");
  const home = process.env.HOME || process.env.USERPROFILE;
  const p = home ? join(home, ".cache", "ms-playwright") : "";
  return p && existsSync(p) ? p : "";
}

/** chromium 可执行探测：chromium-1228 起逐目录探测（取存在 chrome.exe 的最高修订） */
function findChromiumExe() {
  const root = msPlaywrightRoot();
  if (!root) return "";
  const dirs = readdirSync(root)
    .filter((d) => /^chromium-\d+$/.test(d) && Number(d.split("-")[1]) >= 1228)
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) {
    const candidates = [
      join(root, d, "chrome-win64", "chrome.exe"),
      join(root, d, "chrome-win", "chrome.exe"),
      join(root, d, "chrome-linux", "chrome"),
    ];
    for (const exe of candidates) {
      if (existsSync(exe)) return exe;
    }
  }
  return "";
}

/** 本机空闲端口探测（起服用；占用则顺延） */
async function probeFreePort(start) {
  const tryPort = (p) =>
    new Promise((resInner) => {
      const srv = net.createServer();
      srv.once("error", () => resInner(tryPort(p + 1)));
      srv.once("listening", () => srv.close(() => resInner(p)));
      srv.listen(p, "127.0.0.1");
    });
  return tryPort(start);
}

// ---------------------------------------------------------------------------
// 页面读取辅助（全部经 driver.evaluate 页面上下文执行；标签三语只列 zh-CN 基准 +
// en 兜底——门禁跑缺省语言 zh-CN，标签不匹配会以 MISSING_FIELD 显式失败而非静默）
// ---------------------------------------------------------------------------
const FIELD_LABELS = {
  expense: ["每月开销", "Monthly expense"],
  nominal: ["年投资回报率（未扣物价上涨）", "Yearly investment return"],
  inflation: ["通胀率（每年）", "Inflation (per year)"],
  childCount: ["孩子数量", "Number of children"],
  childCost: ["单孩成本", "Cost per child"],
  health: ["终身健康预留", "Lifetime health reserve"],
  major: ["买房等重大投入", "Major one-time outlay"],
  assets: ["已有资产（选填）", "Current assets", "Existing assets"],
};

const SNAP_SNIPPET = `(() => {
  const norm = (s) => String(s).replace(/\\s+/g, "");
  const readField = (labels) => {
    for (const field of document.querySelectorAll(".wf-field")) {
      const labelEl = field.querySelector(".wf-field-label .arco-typography");
      if (!labelEl) continue;
      const t = norm(labelEl.textContent || "");
      if (labels.some((l) => norm(l) === t)) {
        const input = field.querySelector("input");
        return input ? input.value : null;
      }
    }
    return null;
  };
  const hero = document.querySelector(".wf-big-number");
  const line = document.querySelector(".wf-output-line");
  return {
    expense: readField(${JSON.stringify(FIELD_LABELS.expense)}),
    nominal: readField(${JSON.stringify(FIELD_LABELS.nominal)}),
    inflation: readField(${JSON.stringify(FIELD_LABELS.inflation)}),
    childCount: readField(${JSON.stringify(FIELD_LABELS.childCount)}),
    childCost: readField(${JSON.stringify(FIELD_LABELS.childCost)}),
    health: readField(${JSON.stringify(FIELD_LABELS.health)}),
    major: readField(${JSON.stringify(FIELD_LABELS.major)}),
    assets: readField(${JSON.stringify(FIELD_LABELS.assets)}),
    heroText: hero ? hero.textContent : null,
    summaryText: line ? line.textContent : null,
  };
})()`;

/** 字段值 → 数值（M-03 千分位容忍取数契约）：表单快照读的是 `.arco-input-number input`
 *  的 value，M-03 formatter 接线后可编辑金额 / 数字字段显示形如 `2,990.00`——取数一律
 *  先剥千分位逗号再 parseFloat；断言语义、独立推导与本契约外的逻辑零改动。 */
const num = (v) => {
  if (v === null || v === undefined) return NaN;
  const n = parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

/** 说明句数值解析：zh 口径「X 万」（X 万元）→ ×10000；en「X million」→ ×1e6；
 *  其余按裸数解析（展示币种非 CNY 不在本门禁矩阵——缺省 zh-CN） */
function parseSummaryWan(text) {
  if (!text) return NaN;
  const wan = text.match(/([\d.,]+)\s*万/);
  if (wan) return num(wan[1]) * 10000;
  const mil = text.match(/([\d.,]+)\s*million/i);
  if (mil) return num(mil[1]) * 1_000_000;
  return NaN;
}

const parseMoneyText = (text) => {
  if (!text) return NaN;
  const cleaned = String(text).replace(/[^\d.]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : NaN;
};

/** 独立推导（§6.2 公式；输入 = 表单实读值） */
function derive(f) {
  const realPct = f.nominal - f.inflation;
  const reserves = (f.childCount > 0 ? f.childCount * f.childCost : 0) + f.health + f.major;
  const mult = realPct > 0 ? 1200 / realPct : NaN;
  const critical = realPct > 0 ? f.expense * mult + reserves : NaN;
  const fisherPct = ((1 + f.nominal / 100) / (1 + f.inflation / 100) - 1) * 100;
  const exact = fisherPct > 0 ? (f.expense * 1200) / fisherPct + reserves : NaN;
  return { realPct, mult, critical, fisherPct, exact };
}

async function main() {
  // ---- SKIPPED 语义：环境缺驱动三查（与 check-zero-scroll 同款） ----
  const missing = [];
  if (!existsSync(DRV_DIR)) missing.push(`驱动目录 ${DRV_DIR}`);
  let requireFromDrv = null;
  let playwrightCore = null;
  if (missing.length === 0) {
    try {
      requireFromDrv = createRequire(join(DRV_DIR, "package.json"));
      playwrightCore = requireFromDrv("playwright-core");
    } catch {
      missing.push(`playwright-core（${DRV_DIR}/node_modules）`);
    }
  }
  const chromiumExe = missing.length === 0 ? findChromiumExe() : "";
  if (missing.length === 0 && !chromiumExe) missing.push("ms-playwright chromium 可执行（≥1228）");
  if (missing.length > 0) {
    console.log(`SKIPPED（环境缺驱动：${missing.join("；")}）`);
    console.log(`[check-functional] 摘要 JSON：${JSON.stringify({ skipped: true, missing })}`);
    process.exitCode = 0;
    return;
  }

  const distDir = resolve(process.cwd(), "dist");
  if (!existsSync(distDir)) {
    console.error("[check-functional] 未找到 dist/——请先 npm run build");
    process.exitCode = 1;
    return;
  }

  // ---- 接管复核 H-06（2026-12-05）：人生轨迹联动的对照引擎。与 check-lifecycle 同款——
  //      esbuild 打包 finance.ts（glue external）与 defaults.ts，注入真实 wasm 二进制。
  //      期望值 = 同一份引擎吃「表单实读值 + 产品默认值（直接取 defaults.ts，不手抄）」的
  //      结果：对照的是页面有没有把核心参数接到人生轨迹页；公式本身由 check-lifecycle
  //      的独立算例承载。临时包落在 src/ 内以保持 glue 的相对导入，finally 删除。 ----
  const ROOT = fileURLToPath(new URL("../", import.meta.url));
  const ENGINE_TMP = join(ROOT, "src", "services", ".tmp-check-functional-finance.mjs");
  const DEFAULTS_TMP = join(ROOT, "src", "data", ".tmp-check-functional-defaults.mjs");
  let lifeEngine = null;
  let productDefaults = null;
  try {
    for (const [entry, outfile] of [
      [join(ROOT, "src", "services", "finance.ts"), ENGINE_TMP],
      [join(ROOT, "src", "data", "defaults.ts"), DEFAULTS_TMP],
    ]) {
      await build({
        entryPoints: [entry],
        bundle: true,
        format: "esm",
        platform: "node",
        target: "node18",
        external: ["../wasm/pkg/finance_core.js"],
        legalComments: "none",
        logLevel: "silent",
        outfile,
      });
    }
    const glue = await import(pathToFileURL(join(ROOT, "src", "wasm", "pkg", "finance_core.js")).href);
    await glue.default({ module_or_path: new Uint8Array(readFileSync(join(ROOT, "src", "wasm", "pkg", "finance_core_bg.wasm"))) });
    lifeEngine = await import(pathToFileURL(ENGINE_TMP).href);
    productDefaults = await import(pathToFileURL(DEFAULTS_TMP).href);
  } catch (e) {
    console.error(`[check-functional] H-06 对照引擎未就绪：${e instanceof Error ? e.message : String(e)}`);
  }
  const port = await probeFreePort(4210);
  const serve = spawn(process.execPath, [join(DRV_DIR, "serve-dist.mjs"), distDir, String(port)], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  let serveErr = "";
  serve.stderr.on("data", (d) => {
    serveErr += String(d);
  });
  const base = `http://127.0.0.1:${port}/wealth-freedom-planner/`;

  const { chromium } = playwrightCore;
  const browser = await chromium.launch({ executablePath: chromiumExe, headless: true, args: ["--no-proxy-server"] });
  // serviceWorkers: block——PWA 首次激活的 controllerchange 会触发 location.reload()
  // （vite-plugin-pwa registerSW 自动更新链路），mid-round 重载把表单与组件态打回默认
  // （联调实测：click 日志为空数组 = 文档已换新）。门禁进程内禁 SW，杜绝该重载源。
  const context = await browser.newContext({ viewport: { width: 1536, height: 758 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  const page = await context.newPage();
  const failures = [];
  let checks = 0;
  // 全局看门狗（P16 实现轮加固）：任何阶段卡死（导航挂起/evaluate 不决）→ 10 分钟
  // 强制收口退出 1，不静默悬挂（异常路径 serve/browser 必经 finally 关闭——退出即关）
  const watchdog = setTimeout(() => {
    console.error(`[check-functional] WATCHDOG 10 分钟未收口，强制退出（已记断言 ${checks} 项、失败 ${failures.length} 项）`);
    process.exitCode = 1;
    process.exit(1);
  }, 600000);

  const fail = (viewport, step, msg) => {
    failures.push({ viewport, step, msg });
    console.error(`  FAIL ${viewport} / ${step}：${msg}`);
  };

  const gotoFreedom = async () => {
    await page.goto(`${base}?task=freedom`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector(".atlas-page:not([hidden])", { timeout: 20000 });
    await page.waitForTimeout(600); // wasm 就绪 + 首帧落定
  };
  const snap = async () => page.evaluate(SNAP_SNIPPET);

  /** 字段值缓存（Node 侧持久）：槽页/折叠态使部分字段暂离 DOM（store 值不变）——
   *  每次快照把「本次读到的非空值」并入缓存，推导一律用合并视图（每字段在值变化
   *  时必可见并刷新缓存：改值动作本身就发生在该字段可见页）。 */
  const fieldCache = {};
  const mergeCache = (f) => {
    for (const key of Object.keys(FIELD_LABELS)) {
      const n = num(f[key]);
      if (Number.isFinite(n)) fieldCache[key] = n;
      else if (key === "assets" && typeof f[key] === "string" && f[key].trim() === "") fieldCache[key] = 0;
    }
    return {
      expense: fieldCache.expense,
      nominal: fieldCache.nominal,
      inflation: fieldCache.inflation,
      childCount: fieldCache.childCount,
      childCost: fieldCache.childCost,
      health: fieldCache.health,
      major: fieldCache.major,
      assets: fieldCache.assets,
      heroText: f.heroText,
      summaryText: f.summaryText,
    };
  };
  const snapCached = async () => mergeCache(await snap());
  const cachedDerive = () =>
    derive({
      expense: fieldCache.expense,
      nominal: fieldCache.nominal,
      inflation: fieldCache.inflation,
      childCount: fieldCache.childCount ?? 0,
      childCost: fieldCache.childCost ?? 0,
      health: fieldCache.health ?? 0,
      major: fieldCache.major ?? 0,
    });

  /** 表单值齐全性（读不到字段 = MISSING_FIELD 显式失败，不静默；childCount/childCost
   *  在育儿关闭态不渲染，容许缺失——推导按 0 口径） */
  function assertFormReadable(viewport, step, f) {
    for (const key of Object.keys(FIELD_LABELS)) {
      const optionalEmpty = key === "assets" && typeof f[key] === "string" && f[key].trim() === "";
      if (optionalEmpty) continue;
      if (f[key] === null || f[key] === undefined || Number.isNaN(num(f[key]))) {
        if (key === "childCount" || key === "childCost") continue;
        fail(viewport, step, `MISSING_FIELD ${key}（标签未命中：${FIELD_LABELS[key].join(" / ")}）`);
      }
    }
  }

  /** 槽页/折叠导航：堆叠档切「构成明细」读明细，读毕切回「基础参数」 */
  const clickSegOption = async (labelNorm) => {
    return page.evaluate((want) => {
      const norm = (s) => String(s).replace(/\s+/g, "");
      for (const input of document.querySelectorAll(".wf-segbar input")) {
        const label = input.closest("label") || input;
        if (norm(label.textContent || "") === norm(want)) {
          if (!input.checked) input.click();
          return true;
        }
      }
      return false;
    }, labelNorm);
  };

  /** 明细全部行（分页逐页收集；返回 {标签: 值文本}） */
  const readAllBreakdownRows = async () => {
    const rows = {};
    for (let i = 0; i < 8; i += 1) {
      const got = await page.evaluate(() => {
        const out = {};
        for (const row of document.querySelectorAll(".wf-breakdown-row")) {
          const l = (row.querySelector(".wf-breakdown-label")?.textContent || "").trim();
          const v = (row.querySelector(".wf-breakdown-value")?.textContent || "").trim();
          if (l) out[l] = v;
        }
        const nextBtn = [...document.querySelectorAll(".wf-slot-pager button")].find(
          (b) => b.textContent.trim() === "›" && !b.disabled && b.getBoundingClientRect().width > 0,
        );
        return { out, hasNext: Boolean(nextBtn) };
      });
      Object.assign(rows, got.out);
      if (!got.hasNext) break;
      await page.evaluate(() => {
        const b = [...document.querySelectorAll(".wf-slot-pager button")].find(
          (x) => x.textContent.trim() === "›" && !x.disabled && x.getBoundingClientRect().width > 0,
        );
        if (b) b.click();
      });
      await page.waitForTimeout(120);
    }
    return rows;
  };

  /** 双栏左卡槽态读取与切换辅助（主会话裁决 2026-12-03 #3：兼容 SegBar radio
   *  name="wf-f9-core" 值 core/reserve 与旧 .wf-core-toggle；两组同屏无切换条时
   *  返回 "both" 不点击） */
  const readLeftSlot = async () =>
    page.evaluate(() => {
      const radios = [...document.querySelectorAll('.wf-freedom-left input[name="wf-f9-core"]')].filter(
        (el) => el.closest("label")?.getBoundingClientRect().width > 0 && !el.closest("[hidden]"),
      );
      if (radios.length > 0) {
        const checked = radios.find((el) => el.checked);
        return checked ? checked.value : "core";
      }
      const b = document.querySelector(".wf-core-toggle");
      if (b && b.getBoundingClientRect().width > 0 && !b.closest("[hidden]")) {
        return b.getAttribute("aria-expanded") === "true" ? "core" : "reserve";
      }
      return "both";
    });

  const setLeftSlot = async (target) => {
    const cur = await readLeftSlot();
    if (cur === "both" || cur === target) return false;
    const clicked = await page.evaluate((val) => {
      const input = document.querySelector(`.wf-freedom-left input[name="wf-f9-core"][value="${val}"]`);
      const lbl = input?.closest("label");
      if (lbl && lbl.getBoundingClientRect().width > 0 && !lbl.closest("[hidden]")) {
        lbl.click();
        return true;
      }
      const b = document.querySelector(".wf-core-toggle");
      if (b && b.getBoundingClientRect().width > 0 && !b.closest("[hidden]")) {
        b.click();
        return true;
      }
      return false;
    }, target);
    if (clicked) await page.waitForTimeout(320);
    return clicked;
  };

  /** 槽页导航原语：前进/后退分页器 + 双栏左卡槽切换（供改值/开关寻找可见字段） */
  const navStep = async () => {
    const act = await page.evaluate(() => {
      const visibleBtns = [...document.querySelectorAll(".wf-slot-pager button")].filter(
        (x) => !x.disabled && x.getBoundingClientRect().width > 0 && !x.closest("[hidden]"),
      );
      const fwd = visibleBtns.find((x) => x.textContent.trim() === "›");
      if (fwd) {
        fwd.click();
        return "fwd";
      }
      const back = visibleBtns.find((x) => x.textContent.trim() === "‹");
      if (back) {
        back.click();
        return "back";
      }
      const unchecked = [...document.querySelectorAll('.wf-freedom-left input[name="wf-f9-core"]')].find(
        (el) => !el.checked && el.closest("label")?.getBoundingClientRect().width > 0 && !el.closest("[hidden]"),
      );
      if (unchecked) {
        unchecked.closest("label").click();
        return "toggle";
      }
      const b = document.querySelector(".wf-core-toggle");
      if (b && b.getBoundingClientRect().width > 0 && !b.closest("[hidden]")) {
        b.click();
        return "toggle";
      }
      return null;
    });
    if (act) await page.waitForTimeout(act === "toggle" ? 260 : 170);
    return act;
  };

  /** 改值（受信任事件管线）：定位器定位字段 input → locator.fill（真实输入事件，
   *  与用户键入同管线——合成 dispatchEvent 在 Arco InputNumber 内部提交时序下曾致
   *  状态竞态，联调实证）→ Enter；不可见 → navStep 导航后重试 */
  const setField = async (viewport, step, labels, value) => {
    const lastLabel = labels[0];
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const input = page.locator(`.wf-field:has-text(${JSON.stringify(lastLabel)}) input`).first();
      try {
        await input.waitFor({ state: "visible", timeout: 1200 });
        await input.fill(String(value));
        await page.keyboard.press("Enter");
        await page.waitForTimeout(80);
        return true;
      } catch {
        const acted = await navStep();
        if (!acted) break;
      }
    }
    const dump = await page.evaluate(() =>
      [...document.querySelectorAll(".wf-field")]
        .map((f) => (f.querySelector(".wf-field-label .arco-typography")?.textContent || "?").trim().slice(0, 24))
        .join(" | ") +
      " ;; switches=" + [...document.querySelectorAll(".wf-field [role=switch]")].map((x) => x.getAttribute("aria-checked")).join(",") +
      " ;; core=" + (document.querySelector('.wf-freedom-left input[name="wf-f9-core"]:checked')?.value ?? document.querySelector(".wf-core-toggle")?.getAttribute("aria-expanded") ?? "both") +
      " ;; hero=" + (document.querySelector(".wf-big-number")?.textContent ?? "none") +
      " ;; clicks=" + JSON.stringify((window.__click2 || []).slice(-10)) +
      " ;; swlog=" + JSON.stringify((window.__swlog || []).filter((x, i, a) => i === 0 || x.split(" ").slice(1).join(" ") !== a[i - 1].split(" ").slice(1).join(" ")).slice(-14)),
    );
    fail(viewport, step, `FILL_FAILED ${lastLabel}（定位器不可见/不可填充）；在册字段：${dump}`);
    return false;
  };

  /** 育儿开关（计划要孩子 → 开；受信任点击 + 效果验证——孩子字段入场；未生效重试
   *  最多 3 轮） */
  const enableChildren = async (viewport, step) => {
    for (let round = 0; round < 3; round += 1) {
      const sw = page.locator('.wf-field:has-text("计划要孩子") [role=switch]').first();
      try {
        await sw.waitFor({ state: "visible", timeout: 1200 });
        const checked = await sw.getAttribute("aria-checked");
        if (checked !== "true") await sw.click();
      } catch {
        const acted = await navStep();
        if (!acted) {
          fail(viewport, step, "SWITCH_NOT_FOUND 计划要孩子（导航后仍不可见）");
          return false;
        }
        continue;
      }
      // 效果验证：孩子字段（孩子数量）入场即视为开启成功
      const cost = page.locator('.wf-field:has-text("孩子数量") input').first();
      try {
        await cost.waitFor({ state: "visible", timeout: 2000 });
        return true;
      } catch {
        console.error(`  WARN ${viewport} / ${step}：开关点击未生效（第 ${round + 1} 轮），重试`);
      }
    }
    fail(viewport, step, "SWITCH_NOT_EFFECTIVE 计划要孩子（3 轮点击+验证未生效）");
    return false;
  };

  /** 1.5s 窗：hero + 说明句与推导一致（≥5 次轮询；窗内出现一致即通过；
   *  推导输入 = 缓存合并视图——暂离 DOM 的字段取 store 侧缓存值） */
  const pollReadings = async (viewport, step, tagText) => {
    let last = null;
    for (let i = 0; i < 10; i += 1) {
      await page.waitForTimeout(150);
      const f = await snapCached();
      checks += 1;
      const d = cachedDerive();
      last = { f, d };
      const heroV = parseMoneyText(f.heroText);
      const sumV = parseSummaryWan(f.summaryText);
      const tol = Math.max(2, Math.abs(d.critical) * 0.0001);
      const heroOk = Number.isFinite(d.critical) && Math.abs(heroV - d.critical) <= tol;
      // 说明句为「X.X 万」1 位小数口径——显示粒度 ±500 元（0.05 万），容差按粒度给足
      const sumOk = Number.isFinite(d.critical) && Math.abs(sumV - d.critical) <= Math.max(600, tol);
      if (heroOk && sumOk) return { ok: true, f, d };
    }
    const d = last.d;
    fail(
      viewport,
      step,
      `READINGS_MISMATCH(${tagText}) 1.5s 窗内未一致：hero="${last.f.heroText}"（推导 ${Math.round(d.critical)}）、summary="${last.f.summaryText}"（推导 ${Math.round(d.critical)}）、表单(合并视图) expense=${fieldCache.expense} nominal=${fieldCache.nominal} inflation=${fieldCache.inflation} children=${fieldCache.childCount}×${fieldCache.childCost} health=${fieldCache.health} major=${fieldCache.major}`,
    );
    return { ok: false, f: last.f, d: last.d };
  };

  /** 明细合计 + 精确口径行断言（堆叠档经入口行切槽页；行标签按 zh-CN 基准） */
  const assertBreakdown = async (viewport, step, d) => {
    await clickSegOption("构成明细");
    await page.waitForTimeout(360);
    const rows = await readAllBreakdownRows();
    const find = (prefixes) => {
      for (const [k, v] of Object.entries(rows)) {
        if (prefixes.some((p) => k.startsWith(p))) return v;
      }
      return null;
    };
    checks += 1;
    const totalText = find(["合计（参考线）", "Total"]);
    const totalV = parseMoneyText(totalText);
    const tol = Math.max(2, Math.abs(d.critical) * 0.0001);
    if (!(Number.isFinite(totalV) && Math.abs(totalV - d.critical) <= tol)) {
      fail(viewport, step, `BREAKDOWN_TOTAL_MISMATCH 明细合计="${totalText}"（推导 ${Math.round(d.critical)}）；全部行：${JSON.stringify(rows)}`);
    }
    checks += 1;
    const exactText = find(["按精确公式的参考线", "By exact"]);
    const exactV = parseMoneyText(exactText);
    if (!(Number.isFinite(exactV) && Math.abs(exactV - d.exact) <= tol)) {
      fail(viewport, step, `BREAKDOWN_EXACT_MISMATCH 精确口径="${exactText}"（费雪推导 ${Math.round(d.exact)}）`);
    }
    // 堆叠档切回基础参数（双栏无该选项，no-op）
    await clickSegOption("基础参数");
    await page.waitForTimeout(240);
  };

  /** 已有资产回归轮：三读数与改值前一致（推导值 = 改值前基线值） */
  const regressionAssets = async (viewport, step, before) => {
    const okSet = await setField(viewport, step, FIELD_LABELS.assets, 50000);
    if (!okSet) return;
    await page.waitForTimeout(1500);
    const f = await snap();
    checks += 1;
    const heroV = parseMoneyText(f.heroText);
    const sumV = parseSummaryWan(f.summaryText);
    const tol = 100;
    const heroOk = Math.abs(heroV - before.critical) <= tol;
    const sumOk = Math.abs(sumV - before.critical) <= Math.max(600, tol);
    if (!(heroOk && sumOk)) {
      fail(
        viewport,
        step,
        `ASSETS_REGRESSION_MISMATCH 资产改值后读数漂移：hero="${f.heroText}"（改值前 ${Math.round(before.critical)}）、summary="${f.summaryText}"——已有资产不应进基线推导`,
      );
    }
    // 归零复位（后续轮基于 0 资产口径；进度环退场）
    await setField(viewport, step, FIELD_LABELS.assets, 0);
    await page.waitForTimeout(900);
  };

  // ---- 视口轮次 ----
  const V1536 = "1536x758(双栏)";
  const V1093 = "1093x508(堆叠)";
  const V320 = "320x568(紧凑堆叠)";
  const phase = (name) => console.log(`[check-functional] phase: ${name}`);

  try {
    // —— 双栏档全轮（1536×758） ——
    phase("1536×758 双栏全轮");
    await gotoFreedom();
    // 基线两相游览（主会话裁决 2026-12-03 #3 适配：经 readLeftSlot/setLeftSlot 读取
    // 实际态；高视口 both 同屏直接采样，其余双栏档补采另一相后回到 core 态供通胀改值步直达）。
    mergeCache(await snap());
    const initSlot = await readLeftSlot();
    if (initSlot === "core") {
      if (fieldCache.health == null || fieldCache.major == null) {
        await setLeftSlot("reserve");
        mergeCache(await snap());
        await setLeftSlot("core");
      }
    } else if (initSlot === "reserve") {
      await setLeftSlot("core");
      mergeCache(await snap());
    }
    assertFormReadable(V1536, "baseline", {
      expense: fieldCache.expense, nominal: fieldCache.nominal, inflation: fieldCache.inflation,
      childCount: fieldCache.childCount, childCost: fieldCache.childCost,
      health: fieldCache.health, major: fieldCache.major, assets: fieldCache.assets,
    });
    {
      checks += 1;
      const f0 = await snapCached();
      const d0 = cachedDerive();
      const heroV0 = parseMoneyText(f0.heroText);
      if (!(Number.isFinite(heroV0) && Math.abs(heroV0 - d0.critical) <= Math.max(2, Math.abs(d0.critical) * 0.0001))) {
        fail(V1536, "baseline", `基线读数不一致 hero="${f0.heroText}"（推导 ${Math.round(d0.critical)}）`);
      }
      const r = await pollReadings(V1536, "baseline", "基线");
      await assertBreakdown(V1536, "baseline", r.d);
    }

    // 改值序列（§6.2）：每步 1.5s 窗断言（expense/nominal 首屏恒可见；inflation 折叠槽已展开）
    const steps = [
      { name: "月开销2990→5000", labels: FIELD_LABELS.expense, value: 5000 },
      { name: "名义回报率4.5→6", labels: FIELD_LABELS.nominal, value: 6 },
      { name: "通胀率2→3", labels: FIELD_LABELS.inflation, value: 3 },
    ];
    for (const s of steps) {
      if (!(await setField(V1536, s.name, s.labels, s.value))) continue;
      const r2 = await pollReadings(V1536, s.name, s.name);
      await assertBreakdown(V1536, s.name, r2.d);
    }
    // 计划要孩子开启 + 单孩成本改值：切至预留组槽态（若非同屏态）
    await setLeftSlot("reserve");
    // 开关与单孩成本紧邻执行（联调实证：开启后与槽断言交错时序下 store 的 childCount
    // 会回到 0——Arco 受控回写时序窗口；紧邻执行消除该窗口，断言在两改值后统一走窗）。
    // 已开启（childCount ≥1）则直接改成本，跳过开关。
    let childrenChanged = true;
    if (num((await snap()).childCount) < 1) {
      childrenChanged = await enableChildren(V1536, "计划要孩子开启");
      if (childrenChanged) {
        // 开关落地即趁字段组在位原子改单孩成本
        const costFilled = await setField(V1536, "单孩成本改值", FIELD_LABELS.childCost, 700000);
        if (!costFilled) {
          // 字段组瞬态让位：切回预留组重试一轮
          await setLeftSlot("reserve");
          await setField(V1536, "单孩成本改值(重试)", FIELD_LABELS.childCost, 700000);
        }
        mergeCache(await snap());
        const r3 = await pollReadings(V1536, "计划要孩子开启+单孩成本改值", "育儿开启+成本");
        await assertBreakdown(V1536, "计划要孩子开启+单孩成本改值", r3.d);
      } else {
        fail(V1536, "计划要孩子开启", "开关未生效（childCount 仍 <1）");
        childrenChanged = false;
      }
    }
    if (!childrenChanged) {
      // 开关未生效路径：仍按既有口径断言当前读数一致（不虚报）
      mergeCache(await snap());
      const r3 = await pollReadings(V1536, "计划要孩子开启(未生效)", "育儿未生效");
      await assertBreakdown(V1536, "计划要孩子开启(未生效)", r3.d);
    }
    // 健康 / 重大投入（同在预留组，已可见）
    for (const s of [
      { name: "健康预留→300000", labels: FIELD_LABELS.health, value: 300000 },
      { name: "重大投入→100000", labels: FIELD_LABELS.major, value: 100000 },
    ]) {
      if (!(await setField(V1536, s.name, s.labels, s.value))) continue;
      const r5 = await pollReadings(V1536, s.name, s.name);
      await assertBreakdown(V1536, s.name, r5.d);
    }
    // 已有资产回归轮（读数不变口径；改值前基线 = 缓存推导值）
    {
      await regressionAssets(V1536, "已有资产回归轮", cachedDerive());
    }

  // —— 形态切换跨 1200 边界：1536 → 1093（堆叠档复测一轮改值一致性，覆盖 §1 重绑链路） ——
  phase("1536→1093 跨界（堆叠档复测）");
  await page.setViewportSize({ width: 1093, height: 508 });
  await page.waitForTimeout(700);
  {
    mergeCache(await snap());
    const r0 = await pollReadings(V1093, "resize-1093 形态切换后基线", "切换后基线");
    await assertBreakdown(V1093, "resize-1093 基线", r0.d);
    for (const s of [
      { name: "月开销→5500", labels: FIELD_LABELS.expense, value: 5500 },
      { name: "名义回报率→5.5", labels: FIELD_LABELS.nominal, value: 5.5 },
    ]) {
      if (!(await setField(V1093, s.name, s.labels, s.value))) continue;
      const r2 = await pollReadings(V1093, s.name, s.name);
      await assertBreakdown(V1093, s.name, r2.d);
    }
  }

  // —— 跨回边界：1093 → 1536（反方向切换复测一步；通胀槽保持上轮展开态可达） ——
  phase("1093→1536 回切复测");
  await page.setViewportSize({ width: 1536, height: 758 });
  await page.waitForTimeout(700);
  {
    mergeCache(await snap());
    await pollReadings(V1536, "resize-back-1536 基线", "回切基线");
    if (await setField(V1536, "通胀率→2.5", FIELD_LABELS.inflation, 2.5)) {
      await pollReadings(V1536, "通胀率→2.5", "回切后改值");
    }
  }

  // —— 紧凑堆叠档（320×568）复测一轮 ——
  phase("320×568 紧凑堆叠复测");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(700);
  {
    mergeCache(await snap());
    const r0 = await pollReadings(V320, "resize-320 基线", "320 基线");
    await assertBreakdown(V320, "resize-320 基线", r0.d);
    for (const s of [
      { name: "月开销→4500", labels: FIELD_LABELS.expense, value: 4500 },
      { name: "健康预留→250000", labels: FIELD_LABELS.health, value: 250000 },
    ]) {
      if (!(await setField(V320, s.name, s.labels, s.value))) continue;
      const r2 = await pollReadings(V320, s.name, s.name);
      await assertBreakdown(V320, s.name, r2.d);
    }
  }

  // —— 接管复核 H-06（2026-12-05）：人生轨迹页必须跟随核心参数 ——
  // 修复前该页直接读「打工积累」面板的原始切片，绕过默认锁定的单源同步：在自由刻度改
  // 月开销 / 回报 / 通胀，它仍按 2990 / 4.5 / 2.0 与旧目标值算，FI 首达年恒为 14。
  // 对照：页面 FI 首达年 == 对照引擎吃「表单实读值 + 产品默认值」的结果；取两个点
  // （当前态、月开销再改 5000），两点都必须相等。
  phase("人生轨迹联动复测（H-06）");
  await page.setViewportSize({ width: 1536, height: 758 });
  await page.waitForTimeout(700);
  {
    mergeCache(await snap());
    if (!lifeEngine || !productDefaults) {
      fail(V1536, "H-06 人生轨迹联动", "对照引擎未就绪，无法判定（见上方「H-06 对照引擎未就绪」）");
    } else {
      const D = productDefaults;
      /** 对照引擎：吃表单实读值（base 七字段 + 积累面板的月开销 / 两均值）与产品默认值；
       *  目标值 = 自由刻度参考线实时值（目标值锁定时的人生轨迹目标，与页面同口径） */
      const lifeExpect = async (f) => {
        const base = {
          monthlyExpense: f.expense,
          childCount: f.childCount ?? 0,
          costPerChild: f.childCost ?? 0,
          healthReserve: f.health ?? 0,
          majorInvestment: f.major ?? 0,
          nominalReturnPct: f.nominal,
          inflationPct: f.inflation,
        };
        const ref = await lifeEngine.calcBaseline(base);
        const res = await lifeEngine.calcLifecycle({
          base,
          accum: {
            ...D.ACCUMULATION_DEFAULTS,
            monthlyExpense: f.expense,
            nominalReturnMeanPct: f.nominal,
            inflationMeanPct: f.inflation,
            targetValue: ref.ok ? ref.data.criticalValue : D.ACCUMULATION_DEFAULTS.targetValue,
          },
          pension: { ...D.PENSION_DEFAULTS },
          loan: { ...D.LOAN_DEFAULTS },
          rental: { ...D.RENTAL_DEFAULTS },
          lifeEvents: [],
        });
        return res.ok ? res.data.summary : null;
      };
      const readLifeFi = async () => {
        await page.locator(".atlas-switch-tab", { hasText: "人生轨迹" }).first().click();
        await page.waitForTimeout(1800); // 防抖 300ms + calcBaseline + calcLifecycle
        return page.evaluate(() => {
          const m = (document.body.innerText || "").replace(/\s+/g, " ").match(/FI 首达年（均值路径）\s*(\S+)/);
          return m ? m[1] : null;
        });
      };
      const seen = [];
      const shown = [];
      for (const expense of [null, 5000]) {
        if (expense !== null) {
          await page.locator(".atlas-switch-tab", { hasText: "自由刻度" }).first().click();
          await page.waitForTimeout(500);
          if (!(await setField(V1536, "H-06 月开销→5000", FIELD_LABELS.expense, expense))) break;
          mergeCache(await snap());
        }
        const f = {
          expense: fieldCache.expense,
          nominal: fieldCache.nominal,
          inflation: fieldCache.inflation,
          childCount: fieldCache.childCount,
          childCost: fieldCache.childCost,
          health: fieldCache.health,
          major: fieldCache.major,
        };
        const exp = await lifeExpect(f);
        const got = await readLifeFi();
        const want = exp ? (exp.fiFirstYear < 0 ? "未达成" : exp.fiFirstYear === 0 ? "期初已达标" : String(exp.fiFirstYear)) : null;
        seen.push(want ?? "?");
        shown.push(got ?? "未读到");
        checks += 1;
        if (got === null || want === null || got !== want) {
          fail(V1536, "H-06 人生轨迹联动", `月开销 ${f.expense} / 回报 ${f.nominal} / 通胀 ${f.inflation}：页面 FI 首达年 "${got}"，对照引擎 ${want}（修复前恒为 14）`);
        }
      }
      console.log(`  [H-06] 人生轨迹联动：对照引擎两点 FI 首达年 ${seen.join(" → ")}；页面读到 ${shown.join(" → ")}${seen.join("|") === shown.join("|") ? "（一致）" : "（不一致，已判挂）"}`);
    }
  }

  // —— 接管复核 H-06（2026-12-05）：情景对比表——基准列跟随核心参数、已存情景列冻结 ——
  // 修复前对比列直接读「蒙特卡洛 / 打工积累」面板的原始切片，绕过默认锁定的单源同步：
  // 在自由刻度改月开销后，基准列「年支出（基期）」仍是 35,880、「月储蓄」仍是 5,010.00。
  // 对照 = 独立算式（不走页面的 effectiveInputs）：年支出 = 月开销 × 12；月储蓄 =
  // 打工积累月收入默认值（defaults.ts）− 月开销。流程：月开销 5000 时存一个情景并读表
  // → 月开销改 3500 再读表。基准列两点都必须跟着变；已存情景列两点都必须不动（存档
  // 保存的是存下那一刻的输入，冻结是它的本义）。读数窗同 1.5s 轮询语义。
  phase("情景对比联动复测（H-06）");
  {
    const LEAF = ".atlas-risk .wf-risk-leaf:not([hidden])";
    const openRisk = async () => {
      await page.locator(".atlas-switch-tab", { hasText: "风险实验室" }).first().click();
      await page.waitForTimeout(500);
      return page.evaluate(() => {
        const norm = (s) => String(s).replace(/\s+/g, "");
        for (const input of document.querySelectorAll(".atlas-risk .wf-segbar input")) {
          const label = input.closest("label") || input;
          if (norm(label.textContent || "") === "多情景对比") {
            if (!input.checked) input.click();
            return true;
          }
        }
        return false;
      });
    };
    const readTable = async () =>
      page.evaluate((sel) => {
        const table = document.querySelector(`${sel} .wf-scenario-table`);
        if (!table) return null;
        const norm = (s) => String(s).replace(/\s+/g, "");
        const headers = [...table.querySelectorAll("thead th")].map((th) => norm(th.textContent || ""));
        const rows = {};
        for (const tr of table.querySelectorAll("tbody tr")) {
          const cells = [...tr.querySelectorAll("td")].map((td) => norm(td.textContent || ""));
          if (cells.length >= 2) rows[cells[0]] = cells.slice(1);
        }
        return { headers, rows };
      }, LEAF);
    /** 行数组不含指标列（表头数组含）——列下标要减 1 */
    const cell = (tab, rowLabel, colName) => {
      const idx = tab ? tab.headers.indexOf(colName) : -1;
      return tab && idx >= 1 && tab.rows[rowLabel] ? tab.rows[rowLabel][idx - 1] : undefined;
    };
    const toNum = (text) => {
      const m = text === undefined ? null : String(text).match(/[-+]?\d[\d,]*(?:\.\d+)?/);
      return m ? parseFloat(m[0].replace(/,/g, "")) : NaN;
    };
    const nearCell = (got, want) => Number.isFinite(got) && Math.abs(got - want) < 0.005;
    const income = productDefaults ? productDefaults.ACCUMULATION_DEFAULTS.monthlyIncome : NaN;
    const wantOf = (expense) => ({ spend: expense * 12, saving: income - expense });
    let frozen = null; // 第 1 点的期望值：已存情景列此后必须冻结在这一组
    const log = [];
    for (const [i, expense] of [5000, 3500].entries()) {
      await page.locator(".atlas-switch-tab", { hasText: "自由刻度" }).first().click();
      await page.waitForTimeout(400);
      if (!(await setField(V1536, `H-06 情景 月开销→${expense}`, FIELD_LABELS.expense, expense))) break;
      mergeCache(await snap());
      if (!(await openRisk())) {
        fail(V1536, "H-06 情景对比联动", "风险实验室页未找到「多情景对比」叶切换项");
        break;
      }
      if (i === 0) {
        const nameInput = page.locator(`${LEAF} input[aria-label="情景名称"]`);
        try {
          await nameInput.fill("门禁情景");
          await nameInput.press("Enter");
        } catch (e) {
          fail(V1536, "H-06 情景对比联动", `情景名称输入框不可用：${e instanceof Error ? e.message : String(e)}`);
          break;
        }
      }
      const want = wantOf(fieldCache.expense);
      let tab = null;
      for (let k = 0; k < 10; k += 1) {
        await page.waitForTimeout(150);
        tab = await readTable();
        if (
          tab &&
          nearCell(toNum(cell(tab, "年支出（基期）", "当前参数")), want.spend) &&
          nearCell(toNum(cell(tab, "月储蓄（打工口径）", "当前参数")), want.saving)
        ) {
          break;
        }
      }
      const read = {
        baseSpend: toNum(cell(tab, "年支出（基期）", "当前参数")),
        baseSaving: toNum(cell(tab, "月储蓄（打工口径）", "当前参数")),
        savedSpend: toNum(cell(tab, "年支出（基期）", "门禁情景")),
        savedSaving: toNum(cell(tab, "月储蓄（打工口径）", "门禁情景")),
      };
      if (i === 0) frozen = { ...want };
      const shown = `${read.baseSpend} / ${read.baseSaving.toFixed(2)} ＋ 已存 ${read.savedSpend} / ${read.savedSaving.toFixed(2)}`;
      log.push(`月开销 ${fieldCache.expense}：${shown}`);
      checks += 2;
      if (!(nearCell(read.baseSpend, want.spend) && nearCell(read.baseSaving, want.saving))) {
        fail(
          V1536,
          "H-06 情景对比联动",
          `月开销 ${fieldCache.expense}：基准列 年支出 / 月储蓄 读到 "${shown}"，对照 ${want.spend} / ${want.saving.toFixed(2)}（修复前恒为 35,880 / 5,010.00）`,
        );
      }
      if (!(nearCell(read.savedSpend, frozen.spend) && nearCell(read.savedSaving, frozen.saving))) {
        fail(
          V1536,
          "H-06 情景对比联动",
          `月开销 ${fieldCache.expense}：已存情景列应冻结在第 1 点的 ${frozen.spend} / ${frozen.saving.toFixed(2)}，读到 "${shown}"`,
        );
      }
    }
    console.log(`  [H-06] 情景对比联动：${log.join("；")}（基准列跟随、已存情景列冻结；${failures.some((f) => f.step === "H-06 情景对比联动") ? "不一致，已判挂" : "一致"}）`);
  }

  // —— P19 ⓪ / ⓪-2 H-07：情景对比表不得静默裁切——两宿主 9 态逐页翻到底，9 行都要完整落在槽内 ——
  // 修复前 ≥768 档固定 9 行一页：1366×635 末行被切、1093×508 只看得到 4 行；量测分页落地后仍有
  // 下限缺口：320×568 英文、专业模式页签 320×568 中英、480×640 中档、375×553 极矮档在「1 行/页」
  // 下仍溢出。现 9 态各断言两条：翻到底可达 9 行、每页槽零溢出（scrollHeight <= clientHeight）、
  // 表/行/分页器均在槽内且「下一页」钮中心点真实可命中；每页等 750ms 覆盖哨兵 600ms 轮询一拍。
  phase("情景对比裁切复测（H-07）");
  {
    const STEP = "H-07 情景对比裁切";
    const state = async () =>
      page.evaluate(() => {
        const head = [...document.querySelectorAll(".wf-scenario-head")].find((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0);
        if (!head) return null;
        const slot = head.closest(".wf-slot");
        const table = slot.querySelector(".wf-scenario-table");
        const pager = slot.querySelector(".wf-slot-pager");
        const s = slot.getBoundingClientRect();
        const t = table ? table.getBoundingClientRect() : null;
        const p = pager ? pager.getBoundingClientRect() : null;
        const trs = table ? [...table.querySelectorAll("tbody tr")] : [];
        const rowOutside = trs.some((tr) => {
          const r = tr.getBoundingClientRect();
          return r.bottom > s.bottom + 1 || r.top < s.top - 1;
        });
        const btns = [...slot.querySelectorAll(".wf-slot-pager button")];
        const nextBtn = btns.length > 0 ? btns[btns.length - 1] : null;
        const nextDisabled = !nextBtn || nextBtn.disabled;
        let nextUnhittable = false;
        if (!nextDisabled && nextBtn) {
          const nr = nextBtn.getBoundingClientRect();
          const cx = nr.left + nr.width / 2;
          const cy = nr.top + nr.height / 2;
          const hit = document.elementFromPoint(cx, cy);
          nextUnhittable = !hit || !nextBtn.contains(hit);
        }
        return {
          labels: trs.map((tr) => (tr.querySelector("td")?.textContent || "").replace(/\s+/g, "")),
          over:
            slot.scrollHeight > slot.clientHeight ||
            !t ||
            t.bottom > s.bottom + 1 ||
            t.top < s.top - 1 ||
            !p ||
            p.bottom > s.bottom + 1 ||
            rowOutside,
          nextUnhittable,
          nextDisabled,
          prevDisabled: btns.length === 0 || btns[0].disabled,
          leak: document.documentElement.hasAttribute("data-wf-leak"),
        };
      });
    const clicker = (idx) => () =>
      page.evaluate((i) => {
        const head = [...document.querySelectorAll(".wf-scenario-head")].find((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0);
        const btns = [...head.closest(".wf-slot").querySelectorAll(".wf-slot-pager button")];
        btns[i].click();
      }, idx);
    /** 翻回第 1 页：换视口后页码被保留（上一档走查停在末页），不走这步前几行根本读不到 */
    const toFirst = async () => {
      for (let i = 0; i < 12; i += 1) {
        const s = await state();
        if (!s || s.prevDisabled) return;
        await clicker(0)();
        await page.waitForTimeout(220);
      }
    };
    const walk = async () => {
      const labels = new Set();
      const perPage = [];
      let over = false;
      let unhittable = false;
      let leak = false;
      for (let i = 0; i < 12; i += 1) {
        await page.waitForTimeout(750); // 覆盖哨兵 600ms 轮询至少一拍，逐页采读
        const s = await state();
        if (!s) return null;
        perPage.push(s.labels.length);
        s.labels.forEach((l) => labels.add(l));
        over = over || s.over;
        unhittable = unhittable || s.nextUnhittable;
        leak = leak || s.leak;
        if (s.nextDisabled) {
          await page.waitForTimeout(800); // 末页再等一拍复读哨兵
          const tail = await state();
          leak = leak || Boolean(tail?.leak);
          break;
        }
        await clicker(1)();
      }
      return { rows: labels.size, over, unhittable, leak, perPage };
    };
    let curLang = "zh-CN";
    let curHost = "risk";
    for (const [w, h, l, host] of [
      [1366, 635, "zh-CN", "risk"],
      [1093, 508, "zh-CN", "risk"],
      [320, 568, "zh-CN", "risk"],
      [320, 568, "en", "risk"],
      [1536, 758, "en", "risk"],
      [320, 568, "zh-CN", "pro"],
      [320, 568, "en", "pro"],
      [480, 640, "en", "pro"],
      [375, 553, "en", "pro"],
    ]) {
      const tag = `${w}×${h} ${l} ${host}`;
      await page.setViewportSize({ width: w, height: h });
      if (l !== curLang || host !== curHost) {
        if (l !== curLang) {
          // 语言切换走持久化偏好 + 重载（情景库在 localStorage，重载不丢）
          await page.evaluate((v) => localStorage.setItem("wf-lang", v), l);
          curLang = l;
        }
        const url = host === "pro" ? `${base}?task=pro&panel=scenario` : `${base}?task=risk`;
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForSelector(".atlas-page:not([hidden])", { timeout: 20000 });
        await page.waitForTimeout(1200);
        curHost = host;
      }
      if (host === "risk") {
        // 进情景叶（标签点击：Arco 按钮式单选的 input 本身不可见）
        await page.locator(".atlas-switch-tab").nth(2).click();
        await page.waitForTimeout(500);
        const opt = page.locator(".atlas-risk .wf-segbar input").nth(1);
        if (!(await opt.isChecked())) await page.locator(".atlas-risk .wf-segbar label").nth(1).click();
        await page.locator(".atlas-risk .wf-scenario-table").first().waitFor({ state: "visible", timeout: 10000 });
      } else {
        await page.locator(".arco-tabs-content-item-active .wf-scenario-table").first().waitFor({ state: "visible", timeout: 10000 });
      }
      await page.waitForTimeout(900);
      await toFirst();
      const r = await walk();
      const got = r
        ? `可达 ${r.rows} 行（各页 ${r.perPage.join("+")}）${r.over ? "，有页面槽溢出" : "，各页槽不溢出"}${r.unhittable ? "，下一页钮不可命中" : ""}${r.leak ? "，哨兵报溢出" : "，哨兵安静"}`
        : "未读到对比表";
      console.log(`  [H-07] ${tag}：${got}`);
      checks += 2;
      if (!r || r.rows !== 9 || r.over || r.unhittable) {
        fail(tag, STEP, `${tag}：${got}（应可达 9 行、各页槽不溢出且下一页钮可命中；修复前矮/窄/中档被静默裁掉）`);
      }
      if (!r || r.leak) fail(tag, STEP, `${tag}：应用溢出哨兵报溢出（修复前哨兵在生产包里不存在，无从判断）`);
    }
  }

    clearTimeout(watchdog);
  } finally {
    // 退出即关（P16 §6.2 铁律）：异常/看门狗路径同样收口，零残留进程
    rmSync(ENGINE_TMP, { force: true });
    rmSync(DEFAULTS_TMP, { force: true });
    try {
      await browser.close();
    } catch {
      /* 已关闭 */
    }
    serve.kill();
  }
  if (serveErr.trim()) {
    console.error(`[check-functional] 静态服务 stderr：${serveErr.trim().slice(0, 400)}`);
  }
  console.log(
    `[check-functional] 汇总：断言 ${checks} 项、失败 ${failures.length} 项（视口 1536×758 双栏全轮 + 1093×508 堆叠跨界复测 + 1536 回切 + 320×568 紧凑复测 + 人生轨迹联动 H-06 + 情景对比联动 H-06 + 情景对比两宿主 9 态裁切与逐页哨兵 H-07；1.5s 窗语义 = 窗内达到一致即通过，轮询 10×150ms）。`,
  );
  console.log(
    `[check-functional] 摘要 JSON：${JSON.stringify({ checks, failures: failures.length })}`,
  );
  process.exitCode = failures.length > 0 ? 1 : 0;
}

main().catch((e) => {
  console.error(`[check-functional] runner 异常：${e instanceof Error ? e.stack ?? e.message : String(e)}`);
  process.exitCode = 1;
});
