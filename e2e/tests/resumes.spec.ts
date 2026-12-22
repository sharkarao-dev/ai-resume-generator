import { expect, test } from "@playwright/test";
import {
  analyzeJob,
  heading,
  JOB,
  saveResume,
  shot,
  signUp,
  signUpWithResume,
  textbox,
} from "../support/app";

test("a draft is saved, and shows what it still needs (FR003, NFR009)", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Create your first resume" }).click();
  await textbox(page, "Name").fill("Draft resume");
  await textbox(page, "Full name").fill("Bilal Ahmed");
  await saveResume(page);
  await expect(page.getByText("Needed before AI writing and export")).toBeVisible();
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText(/Still needed:.*education.*skill/i)).toBeVisible();
  await shot(page, "19-draft-resume");
});

test("asks before leaving with unsaved changes", async ({ page }) => {
  await signUpWithResume(page);
  await textbox(page, "Headline").fill("Changed headline");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(textbox(page, "Headline")).toHaveValue("Changed headline");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await page.getByRole("button", { name: "Leave" }).click();
  await expect(heading(page, "Welcome, Bilal")).toBeVisible();
});

test("a failing AI service gives a clear message, and trying again works (NFR005)", async ({
  page,
}) => {
  const { id } = await signUpWithResume(page);
  await page.goto(`/resumes/${id}/ai`);
  // The answer the server gives when Gemini is overloaded, once.
  await page.route(
    "**/api/ai/generate-resume",
    (route) =>
      route.fulfill({
        status: 503,
        json: { success: false, message: "The AI service is busy. Please try again." },
      }),
    { times: 1 },
  );
  const generate = page.getByRole("button", { name: "Generate", exact: true });
  await generate.click();
  await expect(page.getByRole("alert")).toContainText("The AI service is busy");
  await shot(page, "20-ai-error", { message: true });
  await generate.click();
  await expect(textbox(page, "Professional summary")).not.toBeEmpty();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a job description that is too short is refused, and jobs can be deleted (FR006)", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/jobs/new");
  await textbox(page, "Job description").fill("React developer wanted");
  await page.getByRole("button", { name: "Analyze job" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/jobs\/new/);

  await analyzeJob(page);
  await page.getByRole("link", { name: "All job matches" }).click();
  await page.getByRole("button", { name: `Delete ${JOB.title}` }).click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page.getByText("No job matches yet")).toBeVisible();
});

test("a deleted resume is gone for good (FR003)", async ({ page }) => {
  const { id } = await signUpWithResume(page);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Delete Frontend resume" }).click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page.getByText("No resumes yet")).toBeVisible();
  await page.goto(`/resumes/${id}/edit`);
  await expect(page.getByText(/not found/i)).toBeVisible();
});
