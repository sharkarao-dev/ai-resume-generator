import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { setToken } from "../src/api/client";
import { createObjectURL, revokeObjectURL } from "./blob-urls";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  setToken(null);
  sessionStorage.clear();
});

// jsdom does not lay out pages, so it has no scrolling.
Element.prototype.scrollIntoView = vi.fn();

URL.createObjectURL = createObjectURL;
URL.revokeObjectURL = revokeObjectURL;
