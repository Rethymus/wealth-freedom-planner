/**
 * 人生轨迹读数卡（docs/p8-spec.md §4；P8 最小面）。
 * 纯读数卡（D9 同构：无参数输入控件，P5.1 V1「输出卡纯读数」口径延伸；WF-04 T1
 * 时间透镜为时间维度的只读检视控件——零 store 写入、零参数修改，仅选择读数行，
 * 「无参数输入控件」语义不破，「无控件」字面经 wf04-spec §4 条 10 口径精确化）；
 * 一次 calcLifecycle 调用覆盖全周期（验收 ⑦①「同资料单次」），输入全部来自既有
 * store 切片（零新切片、零新必填用户输入）；monthsDivisor 经 effectiveMonthsDivisor
 * 联动口径入链（store buildShareState 同源函数，禁两处内联重推——p8-spec §4.2）。
 * 宪法约束（§5 红线）：零新动效、零新视觉令牌、零新签名元素（design-language §5.1
 * 本轮零申请）；数值行沿用 S3 等宽字排（global.css tabular-nums 既有规则）；
 * 金额全部经 useMoney().money() 币种换算（先例 PensionPanel.tsx:35-36）；
 * 时间透镜（WF-04 T1）经同一 timeline 数组引用嵌入——零新增调用点。
 */
import { Alert, Descriptions, Spin, Tag, Tooltip, Typography } from "@arco-design/web-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { calcBaseline, calcLifecycle } from "../services/finance";
import { formatNumber } from "../services/format";
import { effectiveMonthsDivisor, LIFE_TABLE_READY, survivalProbability } from "../data/pensionParams";
import { effectiveAccumulationSim } from "../store/effectiveInputs";
import { useCalculatorStore } from "../store/useCalculatorStore";
import LifeLensTrack from "./lens/LifeLensTrack";
import { SlotBox, SlotPages, SlotPager } from "./slots";
import { useFinanceCall, useIsNarrowViewport, useMoney } from "./hooks";

const { Text } = Typography;

export default function LifeTrajectoryCard() {
  const { t, i18n } = useTranslation();
  const baseline = useCalculatorStore((s) => s.baselineInputs);
  const accSlice = useCalculatorStore((s) => s.accumulationInputs);
  const accExpenseSynced = useCalculatorStore((s) => s.accExpenseSynced);
  const accMeansSynced = useCalculatorStore((s) => s.accMeansSynced);
  const accTargetSynced = useCalculatorStore((s) => s.accumulationTargetSynced);
  /** 接管复核 H-06（2026-12-05）：此前本页直接读 accumulationInputs 原始切片，绕过了默认
   *  锁定的单源同步——在自由刻度改每月开销 / 回报 / 通胀，本页仍按面板旧值算（默认态
   *  两边数值恰好相等，所以一直没暴露）。现与打工积累面板「显示 / 运行同源」：锁定键取
   *  核心参数，解锁后取面板值。useMemo 保持引用稳定——useFinanceCall 的 deps 按引用比较。 */
  const accumulation = useMemo(
    () => effectiveAccumulationSim(accSlice, baseline, { expense: accExpenseSynced, means: accMeansSynced }),
    [accSlice, baseline, accExpenseSynced, accMeansSynced],
  );
  const pension = useCalculatorStore((s) => s.pensionInputs);
  const monthsSynced = useCalculatorStore((s) => s.pensionMonthsSynced);
  const loan = useCalculatorStore((s) => s.loanInputs);
  const rental = useCalculatorStore((s) => s.rentalInputs);
  /** P9 事件切片：编辑器写 store 即经本 deps 项触发重算（hook 调用数不变、无新 calc* 调用） */
  const lifeEvents = useCalculatorStore((s) => s.lifeEvents);
  const displayCode = useCalculatorStore((s) => s.currency.display);
  /** 金额展示绑定：读数卡 7 读数中全部金额经展示币种换算（§4.1 形态约束） */
  const { money, moneyFixed } = useMoney(displayCode);
  /** 窄视口 / workbench 下 Descriptions 布局与既有面板同构（PensionPanel 同参数） */
  const isNarrow = useIsNarrowViewport();
  /** 计发月数联动：与 PensionPanel / 分享链接同一口径函数（禁两处内联重推） */
  const effectiveMonths = effectiveMonthsDivisor(pension.monthsDivisor, pension.retireAge, monthsSynced);

  /** P8 唯一新增调用点（§4.4：hook 调用 8 → 9 处；防抖口径与既有面板一致 300 ms；
   *  P9：deps 六 → 七项 + lifeEvents，calcLifecycle 入参携事件切片——opts 不传（缺省
   *  = 现状口径逐位一致，p9-spec §2.2-1）。
   *  H-06：目标值联动——accumulationTargetSynced（默认锁定）时取自由刻度参考线的实时值，
   *  与 AccumulationPanel 的 effectiveTarget 同口径；此前 FI 首达年按面板旧目标值判定。 */
  const { loading, result } = useFinanceCall(
    async () => {
      const ref = accTargetSynced ? await calcBaseline(baseline) : null;
      const targetValue = ref?.ok ? ref.data.criticalValue : accumulation.targetValue;
      return calcLifecycle({
        base: baseline,
        accum: { ...accumulation, targetValue },
        pension: { ...pension, monthsDivisor: effectiveMonths },
        loan,
        rental,
        lifeEvents,
      });
    },
    [baseline, accumulation, accTargetSynced, pension, monthsSynced, loan, rental, lifeEvents],
    { debounceMs: 300 },
  );

  const data = result?.ok === true ? result.data : null;
  const serviceError = result && !result.ok ? result.error : null;
  const summary = data?.summary ?? null;
  const lastRow = data && data.timeline.length > 0 ? data.timeline[data.timeline.length - 1] : null;
  const startRow = data?.timeline.find((row) => row.pensionStart) ?? null;
  /** L3 读数区窄档分页（<768 纵排 2 行/页 × 3 页防标签逐字折行爆高；≥768 横排 2 对/行单页） */
  const readPaged = isNarrow;
  const [readPage, setReadPage] = useState(0);
  /** P9 购买力指标（§3.2）：哨兵 −1（域空未度量）与缺口行统一呈现 ppNotMeasured——
   *  域空缺口 0 以「未度量」承载，不以 ¥0.00 冒充无缺口 */
  const pp = summary?.purchasingPower ?? null;
  /** P9 事件轴汇总：遍历 timeline[].events 生成逐事件文案（kind ＋ year；金额不进 aria
   *  汇总行——逐年面板 withdrawal 读数已承载，避免 aria 冗长）。事件 ≤ 20 条且育儿区间
   *  ≤ 18 行 ⇒ 标记总数有界（20×18+20 上界 ~380 条，pathological 上界已封顶） */
  const eventMarks = data
    ? data.timeline.flatMap((row) =>
        row.events.map((ev) =>
          ev.kind === "homePurchase"
            ? t("life.eventMarkHome", { year: ev.year })
            : ev.kind === "childBirth"
              ? t("life.eventMarkChild", { year: ev.year })
              : t("life.eventMarkHealth", { year: ev.year }),
        ),
      )
    : [];
  const eventKinds = data
    ? new Set(data.timeline.flatMap((row) => row.events.map((ev) => ev.kind)))
    : new Set<string>();
  /** FI 首达行（fiFirstYear ≥ 1 时取对应行年龄；0 = 期初已达标、−1 = 未达成无对应行） */
  const fiRow = data && summary && summary.fiFirstYear >= 1 ? data.timeline[summary.fiFirstYear - 1] : null;
  const fiValue =
    summary === null
      ? "—"
      : summary.fiFirstYear < 0
        ? t("life.fiNotReached")
        : summary.fiFirstYear === 0
          ? t("life.fiAtStart")
          : `${formatNumber(summary.fiFirstYear, 0)} ${t("units.yearUnit")} · ${fiRow ? `${formatNumber(fiRow.age, 0)} ${t("units.ageUnit")}` : "—"}`;
  const probabilityText = (p: number) => `${formatNumber(p * 100, 1)}%`;
  /** P22-B B1 档 b「到龄生存概率」（INFO 级并置读数，p22b-spec §2.4）：耗尽年处
   *  「同龄生存概率」男/女双值并置——宿主无性别输入，性别组是 PensionPanel 本地态
   *  且隐私裁定不提升入 store（红线 ③），双值并置零裁定成本；行龄式
   *  currentAge + depletedYear − 1 与 L1 行龄断言同源（check-lifecycle.mjs 29 + t 区）。
   *  只读展示零算路——消费既有 summary.depletedYear，不改任何计算（check-lifecycle
   *  零 diff）；表置空态（补采前）LIFE_TABLE_READY = false → NaN → 零渲染；
   *  未耗尽（depletedYear = −1 / 0）同样零渲染。 */
  const lifeSurvivalRow = (() => {
    if (!summary || summary.depletedYear < 1 || !LIFE_TABLE_READY) return null;
    const toAge = pension.currentAge + summary.depletedYear - 1;
    const pMale = survivalProbability("male", pension.currentAge, toAge);
    const pFemale = survivalProbability("female", pension.currentAge, toAge);
    if (!Number.isFinite(pMale) || !Number.isFinite(pFemale)) return null;
    return (
      <div>
        <Text type="secondary" className="wf-nowrap">
          {t("life.survivalAtDepleted", { pMale: probabilityText(pMale), pFemale: probabilityText(pFemale) })}
        </Text>
      </div>
    );
  })();
  /** L3 读数 5 行（骨架修复轮：<768 抽 2 行/页 × 3 页；≥768 全量单页） */
  const readRows = summary
    ? (() => {
        const all = [
          {
            label: t("life.fiFirstYear"),
            value: <span className="wf-nowrap">{fiValue}</span>,
          },
          {
            label: t("life.bridgeYears"),
            value: <span className="wf-nowrap">{`${formatNumber(summary.bridgeYears, 0)} ${t("units.yearUnit")}`}</span>,
          },
          {
            label: t("life.bridgeFunding"),
            value: <span className="wf-nowrap">{money(summary.bridgeFundingNeeded)}</span>,
          },
          {
            label: t("life.pensionMonthly"),
            value: (
              <div>
                <Text bold className="wf-nowrap">
                  {money(summary.pensionMonthly)}
                </Text>
                {startRow ? (
                  <div>
                    <Text type="secondary" className="wf-nowrap">
                      {t("life.pensionStartAt", { year: startRow.year, age: startRow.age })}
                    </Text>
                  </div>
                ) : null}
              </div>
            ),
          },
          {
            label: t("life.finalAssets"),
            value: (
              <div>
                <Text bold className="wf-nowrap">
                  {lastRow ? money(lastRow.closingAssets) : "—"}
                </Text>
                <div>
                  <Text type="secondary" className="wf-nowrap">
                    {summary.depletedYear >= 1
                      ? t("life.depletedAt", { year: summary.depletedYear })
                      : t("life.survived")}
                  </Text>
                  {/* P22-B B1 档 b：耗尽年同龄生存概率并置行（男/女双值——生命表口径，
                      置空态/未耗尽零渲染；伴随读数不进任何计算路径） */}
                  {lifeSurvivalRow}
                </div>
              </div>
            ),
          },
        ];
        return readPaged ? all.slice(Math.min(readPage, 2) * 2, Math.min(readPage, 2) * 2 + 2) : all;
      })()
    : [];

  return (
    <div>
      {/* V-F1（P8.1）：卡头重复口径注已删——caliberNote 唯一承载为槽内 12px caption
          触发器（tooltip 挂全文 caliberTooltip），宪法 §3.1 口径注档位 + §1.3 反冗长 */}

      {/* 运行区：无按钮；防抖计算中在结果区头部显示小型旋转器（PensionPanel 同款） */}
      {loading ? <Spin size={14} /> : null}

      {serviceError ? <Alert type="error" style={{ marginTop: 4 }} content={serviceError} /> : null}

      {/* P10 §1.2 L3 读数区：Descriptions 前 5 行（fi 首达 / 桥接两行 / 养老金 / 期末资产）
          ——购买力与存续续读行随槽内两列网格承载（信息路径零丢失，行项登记）。
          骨架修复轮：<768 纵排 2 行/页 × 3 页（320 档 5 行 331px 超页预算的收口） */}
      {summary ? (
        <>
          {/* P16 主会话裁决 2026-12-03 #7：≥768 改 column={2}（每行两组「标签|值」相邻成对，
              消除原单列空白中列，5 行压为 3 行）；375×667 非深矮窄档水平 1 列单页全显（3→1 页）；
              360/320 深矮窄档保持纵排 2 行/页 × 3 页保零滚 */}
          <Descriptions
            border
            size="small"
            className="wf-life-desc"
            style={{ marginTop: 4, opacity: loading ? 0.45 : 1 }}
            layout={readPaged ? "vertical" : "horizontal"}
            column={isNarrow ? 1 : 2}
            tableLayout={isNarrow ? "auto" : "fixed"}
            data={readRows}
          />
          {readPaged ? (
            <SlotPager label={t("life.trajectoryTitle")} total={3} page={Math.min(readPage, 2)} onPage={setReadPage} />
          ) : null}
        </>
      ) : null}

      {/* P10 §1.2 L5 槽（下限 200；flex 填充页内剩余空间）：透镜全件（轨 + 刻度 +
          读数面板，交互态共享 sel）+ 续读两列（购买力两行 / 存续双指标）+ 事件标记轴 +
          口径注。P16 §7-2 R1 分页律（2026-12-04）：退役「≥1200 恒单页 / 其余恒两页」
          静态切页，改量测装页（SlotPages）——按该视口实际可用高度贪心并页（N 最小），
          内容高于槽的静默裁切由分页消化（②′收口；375×667 en 续读页 413>338 实测）；
          未就绪整块不渲染不占位 */}
      {summary && data && data.timeline.length > 0 ? (
        <SlotBox height={200}>
          <SlotPages
            label={t("life.trajectoryTitle")}
            remeasureKey={`${loading ? 1 : 0}${summary ? 1 : 0}|${i18n.language}|${displayCode}`}
            blocks={[
              {
                key: "lens",
                content: (
                  <div style={{ opacity: loading ? 0.45 : 1 }}>
                    <LifeLensTrack
                      timeline={data.timeline}
                      fiFirstYear={summary.fiFirstYear}
                      depletedYear={summary.depletedYear}
                      money={money}
                      moneyFixed={moneyFixed}
                    />
                  </div>
                ),
              },
              {
                // 读数 7：事件标记轴（P9 起 events[] 非空）——紧随透镜（R1：透镜页余量
                // 承载事件轴，避免单透镜页非末页 >40% 空白）。非视觉替代文本：容器 role="img" +
                // aria-label 汇总标记（§5 红线 3）；P9 事件轴 aria 汇总行（金额不进 aria）。
                // L-03（2026-12-09）去重：「养老金起领」chip 与其后「第 X 年起领（Y 岁）」
                // 语义重复，只保留信息更全的 pensionStartAt 文本一处（chip 零信息损失，
                // 伴生的 marginLeft: 8 一并退役）；pensionStartMark 键仍由透镜面板逐年
                // chip（LifeLensTrack）消费，键不退役。事件种类 Tag 为菱形/区间带图例，
                // 与养老金句不同义，保留。
                key: "axis",
                content: startRow ? (
                  <div
                    role="img"
                    aria-label={`${t("life.timelineLabel")}：${t("life.pensionStartAt", { year: startRow.year, age: startRow.age })}${eventMarks.length > 0 ? `；${t("life.eventsAxisLabel")}：${eventMarks.join("；")}` : ""}`}
                  >
                    <Text type="secondary" className="wf-nowrap">
                      {t("life.pensionStartAt", { year: startRow.year, age: startRow.age })}
                    </Text>
                    {eventKinds.has("homePurchase") ? <Tag style={{ marginLeft: 4 }}>{t("life.eventKindHome")}</Tag> : null}
                    {eventKinds.has("childBirth") ? <Tag style={{ marginLeft: 4 }}>{t("life.eventKindChild")}</Tag> : null}
                    {eventKinds.has("healthPhase") ? <Tag style={{ marginLeft: 4 }}>{t("life.eventKindHealth")}</Tag> : null}
                  </div>
                ) : null,
              },
              {
                key: "extra",
                content: (
                  <div className="wf-lens-extra-grid">
                    <div className="wf-lens-extra-cell">
                      <div className="wf-lens-cap">
                        {/* P9 购买力达标率行（插值支取年数；metShare = −1 域空显「未度量」） */}
                        {t("life.ppMetLabel", { count: summary.purchasingPower.withdrawalYears })}
                      </div>
                      <Text bold className="wf-nowrap">
                        {summary.purchasingPower.metShare >= 0
                          ? probabilityText(summary.purchasingPower.metShare)
                          : t("life.ppNotMeasured")}
                      </Text>
                    </div>
                    <div className="wf-lens-extra-cell">
                      <div className="wf-lens-cap">{t("life.ppGapLabel")}</div>
                      <Text bold className="wf-nowrap">
                        {pp !== null && pp.withdrawalYears > 0 ? money(pp.cumulativeGap) : t("life.ppNotMeasured")}
                      </Text>
                    </div>
                    <div className="wf-lens-extra-cell">
                      <div className="wf-lens-cap">
                        {/* 存续双指标（引用口径）：标签复用既有 accumulation 键值作 {{label}} */}
                        {t("life.sameSeedRef", { label: t("accumulation.fiLabel") })}
                      </div>
                      <Text bold className="wf-nowrap">{probabilityText(summary.survival.fiProbability)}</Text>
                    </div>
                    {summary.survival.sustainYears > 0 ? (
                      <div className="wf-lens-extra-cell">
                        <div className="wf-lens-cap">
                          {t("life.sameSeedRef", { label: t("accumulation.sustainedLabel") })}
                        </div>
                        <Text bold className="wf-nowrap">{probabilityText(summary.survival.sustainedProbability)}</Text>
                      </div>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "caliber",
                // 口径注全文 tooltip（§4.3）：caliberNote 唯一可见承载（P8.1 V-F1）
                content: (
                  <Tooltip content={<div style={{ maxWidth: 420 }}>{t("life.caliberTooltip")}</div>}>
                    <Text
                      type="secondary"
                      className="wf-panel-note wf-life-caliber"
                      style={{ display: "inline-block", marginTop: 4 }}
                    >
                      {t("life.caliberNote")}
                    </Text>
                  </Tooltip>
                ),
              },
            ].filter((b) => b.content !== null)}
          />
        </SlotBox>
      ) : null}
    </div>
  );
}
