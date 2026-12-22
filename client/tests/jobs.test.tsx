import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, mockApi, ok, renderApp, resumeId, savedResume, user } from "./helpers";

const loggedIn = { "GET /api/auth/me": ok({ user }) };
const jobId = "6765f2d4a1b2c3d4e5f60800";
const otherResumeId = "6765f2d4a1b2c3d4e5f60721";

const description =
  "We are looking for a junior frontend developer to build responsive pages with React and " +
  "TypeScript, write unit tests with Jest and use Git every day in a small team.";

function analysis(overrides: object = {}) {
  return {
    id: jobId,
    jobTitle: "Junior Frontend Developer",
    jobDescription: description,
    requirements: {
      skills: ["React", "TypeScript", "Jest", "Git"],
      keywords: ["accessibility"],
      responsibilities: ["build responsive pages"],
      qualifications: ["degree in computer science"],
    },
    extractedKeywords: ["React", "TypeScript", "Jest", "Git", "accessibility"],
    analysisProvider: "gemini",
    resumeId: null,
    atsScore: null,
    scoreBreakdown: null,
    matchedKeywords: [],
    missingKeywords: [],
    feedback: [],
    matchedAt: null,
    tailoredContent: null,
    createdAt: "2026-12-21T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    ...overrides,
  };
}

const matched = {
  resumeId,
  atsScore: 64,
  scoreBreakdown: { keywords: 21, completeness: 25, relevance: 6, formatting: 12 },
  matchedKeywords: ["React", "Git"],
  missingKeywords: ["TypeScript", "Jest", "accessibility"],
  feedback: [
    { section: "keywords", status: "improve", message: "Add TypeScript if you have used it." },
    { section: "summary", status: "good", message: "You have a summary." },
  ],
  matchedAt: "2026-12-21T10:05:00.000Z",
};

const tailored = {
  resumeId,
  targetRole: "Junior Frontend Developer",
  sections: ["summary"],
  content: { summary: "Frontend intern who builds React pages and uses Git daily." },
  suggestions: ["The job asks for Jest. If you have used it, add it to your skills."],
  warnings: [],
  provider: "gemini",
  model: "gemini-test",
  createdAt: "2026-12-21T10:06:00.000Z",
};

const resumeSummary = (id: string, title: string, isComplete = true) => ({
  id,
  title,
  fullName: "Ayesha Khan",
  completeness: { isComplete, missing: isComplete ? [] : ["At least one skill"] },
  tailoredFor: null as object | null,
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-21T10:00:00.000Z",
});

const resumes = ok({
  resumes: [
    resumeSummary(resumeId, "Frontend CV"),
    resumeSummary(otherResumeId, "Backend CV", false),
  ],
});

describe("job analysis (FR006)", () => {
  it("checks the description before sending it", async () => {
    const calls = mockApi(loggedIn);
    const { user: person } = renderApp("/jobs/new", { loggedIn: true });

    await person.type(await screen.findByLabelText(/Job description/), "React developer wanted.");
    await person.click(screen.getByRole("button", { name: "Analyze job" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Job description is too short. Paste the full description (at least 100 characters).",
    );
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("analyzes a pasted description and shows what the job asks for", async () => {
    const calls = mockApi({
      ...loggedIn,
      "POST /api/jobs/analyze": {
        status: 201,
        body: {
          success: true,
          message: "Job description analyzed",
          data: {
            analysis: analysis(),
            warnings: ["Removed 1 item the AI listed that the job description does not contain."],
          },
        },
      },
      [`GET /api/jobs/${jobId}`]: ok({ analysis: analysis() }),
      "GET /api/resumes": resumes,
    });
    const { user: person, router } = renderApp("/jobs/new", { loggedIn: true });

    await person.type(
      await screen.findByLabelText("Job title (optional)"),
      "Junior Frontend Developer",
    );
    await person.type(screen.getByLabelText(/Job description/), `  ${description}  `);
    await person.click(screen.getByRole("button", { name: "Analyze job" }));

    expect(await screen.findByText("What the job asks for")).toBeVisible();
    expect(router.state.location.pathname).toBe(`/jobs/${jobId}`);
    expect(calls.find((call) => call.method === "POST")?.body).toEqual({
      jobDescription: description,
      jobTitle: "Junior Frontend Developer",
    });
    expect(
      screen.getByText("Removed 1 item the AI listed that the job description does not contain."),
    ).toBeVisible();
    const skills = screen.getByRole("list", { name: "Skills" });
    expect(
      within(skills)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["React", "TypeScript", "Jest", "Git"]);
    expect(screen.getByRole("list", { name: "Responsibilities" })).toHaveTextContent(
      "build responsive pages",
    );
  });

  it("shows the server's reason when a description is refused", async () => {
    mockApi({
      ...loggedIn,
      "POST /api/jobs/analyze": fail(
        409,
        "You can keep at most 50 job analyses. Delete one to analyze another.",
      ),
    });
    const { user: person } = renderApp("/jobs/new", { loggedIn: true });

    await person.type(await screen.findByLabelText(/Job description/), description);
    await person.click(screen.getByRole("button", { name: "Analyze job" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You can keep at most 50 job analyses.",
    );
  });

  it("says when the description was read in demo mode", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: ok({ analysis: analysis({ analysisProvider: "demo" }) }),
      "GET /api/resumes": resumes,
    });
    renderApp(`/jobs/${jobId}`, { loggedIn: true });
    expect(
      await screen.findByText(
        "Demo mode: this job description was read by simple rules, not by AI.",
      ),
    ).toBeVisible();
  });
});

describe("matching and score (FR007)", () => {
  it("matches the chosen resume and shows the score, keywords and feedback", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: ok({ analysis: analysis() }),
      "GET /api/resumes": resumes,
      "POST /api/jobs/match": ok({ analysis: analysis(matched) }),
    });
    const { user: person } = renderApp(`/jobs/${jobId}`, { loggedIn: true });

    const select = await screen.findByLabelText("Resume");
    expect(within(select).getByRole("option", { name: "Backend CV (draft)" })).toBeInTheDocument();
    await person.click(screen.getByRole("button", { name: "Match" }));

    expect(await screen.findByLabelText("Score 64 out of 100")).toBeVisible();
    expect(calls.find((call) => call.path === "/api/jobs/match")?.body).toEqual({
      analysisId: jobId,
      resumeId,
    });
    expect(screen.getByText("Fair match")).toBeVisible();
    expect(screen.getByRole("meter", { name: "Keyword match" })).toHaveAttribute(
      "aria-valuenow",
      "21",
    );
    expect(screen.getByRole("meter", { name: "Keyword match" })).toHaveAttribute(
      "aria-valuemax",
      "40",
    );
    expect(screen.getByRole("list", { name: "Matched keywords" })).toHaveTextContent("ReactGit");
    expect(screen.getByRole("list", { name: "Missing keywords" })).toHaveTextContent(
      "TypeScriptJestaccessibility",
    );
    expect(screen.getByRole("list", { name: "To improve" })).toHaveTextContent(
      "Add TypeScript if you have used it.",
    );
    expect(screen.getByRole("list", { name: "Already good" })).toHaveTextContent(
      "You have a summary.",
    );
    expect(screen.getByRole("button", { name: "Match again" })).toBeInTheDocument();
  });

  it("matches another resume when one is chosen", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: ok({ analysis: analysis(matched) }),
      "GET /api/resumes": resumes,
      "POST /api/jobs/match": ok({ analysis: analysis({ ...matched, resumeId: otherResumeId }) }),
    });
    const { user: person } = renderApp(`/jobs/${jobId}`, { loggedIn: true });

    await person.selectOptions(await screen.findByLabelText("Resume"), "Backend CV (draft)");
    await person.click(screen.getByRole("button", { name: "Match" }));

    await waitFor(() => {
      expect(calls.find((call) => call.path === "/api/jobs/match")?.body).toEqual({
        analysisId: jobId,
        resumeId: otherResumeId,
      });
    });
    expect(await screen.findByText("For Backend CV")).toBeVisible();
  });
});

describe("tailoring (FR008)", () => {
  it("writes content for the job and opens it for review, unsaved", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: () =>
        ok({
          analysis: analysis(
            calls.some((call) => call.path === "/api/jobs/tailor")
              ? { ...matched, tailoredContent: tailored }
              : matched,
          ),
        }),
      "GET /api/resumes": resumes,
      "POST /api/jobs/tailor": ok({ analysisId: jobId, ...tailored }),
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      [`PUT /api/resumes/${resumeId}/ai-content`]: (call) =>
        ok({
          resume: savedResume({ aiGeneratedContent: { ...(call.body as object), savedAt: "" } }),
        }),
    });
    const { user: person, router } = renderApp(`/jobs/${jobId}`, { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Tailor resume with AI" }));

    expect(await screen.findByText("Tailored for Junior Frontend Developer")).toBeVisible();
    expect(router.state.location.pathname).toBe(`/resumes/${resumeId}/ai`);
    expect(router.state.location.search).toBe(`?analysis=${jobId}`);
    expect(calls.find((call) => call.path === "/api/jobs/tailor")?.body).toEqual({
      analysisId: jobId,
    });
    expect(screen.getByRole("list", { name: "Suggestions" })).toHaveTextContent(
      "The job asks for Jest.",
    );
    expect(screen.getByLabelText("Professional summary")).toHaveValue(
      "Frontend intern who builds React pages and uses Git daily.",
    );
    expect(screen.getByLabelText("Target role (optional)")).toHaveValue(
      "Junior Frontend Developer",
    );
    // Nothing is saved until the user saves.
    expect(calls.some((call) => call.method === "PUT")).toBe(false);

    await person.click(screen.getByRole("button", { name: "Update this resume" }));
    expect(await screen.findByText(/Saved to your resume/)).toBeVisible();
    expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({
      targetRole: "Junior Frontend Developer",
      summary: "Frontend intern who builds React pages and uses Git daily.",
    });
  });

  describe("saving as a new resume", () => {
    const copyId = "6765f2d4a1b2c3d4e5f60730";
    const tailoredFor = { analysisId: jobId, jobTitle: "Junior Frontend Developer" };
    const review = (resume: object = {}) => ({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: ok({
        analysis: analysis({ ...matched, tailoredContent: tailored }),
      }),
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume(resume) }),
    });
    const path = `/resumes/${resumeId}/ai?analysis=${jobId}`;
    const buttons = () =>
      screen
        .getAllByRole("button")
        .map((button) => button.textContent)
        .filter((text) => text === "Save as new resume" || text === "Update this resume");

    it("saves the edited content under the chosen name and shows the new score", async () => {
      let saved = false;
      const calls = mockApi({
        ...review(),
        [`GET /api/jobs/${jobId}`]: () =>
          ok({
            analysis: analysis({
              ...matched,
              tailoredContent: tailored,
              ...(saved && { resumeId: copyId, atsScore: 81 }),
            }),
          }),
        "GET /api/resumes": ok({
          resumes: [
            { ...resumeSummary(copyId, "My tailored CV"), tailoredFor },
            resumeSummary(resumeId, "Frontend CV"),
          ],
        }),
        "POST /api/jobs/tailored-resume": () => {
          saved = true;
          return {
            status: 201,
            ...ok({ resume: savedResume({ id: copyId, title: "My tailored CV", tailoredFor }) }),
          };
        },
      });
      const { user: person, router } = renderApp(path, { loggedIn: true });

      const name = await screen.findByLabelText("Name of the new resume");
      expect(name).toHaveValue("Frontend CV - Junior Frontend Developer");
      expect(buttons()).toEqual(["Save as new resume", "Update this resume"]);
      await person.clear(name);
      await person.type(name, "My tailored CV ");
      await person.type(screen.getByLabelText("Professional summary"), " Edited.");
      await person.click(screen.getByRole("button", { name: "Save as new resume" }));

      expect(await screen.findByLabelText("Score 81 out of 100")).toBeVisible();
      expect(screen.getByText(/Saved as "My tailored CV"/)).toBeVisible();
      expect(router.state.location.pathname).toBe(`/jobs/${jobId}`);
      expect(calls.find((call) => call.method === "POST")?.body).toMatchObject({
        analysisId: jobId,
        resumeId,
        title: "My tailored CV",
        content: { summary: `${tailored.content.summary} Edited.` },
      });
      // The original resume is never written to.
      expect(calls.some((call) => call.method === "PUT")).toBe(false);
      expect(screen.getByRole("link", { name: "Open tailored resume" })).toHaveAttribute(
        "href",
        `/resumes/${copyId}/ai`,
      );
    });

    it("stays on the page with the edits when saving fails", async () => {
      mockApi({
        ...review(),
        "POST /api/jobs/tailored-resume": fail(409, "You can keep at most 20 resumes."),
      });
      const { user: person, router } = renderApp(path, { loggedIn: true });
      await person.type(await screen.findByLabelText("Professional summary"), " Edited.");
      await person.click(screen.getByRole("button", { name: "Save as new resume" }));

      expect(await screen.findByText("You can keep at most 20 resumes.")).toBeVisible();
      expect(router.state.location.pathname).toBe(`/resumes/${resumeId}/ai`);
      expect(screen.getByLabelText("Professional summary")).toHaveValue(
        `${tailored.content.summary} Edited.`,
      );
      expect(screen.getByRole("button", { name: "Save as new resume" })).toBeEnabled();
    });

    it("puts updating first for a copy already made for this job", async () => {
      mockApi(review({ tailoredFor }));
      renderApp(path, { loggedIn: true });
      await screen.findByLabelText("Name of the new resume");
      expect(buttons()).toEqual(["Update this resume", "Save as new resume"]);
    });

    it("names a copy of a copy after the new job only", async () => {
      mockApi(
        review({
          title: "Frontend CV - Web Developer",
          tailoredFor: { analysisId: "6765f2d4a1b2c3d4e5f60899", jobTitle: "Web Developer" },
        }),
      );
      renderApp(path, { loggedIn: true });
      expect(await screen.findByLabelText("Name of the new resume")).toHaveValue(
        "Frontend CV - Junior Frontend Developer",
      );
      expect(buttons()).toEqual(["Save as new resume", "Update this resume"]);
    });

    it("is offered only for content tailored for a job", async () => {
      mockApi(review());
      renderApp(`/resumes/${resumeId}/ai`, { loggedIn: true });
      expect(await screen.findByRole("button", { name: "Save to resume" })).toBeVisible();
      expect(screen.queryByLabelText("Name of the new resume")).toBeNull();
      expect(buttons()).toEqual([]);
    });
  });

  it("ignores content tailored for another resume", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: ok({
        analysis: analysis({
          ...matched,
          resumeId: otherResumeId,
          tailoredContent: { ...tailored, resumeId: otherResumeId },
        }),
      }),
      [`GET /api/resumes/${resumeId}`]: ok({
        resume: savedResume({
          aiGeneratedContent: {
            summary: "My saved summary",
            skills: [],
            experience: [],
            projects: [],
            savedAt: "2026-12-21T09:00:00.000Z",
          },
        }),
      }),
    });
    renderApp(`/resumes/${resumeId}/ai?analysis=${jobId}`, { loggedIn: true });

    expect(
      await screen.findByText(
        "No tailored content was found for this resume, so your saved content is shown.",
      ),
    ).toBeVisible();
    expect(screen.getByLabelText("Professional summary")).toHaveValue("My saved summary");
    expect(screen.queryByText(/Tailored for/)).toBeNull();
  });

  it("offers tailoring only after a match", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/jobs/${jobId}`]: ok({ analysis: analysis() }),
      "GET /api/resumes": resumes,
    });
    renderApp(`/jobs/${jobId}`, { loggedIn: true });
    await screen.findByLabelText("Resume");
    expect(screen.queryByRole("button", { name: /Tailor/ })).toBeNull();
  });
});

describe("job match list", () => {
  it("lists analyses with their scores and deletes one after a second click", async () => {
    const calls = mockApi({
      ...loggedIn,
      "GET /api/jobs": ok({
        analyses: [
          {
            id: jobId,
            jobTitle: "Junior Frontend Developer",
            keywordCount: 5,
            resumeId,
            atsScore: 64,
            matchedAt: "2026-12-21T10:05:00.000Z",
            createdAt: "2026-12-21T10:00:00.000Z",
          },
          {
            id: "6765f2d4a1b2c3d4e5f60801",
            jobTitle: null,
            keywordCount: 1,
            resumeId: null,
            atsScore: null,
            matchedAt: null,
            createdAt: "2026-12-20T10:00:00.000Z",
          },
        ],
      }),
      [`DELETE /api/jobs/${jobId}`]: ok({}),
    });
    const { user: person } = renderApp("/jobs", { loggedIn: true });

    const cards = await screen.findAllByRole("listitem");
    expect(cards[0]).toHaveTextContent("64/100 · Fair match");
    expect(cards[1]).toHaveTextContent("Untitled job");
    expect(cards[1]).toHaveTextContent("Not matched");
    expect(cards[1]).toHaveTextContent("1 keyword found");

    await person.click(screen.getByRole("button", { name: "Delete Junior Frontend Developer" }));
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    await person.click(screen.getByRole("button", { name: "Delete for good" }));

    expect(await screen.findByText('"Junior Frontend Developer" was deleted.')).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});
