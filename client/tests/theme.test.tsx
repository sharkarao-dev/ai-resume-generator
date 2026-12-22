import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setDevice } from "./device";
import { mockApi, renderApp } from "./helpers";

const shown = () => document.documentElement.dataset.theme;

/** The app starts afresh, as on a page load. */
async function load() {
  const { startTheme } = await import("../src/theme");
  startTheme();
}

describe("light and dark themes", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("follows the device until the user chooses", async () => {
    setDevice({ dark: true });
    await load();
    expect(shown()).toBe("dark");
    act(() => {
      setDevice({ dark: false });
    });
    expect(shown()).toBe("light");
  });

  it("keeps the user's choice, whatever the device says", async () => {
    setDevice({ dark: true });
    localStorage.setItem("theme", "light");
    await load();
    expect(shown()).toBe("light");
    setDevice({ dark: true });
    expect(shown()).toBe("light");
  });

  it("ignores a saved value it does not know", async () => {
    localStorage.setItem("theme", '"><script>');
    await load();
    expect(shown()).toBe("light");
  });

  it("still switches when the browser blocks storage", async () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, clear: vi.fn() });
    await load();
    const { setTheme } = await import("../src/theme");
    setTheme("dark");
    expect(shown()).toBe("dark");
  });
});

describe("theme switch", () => {
  it("switches the page and remembers the choice", async () => {
    mockApi({});
    const { user } = renderApp("/");
    const control = await screen.findByRole("switch", { name: "Dark mode" });
    expect(control).not.toBeChecked();

    await user.click(control);
    expect(control).toBeChecked();
    expect(shown()).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");

    await user.click(control);
    expect(control).not.toBeChecked();
    expect(shown()).toBe("light");
  });
});
