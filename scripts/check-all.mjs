#!/usr/bin/env node
/**
 * ============================================================================
 * 全量门禁串行总入口：npm run check:all（--quick 矩阵）/ npm run check:all:full（--full 矩阵）
 * ============================================================================
 *
 * 设计要点：
 * 1. 串行执行——check-lifecycle 的 50ms 性能门禁不得与浏览器矩阵 / 构建并发
 *    （docs/p16-report.md §3 负载敏感性登记）。
 * 2. 严格模式——三个行为门禁（check-functional / check-p17-motion /
 *    check-zero-scroll）在环境缺驱动时各自打印 SKIPPED 并以 0 退出（单跑语义不变）；
 *    本入口默认把 SKIPPED 判为失败，只有显式 --allow-skip 才放行，杜绝「驱动缺失 =
 *    全绿」的静默降级。
 * 3. 零新依赖——各步直接以 node 调脚本入口 / bin 脚本，不经 shell；cargo 走可执行文件。
 * 4. 不改各门禁自身行为；本入口只负责编排与收口。
 *
 * 用法：node scripts/check-all.mjs [--full] [--allow-skip] [--skip-build]
 *   --full       零滚动矩阵跑 330 组（发布前必跑）；缺省 --quick
 *   --allow-skip 允许行为门禁 SKIPPED（仅限无浏览器驱动的机器做静态自查）
 *   --skip-build 跳过构建（dist 已是当前工作树产物时省时）
 * 退出码：0 = 全部通过；1 = 有失败或（未放行的）SKIPPED；2 = 用法/环境错误。
 */
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const args = new Set(process.argv.slice(2));
const FULL = args.has("--full");
const ALLOW_SKIP = args.has("--allow-skip");
const SKIP_BUILD = args.has("--skip-build");
const ROOT = resolve(process.cwd());
const DRV_DIR = process.env.WF_SWEEP_DRV || "F:/ZCodeData/tmp-sweepdrv";

const node = process.execPath;
const bin = (pkg, file) => join(ROOT, "node_modules", pkg, file);
const BUILD = true; // 第 4 元：构建步标记（--skip-build 时整组跳过）
const STEPS = [
  ["tsc --noEmit", node, [bin("typescript", "bin/tsc"), "--noEmit"], BUILD],
  ["optimize-wasm", node, ["scripts/optimize-wasm.mjs"], BUILD],
  ["vite build", node, [bin("vite", "bin/vite.js"), "build"], BUILD],
  ["check:size", node, ["scripts/check-size.mjs"]],
  ["cargo test", "cargo", ["test", "--manifest-path", "src/wasm/Cargo.toml"]],
  ["check:naming", node, ["scripts/check-naming.mjs"]],
  ["check:currency", node, ["scripts/check-currency.mjs"]],
  ["check:share", node, ["scripts/check-share.mjs"]],
  ["check:data", node, ["scripts/check-data.mjs"]],
  ["check:a11y", node, ["scripts/check-a11y-contrast.mjs"]],
  ["check:lifecycle", node, ["scripts/check-lifecycle.mjs"]],
  ["check:paramsync", node, ["scripts/check-param-sync.mjs"]],
  ["check:i18n", node, ["scripts/check-i18n-budget.mjs"]],
  ["check:functional", node, ["scripts/check-functional.mjs"]],
  ["check:motion", node, ["scripts/check-p17-motion.mjs"]],
  ["check:zeroscroll", node, ["scripts/check-zero-scroll.mjs", FULL ? "--full" : "--quick"]],
].filter(([, , , isBuild]) => !(SKIP_BUILD && isBuild));

function runStep(name, cmd, argv) {
  return new Promise((resolveStep) => {
    const t0 = Date.now();
    let failedToSpawn = "";
    let child;
    try {
      child = spawn(cmd, argv, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: process.env });
    } catch (e) {
      failedToSpawn = String(e && e.message ? e.message : e);
      child = null;
    }
    if (!child) {
      resolveStep({ name, code: 127, skipped: false, out: "无法启动 " + cmd + "：" + failedToSpawn, ms: 0 });
      return;
    }
    let out = "";
    const grab = (chunk) => {
      out += chunk.toString();
    };
    child.stdout.on("data", grab);
    child.stderr.on("data", grab);
    child.on("error", (e) => {
      failedToSpawn = String(e && e.message ? e.message : e);
    });
    child.on("close", (code) => {
      resolveStep({
        name,
        code: typeof code === "number" ? code : failedToSpawn ? 127 : 1,
        skipped: /(^|\n)SKIPPED/.test(out),
        out: out + (failedToSpawn ? "\n无法启动 " + cmd + "：" + failedToSpawn : ""),
        ms: Date.now() - t0,
      });
    });
  });
}

async function main() {
  for (const a of args) {
    if (!["--full", "--allow-skip", "--skip-build"].includes(a)) {
      console.error("未知参数：" + a + "\n用法：node scripts/check-all.mjs [--full] [--allow-skip] [--skip-build]");
      process.exit(2);
    }
  }
  console.log(`[check-all] 模式：${FULL ? "full（330 组零滚动矩阵）" : "quick（90 组零滚动矩阵）"}；构建：${SKIP_BUILD ? "跳过" : "执行"}；SKIPPED：${ALLOW_SKIP ? "放行" : "判失败"}`);
  // 驱动预检（只提示，不替代各门禁自身的三查）
  let drvNote = "驱动目录 " + DRV_DIR + " 不存在 → 行为门禁将 SKIPPED";
  if (existsSync(DRV_DIR)) {
    try {
      createRequire(join(DRV_DIR, "package.json"))("playwright-core");
      drvNote = "驱动目录 " + DRV_DIR + "（playwright-core 可解析）";
    } catch {
      drvNote = "驱动目录 " + DRV_DIR + " 缺 playwright-core → 行为门禁将 SKIPPED";
    }
  }
  console.log("[check-all] " + drvNote + "（可用环境变量 WF_SWEEP_DRV 覆盖）\n");

  const results = [];
  for (const [name, cmd, argv] of STEPS) {
    process.stdout.write("▶ " + name + " … ");
    const r = await runStep(name, cmd, argv);
    results.push(r);
    const secs = (r.ms / 1000).toFixed(1);
    let verdict = "通过";
    let bad = r.code !== 0;
    if (r.skipped && !bad) {
      verdict = ALLOW_SKIP ? "SKIPPED（已放行）" : "SKIPPED（判失败：驱动缺失；--allow-skip 可放行）";
      bad = !ALLOW_SKIP;
    }
    if (r.code !== 0) verdict = "失败（exit " + r.code + "）";
    console.log(verdict + "  " + secs + "s");
    const lines = r.out.trim().split(/\r?\n/).filter(Boolean);
    const show = bad ? lines.slice(-40) : lines.slice(-3);
    for (const l of show) console.log("    " + l.slice(0, 240));
    r.bad = bad;
  }

  const failed = results.filter((r) => r.bad);
  console.log("\n[check-all] 汇总：" + results.length + " 步，失败 " + failed.length + " 步" + (results.some((r) => r.skipped) ? "，其中 SKIPPED " + results.filter((r) => r.skipped).length + " 步" : ""));
  if (failed.length) {
    console.error("[check-all] FAIL：" + failed.map((r) => r.name).join(" / "));
    process.exitCode = 1;
  } else {
    console.log("[check-all] 全部门禁通过（" + (FULL ? "full" : "quick") + "）。");
  }
}

main().catch((e) => {
  console.error("[check-all] 运行异常：" + (e && e.stack ? e.stack : e));
  process.exitCode = 2;
});
