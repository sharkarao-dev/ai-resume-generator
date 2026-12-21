import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";

const inputClass =
  "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm " +
  "shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none " +
  "focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100";

interface FieldProps {
  label: string;
  hint?: string;
}

function Label({ id, label, required }: { id: string; label: string; required?: boolean }) {
  return (
    <label htmlFor={id} className="block text-sm font-medium text-slate-700">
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
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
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
      <p id={`${id}-hint`} className="mt-1 flex justify-between gap-2 text-xs text-slate-500">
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
      <select id={id} className={inputClass} {...props}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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
          className="absolute inset-y-0 right-0 mt-1 px-3 text-xs font-medium text-indigo-700"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * A list of short items such as skills: typed and added with Enter or a comma, removed with
 * their button. Duplicates (ignoring case) are not added.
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
  const add = () => {
    const items = draft
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const next = [...values];
    for (const item of items) {
      if (next.length >= maxItems) break;
      if (!next.some((existing) => existing.toLowerCase() === item.toLowerCase())) next.push(item);
    }
    onChange(next);
    setDraft("");
  };
  return (
    <div>
      <Label id={id} label={label} />
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label={label}>
          {values.map((value) => (
            <li
              key={value}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-1 pr-1 pl-3 text-sm text-indigo-900"
            >
              {value}
              <button
                type="button"
                className="rounded-full px-1.5 text-indigo-700 hover:bg-indigo-100"
                aria-label={`Remove ${value}`}
                onClick={() => {
                  onChange(values.filter((item) => item !== value));
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          value={draft}
          maxLength={maxLength}
          disabled={values.length >= maxItems}
          placeholder={
            values.length >= maxItems ? `At most ${String(maxItems)}` : "Type and press Enter"
          }
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={inputClass.replace("mt-1 ", "")}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50 disabled:text-slate-400"
        >
          Add
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}
