#!/usr/bin/env node
/**
 * ============================================================================
 * 零滚动正式 runner（P12 §6.2 正式化；判定承载 = scripts/zero-scroll-check.mjs
 * runSweep（P12 §6.1 幻影盒判定 + 可选矩阵参数）。零新依赖——playwright-core 经
 * 仓库外驱动目录 createRequire 引入（红线 6：不装新依赖），chromium 用 ms-playwright
 * 缓存可执行；静态服务复用驱动目录 serve-dist.mjs。
 * ============================================================================
 *
 * 两档（P16 §6.1-6-6）：
 *   --quick（缺省）= 3 视口（1536×758 双栏 / 375×667 堆叠 / 320×568 紧凑堆叠——三形态
 *                    覆盖）× 3 语 × 2 主题 × 5 任务 = 90 组；
 *   --full         = 在册 11 真实有效视口全矩阵 330 组（约 25 分钟量级）。
 *
 * 存档情景态段（P18 补 H-07/M-16 门禁盲区，两档均跑）：主段跑完后再量 60 组
 * 「写入 1 条合法情景 → 重载 → 切到对比视图」状态——5 视口（320×568 / 360×640 /
 * 375×667 / 1093×508 / 1366×635）× 3 语 × 2 主题 × 2 宿主（risk 情景叶 + pro
 * scenario 深链），种子经 buildScenarioSeed()（打包 share/defaults/portfolio/
 * scenarios 四纯模块取产品真值 encode）预置进 localStorage["wf-scenarios"]，
 * 判定口径与主段完全同构（同一 assertNow ①–⑩、同一白名单/豁免、同一 60 步贪心）。
 * 汇总 JSON 单列 scenarioGroups / scenarioFailedGroups / 三豁免白名单计数，主段
 * 90/330 组口径数字不混入。
 *
 * SKIPPED 语义（§6.2）：驱动目录 / playwright-core / chromium 可执行任一缺失 →
 *   打印 SKIPPED（环境缺驱动：<缺失项>）并 exit 0——门禁链不因环境缺驱动而挂；
 *   双验收复测员按此语义如实登记，不得谎报 PASS。有 driver 而有违例 → exit 1。
 *
 * driver 组装：
 *   - env WF_SWEEP_DRV（缺省 F:/ZCodeData/tmp-sweepdrv）为仓库外驱动目录；
 *   - playwright-core 经 createRequire 自 <drv>/node_modules 引入；
 *   - chromium 可执行取 ms-playwright 缓存（chromium-1228 起逐目录探测，取存在
 *     chrome.exe 的最高修订目录，绕开 playwright-core 版本-修订绑定）；
 *   - 静态服务 spawn <drv>/serve-dist.mjs <cwd>/dist <port>（端口占用则顺延，探测
 *     本机空闲端口起服）；gotoTask 携 ?task= 深链，等待 atlas 页根可见 + 落定。
 *
 * 输出：汇总 JSON 摘要（组数 / 失败组 / 两白名单计数 / 耗时；白名单计数经 §6.1 / P13
 * §2.2 同构管道聚合：window.__zs.{phantomWhitelisted,hclipWhitelisted} → done 帧 out →
 * runSweep record → 汇总总计），失败组逐条列 state + issue。
 *
 * 用法：node scripts/check-zero-scroll.mjs [--quick|--full]（npm run check:zeroscroll）
 */
import { existsSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import net from "node:net";

const args = process.argv.slice(2);
const FULL = args.includes("--full");
const QUICK = args.includes("--quick") || !FULL; // 缺省 --quick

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
    // 目录布局随 playwright 版本演进：chrome-win64（新修订）/ chrome-win（旧修订）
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
  // 递归探测：error → 顺延下一端口（内层 Promise 采纳承载）；listening → 关服后定值。
  // 外层必须是可定值 Promise（executor 内 return 不调 resolve 即永悬——实测复现）
  const tryPort = (p) =>
    new Promise((resInner) => {
      const srv = net.createServer();
      srv.once("error", () => resInner(tryPort(p + 1)));
      srv.once("listening", () => srv.close(() => resInner(p)));
      srv.listen(p, "127.0.0.1");
    });
  return tryPort(start);
}

async function main() {
  // ---- SKIPPED 语义：环境缺驱动三查（§6.2）----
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
    // Windows 管道 stdout 为异步写——process.exit 会截断缓冲输出（实测复现：SKIPPED
    // 行静默丢失），改 exitCode + 自然退出（main 末尾统一收口）
    console.log(`SKIPPED（环境缺驱动：${missing.join("；")}）`);
    console.log(`[check-zero-scroll] 摘要 JSON：${JSON.stringify({ mode: FULL ? "full" : "quick", skipped: true, missing })}`);
    process.exitCode = 0;
    return;
  }

  // ---- 静态服务（dist）----
  const distDir = resolve(process.cwd(), "dist");
  if (!existsSync(distDir)) {
    console.error("[check-zero-scroll] 未找到 dist/——请先 npm run build");
    process.exitCode = 1;
    return;
  }
  const port = await probeFreePort(4199);
  const serve = spawn(process.execPath, [join(DRV_DIR, "serve-dist.mjs"), distDir, String(port)], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  let serveErr = "";
  serve.stderr.on("data", (d) => {
    serveErr += String(d);
  });
  const base = `http://127.0.0.1:${port}/wealth-freedom-planner/`;

  // ---- 浏览器与 driver ----
  const { chromium } = playwrightCore;
  // P16 三方验收 R1 协议对齐（check-functional.mjs:205/:209 同口径）：--no-proxy-server
  // 显式声明（127.0.0.1 本地测量不受环境代理影响）；serviceWorkers: block 杜绝 PWA
  // 首次激活 controllerchange 触发 location.reload 的 mid-round 重载源（0 条语言注入
  // 失效记录在案，本项为结构性加固非行为变更）
  const browser = await chromium.launch({ executablePath: chromiumExe, headless: true, args: ["--no-proxy-server"] });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  const page = await context.newPage();

  const driver = {
    async setViewport(w, h) {
      await page.setViewportSize({ width: w, height: h });
    },
    async gotoTask(task, panel) {
      // panel = pro 深链面板 key（routeState.ts:83 口径 ?task=pro&panel=<key>；存档情景
      // 态段 pro 宿主走 &panel=scenario；主段不传 → 与既有深链逐字节同 URL）
      const q = panel ? `&panel=${encodeURIComponent(panel)}` : "";
      await page.goto(`${base}?task=${task}${q}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      // 等应用页根可见（语言/主题经 localStorage 于新文档生效）；wasm 懒加载不阻断断言
      await page.waitForSelector(".atlas-page:not([hidden])", { timeout: 20000 });
      await page.waitForTimeout(300);
    },
    async setTheme(theme) {
      // 显式选择动作写入口径（defaults.ts THEME_STORAGE_KEY；下次 gotoTask 重载生效）
      await page.evaluate((t) => {
        try {
          window.localStorage.setItem("wf-theme", t);
        } catch {
          /* 存储不可用：主题仍在本组生效路径之外，如实按默认组走查 */
        }
      }, theme);
    },
    async setLang(lang) {
      await page.evaluate((l) => {
        try {
          window.localStorage.setItem("wf-lang", l);
        } catch {
          /* 同上 */
        }
      }, lang);
    },
    async evaluate(expr) {
      // runSweep 以 evaluate(`(${pageStepFn()})`) 取状态机函数值——playwright 对函数
      // 返回值序列化为 undefined，此处暂存表达式原文供 evaluateStep 复用（runSweep
      // 契约零变化）
      const out = await page.evaluate(expr);
      this._lastStepExpr = expr;
      return out;
    },
    async evaluateStep() {
      const expr = this._lastStepExpr;
      if (!expr) throw new Error("evaluateStep 前须先 evaluate 注入状态机");
      return page.evaluate(`(${expr})()`);
    },
  };

  // ---- 矩阵参数（P16 §6.1-6-6 两档）----
  const matrix = FULL
    ? undefined // 全矩阵（runSweep 缺省 = 在册常量全矩阵 11 视口 330 组）
    : { viewports: [{ width: 1536, height: 758 }, { width: 375, height: 667 }, { width: 320, height: 568 }] };

  const { runSweep, buildScenarioSeed } = await import("./zero-scroll-check.mjs");
  // 存档情景种子（P18）：打包 share/defaults/portfolio/scenarios 四纯模块取产品真值
  // encode——构建失败属门禁自身缺陷，不静默降级为「无情景量空态」，异常直接进
  // main.catch 收口（exit 1）
  const scenarioSeed = await buildScenarioSeed();
  const t0 = Date.now();
  let summary;
  try {
    summary = await runSweep(driver, matrix, scenarioSeed);
  } finally {
    await browser.close();
    serve.kill();
  }
  const elapsed = Math.round((Date.now() - t0) / 1000);

  const failedGroups = summary.results.filter((r) => !r.ok);
  console.log(
    `[check-zero-scroll] ${QUICK && !FULL ? "--quick" : "--full"} 汇总：在册组数 ${summary.groups}、` +
      `失败组 ${failedGroups.length}、幻影盒白名单计数 ${summary.phantomWhitelisted}、横向裁切白名单计数 ${summary.hclipWhitelisted}、` +
      `视觉隐藏载体豁免计数 ${summary.srOnlyCarrierExempt}、气泡几何相交观测计数 ${summary.bubbleIntersections}、耗时 ${elapsed}s。`,
  );
  for (const r of failedGroups) {
    for (const f of r.failed) {
      console.error(`  FAIL ${r.viewport.width}x${r.viewport.height} / ${r.lang} / ${r.theme} / ${r.task} / ${f.state}：${f.issue}`);
    }
    if (r.langInjectFailed) {
      console.error(`  FAIL ${r.viewport.width}x${r.viewport.height} / ${r.lang} / ${r.theme} / ${r.task}：语言注入失效（重载一次未生效）`);
    }
  }
  // 存档情景态段（P18）单列汇报——主段 90/330 组口径数字不混入
  const scen = summary.scenario;
  const scenFailedGroups = scen.results.filter((r) => !r.ok);
  console.log(
    `[check-zero-scroll] 存档情景态汇总：${scen.groups} 组（5 视口 × 3 语 × 2 主题 × 2 宿主：` +
      `risk 情景叶 + pro&panel=scenario 深链，种子 1 条经产品 encodeShareState 预置）、` +
      `失败组 ${scenFailedGroups.length}、幻影盒白名单计数 ${scen.phantomWhitelisted}、横向裁切白名单计数 ${scen.hclipWhitelisted}、` +
      `视觉隐藏载体豁免计数 ${scen.srOnlyCarrierExempt}。`,
  );
  for (const r of scenFailedGroups) {
    const at = `存档情景 ${r.viewport.width}x${r.viewport.height} / ${r.lang} / ${r.theme} / ?task=${r.task}${r.panel ? `&panel=${r.panel}` : ""}`;
    for (const f of r.failed) {
      console.error(`  FAIL ${at} / ${f.state}：${f.issue}`);
    }
    if (r.langInjectFailed) {
      console.error(`  FAIL ${at}：语言注入失效（重载一次未生效）`);
    }
  }
  console.log(
    `[check-zero-scroll] 摘要 JSON：${JSON.stringify({
      mode: FULL ? "full" : "quick",
      groups: summary.groups,
      failedGroups: failedGroups.length,
      phantomWhitelisted: summary.phantomWhitelisted,
      hclipWhitelisted: summary.hclipWhitelisted,
      srOnlyCarrierExempt: summary.srOnlyCarrierExempt,
      bubbleIntersections: summary.bubbleIntersections,
      scenarioGroups: scen.groups,
      scenarioFailedGroups: scenFailedGroups.length,
      scenarioPhantomWhitelisted: scen.phantomWhitelisted,
      scenarioHclipWhitelisted: scen.hclipWhitelisted,
      scenarioSrOnlyCarrierExempt: scen.srOnlyCarrierExempt,
      scenarioBubbleIntersections: scen.bubbleIntersections,
      elapsedSec: elapsed,
    })}`,
  );
  if (serveErr.trim()) {
    console.error(`[check-zero-scroll] 静态服务 stderr：${serveErr.trim().slice(0, 400)}`);
  }
  process.exitCode = failedGroups.length > 0 || scenFailedGroups.length > 0 ? 1 : 0;
}

main().catch((e) => {
  console.error(`[check-zero-scroll] runner 异常：${e instanceof Error ? e.stack ?? e.message : String(e)}`);
  process.exitCode = 1;
});
