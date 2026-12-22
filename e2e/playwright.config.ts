import { defineConfig, devices } from "@playwright/test";
import { WEB_URL } from "./support/addresses";

export default defineConfig({
  testDir: "tests",
  globalSetup: "./support/global-setup.ts",
  // Every test makes its own account, so tests cannot affect each other.
  fullyParallel: true,
  workers: 3,
  // A test that passes only sometimes is a problem to fix, not to retry.
  retries: 0,
  // Long enough for a real AI answer in the live run (see README).
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: WEB_URL,
    actionTimeout: 10_000,
    // The Chrome that is already installed, so no browser is downloaded.
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      testIgnore: "phone.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1360, height: 850 },
        deviceScaleFactor: 1.5,
      },
    },
    {
      name: "phone",
      testMatch: "phone.spec.ts",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
  ],
});
