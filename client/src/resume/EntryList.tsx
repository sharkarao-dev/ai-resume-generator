import type { ReactNode } from "react";
import { Button } from "../components/Button";

/** A section's list of entries, such as jobs, with buttons to add, reorder and remove them. */
export function EntryList<T>({
  title,
  description,
  noun,
  items,
  onChange,
  create,
  max,
  children,
}: {
  title: string;
  description?: string;
  /** "job", as in "Add job" and "Remove job 2". */
  noun: string;
  items: T[];
  onChange: (items: T[]) => void;
  create: () => T;
  max: number;
  children: (item: T, update: (item: T) => void, index: number) => ReactNode;
}) {
  const move = (from: number, to: number) => {
    const next = [...items];
    const [item] = next.splice(from, 1);
    if (item !== undefined) next.splice(to, 0, item);
    onChange(next);
  };
  return (
    <FormSection title={title} description={description}>
      {items.length === 0 && <p className="text-sm text-slate-500">None added yet.</p>}
      <ol className="space-y-4">
        {items.map((item, index) => (
          <li key={index} className="rounded-lg border border-slate-200 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-700">
                {noun.charAt(0).toUpperCase() + noun.slice(1)} {index + 1}
              </p>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  className="px-2 py-1"
                  disabled={index === 0}
                  aria-label={`Move ${noun} ${String(index + 1)} up`}
                  onClick={() => {
                    move(index, index - 1);
                  }}
                >
                  ↑
                </Button>
                <Button
                  variant="ghost"
                  className="px-2 py-1"
                  disabled={index === items.length - 1}
                  aria-label={`Move ${noun} ${String(index + 1)} down`}
                  onClick={() => {
                    move(index, index + 1);
                  }}
                >
                  ↓
                </Button>
                <Button
                  variant="ghost"
                  className="px-2 py-1 text-red-700"
                  aria-label={`Remove ${noun} ${String(index + 1)}`}
                  onClick={() => {
                    onChange(items.filter((_, position) => position !== index));
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
            {children(
              item,
              (updated) => {
                onChange(
                  items.map((current, position) => (position === index ? updated : current)),
                );
              },
              index,
            )}
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        disabled={items.length >= max}
        onClick={() => {
          onChange([...items, create()]);
        }}
      >
        + Add {noun}
      </Button>
      {items.length >= max && (
        <p className="text-xs text-slate-500">
          You can add at most {max} {noun}s.
        </p>
      )}
    </FormSection>
  );
}

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      {children}
    </section>
  );
}
