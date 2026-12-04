import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button, Message } from "@arco-design/web-react";
import { useTranslation } from "react-i18next";
import { parsePlanFile, serializePlanFile } from "../services/planFile";
import { useCalculatorStore } from "../store/useCalculatorStore";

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
      <Button size="small" className="wf-pressable" onClick={() => window.print()}>
        {t("plan.print")}
      </Button>
      <input ref={inputRef} type="file" accept="application/json,.json" hidden onChange={importPlan} />
    </span>
  );
}
