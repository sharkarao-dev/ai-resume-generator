import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, ok, renderApp, resumeId, user } from "./helpers";

const summary = (overrides: object = {}) => ({
  id: resumeId,
  title: "Frontend CV",
  fullName: "Ayesha Khan",
  completeness: { isComplete: true, missing: [] },
  tailoredFor: null,
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-21T10:00:00.000Z",
  ...overrides,
});

describe("dashboard", () => {
  it("lists resumes with what drafts still need", async () => {
    mockApi({
      "GET /api/auth/me": ok({ user }),
      "GET /api/resumes": ok({
        resumes: [
          summary(),
          summary({
            id: "6765f2d4a1b2c3d4e5f60720",
            title: "Draft CV",
            tailoredFor: { analysisId: "a1", jobTitle: "Web Developer" },
            fullName: null,
            completeness: { isComplete: false, missing: ["Email", "At least one skill"] },
          }),
        ],
      }),
    });
    renderApp("/dashboard", { loggedIn: true });

    const cards = await screen.findAllByRole("listitem");
    expect(cards[0]).toHaveTextContent("Frontend CV");
    expect(cards[0]).toHaveTextContent("Complete");
    // The card pictures the user's own resume, not the sample from the landing page.
    expect(cards[0]).toHaveTextContent("Ayesha Khan");
    expect(cards[0]).not.toHaveTextContent("Sana Malik");
    expect(cards[0]).not.toHaveTextContent("Tailored for");
    expect(cards[1]).toHaveTextContent("Tailored for Web Developer");
    expect(cards[1]).toHaveTextContent("Draft");
    expect(cards[1]).toHaveTextContent("Still needed: Email, At least one skill");
    expect(within(cards[1]!).getByRole("link", { name: "Write with AI" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("deletes a resume only after a second click", async () => {
    const calls = mockApi({
      "GET /api/auth/me": ok({ user }),
      "GET /api/resumes": ok({ resumes: [summary()] }),
      [`DELETE /api/resumes/${resumeId}`]: ok({}),
    });
    const { user: person } = renderApp("/dashboard", { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Delete Frontend CV" }));
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    await person.click(screen.getByRole("button", { name: "Delete for good" }));

    expect(await screen.findByText('"Frontend CV" was deleted.')).toBeInTheDocument();
    expect(screen.getByText("No resumes yet")).toBeInTheDocument();
  });
});
