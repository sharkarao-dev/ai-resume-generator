import type { CSSProperties, ReactNode } from "react";
import { clamp01 } from "../landing/scroll";

interface Props {
  /** How far each change has gone, from 0 to 1. */
  filled?: number;
  written?: number;
  matched?: number;
  accepted?: number;
  /** The text size, which sets the size of the whole page. */
  size?: string;
  className?: string;
}
const px = (n: number) => `${String(n)}px`;
const pc = (n: number) => `${String(n)}%`;

/** A made-up resume for decoration, drawn from its state. Hidden from screen readers. */
export function SampleResume({
  filled = 1,
  written = 1,
  matched = 0,
  accepted = 0,
  size = "text-[14px]",
  className = "",
}: Props) {
  const row = (i: number): CSSProperties => {
    const s = clamp01(filled * 4 - i);
    return { opacity: s, transform: s < 1 ? `translateY(${px((1 - s) * 14)})` : undefined };
  };
  const ink = (v: string, amount: number) =>
    `color-mix(in srgb, var(${v}) ${pc(Math.round(amount * 100))}, transparent)`;
  const kw = (word: string) => (
    <span style={{ backgroundColor: ink("--mark", matched) }}>{word}</span>
  );
  const line = (amount: number, children: ReactNode) => (
    <p
      style={{
        clipPath: amount < 1 ? `inset(0 ${pc((1 - amount) * 100)} 0 0)` : undefined,
        opacity: amount > 0 ? 1 : 0,
      }}
    >
      <span style={{ backgroundColor: ink("--fresh", written * (1 - accepted)) }}>{children}</span>
    </p>
  );
  const head = (t: string) => (
    <p className="border-b border-slate-300 pb-[0.15em] text-[0.95em] font-bold text-ink">{t}</p>
  );
  return (
    <div
      aria-hidden="true"
      className={`paper relative p-[2.4em] text-left leading-[1.4] text-slate-700 ${size} ${className}`}
    >
      <p className="text-[1.9em] leading-none font-bold text-ink">Sana Malik</p>
      <p className="mt-[0.6em]">Bahawalpur · sana@example.com</p>
      <div className="mt-[1.2em]" style={row(0)}>
        {head("Education")}
        <p className="mt-[0.4em]">
          <b className="text-ink">BS Information Technology</b>, 2022 to 2026
        </p>
      </div>
      <div className="mt-[1.2em]" style={row(1)}>
        {head("Projects")}
        <p className="mt-[0.4em]">
          <b className="text-ink">Library Portal</b>, final year project
        </p>
        <div className="mt-[0.3em] grid *:[grid-area:1/1]">
          <p style={{ opacity: clamp01(1 - written * 2.5) }}>
            did the search and booking pages in react, also wrote the rest api
          </p>
          <div className="space-y-[0.3em]">
            {line(
              clamp01(written * 2.4 - 0.4),
              <>Built the search and booking pages in {kw("React")}.</>,
            )}
            {line(clamp01(written * 2.4 - 1.4), <>Wrote the {kw("REST API")} behind them.</>)}
          </div>
        </div>
      </div>
      <div className="mt-[1.2em]" style={row(2)}>
        {head("Skills")}
        <p className="mt-[0.4em]">
          {kw("React")}, {kw("JavaScript")}, {kw("Git")}, HTML, CSS
        </p>
      </div>
      <div className="mt-[1.2em]" style={row(3)}>
        {head("Languages")}
        <p className="mt-[0.4em]">Urdu (native), English (fluent)</p>
      </div>
    </div>
  );
}
