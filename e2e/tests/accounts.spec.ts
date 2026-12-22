import { expect, test } from "@playwright/test";
import {
  fillLogin,
  fillSignUp,
  heading,
  logOut,
  newUser,
  shot,
  signUp,
  signUpWithResume,
  textbox,
} from "../support/app";

test("sign-up explains what is wrong, and an email is used only once (FR001, NFR009)", async ({
  page,
}) => {
  const user = await signUp(page);
  await logOut(page, user);
  await page.goto("/register");

  await fillSignUp(page, { ...user, email: "not-an-email", password: "short" });
  const alert = page.getByRole("alert");
  await expect(alert).toContainText(/email/i);
  await expect(alert).toContainText(/password/i);
  await shot(page, "03-sign-up-errors", { message: true });

  await fillSignUp(page, user);
  await expect(alert).toContainText(/already/i);
  await expect(page).toHaveURL(/register/);
});

test("log in returns to the page that was asked for, and log out ends access (FR002)", async ({
  page,
}) => {
  const user = await signUp(page);
  await logOut(page, user);

  await page.goto("/jobs");
  await expect(heading(page, "Log in")).toBeVisible();
  await shot(page, "18-log-in");
  await fillLogin(page, { ...user, password: "Wrong-Password-1" });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(heading(page, "Log in")).toBeVisible();

  await fillLogin(page, user);
  await expect(heading(page, "Job matches")).toBeVisible();
  await page.reload();
  await expect(heading(page, "Job matches")).toBeVisible();

  await logOut(page, user);
  await page.goto("/dashboard");
  await expect(heading(page, "Log in")).toBeVisible();
});

test("log out on all devices ends a session in another browser (NFR003)", async ({
  page,
  browser,
}) => {
  const user = await signUp(page);
  const other = await (await browser.newContext()).newPage();
  await other.goto("/login");
  await fillLogin(other, user);
  await expect(heading(other, "Welcome, Bilal")).toBeVisible();

  await page.getByRole("button", { name: user.name }).click();
  await page.getByRole("menuitem", { name: "Log out on all devices" }).click();
  await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();

  await other.goto("/jobs");
  await expect(other.getByText("Your session has ended. Please log in again.")).toBeVisible();
  await other.context().close();
});

test("one user cannot open another user's resume (NFR004)", async ({ page, browser }) => {
  const { id } = await signUpWithResume(page);
  const stranger = await (await browser.newContext()).newPage();
  await signUp(stranger, newUser("Sana Malik"));
  for (const view of ["edit", "ai", "export"]) {
    await stranger.goto(`/resumes/${id}/${view}`);
    await expect(stranger.getByText(/not found/i)).toBeVisible();
    await expect(stranger.getByText("Bilal Ahmed")).toHaveCount(0);
  }
  await stranger.goto("/dashboard");
  await expect(stranger.getByText("No resumes yet")).toBeVisible();
  await stranger.context().close();

  // Still there for its owner.
  await page.reload();
  await expect(textbox(page, "Full name")).toHaveValue("Bilal Ahmed");
});
