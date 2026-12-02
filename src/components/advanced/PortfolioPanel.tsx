/**
 * ⑤ 组合构建器（P12 §3.1 risk 页第三叶；docs/p12-spec.md §3.1-§3.4）：
 * - 固定区三行（A-9 实测裁决回填——规范 §3.2「读数行并入口径档」68px 静态估算在
 *   375 档放不下：SegBar 双档 150 + 口径 Tag 84 + 双读数 220 > 343 可用宽，拆行后
 *   由 zero-scroll sweep 终审）：口径档行（SegBar 双口径 + caliberTip FieldTip）/
 *   读数行（μ_p/σ_p）/ 应用钮行。应用 = 写 monteCarloInputs 两均值 + 置
 *   mcMeansSynced=false（解锁——组合应用值是用户显式输入面，不得被基线联动覆盖）
 *   + 切回模拟叶。口径档名即「口径 Tag」语义承载（选中档 = 当前读数口径，有意变更
 *   登记——独立 Tag 与切换控件并用在 375 档超单行预算）。
 * - SlotBox 槽内 3 页（SlotPager 既有原语，零新交互词汇）：P1 权重（四类 0–100
 *   整数步进 1 + Σ 实时校验行）/ P2 相关性（六格逐格钳制编辑区间 + 恢复默认 +
 *   样本量 FieldTip）/ P3 压力情景（三卡，§3.4 数据层锚点）。
 * - 纯前端即时计算（引擎聚合 μs 级，无防抖）；wasm 懒加载经 services/finance
 *   invoke 统一通道（FinanceResult 错误约定一致）。
 * - 历史复算口径门控：金/挂钩该口径不适用（无库内序列）——口径档切至「历史复算」
 *   且金/挂钩权重 > 0 时读数不适用（—）且应用禁用 + pf.histCaliberBlock（F5：双验收
 *   第 1 轮——原复用 pf.applyBootstrapBlock 系错状态归属，用户此刻不在自助模式；
 *   新键为「历史复算口径不适用」口径句）；金/挂钩权重 > 0 时自助模式应用钮禁用
 *   + pf.applyBootstrapBlock（§3.3 诚实边界）。
 * - 自助联合序列应用接线本轮缓置（engine aggregate_portfolio series 聚合 + 单测已
 *   全量落地；UI 侧联合序列无面板承载槽位——下轮随 sp500long 扩类一并登记接线）。
 */
import { useEffect, useMemo, useState } from "react";
import { Button, Typography } from "@arco-design/web-react";
import { useTranslation } from "react-i18next";
import {
  calcPortfolioAggregate,
  calcStressScenario,
} from "../../services/finance";
import type { FinanceResult } from "../../services/finance";
import type { PortfolioOutput, StressScenarioOutput } from "../../wasm/bridge";
import { formatNumber } from "../../services/format";
import {
  ASSET_CLASS_IDS,
  PORTFOLIO_CLASS_PARAMS,
  PORTFOLIO_CORR,
  PORTFOLIO_STRESS_CARDS,
} from "../../data/portfolio";
import type { AssetClassId, ClassParams, PortfolioInputs, StressCard } from "../../data/portfolio";
import { useCalculatorStore } from "../../store/useCalculatorStore";
import { FieldTip, NumberField } from "../fields";
import { FieldRow } from "../fields";
import { SegBar, SlotBox, SlotPager } from "../slots";

const { Text } = Typography;

/** 组合口径（规划假设 / 历史复算对照；键名与 PORTFOLIO_CLASS_PARAMS 两侧一致） */
type PortfolioCaliber = "plan" | "history";

/** 压力情景展示基数（元）：冲击年收益/恢复年数/MDD 均与资产规模无关（比值量），
 *  仅逐年路径值随规模缩放而本卡不渲染路径值——取 1,000,000 与 §1.4 手算对表同基 */
const STRESS_BASE_ASSETS = 1_000_000;

/** 四类权重标签键（pf.* 单行档；ASSET_CLASS_IDS 同序） */
const WEIGHT_LABEL_KEYS: Record<AssetClassId, string> = {
  stock: "pf.weightStock",
  bond: "pf.weightBond",
  gold: "pf.weightGold",
  linked: "pf.weightLinked",
};

/** 相关性格标签键（六格 id → pf.corr* 键） */
const CORR_LABEL_KEYS: Record<string, string> = {
  stockBond: "pf.corrStockBond",
  stockGold: "pf.corrStockGold",
  stockLinked: "pf.corrStockLinked",
  bondGold: "pf.corrBondGold",
  bondLinked: "pf.corrBondLinked",
  goldLinked: "pf.corrGoldLinked",
};

/** 压力卡读数（引擎量随权重变；数据层披露量恒定——§3.4 裁定） */
function StressCardView({ card, weights }: { card: StressCard; weights: PortfolioInputs["weightsPct"] }) {
  const { t } = useTranslation();
  const [result, setResult] = useState<FinanceResult<StressScenarioOutput> | null>(null);
  // 引擎卡（2008/2022）：权重/恢复输入变化即重算（μs 级确定性函数，无防抖）；
  // 2020 为数据层披露卡（不走引擎——评审 P1-2 修订：年度引擎下该情景无回撤，
  // 峰谷/月数非年度引擎可承载）
  const engineCard = card.recoveryMaxYears > 0;
  useEffect(() => {
    if (!engineCard) return;
    let alive = true;
    calcStressScenario({
      weightsPct: weights,
      shockReturnsPct: card.shockReturnsPct,
      recoveryAnnualRatePct: card.recoveryAnnualRatePct,
      maxRecoveryYears: card.recoveryMaxYears,
      currentAssets: STRESS_BASE_ASSETS,
    }).then((r) => {
      if (alive) setResult(r);
    });
    return () => {
      alive = false;
    };
  }, [engineCard, card, weights]);

  const pct = (v: number) => `${formatNumber(v, 2)}%`;
  return (
    <div className="wf-pf-card">
      <Text bold className="wf-pf-card-title">{t(`pf.stress${card.id.slice(1)}`)}</Text>
      {engineCard ? (
        result?.ok ? (
          <>
            <Text type="secondary">{t("pf.stressShock", { v: pct(result.data.shockYearReturnPct) })}</Text>
            {result.data.recoveryYears >= 0 ? (
              <Text type="secondary">{t("pf.stressRecover", { years: result.data.recoveryYears })}</Text>
            ) : (
              <Text type="secondary">
                {t("pf.stressUnrecovered", { gap: pct(card.gapFromPeakPct ?? 0) })}
              </Text>
            )}
          </>
        ) : (
          <Text type="secondary">{result ? result.error : "…"}</Text>
        )
      ) : (
        <>
          {/* 2020 披露卡：年内峰谷 + 恢复月数（A-9 实测收口：两读数并一行——键各自在位）
              + 年度口径对照必注（A-4；数据层常量） */}
          <Text type="secondary">
            {t("pf.stressPeakValley", { v: pct(card.intraYearPeakValleyPct) })}
            {" · "}
            {t("pf.stressRecoverMonths", { months: card.recoverMonths ?? 0 })}
          </Text>
          <Text type="secondary">
            {t("pf.stressAnnualCmp", {
              a: pct(card.annualContrastPct?.[0] ?? 0),
              b: pct(card.annualContrastPct?.[1] ?? 0),
            })}
          </Text>
        </>
      )}
    </div>
  );
}

export default function PortfolioPanel(props: { onApplyDone?: () => void }) {
  const { t } = useTranslation();
  const inputs = useCalculatorStore((s) => s.portfolioInputs);
  const setInputs = useCalculatorStore((s) => s.setPortfolioInputs);
  const returnMode = useCalculatorStore((s) => s.monteCarloReturnMode);
  const setMcMeansSynced = useCalculatorStore((s) => s.setMcMeansSynced);
  const setMonteCarloInputs = useCalculatorStore((s) => s.setMonteCarloInputs);

  const [caliber, setCaliber] = useState<PortfolioCaliber>("plan");
  const [page, setPage] = useState(0);

  const weightSum =
    inputs.weightsPct[0] + inputs.weightsPct[1] + inputs.weightsPct[2] + inputs.weightsPct[3];
  // 历史复算口径门控：金/挂钩该口径不适用（无库内序列）——权重 > 0 时读数不适用
  const histBlocked = caliber === "history" && (inputs.weightsPct[2] > 0 || inputs.weightsPct[3] > 0);
  // 自助模式门控：金/挂钩权重 > 0 时应用钮禁用（§3.3 诚实边界——无库内序列）
  const bootstrapBlocked =
    returnMode === "bootstrap" && (inputs.weightsPct[2] > 0 || inputs.weightsPct[3] > 0);

  /** 引擎聚合输入（即时计算）：历史口径金/挂钩参数为 null（无库内序列）——占位
   *  μ=0/σ=1 承载（histBlocked 已在读数与应用侧短路，权重 > 0 时不可达，占位值
   *  不进任何有效数值路径）；相关小数 → 百分点刻度（−0.42 → −42） */
  const engineInput = useMemo(() => {
    const group: Record<AssetClassId, ClassParams | null> = PORTFOLIO_CLASS_PARAMS[caliber];
    return {
      weightsPct: inputs.weightsPct,
      corrPct: inputs.corrPct.map((r) => Math.round(r * 100)) as [number, number, number, number, number, number],
      muPct: ASSET_CLASS_IDS.map((id) => group[id]?.muPct ?? 0) as [number, number, number, number],
      sigmaPct: ASSET_CLASS_IDS.map((id) => group[id]?.sigmaPct ?? 1) as [number, number, number, number],
    };
  }, [caliber, inputs.weightsPct, inputs.corrPct]);

  const [agg, setAgg] = useState<FinanceResult<PortfolioOutput> | null>(null);
  useEffect(() => {
    let alive = true;
    calcPortfolioAggregate(engineInput).then((r) => {
      if (alive) setAgg(r);
    });
    return () => {
      alive = false;
    };
  }, [engineInput]);

  const mu = histBlocked ? null : agg?.ok ? agg.data.muPPct : null;
  const sigma = histBlocked ? null : agg?.ok ? agg.data.sigmaPPct : null;

  /** 应用：μ_p/σ_p 写入 MC 两均值 + 解锁基线联动（显式输入面不回写）+ 切回模拟叶 */
  const applyToSimulation = () => {
    if (mu === null || sigma === null) return;
    setMonteCarloInputs({ nominalReturnMeanPct: mu, nominalReturnStdPct: sigma });
    setMcMeansSynced(false);
    props.onApplyDone?.();
  };

  const setWeight = (idx: number, v: number) => {
    const next = [...inputs.weightsPct] as PortfolioInputs["weightsPct"];
    next[idx] = v;
    setInputs({ weightsPct: next });
  };

  return (
    <div>
      {/* 口径档行：双口径 SegBar（切换即重算；既有交互词汇）+ 最重警示句 FieldTip。
          口径档名即「口径 Tag」语义（选中档 = 当前读数口径——有意变更登记见文件头） */}
      <div className="wf-pf-readout">
        <SegBar
          name="wf-pf-caliber"
          ariaLabel={t("pf.title")}
          value={caliber}
          onChange={(v: string) => setCaliber(v as PortfolioCaliber)}
          options={[
            { value: "plan", label: t("pf.caliberPlan") },
            { value: "history", label: t("pf.caliberHist") },
          ]}
        />
        <FieldTip text={t("pf.caliberTip")} />
      </div>
      {/* 读数行：μ_p/σ_p（组合聚合即时读数）+ aria 播报（落定值绑定，防噪三规则） */}
      <div className="wf-pf-readout" aria-live="polite" aria-atomic="true">
        <span className="wf-sr-only">
          {t("pf.doneAria", { mu: mu === null ? "—" : formatNumber(mu, 2), sigma: sigma === null ? "—" : formatNumber(sigma, 2) })}
        </span>
        <Text className="wf-pf-stat">
          <span className="wf-pf-stat-label">{t("pf.expReturn")}</span>
          <b>{mu === null ? "—" : `${formatNumber(mu, 2)}%`}</b>
        </Text>
        <Text className="wf-pf-stat">
          <span className="wf-pf-stat-label">{t("pf.vol")}</span>
          <b>{sigma === null ? "—" : `${formatNumber(sigma, 2)}%`}</b>
        </Text>
        {histBlocked ? <Text type="secondary" className="wf-pf-block-note">{t("pf.histCaliberBlock")}</Text> : null}
      </div>
      <SlotBox height={200}>
        <div className="wf-slot-body">
          {page === 0 ? (
            <>
              {/* P1 权重：四类 0–100 整数步进 1（§1.1 百分点整型域同款）+ Σ 实时校验行 */}
              <FieldRow className="wf-slot-row">
                {ASSET_CLASS_IDS.map((id, idx) => (
                  <NumberField
                    key={id}
                    md={12}
                    xs={12}
                    label={t(WEIGHT_LABEL_KEYS[id])}
                    value={inputs.weightsPct[idx]}
                    onChange={(v) => setWeight(idx, v)}
                    limit={{ min: 0, max: 100, step: 1, precision: 0 }}
                    suffix="%"
                  />
                ))}
              </FieldRow>
              <Text type={weightSum === 100 ? "success" : "error"} className="wf-pf-sum">
                {weightSum === 100
                  ? t("pf.weightSumOk")
                  : t("pf.weightSumErr", { sum: formatNumber(weightSum, 1) })}
              </Text>
            </>
          ) : page === 1 ? (
            <>
              {/* P2 相关性：六格逐格钳制编辑区间 + 恢复默认（A-9 实测收口：恢复钮并入
                  分页器行——独立钮行 44px 使 375×667 en 档 344>307 静默裁切）+ 样本量
                  FieldTip（§3.4 区间表） */}
              <div className="wf-pf-corr-head">
                <span className="wf-pf-corr-head-label">
                  <Text bold>{t("pf.corrTitle")}</Text>
                  <FieldTip text={t("pf.corrTip")} />
                </span>
              </div>
              <FieldRow className="wf-slot-row wf-pf-corr">
                {PORTFOLIO_CORR.map((entry, idx) => (
                  <NumberField
                    key={entry.id}
                    md={12}
                    xs={12}
                    label={t(CORR_LABEL_KEYS[entry.id])}
                    value={inputs.corrPct[idx]}
                    onChange={(v) => {
                      const next = [...inputs.corrPct] as PortfolioInputs["corrPct"];
                      next[idx] = v;
                      setInputs({ corrPct: next });
                    }}
                    limit={{ min: entry.min, max: entry.max, step: 0.01, precision: 2 }}
                  />
                ))}
              </FieldRow>
              <div className="wf-pf-corr-foot">
                <SlotPager label={t("pf.title")} total={3} page={page} onPage={setPage} />
                <Button
                  size="small"
                  className="wf-pressable"
                  onClick={() =>
                    setInputs({ corrPct: PORTFOLIO_CORR.map((c) => c.default) as PortfolioInputs["corrPct"] })
                  }
                >
                  {t("pf.corrReset")}
                </Button>
              </div>
            </>
          ) : (
            <>
              {/* P3 压力情景：三卡（2008/2022 引擎卡随权重变；2020 数据层披露卡）+ 口径句 */}
              <div className="wf-pf-corr-head">
                <Text bold>{t("pf.stressTitle")}</Text>
              </div>
              {PORTFOLIO_STRESS_CARDS.map((card) => (
                <StressCardView key={card.id} card={card} weights={inputs.weightsPct} />
              ))}
              {/* P16 §2.2-1 紧矮档（320×568）：口径句可见文案在 ≤479.9 档转视觉隐藏
                  （global.css .wf-pf-note 紧矮档块——读屏可达零丢失，判定⑧⑨视觉隐藏
                  载体豁免在册；≥480 宽档可见不变，AccumulationPanel wf-sr-only 先例
                  同机制） */}
              <Text type="secondary" className="wf-pf-note">{t("pf.stressNote")}</Text>
            </>
          )}
          {page !== 1 ? <SlotPager label={t("pf.title")} total={3} page={page} onPage={setPage} /> : null}
        </div>
      </SlotBox>
      {/* 应用钮行：写 MC 两均值 + 解锁基线联动 + 切回模拟叶；门控态禁用 */}
      <div className="wf-mc-actions">
        <Button
          type="primary"
          className="wf-pressable"
          disabled={mu === null || sigma === null || bootstrapBlocked}
          onClick={applyToSimulation}
        >
          {t("pf.apply")}
        </Button>
        {bootstrapBlocked ? <Text type="secondary">{t("pf.applyBootstrapBlock")}</Text> : null}
      </div>
    </div>
  );
}
