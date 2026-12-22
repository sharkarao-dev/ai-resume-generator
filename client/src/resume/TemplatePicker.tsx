import { TEMPLATES, type ResumeTemplate } from "../api/types";

const NAMES: Record<ResumeTemplate, { name: string; hint: string }> = {
  classic: { name: "Classic", hint: "Simple and traditional" },
  modern: { name: "Modern", hint: "Bold name, green headings" },
  compact: { name: "Compact", hint: "Fits more on a page" },
};

const GREEN = "bg-[#1d4d36]";

/** A small drawing of the template's page. */
function Sketch({ template }: { template: ResumeTemplate }) {
  const modern = template === "modern";
  const compact = template === "compact";
  const sections = compact ? 4 : 2;
  return (
    <span
      aria-hidden="true"
      className={`paper block h-24 overflow-hidden rounded-lg border border-slate-300 ${compact ? "p-2" : "p-2.5"}`}
    >
      <span
        className={`block rounded-full ${modern ? `h-2.5 w-3/4 ${GREEN}` : "h-1.5 w-1/2 bg-slate-700"} ${compact ? "mx-auto" : ""}`}
      />
      <span
        className={`mt-1 block h-0.5 w-2/3 rounded-full bg-slate-300 ${compact ? "mx-auto" : ""}`}
      />
      {modern && <span className={`mt-1.5 block h-0.5 ${GREEN}`} />}
      {Array.from({ length: sections }, (_, index) => (
        <span
          key={index}
          className={`block ${compact ? "mt-1.5 space-y-0.5" : "mt-2.5 space-y-1"}`}
        >
          <span className={`block h-1 w-1/3 rounded-full ${modern ? GREEN : "bg-slate-600"}`} />
          {!modern && <span className="block h-px bg-slate-300" />}
          <span className="block h-0.5 rounded-full bg-slate-300" />
          <span className="block h-0.5 w-4/5 rounded-full bg-slate-300" />
        </span>
      ))}
    </span>
  );
}

/** Chooses how the resume looks. The text is the same in every template. */
export function TemplatePicker({
  value,
  onChange,
}: {
  value: ResumeTemplate;
  onChange: (template: ResumeTemplate) => void;
}) {
  return (
    <fieldset className="@container">
      <legend className="sr-only">Template</legend>
      <div className="grid grid-cols-3 gap-2 @md:gap-3">
        {TEMPLATES.map((template) => (
          <label
            key={template}
            className="min-w-0 cursor-pointer rounded-2xl border-2 border-transparent bg-ground p-2 has-checked:border-brand-600 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600"
          >
            <input
              type="radio"
              name="template"
              className="sr-only"
              checked={value === template}
              onChange={() => {
                onChange(template);
              }}
            />
            <Sketch template={template} />
            <span className="mt-1.5 block text-center text-sm font-semibold text-ink @md:text-left @md:text-base">
              {NAMES[template].name}
            </span>
            <span className="hidden text-sm leading-snug text-slate-600 @md:block">
              {NAMES[template].hint}
            </span>
          </label>
        ))}
      </div>
      {/* Narrow cards have no room for their hints, so the chosen one is shown below them. */}
      <p className="mt-2 text-sm text-slate-600 @md:hidden">{NAMES[value].hint}</p>
    </fieldset>
  );
}
