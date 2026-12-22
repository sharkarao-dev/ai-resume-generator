import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { closeError, closeSnack, useSnack } from "../snackbar";

const SUCCESS_MS = 6000;

const tones = {
  success: "bg-emerald-100 text-emerald-900",
  error: "bg-red-50 text-red-800",
};

/**
 * The result of the last action, always on screen however far the page is scrolled. Good news
 * leaves by itself; an error stays until it is closed, replaced or left behind.
 */
export function Snackbar() {
  const snack = useSnack();
  const { pathname } = useLocation();
  const [held, setHeld] = useState(false);
  const isError = snack?.tone === "error";

  useEffect(() => {
    if (!snack || isError || held) return;
    const timer = setTimeout(closeSnack, SUCCESS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [snack, isError, held]);

  // An error belongs to the page it happened on.
  useEffect(closeError, [pathname]);

  return (
    <div
      aria-live="polite"
      className="snackbar pointer-events-none fixed inset-x-4 z-40 flex justify-center"
    >
      {snack && (
        <div
          key={snack.id}
          role={isError ? "alert" : undefined}
          onMouseEnter={() => {
            setHeld(true);
          }}
          onMouseLeave={() => {
            setHeld(false);
          }}
          className={`rise pointer-events-auto flex max-h-[45vh] w-full max-w-lg items-start gap-2 overflow-y-auto rounded-3xl py-3 pr-2 pl-5 shadow-[0_12px_36px_#0c241940] ${tones[snack.tone]}`}
        >
          <div className="min-w-0 flex-1 py-2 wrap-break-word">
            <p className="font-semibold">{snack.title}</p>
            {snack.items.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {snack.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            aria-label="Close message"
            onClick={() => {
              setHeld(false);
              closeSnack();
            }}
            className="grid size-11 shrink-0 place-content-center rounded-full hover:bg-current/10"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            >
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
