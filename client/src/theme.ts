import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

const KEY = "theme";
const listeners = new Set<() => void>();
/** The choice when the browser blocks storage: it lasts until the page is closed. */
let unsaved: Theme | null = null;

function chosen(): Theme | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "dark" ? saved : unsaved;
  } catch {
    return unsaved;
  }
}

const devicePrefersDark = () => matchMedia("(prefers-color-scheme: dark)");

/** The user's own choice; until they make one, the device's setting. */
export const currentTheme = (): Theme =>
  chosen() ?? (devicePrefersDark().matches ? "dark" : "light");

function apply() {
  document.documentElement.dataset.theme = currentTheme();
  listeners.forEach((listener) => {
    listener();
  });
}

export function setTheme(theme: Theme) {
  unsaved = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage is blocked or full.
  }
  apply();
}

/** Applies the theme, and follows changes on the device and in other tabs. */
export function startTheme() {
  devicePrefersDark().addEventListener("change", apply);
  addEventListener("storage", apply);
  apply();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useTheme = () => useSyncExternalStore(subscribe, currentTheme);
