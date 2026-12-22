import { setTheme, useTheme } from "../theme";

/** Switches between light and dark. */
export function ThemeSwitch() {
  const dark = useTheme() === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={() => {
        setTheme(dark ? "light" : "dark");
      }}
      className="flex h-11 w-16 shrink-0 items-center rounded-full px-1"
    >
      <span className="relative block h-8 w-14 rounded-full bg-brand-200 transition-colors">
        <span
          className={`absolute top-1 left-1 grid size-6 place-content-center rounded-full bg-white text-ink transition-transform ${dark ? "translate-x-6" : ""}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
            {dark ? (
              <path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1Z" />
            ) : (
              <>
                <circle cx="12" cy="12" r="4.6" />
                <path
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  d="M12 2.2v2M12 19.8v2M2.2 12h2M19.8 12h2M5.1 5.1l1.4 1.4M17.5 17.5l1.4 1.4M5.1 18.9l1.4-1.4M17.5 6.5l1.4-1.4"
                />
              </>
            )}
          </svg>
        </span>
      </span>
    </button>
  );
}
