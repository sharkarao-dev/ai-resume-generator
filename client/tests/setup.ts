import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { setToken } from "../src/api/client";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setToken(null);
  sessionStorage.clear();
});

// jsdom does not lay out pages, so it has no scrolling.
Element.prototype.scrollIntoView = vi.fn();
