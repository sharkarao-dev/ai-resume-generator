/** Stands in for what jsdom does not have: device settings and element sizes. */
const initial = { dark: false, reducedMotion: false };
let settings = { ...initial };
let listeners: (() => void)[] = [];

export function resetDevice() {
  settings = { ...initial };
  listeners = [];
}

/** Changes a device setting, as the user would in the system settings. */
export function setDevice(change: Partial<typeof initial>) {
  settings = { ...settings, ...change };
  listeners.forEach((listener) => {
    listener();
  });
}

export function stubDevice() {
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes("dark") ? settings.dark : settings.reducedMotion;
    },
    addEventListener: (_type: string, listener: () => void) => {
      listeners.push(listener);
    },
  })) as unknown as typeof window.matchMedia;
  window.ResizeObserver = class {
    observe() {
      // Sizes never change here.
    }
    unobserve() {
      // Nothing is observed.
    }
    disconnect() {
      // Nothing is observed.
    }
  };
}
