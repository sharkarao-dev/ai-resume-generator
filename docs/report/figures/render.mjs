// Turns the SVG drawings into PNG pictures with the installed Chrome.
// Run from the repository root: python3 docs/report/figures/draw.py && node docs/report/figures/render.mjs
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const here = import.meta.dirname;
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 2 });
for (const file of readdirSync(path.join(here, "svg"))) {
  await page.setContent(
    `<body style="margin:0">${readFileSync(path.join(here, "svg", file), "utf8")}`,
  );
  await page
    .locator("svg")
    .screenshot({ path: path.join(here, file.replace(".svg", ".png")) });
}
await browser.close();
