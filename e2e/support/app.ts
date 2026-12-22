import { randomUUID } from "node:crypto";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

// All people, companies and addresses here are made up.
export const JOB = {
  title: "Junior Frontend Developer",
  description: `We are looking for a Junior Frontend Developer to join our web team in Lahore.

Responsibilities:
- Build responsive user interfaces with React and TypeScript
- Connect pages to REST APIs
- Write unit tests and review code with the team

Requirements:
- Bachelor's degree in Computer Science or Information Technology
- Good knowledge of HTML, CSS, JavaScript and React
- Experience with Git
- Knowledge of TypeScript and Docker is a plus`,
};

export const textbox = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });

/** The innermost card with this heading, not the same section in the resume preview. */
export const section = (page: Page, title: string) =>
  page
    .locator("section:not(article section)")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .last();

export const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { level: 1, name });

export const newUser = (name = "Bilal Ahmed") => ({
  name,
  email: `${name.split(" ")[0]?.toLowerCase() ?? "user"}.${randomUUID().slice(0, 8)}@example.com`,
  password: "Quiet-River-2291",
});
export type User = ReturnType<typeof newUser>;

export async function fillLogin(page: Page, user: Pick<User, "email" | "password">) {
  await textbox(page, "Email").fill(user.email);
  await page.getByLabel(/^Password/).fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function fillSignUp(page: Page, user: User) {
  await textbox(page, "Full name").fill(user.name);
  await textbox(page, "Email").fill(user.email);
  await page.getByLabel(/^Password/).fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
}

export async function signUp(page: Page, user = newUser()) {
  await page.goto("/register");
  await fillSignUp(page, user);
  await expect(heading(page, `Welcome, ${user.name.split(" ")[0] ?? ""}`)).toBeVisible();
  return user;
}

export async function logOut(page: Page, user: User) {
  await page
    .getByRole("button", { name: user.name.charAt(0) })
    .last()
    .click();
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();
}

/** Fills in the resume form as a student would, section by section. */
export async function fillResume(page: Page, user: User, title = "Frontend resume") {
  await textbox(page, "Name").fill(title);

  const personal = section(page, "Personal information");
  await personal.getByRole("textbox", { name: "Full name" }).fill(user.name);
  await personal.getByRole("textbox", { name: "Headline" }).fill("Final-year BSIT student");
  await personal.getByRole("textbox", { name: "Email" }).fill(user.email);
  await personal.getByRole("textbox", { name: "Phone" }).fill("0300 5550123");
  await personal.getByRole("textbox", { name: "Location" }).fill("Bahawalpur, Pakistan");
  await personal
    .getByRole("textbox", { name: "Summary" })
    .fill("Final-year BSIT student who builds web applications with React and Node.js.");
  await page.getByRole("button", { name: "+ Add link" }).click();
  await textbox(page, "Label").fill("GitHub");
  await textbox(page, "Address").fill("https://github.com/example");

  await page.getByRole("button", { name: "+ Add education entry" }).click();
  const education = section(page, "Education");
  await education.getByLabel("Institution").fill("The Islamia University of Bahawalpur");
  await education.getByLabel("Degree").fill("BS");
  await education.getByLabel("Field of study").fill("Information Technology");
  await education.getByLabel("Grade").fill("CGPA 3.4");
  await education.getByLabel("Start").fill("2023-02");
  await education.getByLabel("End (or expected)").fill("2026-12");

  await page.getByRole("button", { name: "+ Add job" }).click();
  const experience = section(page, "Experience");
  await experience.getByLabel("Job title").fill("Web Development Intern");
  await experience.getByLabel("Company").fill("Example Tech Solutions");
  await experience.getByLabel("Start").fill("2026-06");
  await experience.getByLabel(/^End/).fill("2026-08");
  await experience
    .getByLabel("What you did")
    .fill(
      "Built 6 responsive pages with React and Tailwind CSS\nConnected the pages to REST APIs\nFixed about 20 mobile layout bugs",
    );

  await page.getByRole("button", { name: "+ Add project" }).click();
  const projects = section(page, "Projects");
  await projects.getByLabel("Project name").fill("Library Management System");
  await projects.getByLabel("Your role").fill("Full-stack developer");
  await projects.getByRole("textbox", { name: "Technologies" }).fill("React, Node.js, MongoDB");
  await projects.getByRole("textbox", { name: "Technologies" }).press("Enter");
  await projects
    .getByLabel("What it does and what you built")
    .fill(
      "Built search, booking and return pages for students\nWrote a REST API with login and user roles",
    );

  await textbox(page, "Skills").fill(
    "Git, HTML, CSS, JavaScript, React, Node.js, MongoDB, REST APIs",
  );
  await textbox(page, "Skills").press("Enter");

  await page.getByRole("button", { name: "+ Add language" }).click();
  await textbox(page, "Language").fill("Urdu");
  await page.getByLabel("Level").selectOption("native");
}

export async function saveResume(page: Page) {
  await page.getByRole("button", { name: "Save resume" }).click();
  await expect(page.getByText("Resume saved.")).toBeVisible();
}

/** Signs up and saves a complete resume. Ends on the resume's edit page. */
export async function signUpWithResume(page: Page) {
  const user = await signUp(page);
  await page.goto("/resumes/new");
  await fillResume(page, user);
  await saveResume(page);
  await expect(page).toHaveURL(/\/resumes\/[0-9a-f]{24}\/edit$/);
  const id = /resumes\/([0-9a-f]{24})/.exec(page.url())?.[1] ?? "";
  return { user, id };
}

export async function analyzeJob(page: Page) {
  await page.goto("/jobs/new");
  await textbox(page, "Job title (optional)").fill(JOB.title);
  await textbox(page, "Job description").fill(JOB.description);
  await page.getByRole("button", { name: "Analyze job" }).click();
  await expect(heading(page, JOB.title)).toBeVisible({ timeout: 40_000 });
}

/**
 * Saves a picture for the project report in e2e/screenshots: from the top of the page, or from
 * the given element. Messages stay only when they are what the picture shows.
 */
export async function shot(
  page: Page,
  name: string,
  {
    full = false,
    from,
    message = false,
  }: { full?: boolean; from?: Locator; message?: boolean } = {},
) {
  const close = page.getByRole("button", { name: "Close message" });
  if (!message && (await close.isVisible())) await close.click();
  await page.evaluate(async () => {
    await document.fonts.ready;
    scrollTo(0, 0);
  });
  // 100 px down, below the bar at the top.
  await from?.evaluate((element) => {
    scrollTo(0, element.getBoundingClientRect().top - 100);
  });
  // Bars that float over the page would cover part of a full-page picture. Set through the DOM,
  // because the page's Content Security Policy blocks added style sheets.
  const float = (position: string) =>
    page.locator(".sticky").evaluateAll((bars, value) => {
      for (const bar of bars) (bar as HTMLElement).style.position = value;
    }, position);
  if (full) await float("static");
  await page.screenshot({
    path: path.join(import.meta.dirname, "../screenshots", `${name}.png`),
    fullPage: full,
    animations: "disabled",
  });
  if (full) await float("");
}
