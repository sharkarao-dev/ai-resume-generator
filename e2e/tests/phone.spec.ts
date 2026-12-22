import { expect, test } from "@playwright/test";
import { analyzeJob, heading, shot, signUpWithResume, textbox } from "../support/app";
import { downloadedText } from "../support/pdf";

test("the whole app works on a phone, with nothing wider than the screen (NFR001, NFR007)", async ({
  page,
}) => {
  const fits = async (name: string) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra, `${name} is wider than the screen`).toBeLessThanOrEqual(0);
  };

  await page.goto("/");
  await expect(heading(page, /./)).toBeVisible();
  await fits("landing page");
  await shot(page, "21-phone-landing");

  const { id } = await signUpWithResume(page);
  await fits("resume builder");
  await shot(page, "22-phone-builder");
  await page.getByRole("tab", { name: "Preview" }).click();
  await expect(page.getByRole("article", { name: "Resume preview" })).toBeVisible();
  await fits("preview");
  await shot(page, "23-phone-preview");

  await page.goto(`/resumes/${id}/ai`);
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(textbox(page, "Professional summary")).not.toBeEmpty({ timeout: 40_000 });
  await fits("AI writing");

  await analyzeJob(page);
  await page.getByRole("button", { name: "Match", exact: true }).click();
  await expect(page.getByRole("region", { name: "Match result" })).toBeVisible();
  await fits("job match");
  await shot(page, "24-phone-match", { from: page.getByRole("region", { name: "Match result" }) });

  await page.goto(`/resumes/${id}/export`);
  const link = page.getByRole("link", { name: "Download PDF" });
  await expect(link).toBeVisible();
  await fits("PDF export");
  const waiting = page.waitForEvent("download");
  await link.click();
  expect(await downloadedText(await waiting)).toContain("Bilal Ahmed");

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Frontend resume" })).toBeVisible();
  await fits("dashboard");
  await shot(page, "25-phone-dashboard");
});
