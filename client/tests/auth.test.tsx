import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getToken } from "../src/api/client";
import { fail, mockApi, ok, renderApp, user } from "./helpers";

const session = ok({ user, token: "new-token" });

describe("accounts (FR001, FR002)", () => {
  it("sends a guest who opens a private page to log in, then back to that page", async () => {
    const calls = mockApi({
      "POST /api/auth/login": session,
      "GET /api/resumes": ok({ resumes: [] }),
    });
    const { user: person, router } = renderApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    await person.type(screen.getByLabelText(/Email/), "ayesha@example.com");
    await person.type(screen.getByLabelText(/^Password/), "Harbor-Quill-81");
    await person.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("No resumes yet")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dashboard");
    expect(calls[0]?.body).toEqual({ email: "ayesha@example.com", password: "Harbor-Quill-81" });
    expect(getToken()).toBe("new-token");
  });

  it("never follows a return address to another site", async () => {
    mockApi({ "POST /api/auth/login": session, "GET /api/resumes": ok({ resumes: [] }) });
    const { user: person, router } = renderApp("/login", { state: { from: "//evil.example" } });

    await person.type(await screen.findByLabelText(/Email/), "ayesha@example.com");
    await person.type(screen.getByLabelText(/^Password/), "Harbor-Quill-81");
    await person.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dashboard");
    });
  });

  it("shows the server's message when login fails", async () => {
    mockApi({ "POST /api/auth/login": fail(401, "Invalid email or password") });
    const { user: person } = renderApp("/login");

    await person.type(await screen.findByLabelText(/Email/), "ayesha@example.com");
    await person.type(screen.getByLabelText(/^Password/), "wrong-password");
    await person.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(getToken()).toBeNull();
  });

  it("lists every sign-up problem under a plain heading", async () => {
    const calls = mockApi({
      "POST /api/auth/register": fail(400, "Validation failed", [
        "This password is too common. Choose another.",
      ]),
    });
    const { user: person } = renderApp("/register");

    await person.type(await screen.findByLabelText(/Full name/), "Ayesha Khan");
    await person.type(screen.getByLabelText(/Email/), "ayesha@example.com");
    await person.type(screen.getByLabelText(/^Password/), "password");
    await person.click(screen.getByRole("button", { name: "Create account" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Please check the following:");
    expect(alert).toHaveTextContent("This password is too common. Choose another.");
    expect(calls[0]?.body).toEqual({
      name: "Ayesha Khan",
      email: "ayesha@example.com",
      password: "password",
    });
  });

  it("checks a saved login with the server and asks to log in again when it has ended", async () => {
    mockApi({ "GET /api/auth/me": fail(401, "Please log in to continue") });
    renderApp("/dashboard", { loggedIn: true });

    expect(await screen.findByText("Your session has ended. Please log in again.")).toBeVisible();
    expect(getToken()).toBeNull();
  });

  it("logs out of this tab", async () => {
    mockApi({ "GET /api/auth/me": ok({ user }), "GET /api/resumes": ok({ resumes: [] }) });
    const { user: person, router } = renderApp("/dashboard", { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: /Ayesha Khan/ }));
    await person.click(screen.getByRole("menuitem", { name: "Log out" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
    expect(getToken()).toBeNull();
    expect(screen.getByRole("navigation", { name: "Main" })).toHaveTextContent("Log in");
  });

  it("logs out on all devices through the server", async () => {
    const calls = mockApi({
      "GET /api/auth/me": ok({ user }),
      "GET /api/resumes": ok({ resumes: [] }),
      "POST /api/auth/logout-all": ok({}),
    });
    const { user: person } = renderApp("/dashboard", { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: /Ayesha Khan/ }));
    await person.click(screen.getByRole("menuitem", { name: "Log out on all devices" }));

    await waitFor(() => {
      expect(getToken()).toBeNull();
    });
    expect(calls.map((call) => `${call.method} ${call.path}`)).toContain(
      "POST /api/auth/logout-all",
    );
  });

  it("sends a logged-in user from the login page to the dashboard", async () => {
    mockApi({ "GET /api/auth/me": ok({ user }), "GET /api/resumes": ok({ resumes: [] }) });
    const { router } = renderApp("/login", { loggedIn: true });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dashboard");
    });
  });
});
