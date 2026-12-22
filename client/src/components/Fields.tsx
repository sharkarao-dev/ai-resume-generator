import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";

const inputClass =
  "mt-1.5 block min-h-11 w-full rounded-xl border border-slate-400 bg-white px-3.5 py-2 text-base " +
  "placeholder:text-slate-500 focus:border-brand-600 focus:ring-1 " +
  "focus:ring-brand-600 focus:outline-none disabled:bg-slate-100";

interface FieldProps {
  label: string;
  hint?: string;
}

function Label({ id, label, required }: { id: string; label: string; required?: boolean }) {
  return (
    <label htmlFor={id} className="block text-[15px] font-semibold text-ink">
      {label}
      {required && (
        <span className="text-red-600" aria-hidden="true">
          {" "}
          *
        </span>
      )}
    </label>
  );
}

export function TextField({
  label,
  hint,
  className = "",
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={className}>
      <Label id={id} label={label} required={props.required} />
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  label,
  hint,
  className = "",
  maxLength,
  value,
  ...props
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label id={id} label={label} required={props.required} />
      <textarea
        id={id}
        aria-describedby={`${id}-hint`}
        className={`${inputClass} min-h-24`}
        maxLength={maxLength}
        value={value}
        {...props}
      />
      <p id={`${id}-hint`} className="mt-1 flex justify-between gap-2 text-sm text-slate-600">
        <span>{hint}</span>
        {maxLength && (
          <span>
            {value.length}/{maxLength}
          </span>
        )}
      </p>
    </div>
  );
}

export function SelectField({
  label,
  options,
  className = "",
  ...props
}: FieldProps & {
  options: { value: string; label: string }[];
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className={className}>
      <Label id={id} label={label} />
      <div className="relative">
        {/* The browser's own arrow ignores the padding, so it is replaced. */}
        <select id={id} className={`${inputClass} appearance-none truncate pr-11`} {...props}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-4 grid place-content-center text-slate-600">
          <Icon name="chevron" />
        </span>
      </div>
    </div>
  );
}

export function PasswordField({
  label,
  hint,
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <Label id={id} label={label} required={props.required} />
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${inputClass} pr-16`}
          {...props}
        />
        <button
          type="button"
          onClick={() => {
            setVisible(!visible);
          }}
          className="absolute top-1.5 right-0 bottom-0 px-4 text-sm font-semibold text-brand-700"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * A list of short items such as skills: typed and added with Enter or a comma, removed with
 * their button. Duplicates (ignoring case) are not added; items that do not fit stay in the box.
 */
export function TagInput({
  label,
  hint,
  values,
  onChange,
  maxItems,
  maxLength,
}: FieldProps & {
  values: string[];
  onChange: (values: string[]) => void;
  maxItems: number;
  maxLength: number;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [tooLong, setTooLong] = useState(false);
  const add = () => {
    const items = draft
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const next = [...values];
    const left: string[] = [];
    for (const item of items) {
      if (next.some((existing) => existing.toLowerCase() === item.toLowerCase())) continue;
      if (next.length >= maxItems || item.length > maxLength) left.push(item);
      else next.push(item);
    }
    onChange(next);
    setDraft(left.join(", "));
    setTooLong(left.some((item) => item.length > maxLength));
  };
  return (
    <div>
      <Label id={id} label={label} />
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label={label}>
          {values.map((value) => (
            <li
              key={value}
              className="inline-flex items-center max-w-full gap-1 rounded-full bg-brand-100 py-1 pr-1 pl-3.5 text-[15px] font-medium text-brand-800"
            >
              <span className="min-w-0 wrap-break-word">{value}</span>
              <button
                type="button"
                className="grid size-7 shrink-0 place-content-center rounded-full text-brand-700 hover:bg-white"
                aria-label={`Remove ${value}`}
                onClick={() => {
                  onChange(values.filter((item) => item !== value));
                }}
              >
                <Icon name="close" className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          value={draft}
          disabled={values.length >= maxItems && !draft}
          placeholder={
            values.length >= maxItems ? `At most ${String(maxItems)}` : "Type and press Enter"
          }
          aria-invalid={tooLong || undefined}
          aria-describedby={tooLong ? `${id}-problem` : hint ? `${id}-hint` : undefined}
          className={inputClass.replace("mt-1.5 ", "")}
          onChange={(event) => {
            setDraft(event.target.value);
            setTooLong(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add();
            }
          }}
        />
        <Button variant="secondary" onClick={add} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
      {tooLong && (
        <p id={`${id}-problem`} role="alert" className="mt-1 text-sm font-medium text-red-700">
          Each one can have at most {maxLength} characters.
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  );
}
