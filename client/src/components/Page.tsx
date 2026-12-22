import type { ReactNode } from "react";

/** The top of a page inside the app: its title, a line about it and its main actions. */
export function PageHeader({
  title,
  children,
  actions,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 flex-1 basis-80">
        <h1 className="text-3xl leading-tight font-semibold wrap-break-word text-ink sm:text-4xl">
          {title}
        </h1>
        {children && <div className="mt-2 max-w-2xl space-y-1 text-slate-600">{children}</div>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:flex-1">
          {actions}
        </div>
      )}
    </div>
  );
}

/** Shown in place of an empty list, with the way to start it. */
export function EmptyState({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-white px-6 py-14 sm:px-12">
      <h2 className="text-2xl font-bold text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-slate-600">{text}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** A page's main buttons, kept in reach at the bottom of the screen while it scrolls. */
export function SaveBar({ children }: { children: ReactNode }) {
  return (
    <div className="save-bar sticky z-10 on-brand flex items-center gap-2 rounded-4xl bg-panel p-3 max-sm:gap-1.5 max-sm:p-2 max-sm:*:min-h-12 max-sm:*:flex-auto max-sm:*:px-2 max-sm:*:text-sm max-sm:*:leading-tight">
      {children}
    </div>
  );
}

/**
 * The resume preview beside a form. On wide screens it stays in view below the header and
 * scrolls by itself, so a long resume can be read to its end without moving the form.
 */
export function PreviewPane({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="xl:sticky xl:top-24 xl:flex xl:max-h-[calc(100dvh-7rem)] xl:flex-col">
      {title && <h2 className="mb-2 font-semibold text-ink">{title}</h2>}
      <div
        role="region"
        aria-label="Resume preview"
        // Focusable, so the keyboard can scroll it.
        tabIndex={0}
        className="space-y-4 rounded-3xl xl:min-h-0 xl:overflow-y-auto xl:[scrollbar-width:thin]"
      >
        {children}
      </div>
    </div>
  );
}
