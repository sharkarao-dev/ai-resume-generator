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
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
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
