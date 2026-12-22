import type { ReactNode } from "react";

/** The logo's road, with the orange line travelling along it. */
function RoadLoader() {
  const road = "M6 34C26 34 24 10 48 10S72 34 90 34";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 44"
      className="h-14 w-32"
      fill="none"
      strokeLinecap="round"
    >
      <path d={road} className="stroke-brand-100" strokeWidth="10" />
      <path d={road} pathLength="100" className="travel stroke-route" strokeWidth="5" />
    </svg>
  );
}

/** Fills the screen while a page's data loads. It stays hidden when that is almost instant. */
export function PageLoading() {
  return (
    <div role="status" className="late grid min-h-[65dvh] flex-1 place-content-center">
      <RoadLoader />
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** Covers the screen during a long action, such as AI writing, so nothing changes under it. */
export function BusyScreen({ title, text }: { title: string; text: string }) {
  return (
    <div className="late fixed inset-0 z-30 grid place-items-center bg-black/50 p-4">
      <div
        role="status"
        className="grid w-full max-w-xs justify-items-center rounded-4xl bg-white px-6 py-8 text-center shadow-xl"
      >
        <RoadLoader />
        <p className="mt-4 text-xl font-bold text-ink">{title}</p>
        <p className="mt-1 text-slate-600">{text}</p>
      </div>
    </div>
  );
}

/** Fills the space of something that is still being made. */
export function PanelLoading({ className = "" }: { className?: string }) {
  return (
    <div className={`grid place-content-center rounded-3xl bg-white ${className}`}>
      <RoadLoader />
    </div>
  );
}

const tones = {
  error: "bg-red-50 text-red-800",
  success: "bg-emerald-100 text-emerald-900",
  info: "bg-brand-100 text-brand-800",
  warning: "bg-amber-100 text-amber-900",
};

/** A message box. Errors are announced to screen readers as soon as they appear. */
export function Alert({
  tone,
  title,
  items = [],
  children,
}: {
  tone: keyof typeof tones;
  title?: string;
  items?: string[];
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-2xl px-5 py-4 text-[15px] ${tones[tone]}`}
    >
      {title && <p className="font-semibold">{title}</p>}
      {items.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}
