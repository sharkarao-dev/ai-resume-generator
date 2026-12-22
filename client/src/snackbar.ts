import { useSyncExternalStore } from "react";
import { ApiError } from "./api/client";

export interface Snack {
  id: number;
  tone: "success" | "error";
  title: string;
  items: string[];
}

// One message at a time: a new one replaces the last. It is kept outside the pages, so a
// message such as "Resume saved." is still there after moving to another page.
let current: Snack | undefined;
let lastId = 0;
const listeners = new Set<() => void>();

function set(snack: Snack | undefined) {
  current = snack;
  listeners.forEach((listener) => {
    listener();
  });
}

export function showSuccess(title: string) {
  set({ id: ++lastId, tone: "success", title, items: [] });
}

/** Shows what went wrong. Validation problems are listed under a plain heading. */
export function showError(error: unknown) {
  const known = error instanceof ApiError ? error : undefined;
  set({
    id: ++lastId,
    tone: "error",
    title:
      known?.message === "Validation failed"
        ? "Please check the following:"
        : (known?.message ?? "Something went wrong. Please try again."),
    items: known?.errors ?? [],
  });
}

export function closeSnack() {
  if (current) set(undefined);
}

export function closeError() {
  if (current?.tone === "error") set(undefined);
}

export function useSnack() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
