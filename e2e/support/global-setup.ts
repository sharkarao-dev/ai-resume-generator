import { startApp } from "./stack";

/** Runs once before all tests. Playwright calls what it returns after the last one. */
export default function globalSetup() {
  return startApp();
}
