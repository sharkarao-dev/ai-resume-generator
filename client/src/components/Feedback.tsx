import type { ReactNode } from "react";
import { ApiError } from "../api/client";

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-slate-600">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600"
      />
      {label}
    </span>
  );
}

export function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner />
    </div>
  );
}

const tones = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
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
      className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}
    >
      {title && <p className="font-medium">{title}</p>}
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

/** An error from an API call. Validation problems are listed under a plain heading. */
export function ErrorAlert({ error }: { error: unknown }) {
  if (error instanceof ApiError) {
    const title =
      error.message === "Validation failed" ? "Please check the following:" : error.message;
    return <Alert tone="error" title={title} items={error.errors} />;
  }
  return <Alert tone="error" title="Something went wrong. Please try again." />;
}
