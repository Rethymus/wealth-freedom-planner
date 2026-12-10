import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button, Message } from "@arco-design/web-react";
import { useTranslation } from "react-i18next";
import { parsePlanFile, serializePlanFile } from "../services/planFile";
import { useCalculatorStore } from "../store/useCalculatorStore";
import { printPlanReport } from "./PlanReport";

export default function PlanFileActions() {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const [done, setDone] = useState<"export" | "import" | null>(null);
  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);
  const flash = (kind: "export" | "import") => {
    setDone(kind);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setDone(null);
      timerRef.current = null;
    }, 1200);
  };

  const exportPlan = () => {
    const text = serializePlanFile(useCalculatorStore.getState().buildShareState());
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `wealth-plan-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    Message.success(t("plan.exported"));
    flash("export");
  };

  const importPlan = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 64 * 1024) {
      Message.error(t("plan.importFailed"));
      return;
    }
    let payload: string | null = null;
    try {
      payload = parsePlanFile(await file.text());
    } catch {
      payload = null;
    }
    if (payload && useCalculatorStore.getState().applyShareState(`#s=${payload}`)) {
      Message.success(t("plan.imported"));
      flash("import");
    } else {
      Message.error(t("plan.importFailed"));
    }
  };

  return (
    <span className="wf-plan-actions">
      <Button size="small" className="wf-pressable" onClick={exportPlan}>
        {done === "export" ? `${t("plan.export")} ✓` : t("plan.export")}
      </Button>
      <Button size="small" className="wf-pressable" onClick={() => inputRef.current?.click()}>
        {done === "import" ? `${t("plan.import")} ✓` : t("plan.import")}
      </Button>
      {/* P20 批 4 ④：打印 = 组装报告（store 现算）→ flushSync 挂载报告根 → window.print()
          → afterprint 卸载（挂载点与 data-wf-print 门闩在 App.tsx）。M-15 防分叉
          （spec §3.7）：本按钮与 App.tsx 的 beforeprint 监听共用 PlanReport 同一组装核心
          （printPlanReport / preparePlanReport 单函数两触发点）；plan.print 键值沿用，
          行为变更属语义有意变更（其余任务页经浏览器菜单打印现在得到报告全文而非当前页
          快照——登记）。 */}
      <Button size="small" className="wf-pressable" onClick={() => void printPlanReport(t)}>
        {t("plan.print")}
      </Button>
      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={importPlan} />
    </span>
  );
}
