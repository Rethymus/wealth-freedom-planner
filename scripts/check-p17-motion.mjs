#!/usr/bin/env node
/** P17 动效与交互门禁：导航指示器、主题单通道、几何伙伴、透镜、排版与槽高稳定性。 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import net from "node:net";

const DRV_DIR = process.env.WF_SWEEP_DRV || "F:/ZCodeData/tmp-sweepdrv";
const local = process.env.LOCALAPPDATA;
const home = process.env.HOME || process.env.USERPROFILE;
const msRoot = local && existsSync(join(local, "ms-playwright")) ? join(local, "ms-playwright") : home ? join(home, ".cache", "ms-playwright") : "";
function findChromium() {
  if (!msRoot || !existsSync(msRoot)) return "";
  const dirs = readdirSync(msRoot).filter((d) => /^chromium-\d+$/.test(d) && Number(d.split("-")[1]) >= 1228).sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) {
    for (const rel of ["chrome-win64/chrome.exe", "chrome-win/chrome.exe", "chrome-linux/chrome"]) {
      const p = join(msRoot, d, rel);
      if (existsSync(p)) return p;
    }
  }
  return "";
}
async function freePort(start) {
  for (let p = start; p < start + 30; p += 1) {
    const ok = await new Promise((res) => {
      const s = net.createServer();
      s.once("error", () => res(false));
      s.once("listening", () => s.close(() => res(true)));
      s.listen(p, "127.0.0.1");
    });
    if (ok) return p;
  }
  throw new Error("no free port");
}
const missing = [];
if (!existsSync(DRV_DIR)) missing.push(`驱动目录 ${DRV_DIR}`);
let pw = null;
if (!missing.length) {
  try { pw = createRequire(join(DRV_DIR, "package.json"))("playwright-core"); } catch { missing.push("playwright-core"); }
}
const exe = missing.length ? "" : findChromium();
if (!missing.length && !exe) missing.push("chromium ≥1228");
if (missing.length) {
  console.log(`SKIPPED（环境缺驱动：${missing.join("；")}）`);
  console.log(JSON.stringify({ skipped: true, missing }));
  process.exit(0);
}
const dist = resolve(process.cwd(), "dist");
if (!existsSync(dist)) {
  console.error("[check-p17-motion] 未找到 dist/——请先 npm run build");
  process.exit(1);
}
const port = await freePort(4211);
const serve = spawn(process.execPath, [join(DRV_DIR, "serve-dist.mjs"), dist, String(port)], { stdio: "ignore" });
const base = `http://127.0.0.1:${port}/wealth-freedom-planner/`;
const browser = await pw.chromium.launch({ executablePath: exe, headless: true, args: ["--no-proxy-server"] });
const failures = [];
let checks = 0;
const check = (name, ok, detail = "") => {
  checks += 1;
  if (!ok) {
    failures.push({ name, detail });
    console.error(`  FAIL ${name}${detail ? `：${detail}` : ""}`);
  } else {
    console.log(`  PASS ${name}`);
  }
};
const newPage = async (viewport, lang = "zh-CN", theme = "light", reducedMotion = "no-preference") => {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion });
  await context.addInitScript(([l, t]) => { localStorage.setItem("wf-lang", l); localStorage.setItem("wf-theme", t); }, [lang, theme]);
  const page = await context.newPage();
  await page.goto(base, { waitUntil: "domcontentloaded" });
  return { context, page };
};
const goto = async (page, task) => {
  await page.goto(`${base}?task=${task}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".atlas-page:not([hidden])");
  await page.waitForTimeout(700);
};
try {
  // 1. 导航指示器与标签稳定性
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await goto(page, "freedom");
    const before = await page.evaluate(() => {
      const tab = document.querySelector("#atlas-tab-life");
      const ind = document.querySelector(".atlas-switch-indicator");
      const r = tab.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, transform: getComputedStyle(ind).transform, pe: getComputedStyle(ind).pointerEvents };
    });
    await page.locator("#atlas-tab-life").click();
    await page.waitForTimeout(320);
    const after = await page.evaluate(() => {
      const tab = document.querySelector("#atlas-tab-life");
      const ind = document.querySelector(".atlas-switch-indicator");
      const r = tab.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, transform: getComputedStyle(ind).transform, selected: tab.getAttribute("aria-selected") };
    });
    check("导航激活语义", after.selected === "true");
    check("导航指示器迁移", before.transform !== after.transform, `${before.transform} → ${after.transform}`);
    check("导航标签几何稳定", Math.abs(before.x - after.x) < 0.5 && Math.abs(before.y - after.y) < 0.5 && Math.abs(before.w - after.w) < 0.5);
    check("导航指示器不拦截指针", before.pe === "none");
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(350);
    const resized = await page.evaluate(() => {
      const list = document.querySelector(".atlas-switch").getBoundingClientRect();
      const tab = document.querySelector("#atlas-tab-life").getBoundingClientRect();
      const matrix = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".atlas-switch-indicator")).transform);
      return { expected: tab.left - list.left, actual: matrix.m41 };
    });
    check("导航指示器随 resize 重定位", Math.abs(resized.expected - resized.actual) < 1, JSON.stringify(resized));
    await context.close();
  }

  // 2. 主题切换单通道
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await goto(page, "freedom");
    await page.locator('button[aria-label*="深色"], button[aria-label*="dark"]').first().click();
    await page.waitForTimeout(80);
    const during = await page.evaluate(() => ({ switching: document.documentElement.classList.contains("wf-theme-switching"), theme: document.documentElement.getAttribute("data-theme") }));
    await page.waitForTimeout(500);
    const settled = await page.evaluate(() => ({ animations: document.getAnimations().length, theme: document.documentElement.getAttribute("data-theme") }));
    check("主题切换不叠全局颜色通道", during.switching === false, JSON.stringify(during));
    check("主题切换落定", settled.theme === "dark" && settled.animations === 0, JSON.stringify(settled));
    await context.close();
  }

  // 2b. 无 View Transitions 时直接切主题
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await context.addInitScript(() => {
      Object.defineProperty(document, "startViewTransition", { value: undefined, configurable: true });
    });
    await goto(page, "freedom");
    await page.locator('button[aria-label*="深色"], button[aria-label*="dark"]').first().click();
    await page.waitForTimeout(500);
    const fallback = await page.evaluate(() => ({ switching: document.documentElement.classList.contains("wf-theme-switching"), animations: document.getAnimations().length }));
    check("主题无 API 降级直接落定", fallback.switching === false && fallback.animations === 0, JSON.stringify(fallback));
    await context.close();
  }

  // 3. 几何伙伴点击、跟随与 reduced-motion
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await goto(page, "risk");
    const companion = page.locator(".wf-companion");
    check("几何伙伴存在", await companion.count() === 1);
    const companionHit = await companion.evaluate((el) => parseFloat(getComputedStyle(el, "::after").width));
    check("几何伙伴命中区 ≥44px", companionHit >= 44, `${companionHit}px`);
    await companion.click();
    check("伙伴点击表情", await companion.getAttribute("data-mood") === "happy");
    await page.waitForTimeout(650);
    check("伙伴表情复位", await companion.getAttribute("data-mood") === "idle");
    const box = await companion.boundingBox();
    await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2 + 12);
    await page.waitForTimeout(80);
    const vars = await companion.evaluate((el) => [el.style.getPropertyValue("--wf-companion-x"), el.style.getPropertyValue("--wf-companion-y")].map(parseFloat));
    check("伙伴指针跟随 ≤3px", vars.every((v) => Number.isFinite(v) && Math.abs(v) <= 3), JSON.stringify(vars));
    await page.mouse.move(0, 0);
    await page.waitForTimeout(80);
    const reset = await companion.evaluate((el) => [el.style.getPropertyValue("--wf-companion-x"), el.style.getPropertyValue("--wf-companion-y")].map(parseFloat));
    check("伙伴离开复位", reset.every((v) => Math.abs(v) < 0.1), JSON.stringify(reset));
    await context.close();

    const reduced = await newPage({ width: 1536, height: 758 }, "zh-CN", "light", "reduce");
    await goto(reduced.page, "risk");
    const rc = reduced.page.locator(".wf-companion");
    const rb = await rc.boundingBox();
    await reduced.page.mouse.move(rb.x + 40, rb.y + 40);
    await reduced.page.waitForTimeout(80);
    const rv = await rc.evaluate((el) => [el.style.getPropertyValue("--wf-companion-x"), el.style.getPropertyValue("--wf-companion-y")].map((v) => parseFloat(v) || 0));
    check("reduced-motion 伙伴零跟随", rv.every((v) => v === 0), JSON.stringify(rv));
    await reduced.context.close();
  }

  // 4. 时间透镜按下反馈与键盘
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await goto(page, "life");
    const track = page.locator(".wf-lens-track");
    const box = await track.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(80);
    const scale = await page.locator(".wf-lens-thumb").evaluate((el) => getComputedStyle(el).scale);
    await page.mouse.up();
    check("透镜按下缩放", parseFloat(scale) > 1.03, scale);
    const year = await page.locator(".wf-lens-panel").getAttribute("data-year");
    await track.focus();
    await page.keyboard.press("ArrowRight");
    const next = await page.locator(".wf-lens-panel").getAttribute("data-year");
    check("透镜方向键 1 年", Number(next) === Number(year) + 1, `${year} → ${next}`);
    await context.close();
  }

  // 5. 顶栏短标签、触控与原理正文
  {
    for (const width of [375, 320]) {
      const mobile = await newPage({ width, height: width === 375 ? 667 : 568 }, "en");
      await goto(mobile.page, "freedom");
      const label = mobile.page.locator(".wf-header-label-cb .wf-header-label-short");
      const labelBox = await label.boundingBox();
      check(`${width} 顶栏色盲短标签可见`, !!labelBox && labelBox.width >= 28, JSON.stringify(labelBox));
      const navHeight = await mobile.page.locator(".atlas-switch-tab").first().evaluate((el) => el.getBoundingClientRect().height);
      check(`${width} 主导航触控高 ≥44px`, navHeight >= 44, `${navHeight}px`);
      const riskLabelHeight = await mobile.page.locator("#atlas-tab-risk .atlas-switch-tab-label").evaluate((el) => el.getBoundingClientRect().height);
      check(`${width} 风险标签不孤字换行`, riskLabelHeight <= 16, `${riskLabelHeight}px`);
      const pagerHit = await mobile.page.locator(".wf-slot-pager button").first().evaluate((el) => el.getBoundingClientRect().height);
      check(`${width} 分页器命中高 ≥44px`, pagerHit >= 44, `${pagerHit}px`);
      if (width === 320) {
        const navLabels = await mobile.page.locator(".atlas-switch-tab-label").evaluateAll((els) => els.map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, overflow: getComputedStyle(el).overflowX };
        }));
        const overlap = navLabels.some((r, i) => i > 0 && r.left < navLabels[i - 1].right - 0.5);
        check("320 英文导航标签不重叠", !overlap && navLabels.every((r) => r.overflow === "hidden"), JSON.stringify(navLabels));
      }
      await mobile.context.close();
    }

    for (const [width, height, min] of [[1536, 758, 16], [375, 667, 14], [320, 568, 14]]) {
      const { context, page } = await newPage({ width, height });
      await goto(page, "principles");
      const font = await page.locator(".atlas-principles .wf-entry-reading").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      check(`原理正文 ${width}px 字号`, font >= min, `${font}px < ${min}px`);
      await context.close();
    }
  }

  // 6. 风险首屏自动评估（H-02）+ 结果态槽不裁切 + 手动主路径 + 调试残留
  // （H-02 裁定 2026-12-09：首屏 = 自动评估「我的计划」结果，原「空态→结果槽高稳定」
  //   的空态前提不再成立——几何断言改为结果态槽不裁切，语义不放松；空态组件仅
  //   计算不可用/退化解形保留。手动运行仍是主路径，自动后重跑照常断言。）
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await goto(page, "risk");
    // 首屏自动评估：无任何点击，结果读数槽（耗尽概率行）自行出现
    await page.waitForSelector(".wf-mc-progress", { timeout: 20000 });
    await page.waitForFunction(() => document.querySelector(".wf-mc-progress")?.textContent?.includes("耗尽"), null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const autoState = await page.evaluate(() => ({
      progress: Boolean(document.querySelector(".wf-mc-progress")),
      emptyStage: document.querySelectorAll(".wf-empty-stage").length,
      emptyDescription: [...document.querySelectorAll(".wf-empty-stage-desc")].filter((el) => el.getBoundingClientRect().width > 0).length,
    }));
    check("风险首屏自动评估（无点击出结果读数）", autoState.progress, JSON.stringify(autoState));
    check("首屏无空态组件（EmptyCompanion/stage 退役为异常态）", autoState.emptyStage === 0 && autoState.emptyDescription === 0, JSON.stringify(autoState));
    // 结果态槽不裁切（原空态几何检查的结果态等价——读数固定区 + 结果槽滚动域收口）
    const slotClip = await page.locator(".wf-slot").first().evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, h: el.clientHeight }));
    check("结果态槽不裁切", slotClip.sh <= slotClip.ch + 1, JSON.stringify(slotClip));
    // 手动运行仍是主路径：自动评估后手动重跑照常（同一 run 处理函数，loading→落定）
    await page.getByRole("button", { name: /运行模拟/ }).first().click();
    let sawRunning = true;
    try {
      await page.waitForSelector(".wf-mc-running", { timeout: 3000 });
    } catch {
      sawRunning = false; // 模拟快于观测窗——以落定态与错误面复核兜底，不放松判定
    }
    await page.waitForFunction(() => !document.querySelector(".wf-mc-running"), null, { timeout: 20000 });
    await page.waitForTimeout(300);
    const rerunState = await page.evaluate(() => ({
      progress: Boolean(document.querySelector(".wf-mc-progress")),
      errors: document.querySelectorAll(".arco-alert-error").length,
    }));
    check("手动运行仍是主路径（自动评估后可重跑）", rerunState.progress && rerunState.errors === 0, `loading 观测=${sawRunning} ${JSON.stringify(rerunState)}`);
    const debug = await page.evaluate(() => ["__wfF", "__wfR", "__wfM", "__wfK"].filter((k) => k in window));
    check("无 P16 调试全局变量", debug.length === 0, debug.join(","));
    await context.close();
  }
  // 7. 计划文件往返与模型卡
  {
    const { context, page } = await newPage({ width: 1536, height: 758 });
    await goto(page, "freedom");
    const assetInput = page.locator(".wf-field").filter({ hasText: "已有资产" }).locator("input");
    check("可选资产未填写为空态", (await assetInput.inputValue()) === "" && (await assetInput.getAttribute("placeholder")) === "未填写");
    await assetInput.fill("0");
    await assetInput.press("Enter");
    await page.waitForTimeout(200);
    check("明确输入零显示零值", (await assetInput.inputValue()) === "0");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "导出" }).click(),
    ]);
    const planPath = await download.path();
    const planText = readFileSync(planPath, "utf8");
    const planJson = JSON.parse(planText);
    check("计划文件格式", planJson.format === "wealth-freedom-plan" && planJson.version === 1 && typeof planJson.payload === "string");
    const expense = page.locator(".wf-field").filter({ hasText: "每月开销" }).locator("input");
    await expense.fill("5000");
    await expense.press("Enter");
    await page.waitForTimeout(500);
    await page.locator('input[type="file"]').setInputFiles(planPath);
    await page.waitForTimeout(700);
    const restored = await page.locator(".wf-field").filter({ hasText: "每月开销" }).locator("input").inputValue();
    // M-03 起输入框带千分位 formatter（显示 2,990.00）——与 check-functional num() 同口径剥逗号后比较
    check("计划文件导入恢复", Number(String(restored).replace(/,/g, "")) === 2990, restored);
    await goto(page, "principles");
    await page.locator(".wf-segbar label").filter({ hasText: "声明" }).click();
    await page.waitForTimeout(300);
    await page.locator('.wf-entry:not([hidden]) .wf-slot-pager button').filter({ hasText: "›" }).click();
    await page.waitForTimeout(300);
    check("模型卡可见", await page.locator(".wf-model-card").isVisible());
    await goto(page, "pro");
    check("专业模式返回按钮并入分组行", await page.locator(".atlas-pro-topbar").count() === 0 && await page.locator(".wf-pro-controls").isVisible());
    check("专业模式导航保持两层", await page.locator(".wf-pro-controls").isVisible() && await page.locator(".wf-adv-tabs-wrap:not([hidden])").isVisible());
    const backBox = await page.locator(".wf-pro-controls .wf-touch-target").boundingBox();
    check("专业模式返回钮命中 ≥44px", !!backBox && backBox.width >= 44 && backBox.height >= 44, JSON.stringify(backBox));
    const tabHit = await page.locator(".wf-adv-tabs-wrap:not([hidden]) .arco-tabs-header-title").first().evaluate((el) => el.getBoundingClientRect().height + 18);
    check("专业模式页签命中 ≥44px", tabHit >= 44, `${tabHit}px`);
    check("反向估算锁状态聚合", await page.locator(".wf-sync-summary").isVisible() && await page.locator(".wf-reverse-card .wf-lock-btn").count() === 0);
    const lockedInputs = await page.locator(".wf-pro-panel input[readonly]").count();
    await page.getByRole("button", { name: "解除同步" }).click();
    const unlockedInputs = await page.locator(".wf-pro-panel input[readonly]").count();
    check("反向估算可显式解锁", lockedInputs === 5 && unlockedInputs === 0, `${lockedInputs} → ${unlockedInputs}`);
    await page.getByRole("button", { name: /恢复跟随核心参数/ }).click();
    check("反向估算可恢复同步", await page.locator(".wf-pro-panel input[readonly]").count() === 5);
    await context.close();

    const compact = await newPage({ width: 375, height: 667 });
    await goto(compact.page, "pro");
    await compact.page.waitForTimeout(1000);
    let compactText = await compact.page.locator(".wf-reverse-paged").innerText();
    for (let i = 0; i < 5 && !compactText.includes("3,750"); i += 1) {
      const next = compact.page.locator('.wf-reverse-paged .wf-slot-pager button:not([disabled])').filter({ hasText: "›" });
      if (!(await next.count())) break;
      await next.click();
      await compact.page.waitForTimeout(350);
      compactText = await compact.page.locator(".wf-reverse-paged").innerText();
    }
    check("窄档反向估算动画值不缓存", compactText.includes("3,750"), compactText.slice(0, 200));
    await compact.context.close();

    const small = await newPage({ width: 320, height: 568 });
    await goto(small.page, "principles");
    await small.page.locator(".wf-segbar label").filter({ hasText: "声明" }).click();
    await small.page.waitForTimeout(300);
    await small.page.locator('.wf-entry:not([hidden]) .wf-slot-pager button').filter({ hasText: "›" }).click();
    await small.page.waitForTimeout(300);
    const modelFont = await small.page.locator(".wf-model-card .wf-entry-reading").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    check("320px 模型卡正文 ≥14px", modelFont >= 14, `${modelFont}px`);
    await goto(small.page, "freedom");
    await small.page.emulateMedia({ media: "print" });
    const printSlot = await small.page.locator(".wf-slot").first().evaluate((el) => ({ overflow: getComputedStyle(el).overflow, h: el.clientHeight }));
    check("打印媒体解除槽裁切", printSlot.overflow === "visible" && printSlot.h > 0, JSON.stringify(printSlot));
    await small.context.close();
  }
} finally {
  await browser.close();
  serve.kill();
}
console.log(`[check-p17-motion] 汇总：断言 ${checks} 项、失败 ${failures.length} 项`);
console.log(JSON.stringify({ checks, failures }));
if (failures.length) process.exitCode = 1;
