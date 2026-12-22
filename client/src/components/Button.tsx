import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";

const variants = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-300",
  accent: "bg-accent text-on-accent hover:bg-accent-strong",
  secondary: "bg-brand-100 text-brand-800 hover:bg-brand-200 disabled:text-slate-400",
  danger: "bg-red-50 text-red-700 hover:bg-red-100 disabled:text-red-300",
  ghost: "text-slate-700 hover:bg-slate-100 disabled:text-slate-400",
};

const sizes = {
  md: "min-h-11 px-5 text-[15px]",
  sm: "min-h-9 px-3 text-sm max-sm:min-h-11",
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-full py-1.5 text-center font-semibold " +
  "transition-colors disabled:cursor-not-allowed";

interface Look {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
}

/** With `busy`, it cannot be pressed and shows that its action is running. */
export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  busy = false,
  disabled,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & Look & { busy?: boolean }) {
  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      disabled={busy || disabled}
      {...props}
    >
      {busy && (
        <span
          aria-hidden="true"
          className="size-4 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current"
        />
      )}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: LinkProps & Look) {
  return <Link className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />;
}

/** A plain link to a file, which the router must not handle. */
export function DownloadLink({
  className = "",
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; download: string }) {
  return <a className={`${base} ${sizes.md} ${variants.primary} ${className}`} {...props} />;
}
