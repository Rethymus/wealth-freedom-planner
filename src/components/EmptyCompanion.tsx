import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./hooks";

interface EmptyCompanionProps {
  label: string;
  size?: 24 | 32;
  follow?: boolean;
  pulse?: number;
}

/** 风险空态的几何刻度伙伴：默认静态，精细指针下仅做 ≤3px 局部跟随。 */
export default function EmptyCompanion({ label, size = 32, follow = false, pulse = 0 }: EmptyCompanionProps) {
  const hostRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [mood, setMood] = useState<"idle" | "happy">("idle");

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !follow || reducedMotion || !window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    let rect = host.getBoundingClientRect();
    const enter = () => {
      rect = host.getBoundingClientRect();
    };
    const flush = () => {
      host.style.setProperty("--wf-companion-x", `${x.toFixed(2)}px`);
      host.style.setProperty("--wf-companion-y", `${y.toFixed(2)}px`);
      frame = 0;
    };
    const move = (event: PointerEvent) => {
      x = Math.max(-3, Math.min(3, (event.clientX - rect.left - rect.width / 2) / 8));
      y = Math.max(-3, Math.min(3, (event.clientY - rect.top - rect.height / 2) / 8));
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const leave = () => {
      x = 0;
      y = 0;
      if (!frame) frame = requestAnimationFrame(flush);
    };
    host.addEventListener("pointerenter", enter);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointerenter", enter);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [follow, reducedMotion]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const celebrate = useCallback(() => {
    setMood("happy");
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setMood("idle");
      timerRef.current = null;
    }, 600);
  }, []);

  useEffect(() => {
    if (pulse > 0) celebrate();
  }, [pulse, celebrate]);

  return (
    <button
      ref={hostRef}
      type="button"
      className="wf-companion"
      style={{ width: size, height: size }}
      aria-label={label}
      title={label}
      data-mood={mood}
      onClick={celebrate}
    >
      <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path
          d="M7 5.5h18a3.5 3.5 0 0 1 3.5 3.5v14a3.5 3.5 0 0 1-3.5 3.5H7A3.5 3.5 0 0 1 3.5 23V9A3.5 3.5 0 0 1 7 5.5Z"
          fill="currentColor"
          opacity=".12"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <g className="wf-companion-eye" fill="currentColor">
          <circle cx="11.5" cy="15" r="1.6" />
          <circle cx="20.5" cy="15" r="1.6" />
        </g>
        <g className="wf-companion-happy-eye" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M9.8 15.2q1.7-2.2 3.4 0" />
          <path d="M18.8 15.2q1.7-2.2 3.4 0" />
        </g>
        <path d="M12 21q4 3.2 8 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M16 2.8v2.7M5.8 5.2l1.9 1.9M26.2 5.2l-1.9 1.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}
