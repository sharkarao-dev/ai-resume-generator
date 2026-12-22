import {
  RESUME_COLORS,
  TEMPLATES,
  type ResumeColor,
  type ResumeLook,
  type ResumeTemplate,
} from "../api/types";
import { colorVariables } from "./colors";

const NAMES: Record<ResumeTemplate, { name: string; hint: string }> = {
  classic: { name: "Classic", hint: "Simple and formal" },
  modern: { name: "Modern", hint: "Bold band of colour" },
  compact: { name: "Compact", hint: "Fits more on a page" },
};

const COLOR_NAMES: Record<ResumeColor, string> = {
  charcoal: "Charcoal",
  green: "Green",
  navy: "Navy",
  burgundy: "Burgundy",
  purple: "Purple",
  teal: "Teal",
};

const Bar = ({ className }: { className: string }) => (
  <span className={`block rounded-full ${className}`} />
);

/** A small drawing of the template's page, in the chosen colour. */
function Sketch({ template }: { template: ResumeTemplate }) {
  const compact = template === "compact";
  const heading = {
    classic: (
      <>
        <Bar className="h-1 w-1/3 bg-(--accent)" />
        <span className="block h-px bg-(--accent)" />
      </>
    ),
    modern: <Bar className="h-1 w-2/5 bg-(--accent)" />,
    compact: (
      <span className="block border-l-2 border-(--accent) bg-(--tint) p-0.5">
        <Bar className="h-0.5 w-1/3 bg-(--accent)" />
      </span>
    ),
  }[template];
  return (
    <span
      aria-hidden="true"
      className={`paper block h-28 overflow-hidden rounded-lg border border-slate-300 ${compact ? "border-l-[6px] border-l-(--accent)" : ""}`}
    >
      {template === "classic" && (
        <span className="block space-y-1 px-2.5 pt-2.5">
          <Bar className="mx-auto h-1.5 w-1/2 bg-(--accent)" />
          <Bar className="mx-auto h-0.5 w-2/3 bg-slate-300" />
        </span>
      )}
      {template === "modern" && (
        <span className="block space-y-1 bg-(--accent) p-2.5">
          <Bar className="h-2 w-3/5 bg-white" />
          <Bar className="h-0.5 w-4/5 bg-white/70" />
        </span>
      )}
      {compact && (
        <span className="flex justify-between px-2 pt-2">
          <Bar className="h-1.5 w-2/5 bg-(--accent)" />
          <span className="w-1/4 space-y-0.5">
            <Bar className="h-0.5 bg-slate-300" />
            <Bar className="h-0.5 bg-slate-300" />
          </span>
        </span>
      )}
      <span className={`block ${compact ? "space-y-1.5 px-2 pt-1.5" : "space-y-2 px-2.5 pt-2"}`}>
        {Array.from({ length: compact ? 5 : 4 }, (_, index) => (
          <span key={index} className="block space-y-1">
            {heading}
            <Bar className="h-0.5 bg-slate-300" />
            <Bar className="h-0.5 w-4/5 bg-slate-300" />
          </span>
        ))}
      </span>
    </span>
  );
}

const choice =
  "cursor-pointer border-2 border-transparent has-checked:border-brand-600 " +
  "has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600";

/** Chooses how the resume looks. The words are the same in every template and colour. */
export function TemplatePicker({
  value,
  onChange,
}: {
  value: ResumeLook;
  onChange: (look: ResumeLook) => void;
}) {
  return (
    <div className="@container space-y-4" style={colorVariables(value.color)}>
      <fieldset>
        <legend className="sr-only">Template</legend>
        <div className="grid grid-cols-3 gap-2 @md:gap-3">
          {TEMPLATES.map((template) => (
            <label key={template} className={`min-w-0 rounded-2xl bg-ground p-2 ${choice}`}>
              <input
                type="radio"
                name="template"
                className="sr-only"
                checked={value.template === template}
                onChange={() => {
                  onChange({ template, color: value.color });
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
        <p className="mt-2 text-sm text-slate-600 @md:hidden">{NAMES[value.template].hint}</p>
      </fieldset>
      <fieldset>
        <legend className="font-semibold text-ink">
          Colour: <span className="font-normal">{COLOR_NAMES[value.color]}</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-0.5 @md:gap-1.5">
          {RESUME_COLORS.map((color) => (
            <label key={color} className={`rounded-full p-1 ${choice}`} title={COLOR_NAMES[color]}>
              <input
                type="radio"
                name="color"
                aria-label={COLOR_NAMES[color]}
                className="sr-only"
                checked={value.color === color}
                onChange={() => {
                  onChange({ template: value.template, color });
                }}
              />
              <span
                className="block size-7 rounded-full @md:size-8 border border-white/40 bg-(--accent)"
                style={colorVariables(color)}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
