import { expect, test } from "@playwright/test";
import { shot, signUpWithResume } from "../support/app";
import { downloadedText } from "../support/pdf";

// Chrome's PDF viewer is drawn wrongly in pictures at a raised pixel density.
test.use({ deviceScaleFactor: 1 });

test("every template downloads as a PDF with the same words (FR009)", async ({ page }) => {
  const { id } = await signUpWithResume(page);
  await page.goto(`/resumes/${id}/export`);
  const link = page.getByRole("link", { name: "Download PDF" });
  const words = new Set<string>();

  for (const [template, color] of [
    ["Classic", "Charcoal"],
    ["Compact", "Teal"],
    ["Modern", "Navy"],
  ] as const) {
    await page.getByRole("radio", { name: new RegExp(template) }).check({ force: true });
    await expect(link).toBeVisible();
    await page.getByRole("radio", { name: color }).check({ force: true });
    await expect(link).toBeVisible();
    const waiting = page.waitForEvent("download");
    await link.click();
    const file = await waiting;
    await file.saveAs(`screenshots/resume-${template.toLowerCase()}.pdf`);
    // Templates differ in capitals and in the marks between items, never in the words.
    words.add((await downloadedText(file)).toLowerCase().replace(/[\s|,•]+/g, ""));
  }
  expect(words.size).toBe(1);

  // The viewer draws in its own process, with no event to wait for.
  await page.waitForTimeout(1500);
  await shot(page, "09-export-pdf");
});
