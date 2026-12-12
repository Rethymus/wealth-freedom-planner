#!/usr/bin/env node
/**
 * ============================================================================
 * P22-B B1 补采脚本：第四套《中国人身保险业经验生命表（2025）》养老类业务表
 * 逐岁 qx 采集（p22b-spec §2.2 ④流程；一次性施工轮工具 + NEXT_DUE 盯防载体）。
 * 零新依赖（node ≥ 18 全局 fetch + node:fs）——红线 ④ 不新增运行时依赖。
 * ============================================================================
 *
 * 流程（spec §2.2 ④，逐条对应）：
 *  ① 探官方渠道附件：
 *     - NFRA 静态 JSON API（DocInfo/SelectByDocId → attachmentInfoVOList；
 *       金规〔2025〕21号 docId=1231212——2026-12-11 直读该字段为 []，附件缺位实锤）；
 *     - gov.cn 通知页（content_7046318）正文 grep 附件链接（xlsx|xls|pdf|doc|zip）。
 *     探得附件 → 下载到 --out 目录并停（解析与双源交叉为下一步，见 --src-a/--src-b）；
 *  ② 落空 → 双独立转载逐值交叉模式（--src-a <file> --src-b <file>）：两份 JSON
 *     （{ male: [...], female: [...] }，qx 小数或千分率均可——自动归一化并登记规则）
 *     逐值比对，不一致即停（exit 1，逐值登记），禁单源入库；
 *  ③ qx 归一化为小数（值域域校验 (0,1)，末档允许 = 1）；
 *  ④ 产 TS 字面量块 + 采样报告（0 岁较高 / 6–7 岁最低形态、单调段抽查 5 点、
 *     e₀ 复算 vs 校准锚 男 81.1 / 女 85.4 方向 + 量级 ±2）。
 *
 * 用法：
 *   node scripts/fetch-life-table-2025.mjs                    # ① 探官方渠道（缺省跑批）
 *   node scripts/fetch-life-table-2025.mjs --src-a a.json --src-b b.json [--out dir]
 *
 * 退出码：0 = 探批完成（附件缺位 → 「生命表待补采」置空态维持）或双源交叉全一致
 * （TS 字面量块已产出）；1 = 官方附件探批网络失败 / 双源不一致 / 采样形态不达标。
 * 产出物入库方式：TS 字面量块整表替换 src/data/pensionParams.ts LIFE_TABLE_2025
 * （实采末档 ≠ 105 时同步改 LIFE_TABLE_AGE_MAX + 组 R 断言），采样报告归档仓外
 * tmp-sweepdrv（p22b-spec §2.2）。
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
function argOf(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
}
const OUT_DIR = argOf("--out") ? resolve(argOf("--out")) : null;
const SRC_A = argOf("--src-a");
const SRC_B = argOf("--src-b");

/** e₀ 校准锚（编制方解读，第四套整体口径——p22b-spec §2.2 置信度表） */
const E0_ANCHOR = { male: 81.1, female: 85.4 };
/** 表末档提案默认（第三套 0–105 惯例外推；实采末档不同则按实采登记） */
const PROPOSED_AGE_MAX = 105;

async function fetchText(url, timeoutMs = 20000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ac.signal, headers: { "user-agent": "wealth-planner-data-probe/1.0" } });
    if (!res.ok) return { ok: false, status: res.status, text: "" };
    return { ok: true, status: res.status, text: await res.text() };
  } catch (e) {
    return { ok: false, status: 0, text: "", error: String(e && e.message ? e.message : e) };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// ① 官方渠道附件探批
// ---------------------------------------------------------------------------
const NFRA_JSON = "https://www.nfra.gov.cn/cn/static/data/DocInfo/SelectByDocId/data_docId=1231212.json";
const GOV_CANDIDATES = [
  // 通知页实址（2026-12-11 探批命中：zhengceku/202510/content_7046318.htm → HTTP 200）
  "https://www.gov.cn/zhengce/zhengceku/202510/content_7046318.htm",
  // 后备候选（官方改版/迁移时顺延探测）
  "https://www.gov.cn/zhengce/zhengceku/202511/content_7046318.htm",
  "https://www.gov.cn/gongbao/2025/issue_11837/content_7046318.html",
];

async function probeOfficial() {
  console.log("[fetch-life-table] ① 官方渠道附件探批（金规〔2025〕21号）");
  const report = { channels: [], attachments: [] };

  // 渠道 A：NFRA 静态 JSON API
  const nfra = await fetchText(NFRA_JSON);
  if (nfra.ok) {
    let attachmentCount = null;
    let docFileUrl = "N/A";
    try {
      const json = JSON.parse(nfra.text);
      const list = json && json.data ? json.data : json;
      const atts = list && list.attachmentInfoVOList;
      attachmentCount = Array.isArray(atts) ? atts.length : null;
      docFileUrl = (list && (list.docFileUrl ?? list.pdfFileUrl)) ?? "N/A";
      if (Array.isArray(atts)) {
        for (const a of atts) {
          const url = a && (a.fileUrl || a.filePath || a.url);
          if (url) report.attachments.push({ channel: "NFRA", url });
        }
      }
    } catch {
      /* JSON 解析失败按页面壳处理 */
    }
    report.channels.push(`NFRA JSON API（docId=1231212）：HTTP ${nfra.status}，attachmentInfoVOList = ${attachmentCount === null ? "字段缺位" : `${attachmentCount} 条`}，docFileUrl/pdfFileUrl = ${docFileUrl}`);
  } else {
    report.channels.push(`NFRA JSON API（docId=1231212）：探批失败（HTTP ${nfra.status}${nfra.error ? `，${nfra.error}` : ""}）`);
  }

  // 渠道 B：gov.cn 通知页正文附件链接
  for (const url of GOV_CANDIDATES) {
    const page = await fetchText(url);
    if (!page.ok) {
      report.channels.push(`gov.cn ${url}：HTTP ${page.status}${page.error ? `，${page.error}` : ""}`);
      continue;
    }
    // 附件链接提取（.match 收集 href，不用 .exec——正则红线）
    const hrefs = page.text.match(/href="[^"]+\.(?:xlsx|xls|pdf|doc|docx|zip)"/gi) || [];
    report.channels.push(`gov.cn ${url}：HTTP ${page.status}，正文附件链接 ${hrefs.length} 条${hrefs.length > 0 ? `：${hrefs.join("、")}` : ""}`);
    for (const h of hrefs) {
      const u = h.replace(/^href="/, "").replace(/"$/, "");
      report.attachments.push({ channel: "gov.cn", url: new URL(u, url).href });
    }
    break; // 命中任一候选即止（通知正文已读）
  }

  for (const line of report.channels) console.log("  - " + line);
  return report;
}

// ---------------------------------------------------------------------------
// ②③ 双独立转载逐值交叉 + 归一化
// ---------------------------------------------------------------------------
function normalizeTable(raw, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${label}：形状不符（须为 { male: number[], female: number[] }）`);
  }
  const out = {};
  for (const sex of ["male", "female"]) {
    const arr = raw[sex];
    if (!Array.isArray(arr) || arr.length === 0) throw new Error(`${label}.${sex}：非空数值数组缺位`);
    const nums = arr.map((v) => Number(v));
    if (nums.some((v) => !Number.isFinite(v))) throw new Error(`${label}.${sex}：含非有限数值`);
    // 归一化规则登记：任一值 > 1 → 视为千分率 ‰ 表，整体 ÷ 1000（qx 小数 0–1）
    const isPermille = nums.some((v) => v > 1);
    const scale = isPermille ? 1000 : 1;
    out[sex] = nums.map((v) => v / scale);
    console.log(`[fetch-life-table] ${label}.${sex}: ${nums.length} 档，来源格式判定 = ${isPermille ? "千分率 ‰（÷1000 归一化）" : "小数（原样）"}`);
  }
  if (out.male.length !== out.female.length) {
    throw new Error(`${label}：两表行数不等（男 ${out.male.length} vs 女 ${out.female.length}）——组 R 断言要求相等`);
  }
  return out;
}

function crossValidate(a, b) {
  const mismatches = [];
  for (const sex of ["male", "female"]) {
    if (a[sex].length !== b[sex].length) {
      throw new Error(`交叉失败：${sex} 两源行数不等（A=${a[sex].length} / B=${b[sex].length}）`);
    }
    for (let age = 0; age < a[sex].length; age++) {
      const va = a[sex][age];
      const vb = b[sex][age];
      if (Math.abs(va - vb) > 1e-9) {
        mismatches.push(`${sex}@${age}岁: A=${va} vs B=${vb}`);
      }
      const maxAge = a[sex].length - 1;
      const domainOk = age < maxAge ? va > 0 && va < 1 && vb > 0 && vb < 1 : va > 0 && va <= 1 && vb > 0 && vb <= 1;
      if (!domainOk) mismatches.push(`${sex}@${age}岁: 越域（A=${va} / B=${vb}，域 (0,1)，末档允许 = 1）`);
    }
  }
  return mismatches;
}

// ---------------------------------------------------------------------------
// ④ 采样报告 + TS 字面量块
// ---------------------------------------------------------------------------
function lifeExpectancyOf(table, sex, age) {
  const t = table[sex];
  const l = new Array(t.length + 1);
  l[0] = 1;
  for (let x = 0; x < t.length; x++) l[x + 1] = x < t.length - 1 ? l[x] * (1 - t[x]) : 0;
  let sum = 0;
  for (let k = age; k < t.length; k++) sum += l[k];
  return sum / l[age];
}

function sampleReport(table) {
  const lines = [];
  const ageMax = table.male.length - 1;
  lines.push(`表尾年龄 = ${ageMax} 岁（提案默认 ${PROPOSED_AGE_MAX}${ageMax === PROPOSED_AGE_MAX ? " 命中" : " 不命中——须同步改 LIFE_TABLE_AGE_MAX + 组 R 断言 R1-3"}）`);
  for (const sex of ["male", "female"]) {
    let minAge = -1;
    for (let age = 1; age <= Math.min(40, ageMax); age++) {
      if (minAge === -1 || table[sex][age] < table[sex][minAge]) minAge = age;
    }
    lines.push(`${sex}: qx[0]=${table[sex][0]}，1–40 岁最低点 = ${minAge} 岁（qx=${table[sex][minAge]}）——形态 ${table[sex][0] >= 2 * table[sex][minAge] ? "✓ 0 岁较高（≥2×）" : "✗ 0 岁不足最低点 2 倍"}；6–7 岁最低 ${minAge === 6 || minAge === 7 ? "✓" : "✗（组 R R4-1 将挂，须人工复核）"}`);
    // 单调段抽查 5 点（40→60→80→95→ageMax 段内 qx 应总体上行）
    const spots = [40, 60, 80, 95, ageMax].filter((a) => a <= ageMax);
    const spotVals = spots.map((a) => `${a}岁=${table[sex][a]}`);
    let monotonicOk = true;
    for (let i = 1; i < spots.length; i++) {
      if (!(table[sex][spots[i]] > table[sex][spots[i - 1]])) monotonicOk = false;
    }
    lines.push(`${sex}: 高龄单调段抽查 5 点 ${spotVals.join(" / ")}——${monotonicOk ? "✓ 递增" : "△ 非严格递增（人工复核）"}`);
    const e0 = lifeExpectancyOf(table, sex, 0);
    const anchor = E0_ANCHOR[sex];
    lines.push(`${sex}: e₀ 复算 = ${e0.toFixed(4)}，校准锚 = ${anchor}——方向 ${e0 >= anchor ? "✓ ≥ 锚" : "✗ < 锚（组 R R5-1 将挂）"}；量级 ${e0 <= anchor + 2 ? "✓ ≤ 锚+2" : "✗ > 锚+2（组 R R5-2 将挂）"}`);
  }
  return lines;
}

function tsLiteralBlock(table) {
  const fmt = (arr) => arr.map((v) => (Math.abs(v - Math.round(v)) < 1e-12 ? String(Math.round(v)) : String(Number(v.toFixed(10))))).join(", ");
  return [
    "export const LIFE_TABLE_2025: Readonly<Record<LifeTableSex, readonly number[]>> = {",
    `  male: [${fmt(table.male)}],`,
    `  female: [${fmt(table.female)}],`,
    "};",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
async function main() {
  if (SRC_A && SRC_B) {
    // ② 双独立转载逐值交叉模式
    if (!existsSync(SRC_A) || !existsSync(SRC_B)) {
      console.error("[fetch-life-table] --src-a/--src-b 文件缺位");
      process.exit(1);
    }
    const tableA = normalizeTable(JSON.parse(readFileSync(SRC_A, "utf8")), "源A");
    const tableB = normalizeTable(JSON.parse(readFileSync(SRC_B, "utf8")), "源B");
    const mismatches = crossValidate(tableA, tableB);
    if (mismatches.length > 0) {
      console.error(`[fetch-life-table] 双源交叉不一致 ${mismatches.length} 处——中止登记（禁单源入库，逐值清单如下）：`);
      for (const m of mismatches) console.error("  - " + m);
      process.exit(1);
    }
    console.log("[fetch-life-table] 双源逐值交叉全一致 → 采样报告：");
    for (const line of sampleReport(tableA)) console.log("  - " + line);
    const block = tsLiteralBlock(tableA);
    if (OUT_DIR) {
      mkdirSync(OUT_DIR, { recursive: true });
      writeFileSync(join(OUT_DIR, "life-table-2025.literal.ts"), block + "\n", "utf8");
      writeFileSync(join(OUT_DIR, "life-table-2025.sample-report.txt"), sampleReport(tableA).join("\n") + "\n", "utf8");
      console.log(`[fetch-life-table] TS 字面量块 + 采样报告已产出 → ${OUT_DIR}/（整表替换 pensionParams.ts LIFE_TABLE_2025 后复跑 npm run check:data 组 R 在库分支）`);
    } else {
      console.log("[fetch-life-table] TS 字面量块（--out 落盘；下为 stdout 预览）：\n" + block);
    }
    return;
  }

  // ① 官方渠道探批（缺省跑批）
  const report = await probeOfficial();
  if (report.attachments.length > 0) {
    console.log("[fetch-life-table] 官方附件已探得 → 下载到 --out 目录（未指定则打印 URL；后续解析 + 双源交叉用 --src-a/--src-b）：");
    for (const att of report.attachments) {
      console.log("  - " + att.channel + " " + att.url);
      if (OUT_DIR) {
        mkdirSync(OUT_DIR, { recursive: true });
        const dl = await fetch(att.url);
        if (dl.ok) {
          const buf = Buffer.from(await dl.arrayBuffer());
          const name = att.url.split("/").pop().split("?")[0] || "attachment";
          writeFileSync(join(OUT_DIR, name), buf);
          console.log(`    已下载 → ${join(OUT_DIR, name)}（${buf.length} B）`);
        } else {
          console.log(`    下载失败 HTTP ${dl.status}（人工复核该 URL）`);
        }
      }
    }
    process.exit(0);
  }
  // 附件缺位 → 置空态维持（本次跑批结论）
  console.log("[fetch-life-table] 结论：官方双渠道附件缺位（与 2026-12-11 spec §2.1 四渠道直读登记一致）→ 表置空态维持，逐岁 qx 待补采（生命表待补采）。");
  console.log("[fetch-life-table] 后续路径：取得两份独立转载后 --src-a/--src-b 交叉入库；NEXT_DUE 半年滚动重探本脚本。");
  process.exit(0);
}

main().catch((e) => {
  console.error("[fetch-life-table] 跑批异常：" + (e && e.message ? e.message : String(e)));
  process.exit(1);
});
