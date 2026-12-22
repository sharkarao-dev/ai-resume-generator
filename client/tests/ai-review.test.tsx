import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, mockApi, ok, renderApp, resumeId, savedResume, user } from "./helpers";

const loggedIn = { "GET /api/auth/me": ok({ user }) };
const path = `/resumes/${resumeId}/ai`;

const generated = {
  content: {
    summary: "Frontend developer who builds React apps.",
    skills: ["React", "JavaScript", "Git"],
    experience: [{ index: 0, bullets: ["Built 8 React components", "Fixed 12 bugs"] }],
  },
  sections: ["summary", "skills", "experience"],
  provider: "gemini",
  model: "gemini-test",
  warnings: ["Removed 1 skill that is not in your profile."],
};

describe("AI resume writing (FR004, FR005)", () => {
  it("generates, lets the user edit, and saves only what they accept", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      "POST /api/ai/generate-resume": ok(generated),
      [`PUT /api/resumes/${resumeId}/ai-content`]: (call) =>
        ok({
          resume: savedResume({ aiGeneratedContent: { ...(call.body as object), savedAt: "" } }),
        }),
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    // A resume without projects is not offered project bullet points.
    expect(await screen.findByRole("checkbox", { name: "Summary" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: "Project bullet points" })).toBeNull();

    // The page says what is sent to the AI service.
    expect(
      screen.getByText(/sent to Google Gemini; your name and contact details are not\./),
    ).toBeVisible();

    await person.type(screen.getByLabelText("Target role (optional)"), "Frontend Developer");
    await person.click(screen.getByRole("button", { name: "Generate" }));

    expect(await screen.findByText("Removed 1 skill that is not in your profile.")).toBeVisible();
    expect(screen.getByLabelText("Professional summary")).toHaveValue(
      "Frontend developer who builds React apps.",
    );
    expect(calls.find((call) => call.path === "/api/ai/generate-resume")?.body).toEqual({
      resumeId,
      targetRole: "Frontend Developer",
      sections: ["summary", "skills", "experience"],
    });

    // The user changes a bullet point, removes another and drops a skill.
    const first = screen.getByLabelText("Bullet point 1");
    await person.clear(first);
    await person.type(first, "Built reusable React components");
    await person.click(
      screen.getByRole("button", { name: "Remove bullet point 2 of Web Intern at Tech Co" }),
    );
    await person.click(screen.getByRole("button", { name: "Remove Git" }));

    // The preview shows the edits before saving.
    const preview = screen.getByRole("article", { name: "Resume preview" });
    expect(preview).toHaveTextContent("Built reusable React components");
    expect(preview).not.toHaveTextContent("Fixed 12 bugs");

    await person.click(screen.getByRole("button", { name: "Save to resume" }));

    expect(await screen.findByText(/Saved to your resume/)).toBeVisible();
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({
      targetRole: "Frontend Developer",
      summary: "Frontend developer who builds React apps.",
      skills: ["React", "JavaScript"],
      experience: [{ index: 0, bullets: ["Built reusable React components"] }],
      projects: [],
    });
  });

  it("regenerates one section and keeps the user's edits to the others", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({
        resume: savedResume({
          aiGeneratedContent: {
            summary: "My edited summary",
            skills: ["React"],
            experience: [{ index: 0, label: "Web Intern at Tech Co", bullets: ["Kept bullet"] }],
            projects: [],
            savedAt: "2026-12-21T10:00:00.000Z",
          },
        }),
      }),
      "POST /api/ai/generate-resume": ok({
        ...generated,
        content: { skills: ["Git", "React"] },
        sections: ["skills"],
      }),
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    expect(await screen.findByLabelText("Professional summary")).toHaveValue("My edited summary");
    await person.click(screen.getByRole("button", { name: "Regenerate skills" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Remove Git" })).toBeInTheDocument();
    });
    expect(screen.getByLabelText("Professional summary")).toHaveValue("My edited summary");
    expect(screen.getByLabelText("Bullet point 1")).toHaveValue("Kept bullet");
    expect(calls.find((call) => call.method === "POST")?.body).toMatchObject({
      sections: ["skills"],
    });
  });

  it("keeps what was typed while the AI was writing", async () => {
    let finish: (value: Response) => void = () => undefined;
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
    });
    const answer = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) =>
        url.endsWith("/ai/generate-resume")
          ? new Promise<Response>((resolve) => (finish = resolve))
          : answer(url, init),
      ),
    );
    const { user: person } = renderApp(path, { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Regenerate skills" }));
    expect(screen.getByText("Writing with AI")).toBeInTheDocument();
    await person.type(screen.getByLabelText("Professional summary"), "Typed meanwhile");
    finish(
      Response.json(ok({ ...generated, content: { skills: ["Git"] }, sections: ["skills"] }).body),
    );

    expect(await screen.findByText(/New content is ready/)).toBeInTheDocument();
    expect(screen.getByLabelText("Professional summary")).toHaveValue("Typed meanwhile");
    expect(screen.getByRole("button", { name: "Remove Git" })).toBeInTheDocument();
    expect(screen.queryByText("Writing with AI")).not.toBeInTheDocument();
  });

  it("says when content came from demo mode, not AI", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      "POST /api/ai/generate-resume": ok({ ...generated, provider: "demo", warnings: [] }),
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Generate" }));
    expect(
      await screen.findByText("Demo mode: this content was written by simple rules, not by AI."),
    ).toBeVisible();
  });

  it("shows why the AI could not write", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      "POST /api/ai/generate-resume": fail(
        429,
        "You have used all your AI requests for now. Please try again in 60 minutes.",
      ),
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Generate" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You have used all your AI requests for now.",
    );
  });

  it("asks for a complete resume first", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({
        resume: savedResume({ completeness: { isComplete: false, missing: ["Email"] } }),
      }),
    });
    renderApp(path, { loggedIn: true });

    const notice = await screen.findByText("Complete your resume before using AI writing");
    expect(notice.parentElement).toHaveTextContent("Missing: Email");
    expect(screen.queryByRole("button", { name: "Generate" })).toBeNull();
    expect(within(document.body).getByRole("link", { name: "Edit resume" })).toHaveAttribute(
      "href",
      `/resumes/${resumeId}/edit`,
    );
  });
});
