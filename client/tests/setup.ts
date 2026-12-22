import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { setToken } from "../src/api/client";
import { closeSnack } from "../src/snackbar";
import { resetDevice, stubDevice } from "./device";
import { createObjectURL, revokeObjectURL } from "./blob-urls";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  setToken(null);
  closeSnack();
  sessionStorage.clear();
  localStorage.clear();
  resetDevice();
});

stubDevice();

URL.createObjectURL = createObjectURL;
URL.revokeObjectURL = revokeObjectURL;
