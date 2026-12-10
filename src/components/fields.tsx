/**
 * 统一的数值输入字段：限额一律来自 src/data/defaults.ts 的 LIMITS（或调用方
 * 显式传入的 NumberInputLimit），无任何静默修正：
 * - InputNumber 不传 min/max（Arco 会在键入/失焦/越界时把非法值静默钳制到边界，
 *   见 @arco-design/web-react InputNumber getLegalValue 的三处调用），范围校验
 *   收敛到本组件 handleChange：合法值才落 store，越界值不落库、保留显示并点亮错误；
 * - 清空输入时保留上次有效值并恢复显示（传入 opt-in `onEmpty` 的字段除外——清空
 *   即回调，承载「空 = 关闭」语义字段，如 MC 回撤容忍阈值置 undefined）。
 */
import { Grid, InputNumber, Tag, Tooltip, Typography } from "@arco-design/web-react";
import { IconQuestionCircle } from "@arco-design/web-react/icon";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LENS_REGISTRY } from "../data/assumptions";
import type { LensId, LensVerification } from "../data/assumptions";
import { LIMITS } from "../data/defaults";
import type { NumberInputLimit } from "../data/types";
import { formatNumber } from "../services/format";
import { cnyToDisplay, displayToCny } from "../services/currency";

const { Text } = Typography;
const { Row, Col } = Grid;

/**
 * M-03 千分位 formatter / parser（成对使用；thousands 启用的可编辑金额 / 数字字段接线）。
 * - formatter：非键入态（失焦 / 步进 / 受控回显——此时 InputNumber 已按 precision 定型出
 *   「2000000.00」形态的字符串）只对整数部分插千分位逗号、小数部分原样保留，与同一张卡
 *   只读字段的 formatNumber（Intl 千分位）同形；键入态（info.userTyping）返回未分组文本
 *   ——键入中途强行重排显示文本会牵动组件库的光标重定位（跳动 / 错位），保持与键入串
 *   等形是防光标错乱的最稳口径。负号保留；指数形态（超限科学计数）不含可分组段，原样通过。
 * - parser：剥千分位逗号把格式化文本无损还原为可解析数值文本（货币符号走 prefix/suffix
 *   渲染在 input 元素之外不进 parser 输入；负号与小数点保留），与 formatter 必须成对。
 */
function groupThousands(text: string): string {
  const negative = text.startsWith("-");
  const body = negative ? text.slice(1) : text;
  const dotAt = body.indexOf(".");
  const intPart = dotAt >= 0 ? body.slice(0, dotAt) : body;
  const fracPart = dotAt >= 0 ? body.slice(dotAt) : "";
  return (negative ? "-" : "") + intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + fracPart;
}
const thousandsFormatter = (value: number | string, info: { userTyping: boolean; input: string }): string =>
  info.userTyping ? String(value).replace(/,/g, "") : groupThousands(String(value));
const thousandsParser = (text: string): string => text.replace(/,/g, "");

export interface NumberFieldProps {
  /** 字段名 */
  label: ReactNode;
  /** 财务术语通俗解释（悬停图标展示） */
  tooltip?: string;
  /** 假设透镜 id（P20 ①，docs/p20-spec.md §1.2；可选，assumptions.ts LENS_REGISTRY
   *  13 条值域）。有值时在标签行 FieldTip 旁渲染 AssumptionTip 触发器（结构化台账
   *  弹层：核证 Tag + 值 + 来源/年份/口径/局限 + 可选链条引用句）——不进 InputNumber
   *  后缀（后缀参与换算模式渲染，会引入币种耦合）；缺省不传 = 既有行为零变化。 */
  lensId?: string;
  /** 当前值（受控，CNY 规范值） */
  value: number;
  /** 合法数值变更回调（非有限数不会触发；落库恒为 CNY 规范值） */
  onChange: (value: number) => void;
  /** 输入限额（CNY 规范域） */
  limit: NumberInputLimit;
  /** 输入框前缀（如币种符号） */
  prefix?: ReactNode;
  /** 输入框后缀（如 "元/月"） */
  suffix?: ReactNode;
  /** 常态下的补充说明（不含业务数值） */
  hint?: string;
  /** md 断点栅格跨度（默认 24 = 单列；高级面板传 12 = 两列） */
  md?: number;
  /** xs 断点栅格跨度（默认 24 = 单列；P10 槽内紧凑两列布局传 12——槽内字段恒两列
   *  与视口断点解耦，docs/p10-spec.md §1.1 F8 槽内 2×52 行预算口径） */
  xs?: number;
  disabled?: boolean;
  /** 只读仍保持正常文字对比度，用于“已同步”的有效财务值。 */
  readOnly?: boolean;
  /** 千分位显示（M-03）：启用时接成对 formatter/parser——显示千分位、键入中途不重排
   *  （防光标跳动），解析剥逗号无损还原；字段既有 precision 不变。 */
  thousands?: boolean;
  /** 展示换算率（1 CNY = rate 展示币种；p4-spec §3.6）。省略或 null = 不换算（现状行为）。
   *  传入时：显示值 = cnyToDisplay(value, rate)；用户编辑经 displayToCny 回写 onChange；
   *  越界校验按回写后的 CNY 规范值对 limit 判定（displayToCny(v) < min || > max）；
   *  换算模式下 InputNumber 精度固定 2、step 1（局部覆写 limit 的 0/100，减少往返漂移）。
   *  越界错误文案的 min/max 插值维持 limit 原值（CNY 域）——报错边界与展示币种错位为
   *  本轮按现状简化不扩大（p4-spec §14 #13），由换算横幅「自动回写为人民币口径」表述兜底。 */
  convertRate?: number | null;
  /** 清空输入回调（opt-in；P12 双验收第 1 轮 F8 增补）：传入时清空输入（非有限值）
   *  改走本回调而不保留旧值——「空 = 关闭」语义字段经此把可选参数落 undefined
   *  （MC 回撤容忍阈值 A-3「清空时超限概率行消失」的可执行承载）。缺省不传 =
   *  既有行为零变化（保留上次有效值并恢复显示）。 */
  onEmpty?: () => void;
  /** 可选字段占位文案；与 emptyWhenZero 配合区分未填写与明确零值。 */
  placeholder?: string;
  /** true 且当前值为 0 时以空态显示，不把未填写伪装成 ¥0.00。 */
  emptyWhenZero?: boolean;
  /** WF-04 T2 公式解构高亮锚点（wf04-spec §1-T2）：true 时 wf-field 容器挂静态描边类
   *  + label 加粗（纯展示态，置位/清除由宿主成对驱动；缺省 false = 既有行为零变化。
   *  实现注记：字段宿主 Col 由本组件自渲染，外包 div 会破坏 FieldRow 栅格——以本可选
   *  prop 承载高亮，登记为 wf04-spec §1-T2 落点文件的在册扩展） */
  highlighted?: boolean;
  /** 字段宿主 Col 追加类（P16 §2.2 紧矮档登记：wf-slot-row 缺省把全部 Col 钳 50%
   *  （global.css .wf-slot-row > .arco-col），作者声明 xs={24} 的整行字段被钳半宽使
   *  长 en 标签折行加高（freedom 首屏名义回报率槽 200>169 实测）——宿主经本 prop 挂
   *  wf-col-full，样式层在紧档恢复整行跨度；缺省不传 = 既有行为零变化） */
  className?: string;
}

export function NumberField({
  label,
  tooltip,
  lensId,
  value,
  onChange,
  limit,
  prefix,
  suffix,
  hint,
  md = 24,
  xs = 24,
  disabled,
  readOnly,
  thousands = false,
  convertRate,
  highlighted,
  className,
  onEmpty,
  placeholder,
  emptyWhenZero = false,
}: NumberFieldProps) {
  const { t } = useTranslation();
  const { min, max, step, precision } = limit;
  /** A2 程序关联三件套（p4-spec §7）：useId 稳定 id——标签 labelledby、提示/错误
   *  describedby（错误与提示互斥渲染，describedby 指向当前可见者；两者皆空不传，
   *  条件展开避免读屏指向空容器）。可访问名称 = label 文本（aria-labelledby），
   *  单位由 hint 文案承载（research-a11y §3.3 取轻口径，§14 #14 登记） */
  const labelId = useId();
  const hintId = useId();
  const errorId = useId();
  /** 换算模式判定：rate 非空且为有限正数才生效（rate null = 汇率未就绪，按 CNY 值渲染） */
  const converting = convertRate != null && Number.isFinite(convertRate) && convertRate > 0;
  const rate = converting ? (convertRate as number) : 1;
  /** 越界但保留显示的键入值（不落 store，仅点亮错误；换算模式下存展示值供回显） */
  const [pendingInvalid, setPendingInvalid] = useState<number | null>(null);
  // store 值被外部变更（重置/预设填充等）时，撤销保留显示的越界值
  useEffect(() => {
    setPendingInvalid(null);
  }, [value]);
  const invalid = pendingInvalid !== null || value < min || value > max;
  /** 受控显示值：换算模式下 = cnyToDisplay(CNY 规范值, rate) */
  const displayValue = converting ? cnyToDisplay(value, rate) : value;
  /** 外部值变更重挂载（验收 T2-1，p4-spec §14.10 备案的组件层补充）：组件库
   *  InputNumber 经用户键入后内部文本不再跟随受控值更新——store 侧外部写入
   *  （预设 / 重置）经 resetEpoch 重挂载覆盖基础五字段，但展示币种切回
   *  （convertRate 变化）与高级面板字段无对应通路。此处记录「我方写入口径」
   *  （handleChange 落库前先行同步），effect 里只对非用户写入的 value/rate
   *  变更递增 key 强制重挂 InputNumber，使其内部态从受控值重新初始化；
   *  重挂仅发生在键入以外场景（切币种 / 预设 / 分享导入），焦点不在本字段。 */
  const [inputEpoch, setInputEpoch] = useState(0);
  const syncedRef = useRef<{ value: number; rate: number | null }>({ value, rate: converting ? rate : null });
  useEffect(() => {
    const cur = { value, rate: converting ? rate : null };
    if (syncedRef.current.value !== cur.value || syncedRef.current.rate !== cur.rate) {
      syncedRef.current = cur;
      setInputEpoch((e) => e + 1);
    }
  }, [value, rate, converting]);
  /** 拒绝式校验：合法值才落 store；越界值不落库、保留显示并点亮错误提示。
   *  换算模式下先 displayToCny 回写 CNY 规范值，再按 CNY 域 limit 判定。
   *  落库前先同步 syncedRef：用户自身写入引发的 value 变化不触发重挂。 */
  const handleChange = (v: number) => {
    if (!Number.isFinite(v)) {
      if (onEmpty) {
        onEmpty(); // opt-in：清空 = 关闭（宿主把可选参数落 undefined；显示经外部值重挂载刷新）
        return;
      }
      setPendingInvalid(null); // 清空输入：恢复显示上次有效值
      return;
    }
    const cnyValue = converting ? displayToCny(v, rate) : v;
    if (cnyValue < min || cnyValue > max) {
      setPendingInvalid(v); // 保留展示值供回显
      return;
    }
    setPendingInvalid(null);
    syncedRef.current = { value: cnyValue, rate: converting ? rate : null };
    onChange(cnyValue);
  };

  return (
    <Col xs={xs} md={md} className={className}>
      <div className={highlighted ? "wf-field wf-anatomy-target" : "wf-field"}>
        <div className="wf-field-label">
          <Text id={labelId} bold={highlighted || undefined}>
            {label}
          </Text>
          {tooltip ? <FieldTip text={tooltip} /> : null}
          {/* P20 ① 假设透镜触发器：标签行 FieldTip 旁独立图标（不进 InputNumber 后缀——
              后缀参与换算模式渲染，会引入币种耦合；aria 名走 insights.lens.open 插值） */}
          {lensId ? (
            <AssumptionTip lensId={lensId} name={typeof label === "string" ? label : ""} />
          ) : null}
        </div>
        <InputNumber
          key={inputEpoch}
          value={pendingInvalid ?? (emptyWhenZero && displayValue === 0 ? undefined : displayValue)}
          placeholder={placeholder}
          step={converting ? 1 : step}
          precision={converting ? 2 : precision}
          prefix={prefix}
          suffix={suffix}
          error={invalid}
          disabled={disabled}
          readOnly={readOnly}
          formatter={thousands ? thousandsFormatter : undefined}
          parser={thousands ? thousandsParser : undefined}
          onChange={handleChange}
          style={{ width: "100%" }}
          aria-labelledby={labelId}
          aria-describedby={invalid ? errorId : hint ? hintId : undefined}
          aria-invalid={invalid || undefined}
        />
        <div className="wf-field-hint">
          {invalid ? (
            <Text type="error" id={errorId}>
              {t("field.errorRange", { min: formatNumber(min, precision), max: formatNumber(max, precision) })}
            </Text>
          ) : hint ? (
            <Text type="secondary" id={hintId}>
              {hint}
            </Text>
          ) : null}
        </div>
      </div>
    </Col>
  );
}

/** 金额类字段（限额：LIMITS.amount，单位「元」口径由各面板注明）。M-03：千分位显示
 *  默认开启（宿主仍可显式传 thousands={false} 关闭），与只读金额字段同形。 */
export function AmountField({ thousands = true, ...rest }: Omit<NumberFieldProps, "limit">) {
  return <NumberField {...rest} limit={LIMITS.amount} thousands={thousands} />;
}

/**
 * 字段提示图标（A5，p4-spec §7）：键盘可达——Tab 可聚焦（tabIndex=0）、focus 触发 Tooltip、
 * Esc 可收起（组件库 Tooltip 内建）；提示文本即 aria-label（读屏直读可访问名称）。
 * 不挂 role="button" 以免暗示点击动作（WCAG 1.4.13 悬停内容三条件 + 4.1.2 控件名称）。
 */
export function FieldTip({ text }: { text: string }) {
  return (
    <Tooltip content={text} trigger={["hover", "focus"]}>
      <span className="wf-field-tip" tabIndex={0} aria-label={text}>
        <IconQuestionCircle />
      </span>
    </Tooltip>
  );
}

/** 透镜核证等级 → i18n 键与 Tag 色（InsightsPanel 同名映射的透镜版扩档：P20 assumptions.ts
 *  LensVerification 含 snapshot 专属档——FX 汇率快照不属三级核证体系，insights.tagSnapshot
 *  第四档。色语义：绿=官方 / 蓝=媒体 / 橙=视频口径 / 灰=离线快照；静态映射，禁模板串拼键） */
const VERIFICATION: Record<LensVerification, { key: string; color: string }> = {
  official: { key: "insights.tagOfficial", color: "green" },
  media: { key: "insights.tagMedia", color: "blue" },
  video: { key: "insights.tagVideo", color: "orange" },
  snapshot: { key: "insights.tagSnapshot", color: "gray" },
};

/**
 * 假设透镜触发器（P20 ①，docs/p20-spec.md §1.2）：按 lensId 读 LENS_REGISTRY 登记条目，
 * 弹层 = 结构化内容（核证 Tag + 台账值 + 来源/年份/口径/局限四行 + 可选链条引用句——
 * chainRef 指向者经既有 insights.entryChain 键作行标签，零新键）。与 FieldTip 同一交互
 * 家族并新增 click 触发（触屏无 hover 态，spec §1.7 iOS Safari 实况）：tabIndex=0 键盘
 * 可达、focus 即开弹层（click 仅服务触屏，故同 FieldTip 不挂 role="button"）；aria-label
 * = t("insights.lens.open", { name })，name = 宿主字段标签文本。弹层排版 .wf-lens-tip
 * （global.css；Tooltip/Tag JS 与 CSS 均在 main.tsx 按需引入在册，零新组件字节）。
 */
export function AssumptionTip({ lensId, name }: { lensId: string; name: string }) {
  const { t } = useTranslation();
  const entry = LENS_REGISTRY[lensId as LensId];
  if (!entry) return null;
  const ver = VERIFICATION[entry.verification];
  return (
    <Tooltip
      trigger={["hover", "focus", "click"]}
      escToClose
      content={
        <div className="wf-lens-tip">
          <div className="wf-lens-tip-head">
            <Text bold>{t("insights.lens.title")}</Text>
            <Tag color={ver.color}>{t(ver.key)}</Tag>
          </div>
          <div className="wf-lens-tip-value">{t(entry.valueKey)}</div>
          <div className="wf-lens-tip-row">
            <span className="wf-lens-tip-label">{t("insights.lens.sourceLabel")}</span>
            <span className="wf-lens-tip-text">{t(entry.sourceKey)}</span>
          </div>
          <div className="wf-lens-tip-row">
            <span className="wf-lens-tip-label">{t("insights.lens.yearLabel")}</span>
            <span className="wf-lens-tip-text">{t(entry.yearKey)}</span>
          </div>
          <div className="wf-lens-tip-row">
            <span className="wf-lens-tip-label">{t("insights.lens.scopeLabel")}</span>
            <span className="wf-lens-tip-text">{t(entry.scopeKey)}</span>
          </div>
          <div className="wf-lens-tip-row">
            <span className="wf-lens-tip-label">{t("insights.lens.limitLabel")}</span>
            <span className="wf-lens-tip-text">{t(entry.limitKey)}</span>
          </div>
          {entry.chainRef ? (
            <div className="wf-lens-tip-row">
              <span className="wf-lens-tip-label">{t("insights.entryChain")}</span>
              <span className="wf-lens-tip-text">{t(entry.chainRef)}</span>
            </div>
          ) : null}
        </div>
      }
    >
      <span
        className="wf-field-tip wf-lens-tip-trigger"
        tabIndex={0}
        aria-label={t("insights.lens.open", { name })}
      >
        <IconQuestionCircle />
      </span>
    </Tooltip>
  );
}

/** 百分比类字段（限额：LIMITS.percent，单位「百分点」） */
export function PercentField(props: Omit<NumberFieldProps, "limit">) {
  return <NumberField {...props} limit={LIMITS.percent} />;
}

/** 蒙特卡洛路径数字段（限额：LIMITS.paths）。M-03：千分位显示默认开启（路径数过千
 *  即分组，与金额框同形）。 */
export function PathsField({ thousands = true, ...rest }: Omit<NumberFieldProps, "limit">) {
  return <NumberField {...rest} limit={LIMITS.paths} thousands={thousands} />;
}

export interface IntFieldProps extends Omit<NumberFieldProps, "limit"> {
  min?: number;
  max?: number;
}

/** 整数字段（precision = 0；min/max 为 UI 约束，默认取 LIMITS.int 宽松上限）。
 *  M-03：千分位显示默认开启（千以上整数分组；小整数渲染不变）。 */
export function IntField({ min = LIMITS.int.min, max = LIMITS.int.max, thousands = true, ...rest }: IntFieldProps) {
  const limit: NumberInputLimit = { min, max, step: 1, precision: 0 };
  return <NumberField {...rest} limit={limit} thousands={thousands} />;
}

/** 高级面板的表单行：两列（md 起）→ 窄屏单列；P10 槽内紧凑栅格经 className 扩展 */
export function FieldRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Row gutter={[16, 0]} className={className ? `wf-field-row ${className}` : "wf-field-row"}>
      {children}
    </Row>
  );
}
