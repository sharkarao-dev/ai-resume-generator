import { expect, test, type Page } from "@playwright/test";
import {
  analyzeJob,
  fillResume,
  fillSignUp,
  heading,
  JOB,
  newUser,
  saveResume,
  section,
  shot,
  textbox,
} from "../support/app";
import { downloadedText } from "../support/pdf";

const AI_WAIT = { timeout: 40_000 };

const score = async (page: Page) => {
  const label = await page
    .getByRole("img", { name: /^Score \d+ out of 100$/ })
    .getAttribute("aria-label");
  return Number(/\d+/.exec(label ?? "")?.[0]);
};

async function download(page: Page) {
  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PDF" }).click();
  return waiting;
}

// The whole app in one visit, in the order of the SRS. With E2E_AI_PROVIDER=gemini the same
// steps run against the real AI, so nothing here depends on the exact words it writes.
test("from sign-up to a tailored PDF (FR001 to FR009) @live", async ({ page }) => {
  // Room for three real AI answers.
  test.setTimeout(180_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  const user = newUser();

  await test.step("create an account (FR001)", async () => {
    await page.goto("/");
    await expect(heading(page, /./)).toBeVisible();
    await shot(page, "01-landing");
    await page.getByRole("link", { name: "Sign up" }).first().click();
    await shot(page, "02-sign-up");
    await fillSignUp(page, user);
    await expect(heading(page, "Welcome, Bilal")).toBeVisible();
    await expect(page.getByText("No resumes yet")).toBeVisible();
    await shot(page, "04-dashboard-empty");
  });

  await test.step("build a resume, with a live preview (FR003)", async () => {
    await page.getByRole("link", { name: "Create your first resume" }).click();
    await fillResume(page, user);
    const preview = page.getByRole("article", { name: "Resume preview" });
    await expect(preview).toContainText("Library Management System");
    await saveResume(page);
    await expect(page.getByText("Ready for AI writing and PDF export")).toBeVisible();
    await shot(page, "05-resume-builder");
    await shot(page, "06-resume-builder-full", { full: true });
  });

  await test.step("write with AI (FR004)", async () => {
    await page.getByRole("link", { name: "Write with AI" }).click();
    await textbox(page, "Target role (optional)").fill(JOB.title);
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(textbox(page, "Professional summary")).not.toBeEmpty(AI_WAIT);
    await expect(textbox(page, "Bullet point 1").first()).not.toBeEmpty();
    await shot(page, "07-ai-writing");
    await shot(page, "08-ai-writing-full", { full: true });
  });

  const summary = "Frontend developer who builds fast, accessible pages with React.";
  await test.step("edit and preview the AI content (FR005)", async () => {
    await textbox(page, "Professional summary").fill(summary);
    await expect(page.getByRole("article", { name: "Resume preview" })).toContainText(summary);
    await page.getByRole("button", { name: "Save to resume" }).click();
    await expect(page.getByText(/Saved to your resume/)).toBeVisible();
  });

  await test.step("choose a template and download the PDF (FR009)", async () => {
    await page.getByRole("link", { name: "Export PDF" }).click();
    await page.getByRole("radio", { name: /Modern/ }).check({ force: true });
    await expect(page.getByRole("link", { name: "Download PDF" })).toBeVisible();
    await page.getByRole("radio", { name: "Navy" }).check({ force: true });
    const file = await download(page);
    expect(file.suggestedFilename()).toMatch(/\.pdf$/);
    const text = await downloadedText(file);
    for (const part of [
      user.name,
      user.email,
      summary,
      "Web Development Intern",
      "Library Management System",
      "The Islamia University of Bahawalpur",
      "Urdu",
    ]) {
      expect(text).toContain(part);
    }
    await file.saveAs("screenshots/exported-resume.pdf");
  });

  await test.step("analyze a job description (FR006)", async () => {
    await page.getByRole("link", { name: "Job matches" }).click();
    await page.getByRole("link", { name: "Match your first job" }).click();
    await textbox(page, "Job description").fill(JOB.description);
    await shot(page, "10-new-job-match");
    await analyzeJob(page);
    const asks = section(page, "What the job asks for");
    await expect(asks.getByRole("list", { name: "Skills" })).toContainText("TypeScript");
    await expect(asks.getByRole("list", { name: "Responsibilities" })).toBeVisible();
    await expect(asks.getByRole("list", { name: "Qualifications" })).toBeVisible();
    await shot(page, "11-job-requirements", { from: asks });
  });

  let before = 0;
  await test.step("score the resume against the job in under 3 seconds (FR007, NFR002)", async () => {
    const started = Date.now();
    await page.getByRole("button", { name: "Match", exact: true }).click();
    const result = page.getByRole("region", { name: "Match result" });
    await expect(result).toBeVisible();
    expect(Date.now() - started).toBeLessThan(3000);
    before = await score(page);
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThanOrEqual(100);
    await expect(result.getByRole("list", { name: "Missing keywords" })).toContainText("Docker");
    await expect(result.getByRole("list", { name: "Matched keywords" })).toContainText("React");
    await expect(result.getByRole("meter")).toHaveCount(4);
    await shot(page, "12-match-score", { from: result });
    await shot(page, "13-match-score-full", { full: true });
  });

  await test.step("tailor it as a new resume, leaving the first as it was (FR008)", async () => {
    await page.getByRole("button", { name: "Tailor resume with AI" }).click();
    await expect(page.getByText(`Tailored for ${JOB.title}`)).toBeVisible(AI_WAIT);
    await shot(page, "14-tailored-content");
    // The AI may not claim a skill the user does not have, however much the job wants it.
    await expect(page.getByRole("article", { name: "Resume preview" })).not.toContainText("Docker");
    await textbox(page, "Name of the new resume").fill("Tailored resume");
    await page.getByRole("button", { name: "Save as new resume" }).click();
    await expect(page.getByText('Saved as "Tailored resume"', { exact: false })).toBeVisible();
    await expect(page.getByText("For Tailored resume")).toBeVisible();
    expect(await score(page)).toBeGreaterThan(0);
    await shot(page, "15-tailored-score", {
      from: page.getByRole("region", { name: "Match result" }),
    });

    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Frontend resume" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tailored resume" })).toBeVisible();
    await shot(page, "16-dashboard");
    await page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Frontend resume" }) })
      .getByRole("link", { name: "Export PDF" })
      .click();
    expect(await downloadedText(await download(page))).toContain(summary);
  });

  await test.step("dark theme", async () => {
    await page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Tailored resume" })).toBeVisible();
    await page.getByRole("switch", { name: "Dark mode" }).click();
    await shot(page, "17-dashboard-dark");
  });

  // Includes anything the page's Content Security Policy blocked.
  expect(problems).toEqual([]);
});
