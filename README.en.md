**English** | [简体中文](README.md)

<div align="center">

# Financial Freedom Planner

**A local-first financial-freedom planner based on the 480 Rule · Pure front-end · Rust → WebAssembly · Nothing uploaded**

[![React 18](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Rust → WASM](https://img.shields.io/badge/Core-Rust%20%E2%86%92%20WebAssembly-DEA584?logo=rust&logoColor=white)](https://rustwasm.github.io/)
[![Local only](https://img.shields.io/badge/Privacy-100%25%20local%2C%20nothing%20uploaded-4A6FA5)](#-features)

*Inspiration: the video 《你需要多少钱，才能财富自由？》 ("How much money do you need to be financially free?", 2026-10) · [▶ Watch the original](https://www.bilibili.com/video/BV1yUHP6rEYD/)*

</div>

> [!IMPORTANT]
> **This project is for learning and personal planning reference only. It is not a financial product, not investment advisory services, and not licensed consulting.**
> This repository is a **learning implementation** of the idea presented in the video above, built to practice Rust/WASM, React and front-end engineering — it is not an investment product, offers no investment advice, and is not affiliated with the video's original publisher.

> [!WARNING]
> **Every output of this tool is the result of a simplified mathematical model** and may deviate from current policy or precise conventions. It **does not constitute investment, tax or legal advice**. Verify against official sources and consult licensed professionals before making any real-world decision.

> [!CAUTION]
> The bundled data (tax tables, rental yields, exchange rates, etc.) is a **snapshot of public data as of writing/verification** (mostly 2025–2026 conventions, re-verified by the 2026-11-25 data-supplement round; the in-app "data freshness list" annotates each file's year and review date against official release cadence). Tax rules and market data change at any time. Always check the source and year annotated on screen; do not treat it as up-to-date authoritative data.

> [!NOTE]
> All computation runs locally in the browser (Rust → WebAssembly). **Nothing is uploaded or collected.** Share-link content is reversible encoding (encoding ≠ encryption): anyone holding the link can read every business input — do not carry numbers you would not share. Basic calculations work fully offline (except live exchange rates for the multi-currency panel — see "Known Limitations").

---

## 📖 What this project is

The core is a "480 Rule" baseline — a popular simplified model from the video (**not an academic result**):

```
Critical value = (12 ÷ real return rate) × monthly expense + child-raising cost + health reserve + major investment
Real return rate = nominal return rate − inflation rate   (defaults: 4.5% − 2.0% = 2.5% → multiplier 480)
```

With the default inputs (monthly expense 2,990 yuan, organized from the official urban per-capita consumer spending statistics), the reference line is about **1.635 million CNY** (parallel reference: the exact Fisher-basis multiplier is 489.6 → about 1.664 million CNY; both calibers are shown side by side in the output card's detailed breakdown). Any input change re-computes instantly.

The app defaults to a **four-task navigation** — a switcher bar at the top of the content area with exactly five entries: Freedom target (How much do I need?) / Life timeline (When can I afford to retire?) / Risk lab (Can my plan survive change?) / Rationale archive (Why is it calculated this way?), plus Pro mode (direct access to the original nine panels). Keyboard support covers ←/→ roaming with Enter/Space activation, digit keys 1–4/5, and `?task=…` deep links (Pro mode accepts `?task=pro&panel=<panel key>` to land on any of the nine panels); explicit switches persist the route preference locally, so a reload stays on the same task. The original **segmented-control + per-group tabs** navigation (nine sub-panels grouped into three segments: Life planning / Housing & loans / Analysis tools) is preserved intact as Pro mode: a single on-screen focus, running simulation results and form inputs preserved across group switches, arrow keys roaming within a group's tabs — semantics unchanged. It adds: reverse estimation, a loan calculator, buy-and-rent-out analysis, Monte Carlo simulation (return mode: normal parameters or historical bootstrap; withdrawal strategy: fixed real spending (default) / threshold-band adjustment / percentage of balance, with a dedicated deterministic sequence-risk slot inside the simulation leaf; since P12 the results slot carries a max-drawdown distribution page, and a separate Portfolio leaf aggregates a multi-asset portfolio's μ/σ live alongside historical stress anchors), public-pension estimation, tax estimation with a multi-currency check, the work-years simulation (which can also back-solve the required monthly saving for a target horizon), and the multi-scenario comparison (a browser-local scenario library with side-by-side key-metric comparison); the base output card toggles between "Detailed breakdown" and "Monthly-expense sensitivity" via a slot switch hosting the sensitivity tornado chart (reference lines at ±10% / ±20% / ±30%), and "Copy share link" encodes all business inputs into the URL — opening the link restores the same parameter set. Three signature interactions are driven by the same real computation core: the trajectory card on "Life timeline" carries a Time Lens track (drag or arrow keys to inspect closing assets / annual withdrawal year by year — readings come from the in-memory timeline array, zero recomputation while dragging), the tail of the Freedom-target input card hosts the "480 rule formula breakdown" row (clicking a variable token statically highlights its input field — display-only, no parameter is touched), and the multi-scenario comparison on the Risk lab's scenario leaf (the same panel is retained in Pro mode) offers a "Scenario overlay" that draws the baseline and scenario asset paths as two lines on one chart (the dashed line colored by the direction of difference, with the depletion year noted in the legend). The app installs to the desktop / home screen as a PWA and works offline once installed — all computation still stays local.

## 📸 Demo

> Everything below is a **real running capture**: actual screenshots of this repository's build output — not mockups or hand-drawn designs. Unless separately noted, all captures were taken from the **working-tree build of 2026-11-29** (HEAD `8a294dd`, including the uncommitted P12 portfolio/drawdown implementation; a static server + a Playwright/Chromium-driven real browser). Each caption leads with the capture viewport; every figure in a caption is that frame's live reading at capture time (or derived arithmetic from in-frame figures / registered defaults). **Version note (2026-12-04)**: the later P14 (whitespace) / P16 (breakdown-table reflow, two-column ≥1200 / stacked <1200) / P17 ("still-water ledger" visual language) rounds changed layout and information hierarchy several times, so the captures below **do not show the current layout** (features and figure conventions are unchanged); re-shooting the full asset set against the current build is registered in the [handover document](docs/handover.md) §8 (Chinese).

<div align="center">

### Freedom target · Four-task navigation default view (fields on the left, readings on the right)

![Desktop two-column workbench](docs/assets/en/demo-workbench.png)

*(1440×900@2x, captured 2026-11-29 from the working-tree build) Four-task navigation default view: the switcher bar at the top of the content area holds exactly five entries — Freedom target / Life timeline / Risk lab / Rationale archive as primary tasks plus Pro mode as the secondary entry (direct access to the original nine panels); the "Freedom target" page is two-column on the same screen at ≥1200 (zero-scroll): the left column holds the preset-profile row and the full input fields (with the "480 formula anatomy" variable-token row), the right column hosts the "480 Rule" baseline output card — the large critical value ¥1,635,200, the detailed breakdown (expense × multiplier ¥2,990 × 480; the parallel exact Fisher-basis rows: exact multiplier 489.6 / exact-basis reference line ¥1,663,904) and the "Detailed breakdown ⇄ Monthly-expense sensitivity" slot switch; below, the reverse-estimation card in its result state: investable assets ¥1,800,000 (default total assets 2,000,000 − lifetime health reserve 200,000, children's reserve off), safe monthly spending ¥3,750, return leverage years 4.8; editing happens through the card's in-card "results ⇄ edit parameters" dual-state switch*

### Task-switching capture · State kept across tasks

![Workbench flow demo](docs/assets/en/demo-workbench-flow.gif)

*(GIF: recorded at 1440×900 · 880 px wide · 282 frames, captured 2026-11-29) Four-task zero-scroll capture: on "Freedom target" (two-column on one screen) monthly expense 2,990 gives a critical value of ¥1,635,200 (2,990 × 480 + 200,000) with breakdown and sensitivity recomputing live; on "Life timeline" the Time Lens track is dragged year by year (closing assets / annual withdrawal update in real time, milestone markers on the track); back on "Freedom target" inputs and figures are untouched — no state is lost across task switches (panels are hidden, not unmounted); in "Risk lab" the simulation leaf shows the persona-fied empty state, parameters are paged in equal-height slots, the bottom "Run simulation" dock stays pinned and scenario-comparison entries expand/collapse; no in-page scrolling across the whole capture*

### Basic calculation · Live recomputation while typing

![Basic calculation demo](docs/assets/en/demo-basic.gif)

*(GIF: recorded at 1440×900 · cropped to the "Freedom target" output card · 100 frames, captured 2026-11-29) Typing into "Monthly expense" on the Freedom-target page (2,990 → 5,600 → 8,000): the large critical value, the "million CNY" conversion line and the breakdown update in real time; the large figure transitions with an asymptotic roll of ~360 ms (the recording is cut before it settles — per the final frame's breakdown, ¥8,000 × 480 + ¥200,000, it settles at ¥4,040,000)*

### Life timeline · Time Lens and trajectory overview

![Life trajectory overview demo](docs/assets/en/demo-life-trajectory.png)

*(1366×768@2x, captured 2026-11-29) The "Life timeline" task's default group "Trajectory overview": FI first-hit year (mean path) 14 years · age 43, bridge years 0 / bridge funding needed ¥0, expected monthly pension ¥2,948.59 (claimed from year 31, age 60), deterministic terminal assets ¥9,824,356.46 (not depleted); below, the "Time Lens" track (milestone markers such as the FI hollow dot and the pension-start solid dot on the rail), currently resting at year 1 (age 30) reading: withdrawal that year ¥0, closing assets ¥583,822.4; readings slot paged 1/2*

### Life timeline · Life events (zero-auto-seeding empty state)

![Life events demo](docs/assets/en/demo-life-events.png)

*(1366×768@2x, captured 2026-11-29) The "Life events" group's empty state: counter at 0 / 20, empty-state copy stating events take effect once added; an event-type segment (Home purchase / Child birth / Health phase) + occurrence age + amount (at current prices) + "Add event" — no sample events, nothing pre-filled; all three kinds are managed explicitly*

### Monte Carlo simulation · 5,000 paths in one click

![Monte Carlo demo](docs/assets/en/demo-montecarlo.gif)

*(GIF: recorded at 1366×768 · cropped to the Risk lab page · 104 frames, captured 2026-11-29) On "Risk lab → simulation leaf", clicking "Run simulation" has the compute core run 5,000 paths × 30 years entirely locally in the browser. Changing the random seed from 42 to 2024 and re-running: depletion probability 94.4% → 94.2%, 95th percentile ¥64,936.61 → ¥77,407.18 — same seed + same inputs → fully reproducible (noted in the panel as guaranteed by contract)*

### Risk lab · Drawdown distribution and portfolio builder (new in P12)

![Simulation leaf main chart page](docs/assets/en/demo-risk-sim.png)

*(1366×768@2x, captured 2026-11-29) The simulation leaf after a run (default inputs: current assets ¥500,000, annual spending ¥35,880, nominal 4.5% ± 12%, inflation 2% ± 1%, 30 years, 5,000 paths, seed 42) on the main-chart page of the results slot (page 3/4): 95th percentile (optimistic) ¥64,936.61, initial withdrawal rate 7.18% (= 35,880 ÷ 500,000), final-year withdrawal percentiles ¥0 / ¥0 / ¥60,227.97, with the chart of 50 representative sampled paths + the yearly median line (bottoming out at zero from around year 16); since P12 the results slot spans four pages — page 4 hosts the "max drawdown distribution" readout (P50 / P75 / P95; with a drawdown tolerance set in the params slot the same page adds a breach probability, and the caliber note "measured on year-end values; larger intra-year drawdowns see the stress anchors" always renders alongside)*

![Portfolio builder leaf](docs/assets/en/demo-risk-portfolio.png)

*(1366×768@2x, captured 2026-11-29) Third leaf of the risk lab, "Portfolio Builder": default weights stocks 60 / bonds 40 / gold 0 / inflation-linked 0; under the planning-assumption caliber the live aggregate is portfolio expectation μ = 6.40% and volatility σ = 6.73% (σ = √(0.36×12.0² + 0.16×3.5² + 2×0.6×0.4×(−0.42)×12.0×3.5) = √45.3328; the in-frame readout 6.4% trims the trailing zero of the percentage and is numerically identical to 6.40). The weight sum is validated live (sum 100%), the six correlation cells are editable within registered intervals, and "Apply to simulation" writes μ_p/σ_p into the simulation inputs and unlocks the baseline linkage. Shown: slot page 1 (weights page), actual state (the slot pager 1/3 is in frame); the "recalculated history" caliber switch shows values recomputed from the in-library series (60/40 → μ 13.42% / σ 31.41%; that caliber does not apply to gold / inflation-linked — no in-library series, stated by the caliber note on switch) — recalculated history is a recomputation caliber, not an expected-return promise*

### Color-blind-friendly palette · One-click switch

![Color-blind-friendly demo](docs/assets/en/demo-colorblind.gif)

*(GIF: recorded at 1366×768 · cropped to the Risk lab simulation leaf in its post-run state · 50 frames, captured 2026-11-29) After a run, toggling the topbar "Color-blind" switch: semantic colors switch to a high-separation blue/orange pair — the median curve turns from green to blue and the depletion bar from red to orange; inputs, the seed (42) and every percentile value stay unchanged*

### Pro mode · The original nine-panel shell, one click away

![Pro mode demo](docs/assets/en/demo-pro.png)

*(1366×768@2x, captured 2026-11-29) The "Pro mode" task (`?task=pro`, extendable with `?task=pro&panel=<panel key>` to land on any of the nine panels): a "Back to task navigation" button on top, the original three segments (Life planning / Housing & loans / Analysis tools) and in-group tabs (Reverse estimation / Work-years / Public pension); shown, the first panel of the Life planning group, "Reverse estimation", with its default inputs (total existing assets ¥2,000,000, children's reserve ¥0 off, health reserve ¥200,000), panel slot paged 1/4*

</div>

| Life timeline → Planning → Public pension | Risk lab → simulation leaf · Historical bootstrap |
| --- | --- |
| <img src="docs/assets/en/demo-pension.png" alt="Public pension demo" width="100%"> | <img src="docs/assets/en/demo-bootstrap-mc.png" alt="Historical bootstrap demo" width="100%"> |
| *(1366×768@2x, captured 2026-11-29) The "Planning" group's "Public pension" live computation (chart slot): expected monthly pension ¥2,948.59, of which the basic pension ¥2,588.88 (the individual account is the ¥359.71 difference); readings slot paged 1/5, with the fixed footer "Simplified estimate, not social-security advice; actual benefits are subject to the social-security agency's computation"; the simplified two-layer formula (basic pension ≈ (average wage + average wage × base index) ÷ 2 × contribution years × 1%; individual account = balance estimate ÷ months divisor) is shown on the panel. Bridge-segment caliber: the living-expense funding for the 30–60 stop-work → claiming gap is derived separately as 2,990 × 480 = **1.435 million CNY** (enter "Age you plan to stop working" in the params slot to see it), kept apart from the **after-claiming** caliber, with no double-counting of one-off reserves* | *(1366×768@2x, captured 2026-11-29) The simulation leaf's return mode switched to "historical bootstrap" (default series: CSI 300, 21 annual returns for 2005–2025, price index; the panel also offers the CSI 300 Total Return and ChinaBond New Composite Wealth series) hides the nominal-return mean/std fields with a note that they take no part in the computation; running on the same default inputs and seed 42 → main-chart page of the results slot: 95th percentile ¥113,237,764.96, final-year withdrawal 95th percentile ¥68,883.5, initial withdrawal rate 7.18%, the yearly median line flat on the floor (¥0) while a tail path in the upper right shoots to the 340-million scale — a direct look at real-series fat tails; same seed + same inputs are fully reproducible (guaranteed by contract)* |

| Risk lab → simulation leaf · Withdrawal strategy (threshold band) | Risk lab → simulation leaf · Sequence-risk comparison (deterministic) |
| --- | --- |
| <img src="docs/assets/en/demo-withdrawal.png" alt="Withdrawal strategy demo" width="100%"> | <img src="docs/assets/en/demo-sequence.png" alt="Sequence-risk comparison demo" width="100%"> |
| *(1366×768@2x, captured 2026-11-29) Withdrawal strategy set to "Threshold-band adjustment" (default band parameters: over-band threshold 20% / withdrawal cut 10% / below-band threshold 20% / withdrawal raise 10% / no cuts in the final 15 years / freeze-on-loss on, all tunable in the params slot) run on the default inputs (¥500,000 / annual spending ¥35,880 / 5,000 paths / seed 42) → main-chart page: 95th percentile ¥335,130.18, initial withdrawal rate 7.18%, final-year withdrawal percentiles ¥0 / ¥0 / ¥54,719.3; the asset depletion probability readout lives on page 1 of the results slot (this frame is page 3/4 and does not include it)* | *(1366×768@2x, captured 2026-11-29) The simulation leaf's third slot, "Sequence-risk comparison (deterministic)", after a rolling-start run (defaults: CSI 300 2005–2025 series, window length 10 years, initial withdrawal rate 4%, withdrawal basis) on the fate-curves page (page 3/4 of the slot): three yearly asset fate curves, Best (green) / Median (blue) / Worst (red); the three start years and terminal multiples are on the slot's readings-table page, and the convention note states that inflation is set to 0 (nominal = real) and that the limited number of windows keeps the conclusions illustrative* |

| Risk lab → scenario leaf · Multi-scenario comparison | Life timeline → Planning → Work-years · Back-solve savings mode |
| --- | --- |
| <img src="docs/assets/en/demo-scenarios.png" alt="Multi-scenario comparison demo" width="100%"> | <img src="docs/assets/en/demo-reverse-savings.png" alt="Back-solve savings demo" width="100%"> |
| *(1440×900@2x, captured 2026-11-29; the frame-top banner is the app's explicit fallback notice "Viewport height is limited — compact layout engaged." — the EN table rows wrap taller, so the banner remains at 1440×900, a registered honest app state) With two scenarios saved ("Baseline" / "Frugal"), nine rows of key metrics compare side by side (columns: Current inputs / Baseline / Frugal): freedom reference line ¥1,635,200 vs ¥1,352,000 (Frugal's monthly expense 2,400 → 2,400 × 480 + 200,000), pension coverage ratio 99% vs 123%, while annual spending ¥35,880, rental net annual cash flow −¥34,710.24, estimated monthly pension ¥2,948.59, after-tax annual income ¥188,520, sustainable monthly spending ¥2,541.67 and monthly saving ¥5,010.00 coincide between the two scenarios; the table is recomputed per scenario by the deterministic core (the frame carries the "Export image" button and the "Scenario overlay" switch), and scenarios are stored in the browser-local library under the share-link encoding (limit 12), each with Load / Delete* | *(1366×768@2x, captured 2026-11-29) The Work-years panel's simulation mode switched to "Back-solve savings": default target horizon 40 years (target linked live to the basic mode's critical value), the closed-form solution back-solves a required monthly saving of ¥397.59 (the note states returns and inflation are held at their means; a negative value means the goal is already ahead of the assets); clicking "Monte Carlo verification" reports a 46.1% probability of reaching the goal within 40 years (5,000 paths, monthly saving = ¥397.59), noting that the median path compounds at the geometric mean (≈ arithmetic mean − σ²/2) and usually lags the deterministic solution — below 50% is normal, the gap being the cost of volatility* |

| Rationale archive · "Formula & calibers" entry | Rationale archive · "Assumption chain" entry |
| --- | --- |
| <img src="docs/assets/en/demo-principles.png" alt="Formula and calibers demo" width="100%"> | <img src="docs/assets/en/demo-principles-chain.png" alt="Assumption chain demo" width="100%"> |
| *(1366×768@2x, captured 2026-11-29) The "Rationale archive" task (`?task=principles`) with five entries: Formula & calibers / Assumption chain / Data & sources / Medical & evidence / Statement; the "Formula & calibers" entry gives the formula derivation — assets = monthly expense × 12 ÷ real return rate (multiplier 480 under the default parameters), with the full derivation behind the entry's tip; the entry is paged 1/2* | *(1366×768@2x, captured 2026-11-29) The "Assumption chain: from deposit rates to the 480 multiplier" entry (paged 1/5; page 1 shown): the derivation path of the return assumptions, each row with its source, year, terms and a three-level verification tag (officially verified / media-verified / video claim) — visible here: the 1-year fixed-deposit posted rate 0.95%, the 5-year 1.30% and core inflation 1.2% (video claim 1.0%), all tagged "media-verified"; the entry's lead states that "video claim" rows never enter this tool's computation and only explain where the assumptions come from; the remaining rows (social-security fund average 7.39% → enterprise annuity average 6.17% → combined fee drag → nominal / inflation assumptions → real return → multiplier 480) plus conversion anchors, average-consumption references, regional child-raising costs, health-cost references and strict-vs-loose interpretation notes live on the other pages and entries (per-row source / year / terms strings stay in Chinese by data-layer convention)* |

| Freedom target · Reverse-card worked examples | Freedom target · Monthly-expense sensitivity (tornado chart) |
| --- | --- |
| <img src="docs/assets/en/demo-reverse-examples.png" alt="Reverse-estimation worked examples demo" width="100%"> | <img src="docs/assets/en/demo-sensitivity.png" alt="Expense sensitivity demo" width="100%"> |
| *(1440×900@2x, captured 2026-11-29) The reverse card in its "Edit parameters" state, examples page (in-card page 2/2): the button pair "Example A: 6M − 1 child 700k − health 500k" / "Example B: 6M − 0 kids − housing 1.2M" plus "Sync reserves and return assumptions with the basic mode"; clicking Example A fills the inputs in one click (total assets ¥6,000,000 / children's reserve ¥700,000 / health reserve ¥500,000, return assumptions synced to 4.5% − 2.0%) → investable assets ¥4,800,000, safe monthly spending ¥10,000, return-leverage years 4.8 (read them back in the "Results" state); the card's note lines state that the examples come from the original video's demonstration (illustrative, not official documents), and that for Example B the video claimed about 9,000/month (including an extra ~10% discount that could not be reconstructed) while this tool reports 10,000/month on the same basis, not adjusted to 9,000* | *(1440×900@2x, captured 2026-11-29) The output card's "Detailed breakdown ⇄ Monthly-expense sensitivity" slot switch set to sensitivity: a tornado chart sorted by deviation with the baseline reference line ¥1,635,200 and direction colors — the ±10% / ±20% / ±30% steps correspond to ±¥143,520 / ±¥287,040 / ±¥430,560 (= 2,990 × 48 × step), chart page 1/2 with the numeric rows on slot page 2; it quantifies "how appetite moves freedom": every 10% change in monthly expense moves the line by about ¥143,520; the reverse card below stays in its result state (¥1,800,000 / ¥3,750 / 4.8 years)* |

| Scenario share · One link carries every input | Preset profiles · Fill a lifestyle in one click (with the gauge ring) |
| --- | --- |
| <img src="docs/assets/en/demo-share.png" alt="Share link demo" width="100%"> | <img src="docs/assets/en/demo-presets.png" alt="Preset profiles and freedom gauge demo" width="100%"> |
| *(1440×900@2x, captured 2026-11-29) "Copy share link" at the bottom of the left column → the "Share link copied to the clipboard" notice in frame: all business inputs (UI preferences such as theme / language / currency excluded) are encoded into the URL hash — anyone opening the pasted link gets the same parameter set; corrupt or unknown versions fall back to defaults with a notice* | *(1440×900@2x, captured 2026-11-29; the frame-top banner is the app's explicit fallback notice "Viewport height is limited — compact layout engaged." — the profile's spending-mix block exceeds the 900-tier budget, a registered app behavior, not a defect) Clicking the "Single" profile fills monthly expense ¥4,500 and the ¥150,000 health reserve (Tier-1 city basis: rent ≈ 2,000 yuan/month) in one click, and the reference line updates to ¥2,310,000; read-only tags below show the spending mix (¥4,500 yuan/month in total: Food ¥1,500 / Housing ¥2,000 / Transport ¥400 / Communication ¥100 / Other ¥500); after entering ¥300,000 under "Existing assets (optional)", the ring beside the big number lights up at 13% (300,000 ÷ 2,310,000, percentage centered)* |

| Life timeline → Planning → Work-years · Forward run | Dark theme · Freedom-target default view |
| --- | --- |
| <img src="docs/assets/en/demo-accumulation.png" alt="Work-years simulation demo" width="100%"> | <img src="docs/assets/en/demo-dark-home.png" alt="Dark theme default view" width="100%"> |
| *(1366×768@2x, captured 2026-11-29; the same explicit fallback banner sits at frame top) The forward mode after a run, on the main-chart page of the results slot: 50 sampled paths + a median line + a dashed target rising with mean inflation, with the hover read-out bubble (year 20: target ¥2,429,821.18 / median ¥3,294,712.41 — target = 1,635,200 × 1.02²⁰, derived); the attainment probability, first-hit-year percentiles (P5–P95) and the terminal asset distribution readouts live on the results slot's other pages; the target rises with inflation and same-seed runs are reproducible* | *(1440×900@2x, captured 2026-11-29) The same default inputs (¥1,635,200 ≈ 1.635 million CNY): page background, three-layer surface materials, text tiers and semantic colors all switch to the dark token group; one click on the topbar theme button — see "Design System"* |

| Freedom-target default view (red-box annotated) | Risk lab simulation leaf (red-box annotated) |
| --- | --- |
| <img src="docs/assets/en/demo-home-annotated.png" alt="Annotated default view" width="100%"> | <img src="docs/assets/en/demo-montecarlo-annotated.png" alt="Annotated Monte Carlo screenshot" width="100%"> |
| *(1440×900@2x, captured 2026-11-29) Red boxes: the topbar tool group (currency / color-blind / language / theme) → the task switcher → the preset-profile row → the baseline output card (defaults: ¥1,635,200 ≈ 1.635 million CNY, with the coupled line "Every additional 480 saved buys 1 more of monthly spending.") → the reverse-estimation card ("results ⇄ edit parameters" dual state)* | *(1366×768@2x, captured 2026-11-29) Red boxes: the leaf switcher (Monte Carlo / Scenarios / Portfolio) → the chart slot as a whole (readout rows + 50 sampled paths + the median curve) → the bottom "Run simulation" dock; in-frame readouts under the default inputs (500,000 assets, annual spending ¥35,880, 4.5% ± 12%, inflation 2% ± 1%, 30 years, 5,000 paths, seed 42): 95th percentile ¥64,936.61, initial withdrawal rate 7.18%, final-year withdrawal percentiles ¥0 / ¥0 / ¥60,227.97* |

| Freedom target · Reverse card, result state | Life timeline → Assets → Loan calculator |
| --- | --- |
| <img src="docs/assets/en/demo-reverse.png" alt="Reverse estimation" width="100%"> | <img src="docs/assets/en/demo-loan.png" alt="Loan calculator" width="100%"> |
| *(1440×900@2x, captured 2026-11-29) The reverse card's default reading: investable assets ¥1,800,000 (total assets 2,000,000 − lifetime health reserve 200,000, children's reserve off) → safe monthly spending ¥3,750, return-leverage years 4.8 — the card's caliber note warns that the perpetual basis holds within the model's assumptions (returns always positive, spending rising with the model) and that real-world sequence risk can break it. Cf. Morningstar 2026: a 30-year horizon with a 90% success rate and 30%–50% equity portfolios gives a 3.9% starting safe withdrawal rate (fixed-real-spending baseline, excluding pensions and other external income; yearly figures have drifted between 3.3% and 4.0% with market assumptions), based on U.S. market assumptions and not a guarantee in any environment (the note is fixed card copy, shared with the Pro-mode reverse panel; this frame's viewport does not include the note row)* | *(1366×768@2x, captured 2026-11-29) The "Assets" group's "Loan calculator" chart slot on its amortization detail page (slot page 2/2, rows paged 1/2): 1,000,000 / 3.9% / 30 years, equal payment (annuity) at ¥4,716.68/month, with per-period principal / interest / remaining balance (period 1: ¥1,466.68 / ¥3,250.00 / ¥998,533.32 → period 6: ¥1,490.67 / ¥3,226.01 / ¥991,128.10); loan type is selectable and rates are meant to be entered from the latest market quotes; total interest and total repayment readouts live on slot page 1 (same panel in Pro mode: `?task=pro&panel=loan`)* |

| Life timeline → Assets → Buy and rent out (annual net cash flow waterfall page) | Life timeline → Tax estimation (China) |
| --- | --- |
| <img src="docs/assets/en/demo-rental.png" alt="Buy and rent out" width="100%"> | <img src="docs/assets/en/demo-tax.png" alt="Tax estimation" width="100%"> |
| *(1366×768@2x, captured 2026-11-29) Chart slot page 4/4, the waterfall chart: annual gross rent ¥48,000 → vacancy loss −¥2,400 → effective annual rent ¥45,600 → annual rent tax −¥2,280 → annual maintenance −¥15,000 → annual property fee −¥3,600 → annual loan payment −¥59,430.24 → annual net cash flow −¥34,710.24 (blue start / subtotal / end bars readable from zero, green-rise/red-fall deduction bars, dashed connectors carrying the running total); the caliber note "annual net cash flow = effective annual rent − rent tax − maintenance − property fee − other holding costs − annual loan payment; static payback = down payment ÷ annual net cash flow" renders with the chart; under the defaults (price 1,500,000, rent 4,000/month, 30% down, 3.9% rate, 30 years, 5% vacancy, etc.) the negative net cash flow is shown honestly in red* | *(1366×768@2x, captured 2026-11-29) The "Tax estimation" group's chart-slot result rows: 200,000/year income (input in the params slot) → taxable income ¥140,000 (= 200,000 − 60,000 standard deduction), annual tax ¥11,480, after-tax income ¥188,520, effective rate 5.74%; the note "Built-in simplified tax table, based on the 2025 public brackets; not tax advice"; the full source, conventions and quick-deduction table render with the panel and the "Multi-currency & region check" slot (same panel in Pro mode: `?task=pro&panel=tax`)* |

| Multi-currency (USD) | Mobile, 375 px |
| --- | --- |
| <img src="docs/assets/en/demo-currency-usd.png" alt="Currency switch" width="100%"> | <img src="docs/assets/en/demo-mobile-home.png" alt="Mobile view" width="100%"> |
| *(1440×900@2x, captured 2026-11-29) Switching the currency in the topbar (CNY → USD) updates every amount symbol and value app-wide (default-parameters demo: monthly expense 2,990 → $447.94, critical value → $244,975.85, exact-basis reference line $249,276.11, reverse card $269,665.2 / $561.8); a non-blocking conversion notice accompanies the switch (this frame was taken after the notice exited), inputs are entered in the display currency and written back to CNY automatically; all formulas are currency-agnostic* | *(375×812@2x, captured 2026-11-29) The 375 tier's single-leaf form: topbar tools pack and wrap, in-page slot switching (Freedom reference line / Base parameters / Copy share link), the ¥1,635,200 output card and its breakdown (paged 1/3) render as usual; amounts never break mid-figure, no horizontal overflow* |

| Life timeline → Assets → Buy and rent out · City group direct select (sample cities in small right-hand text) | After selecting "Intl · Global financial hubs" (group range + representative city + grading conventions) |
| --- | --- |
| <img src="docs/assets/en/demo-city-groups.png" alt="City group select" width="100%"> | <img src="docs/assets/en/demo-intl-global.png" alt="Global financial hubs selected" width="100%"> |
| *(1366×768@2x, captured 2026-11-29) The params slot's city-parameter page with the dropdown open: two groups — Chinese cities in four tiers (Tier-1 to Tier-4, sample cities in small text: Tier-1 Beijing / Shanghai, Tier-2 Chengdu, Tier-3 Zhuhai, Tier-4 Guilin); international cities are NOT forced onto the Chinese four-tier scale — they follow the GaWC 2024 classification (noted in the group header)* | *(1366×768@2x, captured 2026-11-29) Selecting a group shows: member cities (Tokyo / New York / London / Singapore / Dubai) with the reference gross rental yield range (2.7% – 8.4%, Numbeo, read 2026-11), a preset-currency notice (USD), representative-city (New York) defaults and the grading conventions (Chinese cities on the Tier-1–4 scale, international cities grouped by GaWC 2024)* |

| Interface language · Traditional Chinese (glyph-for-glyph) | Interface language · English |
| --- | --- |
| <img src="docs/assets/demo-lang-zh-hant.png" alt="Traditional Chinese interface" width="100%"> | <img src="docs/assets/demo-lang-en.png" alt="English interface" width="100%"> |
| *(1440×900@2x, captured 2026-11-29; interface-language captures live in the zh folder only) Traditional Chinese is a **glyph-for-glyph conversion** of Simplified (zh-Hant, a matter of glyphs, not regions), e.g. 參考線 / 每月開銷 / 實時, with no regional re-wording* | *(1440×900@2x, captured 2026-11-29) The full English interface (简体中文 / 繁體中文 / English switching, preference persisted, first visit follows the browser language)* |

| PWA install · manifest verification (DevTools, English UI) |
| --- |
| <img src="docs/assets/en/demo-install-pwa.png" alt="PWA install demo" width="100%"> |
| *(This capture dates from an earlier shell generation and was not re-captured this round — its subject is the manifest and SW configuration, independent of the UI shell's generation) DevTools "Application → Manifest" panel verifying the build output: Name 财富自由规划工具, Short name 财自规划, Start URL `./`, Display standalone; the manifest is single-language by design (lang zh-CN per docs/p4-spec.md §6.2), so its strings stay in Chinese while all in-app text follows the interface language; the handwritten service worker (`src/sw.ts`) pre-caches every local asset (WASM core included), so the app installed to the desktop / home screen runs offline; updates swap in silently (autoUpdate) with no prompt* |

> [!NOTE]
> The full screen-by-screen set lives in `docs/assets/`, with the English mirror in `docs/assets/en/` — all reproducible build-output captures. The five-task master set: workbench / workbench-flow / life-trajectory / life-events / risk-sim / risk-portfolio / risk-scenario / principles / principles-chain / pro (risk-scenario is the scenario leaf's saved state, archived under a second name identical to demo-scenarios.png); the interface-language captures (`demo-lang-*.png`) live in the zh folder only. A few legacy assets not referenced here (demo-formula-principles.png, demo-mobile-montecarlo.png and the zero-consumption export-png / keyboard / responsive-* / tornado / waterfall files) remain in the folder pending the next assets-cleanup round.

## ✨ Features

The interface follows a written design language — “Quiet Ledger” (静水账房, [docs/design-language.md](docs/design-language.md)): numerals set in tabular figures, hierarchy carried by hairline rules, the progress ring doubling as a gauge scale, and exactly one celebratory motion — a single pulse when the 100% mark is reached. This round's interaction upgrade keeps the same voice: output-card value changes carry a one-time tint fade to show what changed, eight headline numbers converge asymptotically (the Freedom-target hero figure and reverse card, plus the Pro-mode reverse / loan / rent-out / pension / Monte Carlo / work-years panels — every `useAnimatedNumber` call site is on record), four charts gain hover read-outs (the Monte Carlo main and fate charts, the work-years chart and the scenario overlay), and theme switching transitions as a circular reveal — every motion still degrades instantly under the system's reduced-motion preference.

| Feature | Status | Notes |
| --- | :-: | --- |
| 480 Rule baseline | ✅ Done | Multiplier and critical value update live; a real return rate ≤ 0 raises an explicit error instead of silently returning a number |
| Formula rationale and data sources | ✅ Done | Rationale archive (five entries, `?task=principles`): the "Formula & calibers" entry carries the formula derivation (assets = monthly expense × 12 ÷ r; at r = 2.5%, 12 ÷ 0.025 = 480); the "Assumption chain" entry (deposit posted rates → core inflation → social-security fund average 7.39% → enterprise annuity average 6.17% → combined fee drag → nominal / inflation assumptions → real return → multiplier 480, each row with source / year / terms and a three-level "officially verified / media-verified / video claim" tag); the "Data & sources", "Medical & evidence" and "Statement" entries carry the conversion anchors, average-consumption references (2025 national ¥2,456 / urban ¥2,989 per month), regional child-raising costs (original figures from the 2024 child-raising cost report), health-cost references and strict-vs-loose interpretation notes; "video claim" entries are labeled as such and never enter the computation |
| Reverse estimation | ✅ Done | Existing assets minus reserves → the monthly amount you can safely spend (perpetual-withdrawal basis + return-leverage years, noted in the panel) |
| Loan calculator | ✅ Done | Loan type selectable (rates to be entered from the latest market quotes); equal payment (annuity) / equal principal, per-period amortization schedule + total interest and total repayment |
| Buy and rent out | ✅ Done | Annual net cash flow + payback period; city parameters offer two direct-select groups: Chinese cities in **Tier-1 to Tier-4**, international cities grouped by **GaWC 2024** (not on the Chinese scale); selecting a group applies the representative city's parameters and shows member cities, the reference yield range and the grading conventions (data with source annotations) |
| Interface language | ✅ Done | **简体中文 / 繁體中文 / English** switching (preference persisted; first visit follows the browser language; component-library locale follows along) |
| Light / dark themes | ✅ Done | First visit follows the system preference; the topbar button toggles manually and persists (an explicit choice takes precedence over the system); page background, three-layer materials, charts and semantic colors all reskin; instant switching under the system "reduced motion" preference |
| Monte Carlo simulation | ✅ Done | 5,000 paths by default; fixed random seed, fully reproducible; depletion probability, median and 5/25/75/95 percentile terminal values + a 50-path sample chart |
| Preset profiles | ✅ Done | Four lifestyle presets (single renter / couple without kids / family with one child / frugal minimal) fill all base inputs in one click and show the spending mix as read-only tags; editing any input switches back to "Custom" |
| Freedom gauge | ✅ Done | With the optional "Existing assets" field filled in, an SVG progress ring (assets ÷ critical value, percentage centered) appears beside the big number; screen readers announce "Existing assets are about X% of the reference line" via aria |
| Work-years simulation | ✅ Done | Given after-tax monthly income and expense, simulates saving paths under nominal-return and inflation randomness: probability of reaching the goal, first-hit-year percentiles (P5–P95), terminal asset distribution and a 50-path chart; the target rises with inflation and same-seed runs are reproducible |
| Public pension estimate | ⚠️ Simplified | Simplified two-layer formula (basic pension + individual account) estimates the monthly pension at retirement from current/retirement age, contribution years and base index, an individual-account-balance estimate and the benefit-computation average wage; outputs an "adjusted reference line" — the expense share already covered by the pension no longer needs principal support; no year-by-year growth is assumed for the average wage or the base index, and no future appreciation for the account balance; the panel carries a fixed "simplified estimate, not social-security advice" notice |
| Historical bootstrap (Monte Carlo return mode) | ✅ Done | Return mode selectable: normal parameters (classic) or i.i.d. resampling with replacement from the real annual return series of CSI 300 / S&P 500 / CSI 300 Total Return / ChinaBond New Composite Wealth (keeps the real fat tails and skewness, ignores year order); statistics and chart conventions identical to the normal mode, same-seed runs reproducible |
| Dynamic withdrawal strategies (Monte Carlo) | ✅ Done | Three withdrawal rules selectable: fixed real spending (inflation-adjusted, default) / threshold band (±10% correction when the current rate drifts ±20% from the initial rate, no cuts in the final 15 years, inflation uplift frozen after a negative-return year — all tunable) / percentage-of-balance (annuitized to the horizon at a real-return assumption, optional floor & cap, depletion-proof by construction); terminal-year withdrawal percentiles quantify purchasing-power risk; same-seed reproducible |
| Sequence-of-returns comparison | ✅ Done | Deterministic simulation (no randomness) over the real CSI 300 / S&P 500 / CSI 300 Total Return / ChinaBond New Composite Wealth annual series: rolling start (each start backtested; best / median / worst terminal-value fate curves + window-count note) and reorder comparison (same series in original / ascending / descending order — geometric mean unchanged, terminal differences purely from order); inflation set to 0 (nominal = real); limited windows honestly labelled as illustrative |
| Scenario comparator | ✅ Done | Save all business inputs under a name (reusing the share-link encoding with version checks) into a local scenario library (up to 12), and compare key metrics side by side — freedom reference line, rental cash flow, pension, after-tax income, monthly saving (deterministic core re-runs per scenario, milliseconds) |
| Time lens (life timeline) | ✅ Done | The trajectory card carries a track (`role="slider"`, 44 px hit height): dragging snaps to the nearest year, ←/→ 1 year, PgUp/PgDn 5 years, Home/End to the ends, clamped to the horizon; milestone markers (pension-start solid dot / FI hollow dot / depletion tick) encode shape independently of color; readings index the in-memory timeline array — zero recomputation while dragging; digit keys 1–4/5 do not switch tasks while the track holds focus (same explicit-input exemption); zero-animation design, behavior identical under the reduced-motion preference |
| Life events (life timeline) | ✅ Done | The "Life events" group takes explicit add / edit / delete for three kinds — home purchase (single-year payment) / child birth (18 years from the birth year, cost sourced solely from the per-child raising cost behind "plan to have children", so editing that input moves every affected year) / health phase (age range × annual amount); amounts are base-period nominal values carried into the timeline withdrawals at each year's inflation, independent of the one-off reserves, with zero auto-seeding (no sample events, nothing pre-filled); the trajectory card gains purchasing-power attainment-rate and cumulative-gap rows ("not measured" when the domain is empty), and the lens track gains event markers (solid diamond and range bands, shape independent of color, read via the event-axis aria summary); share links (v5) and the scenario library carry events, and older-version links fall back to defaults with a notice |
| Formula breakdown (Freedom target) | ✅ Done | The "480 rule formula breakdown" row (A = 480X + KN + M + H): variable tokens roam with Tab, preview on 300 ms hover, lock on click / Enter, release on Esc with focus returned to the token, tap-to-lock on touch; locking statically outlines and bolds the matching input field (display-only — no parameter is modified); with "Plan to have children" off, the K/N tokens render disabled with a tooltip pointing to the switch, and the formula shape stays complete |
| Scenario overlay (Risk lab · scenario leaf) | ✅ Done | Toggle the overlay switch in the multi-scenario comparison and pick a scenario: baseline solid and scenario dashed lines (colored by the direction of difference) share one chart, aligned by age with no fake extension over short tails; the legend carries ▲▼ direction glyphs and the depletion year; recomputation runs on an independent 300 ms debounce (exactly two lifecycle calls in parallel, stale results dropped), and nothing is computed while the switch is off; the three-row hover bubble (baseline / scenario / delta) serves touch and screen readers as the fallback; Pro mode retains the same panel (the AdvancedPanel scenario entry) |
| Target-date reverse saving (work-years panel) | ✅ Done | Given a horizon, the closed-form solution (returns & inflation held at their means) back-solves the required monthly saving (negative = already ahead); one-click Monte Carlo verification gives the probability of reaching the goal within the horizon, noting volatility drag (median paths compound at the geometric mean) |
| Tornado & waterfall charts | ✅ Done | Expense sensitivity upgraded to a tornado chart (sorted by deviation + baseline reference line + direction colors, numeric rows kept beneath as the data-table alternative); rental annual breakdown gains a waterfall chart (gross rent → deductions → net cash flow bridge, three-role palette + dashed connectors, falls back to the detail table on narrow screens); all charts get dual-theme parameters and aria summaries; not-running states use the standard empty component |
| Expense sensitivity (appetite) | ✅ Done | The base output card's "Detailed breakdown ⇄ Monthly-expense sensitivity" slot switch reveals the reference line at ±10% / ±20% / ±30% monthly expense (a tornado chart sorted by deviation with the baseline reference line and direction colors; the numeric rows on slot page 2 serve as the data-table alternative), quantifying how appetite lifts the line |
| Scenario share link | ✅ Done | "Copy share link" encodes all business inputs (base / reverse / loan / rental / Monte Carlo / work-years / tax / progress ring / pension / life events) into the URL hash (versioned + base64url); opening the link restores them, corrupt or unknown versions fall back to defaults with a notice |
| Tax estimation | ⚠️ Simplified | Simplified 2025–2026 tax-year brackets for 8 countries/regions (China / UK / Japan / Singapore / Australia / Canada on the 2025 basis, US federal and Germany updated to 2026; the latest tax years of Japan / Singapore / Australia / Canada are verification-restricted and shown as archived); social contributions, itemized special deductions, local taxes etc. are **not** included |
| Multi-currency | ⚠️ Simplified | Online, live rates come from the free open.er-api.com endpoint (no key, timestamp shown); the **offline snapshot carries real values** (open.er-api.com, data as of 2026-11-20, checked 2026-11-21) (see known limitations) |
| Responsive design | ✅ Done | **P10 zero-scroll skeleton (100 dvh)**: the five task pages form a switch tree with equal-height slot swaps and in-page scrolling disabled as a fallback path (after the P16/P17 close-out the registered matrix — **11 real viewports × 3 languages × 2 themes × 5 tasks = 330 groups** — passes with zero failures, including the two acceptance floor tiers 320×568 and 1093×508, re-verified by `npm run check:zeroscroll -- --full`; close-out records in `docs/p16-report.md` and `docs/p17-report.md`, history in `docs/p10-spec.md`; viewports / languages beyond the content budget fall back through an explicit guard — the page root allows scrolling and a "Viewport too short — switched to a scrollable view." warning banner is shown, with no silent cropping); breakpoint matrix **375 / 640 / 768 / 1024 / 1440** (768 is the only hard breakpoint; the topbar's compact tier is field-measured up to 789.9): three-tier topbar packing (narrow tiers hide text labels visually while keeping screen-reader semantics and aria-labels; selects narrow and show short-form current values), the bottom dock is a static flex row (share link and the Monte Carlo "Run simulation" stay pinned in the natural thumb zone; sticky docking retired), narrow-screen tables keep a sticky first column + right-edge fade + swipe hint (horizontal dimension, orthogonal), the compact output card keeps its 56 px gauge ring below 640 while the sticky-state compact reduction retired in favor of slot swaps, three chart heights (240 / 280 / 320) plus a 200 px ≤480 tight tier and row-paged breakdown; touch-target rules: interactive controls at least 44 px (leaf switchers, segment bars, slot pagers, step bars, collapse headers, dock buttons and the lens track are all on the checklist), with a second confirmation before destructive actions such as scenario deletion |
| Color-blind-friendly palette | ✅ Done | A high-separation blue/orange pair replaces the green/red semantic colors (with per-theme adapted values) |
| PWA offline install | ✅ Done | The build ships a web app manifest and a handwritten service worker (`src/sw.ts`): all local assets are pre-cached (WASM core included), the app installs to the desktop / home screen and works offline; updates swap in silently (autoUpdate) — no update prompt, no interruption |
| Accessibility | ✅ Done | Keyboard-reachable: a "skip to main content" link, collapse-header focus rings, focusable field-tip icons that open their tooltip on focus; screen readers: banner / main / contentinfo landmarks, programmatic field–label association (aria-labelledby / describedby), polite announcements of settled results, charts with aria summaries and visible data tables; contrast audited at the AA threshold (body text ≥ 4.5:1) by a token-level script (`npm run check:a11y`), with the few light-theme semantic exemptions registered in the spec |
| Scenario export PNG | ✅ Done | The multi-scenario comparison exports its key-metric table as a PNG in one click (hand-drawn on a native Canvas, zero new dependencies); colors come from the currently active theme tokens (color-blind-friendly mode included) and labels follow the interface language; the button is disabled while no valid scenario exists |
| Accounts / cloud sync / live market data | ❌ Not built | Purely local static app — deliberately no backend; no market-data feeds |

> Input constraints: amounts 0 – 1,000,000,000 (integers, step 100), percentages 0.01% – 30%, path counts 1,000 – 20,000; invalid inputs raise explicit errors instead of being silently corrected. The newer withdrawal-strategy / sequence-risk / back-solve fields are validated against their own panel-annotated ranges and likewise raise explicit errors.

## 🧰 Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | React 18 + Vite 6 + TypeScript (`strict`) |
| UI components | `@arco-design/web-react` (component library, including its built-in icons) |
| State | zustand |
| Charts | self-developed zero-dependency SVG charts (Monte Carlo main chart, work-years simulation, rent-out waterfall, scenario overlay, monthly-expense sensitivity tornado; no third-party chart library — migrated away from Recharts in P19 ①) |
| i18n | i18next + react-i18next (three locale files with identical key sets) |
| Compute core | Rust → WASM (wasm-pack `--target web`, JSON in / JSON out): money math via `rust_decimal` (`arbitrary_precision` exact parsing, no f64 round-trips), amortization reference `rust_finprim`, sampling `rand` + `rand_distr` |

## 🚀 Quick Start

Prerequisites: Node.js ≥ 18 (with npm), the Rust toolchain with the `wasm32-unknown-unknown` target, and `wasm-pack` (`cargo install wasm-pack --locked`, or install from [rustwasm.github.io](https://rustwasm.github.io/wasm-pack/installer/)).

```bash
npm install
# Build the compute core (output goes to src/wasm/pkg/). Only the glue JS and type
# declarations are committed — the wasm binary is not; run this step first or the app cannot initialize
wasm-pack build src/wasm --target web --out-dir pkg --release
npm run dev       # dev server
```

Build and checks:

```bash
npm run build        # tsc --noEmit → optimize-wasm (wasm-opt size recovery + oscillation-cycle pinning) → vite build (into dist/)
npm run preview      # preview the production build
npm run check:all    # every gate in series (quick 90-group zero-scroll matrix, ≈7 min)
npm run check:all:full   # required before a release: full 330-group zero-scroll matrix, ≈20 min
npm run check:size   # size gate: dist total ≤ 2MB and largest .wasm ≤ 800KB; exits 1 on violation
cargo test --manifest-path src/wasm/Cargo.toml   # unit/integration tests of the compute core (97 tests)
```

> [!NOTE]
> The tests include two key regression locks: Monte Carlo output is **byte-identical for the same input + seed** (determinism), and the nominal-recursion closed form is checked against **known values**.

Gate list (each runnable as `npm run check:<name>`; `check:all` runs them serially and exits 1 on any failure or SKIPPED):

| Gate | What it guards |
| --- | --- |
| `check:size` | dist total ≤ 2MB and largest .wasm ≤ 800KB (incl. build-output integrity) |
| `check:currency` / `check:share` / `check:data` | currency-conversion samples, share-link v8 round trip (incl. rejection of old versions) + three-locale key-set parity, data-layer calibration assertions |
| `check:a11y` | token-level text contrast audit (body ≥ 4.5:1) |
| `check:lifecycle` | lifecycle engine worked examples L1–L13 (incl. the purchasing-power caliber, its floating-point tolerance, the depleting-plan contrast, the target-independence of timeline rows and a 50 ms performance ceiling — must run serially) |
| `check:paramsync` / `check:i18n` | shared-parameter single source of truth (incl. wiring anchors for cross-panel consumers); three-locale length budgets for single-line key copy |
| `check:naming` | forbidden-word scan over `src/` |
| `check:functional` / `check:motion` | functional correctness (about 76 assertions, including polling assertions whose count varies with convergence speed and two parameter-linkage contrasts — life trajectory and scenario comparison), P17 motion & interaction (46 assertions) — need a browser driver |
| `check:zeroscroll` | zero-scroll matrix (ten verdicts: page root / inner scroll / slot clipping / text intersection / occlusion / bubble pass-through …) — needs a browser driver |

> [!NOTE]
> The three behavioral gates (`functional` / `motion` / `zeroscroll`) print `SKIPPED` and exit 0 on machines without a browser driver (single-run semantics); the driver directory is set through the `WF_SWEEP_DRV` environment variable (an out-of-repo directory containing `playwright-core`). `check:all` treats `SKIPPED` as a failure by default, so "no driver" can never read as "all green".

## 🎨 Design System

The UI follows a build-ready design specification — full token values, component rules, the motion inventory, accessibility measurements and an itemized acceptance checklist live in [docs/design-spec.md](docs/design-spec.md). The specification's parameters are calibrated through a systematic cross-audit against mainstream industry design guidelines (process and recomputed values in [docs/design-research.md](docs/design-research.md)). Highlights:

- **Design tokens**: all styling is organized through `--wf-` CSS variables and `wf-` class prefixes, split into a theme-independent static layer (8-pt spacing, radii, type scale, motion durations and curves) and a dynamic layer that switches with the theme (page background, text tiers, materials, hairlines, shadows, focus rings, semantic colors, chart colors). The single source of truth lives in `src/data/defaults.ts` (light group `THEME` / dark group `THEME_DARK`, same keys, two value sets) and is injected into the document root at runtime; stylesheet defaults match the injected values key-for-key, and a first-frame guard script in `index.html` prevents theme flash.
- **Three-layer surface materials**: the topbar, the floating output card and overlays are each built from four elements — translucent background → backdrop blur + saturation → 1 px hairline → shadow tokens. Blur radius carries the layer semantics (identical values in both themes); plain content cards stay solid and do not participate in materials. Dark-mode material opacities are pinned by a worst-case underlying-content contrast rule — they are not free parameters.
- **Motion & touch**: motion exists only to make state changes perceptible — three duration steps (120 / 240 / 360 ms) and three curve families (standard / emphasis / asymptotic), all via tokens, with no bare literals inside components; entrance animations play once and at most two motions run simultaneously; press feedback (scale + opacity), `:focus-visible` rings with per-surface variants, and a 44 px minimum touch target.
- **Light / dark themes**: the first visit follows the system preference (`prefers-color-scheme`); the topbar button toggles manually and persists to localStorage — once chosen explicitly, the stored value takes precedence over the system; the `data-theme` attribute is always present and queryable, and the browser theme-color meta updates in sync. Dark adaptation of component-library surfaces (cards, popups) rides on the library's own theme mechanism, while the brand primary scale stays constant in both themes.
- **Accessibility & automatic degradation**: with the system "reduced motion" preference enabled, CSS transitions stop, numbers snap to their values, charts render without animation, and theme switching is instantaneous (CSS + JS channels). Text contrast is measured under both the resting composite background and the worst-case underlying-content calibers (every dark-mode token ≥ 4.5:1; existing light-mode semantic-color exemptions are registered honestly in the spec rather than passed off as compliant).

## 📦 Deploy to GitHub Pages

```bash
bash scripts/deploy.sh
```

The script runs, in order: `npm run build` → `cd dist && touch .nojekyll` → `git add -A && git commit` → `git push origin HEAD:gh-pages --force`. Implementation detail: `dist/` hosts an inner standalone git repository carrying the deployment snapshot (tree root = `index.html` + `.nojekyll`), so Pages' `/ (root)` setting works directly.

One-time GitHub Pages settings (repo Settings → Pages):

- **Source**: Deploy from a branch
- **Branch**: `gh-pages`
- **Folder**: `/ (root)`

> [!IMPORTANT]
> Before the first deploy, add a remote: `git remote add origin <your-repo-url>`. This repository **deliberately creates no `.github/workflows`** — deployment is done locally, entirely by the script.

## 📊 Data Sources & Conventions

| Data | Source | Year / verified | Conventions |
| --- | --- | --- | --- |
| China individual income tax | Individual Income Tax Law comprehensive rate table, Ministry of Finance / State Taxation Administration (as published by the Shanghai tax bureau) | extended into 2025, verified 2026-11 | 60,000 yuan/year standard deduction; the quick-deduction table is converted to an equivalent bracket progression; **excludes** special and itemized special deductions |
| US federal + 6 other tax regimes | IRS Rev. Proc. 2025-32, GOV.UK, Germany §32a EStG (2026 assessment-year formula), Japan NTA, IRAS, ATO, CRA | 2025–2026 (US/Germany 2026, others 2025) | Each table's `note` field records the local-currency basis and exclusions; the latest tax years of Japan / Singapore / Australia / Canada are verification-restricted and shown as archived |
| City rental yields | Numbeo city property pages (rolling 18-month window) | read 2026-11, base year 2025 | Gross yield (annual rent ÷ price); holding costs are market-convention estimates (see each city's `note`) |
| City grouping | China: organized from Yicai's City Business Attractiveness Rankings and common conventions (Tier-1 to Tier-4); international: GaWC (Globalization and World Cities Research Network) 2024 classification (not on the Chinese scale) | classified 2024, verified 2026-11 | Alpha++ and Alpha+ → global financial hubs; Alpha and below / unclassified → regional hubs; international cities use independent living-cost and tax conventions and are not compared head-to-head with Chinese cities |
| GDP per capita (PPP) / consumption share | World Bank API (NY.GDP.PCAP.PP.CD / NE.CON.PRVT.ZS) | GDP is 2025 values, consumption share still 2024 (snapshot 2026-11-11, re-verified 2026-11-25) | National basis, for scale reference only |
| Household consumption / Engel coefficient (China) | National Bureau of Statistics, "2025 household income and consumption expenditure" (published 2026-01-19, verified 2026-11-21) | 2025 | Urban per-capita consumption 35,869 yuan/year ≈ 2,989 yuan/month; national 29,476 yuan/year ≈ 2,456 yuan/month (monthly figures are the annual value ÷ 12, derived arithmetic; the default 2,990 monthly expense is rounded from the urban figure to the nearest ten) |
| Exchange rates | open.er-api.com free open endpoint (no key) | fetched live, timestamp shown on page | 8-second timeout; on failure/timeout falls back to the bundled snapshot labeled "offline snapshot" |

> Every dataset in `src/data/**` carries structured `source` / `year` / `note` fields that are shown on screen; code comments are the authoritative statement of each convention.

## ⚠️ Known Limitations & Implementation Notes

What this project **cannot do today, or simplifies on purpose** — please read before using:

> [!WARNING]
> **The Monte Carlo model assumes returns and inflation are normally distributed** — real markets have fat tails and volatility clustering, so extreme years are under-covered. The recursion is nominal-basis (assets × (1 + nominal return sample) − inflation-indexed spending; contract in `src/wasm/bridge.ts`, locked by closed-form regression tests); sampling uses f64 per statistical convention, while money inputs/outputs remain exact-parse.

> [!WARNING]
> **Tax tables are heavily simplified**: no social contributions/housing funds, no itemized special deductions, no local taxes or foreign national-insurance schemes — effective rates can deviate substantially from reality. The China table replaces quick-deduction amounts with an equivalent bracket progression (mathematically identical).

> [!WARNING]
> The offline exchange-rate snapshot **carries real values** (USD 0.149433 / EUR 0.136198 / GBP 0.113982 / JPY 23.877343 / HKD 1.172212 / CNY 1; open.er-api.com, data as of 2026-11-20): the multi-currency panel converts offline as usual; online it works (free endpoint, no key). A full snapshot is on the roadmap.

> [!NOTE]
> Rental yields and holding costs are **range and convention estimates**, not quotes; Engel coefficients differ widely across official definitions (China uses the eight-category food/tobacco/alcohol basis) and are annotated in the data layer — **do not compare them head-to-head**.

> [!NOTE]
> The "years sustainable" figure in reverse estimation is a **return-leverage convention** at a fixed real return rate (same origin as the 480 multiplier) — it does **not** mean "this money only lasts N years"; the panel copy explains further.

> [!NOTE]
> All defaults are reference conventions, not advice for any personal situation: monthly expense 2,990 (rounded from the NBS 2025 urban per-capita figure), 200k health reserve, 4.5% nominal / 2.0% inflation (planning assumptions, not literature-derived conclusions); **580k per child is the original video's sample value** (the 2024 China Fertility Cost Report's own figure averages 538k for ages 0–17, compared item by item in the Rationale archive's "Assumption chain" entry); adjust them to your own situation.

## 🗺 Roadmap

- [x] Fill in a complete offline exchange-rate snapshot (with timestamp and source annotation) — done (real snapshot, data as of 2026-11-20)
- [ ] More tax jurisdictions and city parameters, with an annual review mechanism — tax tables now cover 8 jurisdictions and city parameters are grouped by tier; the **annual review mechanism is still pending** (roadmap P23)
- [x] Result export (the scenario comparison table exports to PNG) — done
- [x] Optional historical-series calibration (a complementary view beyond the pure normal assumption) — done (historical bootstrap + sequence-risk comparison)
- [x] **Scenario table short-viewport clipping & English word-break fix (H-07 / M-16 / M-17 / L-16)**: shipped in P19 ⓪ — height-measured pagination, full narrow/mid/ultra-short/desktop-short lower-bound layout tuning, proper English word wrapping with single-line headers, DOM-attribute overflow sentinel, and 9-state automated regression gate (see [handover doc](docs/handover.md) §6.4)
- Next directions P18–P24 (correct & connect → free up size headroom → trust & portability → real-user validation → China retirement actuarial → deeper, explained models → verifiable trust), plus 10 decisions awaiting the owner, are in the [handover document](docs/handover.md) §9 (Chinese)

## 🧱 Project Structure

```
├── index.html                 # lang="zh-CN", title「财富自由规划工具」; first-frame theme guard (prevents flash)
├── scripts
│   ├── check-all.mjs          # serial entry point for every gate (npm run check:all / check:all:full)
│   ├── check-*.mjs            # 12 gate scripts: size / currency / share / data / a11y-contrast / lifecycle / param-sync / i18n-budget / naming / functional / p17-motion / zero-scroll
│   ├── zero-scroll-check.mjs  # zero-scroll verdict pipeline (ten verdicts + greedy leaf/slot traversal, driven by check-zero-scroll.mjs)
│   ├── optimize-wasm.mjs      # fixed build-chain step: wasm-opt size recovery + oscillation-cycle pinning (same commit → same bytes)
│   └── deploy.sh              # GitHub Pages deploy (gh-pages branch)
├── docs/                      # specs & reports (p0–p17-spec / report, research-*); handover.md = handover document (state / gate ledger / open items / roadmap, Chinese)
├── src
│   ├── App.tsx                # page shell (topbar / task area / disclaimer) + theme token injection + task routing
│   ├── main.tsx               # entry: async bootstrap of WASM init
│   ├── components
│   │   ├── BasicCalculator.tsx    # basic mode (480 Rule baseline, Freedom-target page L1/L2 body)
│   │   ├── FormulaAnatomyRow.tsx  # formula breakdown row (variable tokens → static field highlight, display-only)
│   │   ├── LifeTrajectoryCard.tsx # life-timeline reading card (unified lifecycle engine yearly readings)
│   │   ├── lens/LifeLensTrack.tsx # Time lens (track + per-year reading panel, embedded in the trajectory card)
│   │   ├── AdvancedPanel.tsx      # Pro mode (original 9 sub-panels in a Collapse shell, ?task=pro direct link)
│   │   ├── TaskSwitcher.tsx       # four-task switcher bar (role=tablist + roving tabindex)
│   │   ├── TaskPages.tsx          # Life-timeline page shell (five segments, hidden-not-unmounted)
│   │   ├── advanced/…             # reverse / loan / rent-out / monte carlo (incl. drawdown distribution & sequence-risk slot) / portfolio builder (incl. stress cards) / tax+multi-currency / work-years / pension / scenarios (incl. overlay chart) / formula rationale
│   │   └── fields.tsx / hooks.ts  # form fields; useFinanceCall & motion hooks
│   ├── i18n                   # react-i18next init + three locale files (zh-CN / zh-Hant / en)
│   ├── services
│   │   ├── finance.ts         # WASM call adapter (never throws; failures become structured errors) + the TS-side lifecycle engine (assembleTimeline / deriveTimelineSummary / derivePurchasingPower, converging in calcLifecycle)
│   │   ├── format.ts          # number/currency formatting
│   │   ├── rates.ts           # rate fetching (URL safety check + offline snapshot fallback)
│   │   └── routeState.ts      # task routing (?task= deep-link parsing + wf-route persistence; query channel orthogonal to the share hash)
│   ├── store/useCalculatorStore.ts
│   ├── data                   # types / defaults (incl. both theme token groups) / taxTables / rentParams / regional / portfolio
│   ├── styles/global.css      # token / material / dark-override / motion sections
│   └── wasm
│       ├── bridge.ts          # WASM interface contract (TS types, single source of truth)
│       ├── Cargo.toml         # finance-core crate definition
│       ├── src/               # lib.rs and compute modules (baseline/amort/rental/reverse/montecarlo/bootstrap/pension/tax/common/accumulation/withdrawal/sequence/portfolio/stress)
│       ├── tests/             # cargo integration tests
│       └── pkg/               # wasm-pack output: glue JS / d.ts committed, wasm binary not (generated by wasm-pack build)
└── vite.config.ts             # base:"./" for GitHub Pages relative paths
```

## 🙏 Acknowledgements

- **Inspiration video: [《你需要多少钱，才能财富自由？》 ("How much money do you need to be financially free?")](https://www.bilibili.com/video/BV1yUHP6rEYD/) (released 2026-10-24)** — the origin of this project's "480 Rule" baseline. All views and content of the video belong to its original publisher; this project is a learning implementation of the idea and is not affiliated with the video's creator.
- Open-source components: [@arco-design/web-react](https://github.com/arco-design/arco-design), [React](https://github.com/facebook/react), [i18next](https://github.com/i18next/i18next), [zustand](https://github.com/pmndrs/zustand), [rust_decimal](https://github.com/paupino/rust-decimal), [rust_finprim](https://github.com/daneski13/rust-finprim), [wasm-pack](https://github.com/rustwasm/wasm-pack) — see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for the full version and license list. Charts are self-developed zero-dependency SVG; no third-party chart library is used.
- Data: public statistics and institutional publications (see the data-sources table above).

## 📄 License

This project is released under the **[MIT License](LICENSE)** (Copyright (c) 2026 Rethymus). For the exact versions and licenses of the third-party open-source components this project depends on — including the frontend runtime dependencies bundled into `dist/` and the Rust crates compiled into the WASM module — see **[THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)**. The video content and third-party data remain the property of their respective rights holders, and any citation must follow the corresponding source's license and terms.

> [!IMPORTANT]
> This tool remains **for learning and personal planning reference only; it does not constitute investment, tax or legal advice.** Numbers can mislead — always combine them with your own situation and professional advice.

---

> [!WARNING]
> One more reminder: **this tool is based on public statistics and simplified assumptions; it is a planning reference only and does not constitute investment advice.** Numbers can mislead — always combine them with your own situation and professional advice.
