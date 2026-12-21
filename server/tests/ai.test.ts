import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import {
  AiServiceError,
  setAiProviderForTests,
  type AiFailureKind,
  type AiProvider,
  type AiTask,
} from "../src/integrations/ai/index.js";
import { AiRequestLog } from "../src/models/ai-request-log.model.js";
import { Resume } from "../src/models/resume.model.js";
import { useTestDatabase } from "./setup-db.js";

const profile = {
  title: "CV",
  personalInfo: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "+92 300 1234567",
    location: "Bahawalpur",
    headline: "Final-year BSIT student",
  },
  education: [{ institution: "IUB", degree: "BS IT" }],
  experience: [
    {
      jobTitle: "Intern",
      company: "Tech Co",
      current: true,
      description: "Built React components. Fixed 12 bugs.",
    },
  ],
  projects: [{ name: "Resume Builder", technologies: ["React", "Node.js"] }],
  skills: ["React", "Node.js", "MongoDB"],
};

/** A provider that records each task and answers with a fixed result or failure. */
function fakeProvider(answer: unknown, tokens = 120) {
  const tasks: AiTask[] = [];
  const provider: AiProvider = {
    name: "gemini",
    model: "gemini-test",
    run: (task) => {
      tasks.push(task);
      return answer instanceof AiServiceError
        ? Promise.reject(answer)
        : Promise.resolve({ output: answer, tokens });
    },
  };
  return { provider, tasks };
}

describe("AI resume generation (FR004, FR005, NFR005)", () => {
  useTestDatabase();

  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });
  afterEach(() => {
    setAiProviderForTests(undefined);
    vi.restoreAllMocks();
  });

  let accounts = 0;
  async function signUp() {
    accounts += 1;
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: `ai${String(accounts)}@example.com`,
        password: "Harbor-Quill-81",
      });
    return { token: String(res.body.data.token), id: String(res.body.data.user.id) };
  }

  async function userWithResume(body: object = profile) {
    const user = await signUp();
    const res = await request(app)
      .post("/api/resumes")
      .set("Authorization", `Bearer ${user.token}`)
      .send(body);
    return { ...user, resumeId: String(res.body.data.resume.id) };
  }

  const generate = (token: string, body: object) =>
    request(app).post("/api/ai/generate-resume").set("Authorization", `Bearer ${token}`).send(body);

  const saveContent = (token: string, id: string, body: object) =>
    request(app)
      .put(`/api/resumes/${id}/ai-content`)
      .set("Authorization", `Bearer ${token}`)
      .send(body);

  describe("generate", () => {
    it("requires a login", async () => {
      const res = await request(app).post("/api/ai/generate-resume").send({});
      expect(res.status).toBe(401);
    });

    it("returns content to review without saving it (UC003)", async () => {
      const { token, resumeId } = await userWithResume();
      const res = await generate(token, { resumeId, targetRole: "Frontend Developer" });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Content generated. Review it, then save it to your resume.");
      expect(res.body.data).toMatchObject({
        sections: ["summary", "skills", "experience", "projects"],
        targetRole: "Frontend Developer",
        provider: "demo",
        warnings: [],
      });
      expect(res.body.data.content.summary).toContain("Final-year BSIT student");
      expect(res.body.data.content.experience).toEqual([
        { index: 0, bullets: ["Built React components.", "Fixed 12 bugs."] },
      ]);
      expect((await Resume.findById(resumeId).lean())?.aiGeneratedContent).toBeNull();
    });

    it("can regenerate one section only", async () => {
      const { token, resumeId } = await userWithResume();
      const res = await generate(token, { resumeId, sections: ["summary"] });
      expect(Object.keys(res.body.data.content)).toEqual(["summary"]);
    });

    it("skips bullet sections that have no entries", async () => {
      const { token, resumeId } = await userWithResume({ ...profile, projects: [] });
      const res = await generate(token, { resumeId });
      expect(res.body.data.sections).toEqual(["summary", "skills", "experience"]);

      const only = await generate(token, { resumeId, sections: ["projects"] });
      expect(only.status).toBe(422);
      expect(only.body.message).toBe(
        "Add experience or projects to generate bullet points for them",
      );
    });

    it("refuses an incomplete resume and lists what is missing", async () => {
      const { token, resumeId } = await userWithResume({ title: "Draft" });
      const res = await generate(token, { resumeId });
      expect(res.status).toBe(422);
      expect(res.body).toEqual({
        success: false,
        message: "Complete your resume before generating content",
        errors: [
          "Missing: Full name",
          "Missing: Email",
          "Missing: At least one education entry",
          "Missing: At least one skill",
        ],
      });
      expect(await AiRequestLog.countDocuments()).toBe(0);
    });

    it("validates the request", async () => {
      const { token } = await signUp();
      const res = await generate(token, { resumeId: "nope", sections: ["cover-letter"] });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([
        "Resume ID is not valid",
        "Sections can only be summary, skills, experience and projects",
      ]);
    });

    it("cannot use another user's resume", async () => {
      const owner = await userWithResume();
      const intruder = await signUp();
      const res = await generate(intruder.token, { resumeId: owner.resumeId });
      expect(res.status).toBe(404);
      expect(res.body.message).toBe("Resume not found");
      expect(await AiRequestLog.countDocuments()).toBe(0);
    });

    it("sends no contact details to the AI service", async () => {
      const { provider, tasks } = fakeProvider({ summary: "Summary." });
      setAiProviderForTests(provider);
      const { token, resumeId } = await userWithResume();
      await generate(token, { resumeId, sections: ["summary"] });

      const sent = JSON.stringify(tasks);
      for (const detail of ["Ayesha Khan", "ayesha@example.com", "1234567", "Bahawalpur"]) {
        expect(sent).not.toContain(detail);
      }
      expect(sent).toContain("Built React components.");
    });

    it("removes invented skills and numbers from the AI answer and says so", async () => {
      setAiProviderForTests(
        fakeProvider({
          skills: ["Kubernetes", "React"],
          experience: [{ index: 0, bullets: ["Fixed 12 bugs.", "Raised revenue by 30%."] }],
        }).provider,
      );
      const { token, resumeId } = await userWithResume();
      const res = await generate(token, { resumeId, sections: ["skills", "experience"] });

      expect(res.status).toBe(200);
      expect(res.body.data.content).toEqual({
        skills: ["React", "Node.js", "MongoDB"],
        experience: [{ index: 0, bullets: ["Fixed 12 bugs."] }],
      });
      expect(res.body.data.warnings).toEqual([
        "Removed 1 skill that is not in your profile.",
        "Removed 1 experience bullet point with numbers not found in your profile.",
      ]);
    });

    it("logs each request without any resume content", async () => {
      setAiProviderForTests(fakeProvider({ summary: "Summary." }, 321).provider);
      const user = await userWithResume();
      await generate(user.token, { resumeId: user.resumeId, sections: ["summary"] });

      const logs = await AiRequestLog.find().lean();
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({
        requestType: "generate-resume",
        provider: "gemini",
        model: "gemini-test",
        status: "success",
        tokenEstimate: 321,
        errorMessage: null,
      });
      expect(String(logs[0]?.userId)).toBe(user.id);
      expect(JSON.stringify(logs)).not.toMatch(/Ayesha|React|Tech Co|Summary/);
    });

    describe("when the AI service fails (NFR005)", () => {
      it.each<[AiFailureKind, number, string]>([
        ["busy", 503, "The AI service is busy right now. Please try again in a minute."],
        ["unavailable", 503, "The AI service is not available right now. Please try again."],
        ["misconfigured", 503, "The AI service is not available right now. Please try again."],
        ["timeout", 504, "The AI service took too long to answer. Please try again."],
        [
          "blocked",
          422,
          "The AI service declined to write this content. Edit the text in your resume and try again.",
        ],
        ["invalid_response", 502, "The AI service gave an unusable answer. Please try again."],
      ])("answers %s with %i and a message the user can act on", async (kind, status, message) => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        setAiProviderForTests(fakeProvider(new AiServiceError(kind, "technical detail")).provider);
        const { token, resumeId } = await userWithResume();

        const res = await generate(token, { resumeId });
        expect(res.status).toBe(status);
        expect(res.body).toEqual({ success: false, message });
        expect(JSON.stringify(res.body)).not.toContain("technical detail");

        const [log] = await AiRequestLog.find().lean();
        expect(log).toMatchObject({ status: "failed", errorMessage: `${kind}: technical detail` });
      });

      it("reports a misconfigured service to the server log for the developer", async () => {
        const errors = vi.spyOn(console, "error").mockImplementation(() => {});
        setAiProviderForTests(
          fakeProvider(new AiServiceError("misconfigured", "HTTP 401")).provider,
        );
        const { token, resumeId } = await userWithResume();
        await generate(token, { resumeId });
        expect(errors).toHaveBeenCalledWith("AI service is misconfigured: HTTP 401");
      });

      it.each([
        ["not an object", "just text"],
        ["wrong types", { summary: 42 }],
      ])("treats an answer that is %s as unusable", async (_label, answer) => {
        setAiProviderForTests(fakeProvider(answer).provider);
        const { token, resumeId } = await userWithResume();
        const res = await generate(token, { resumeId, sections: ["summary"] });
        expect(res.status).toBe(502);
      });

      it("lets the user retry after a failure", async () => {
        setAiProviderForTests(fakeProvider(new AiServiceError("busy", "x")).provider);
        const { token, resumeId } = await userWithResume();
        expect((await generate(token, { resumeId })).status).toBe(503);

        setAiProviderForTests(undefined);
        expect((await generate(token, { resumeId })).status).toBe(200);
      });
    });

    it(`allows AI_RATE_LIMIT_MAX requests per user per window`, async () => {
      const first = await userWithResume();
      for (let i = 0; i < env.AI_RATE_LIMIT_MAX; i += 1) {
        expect((await generate(first.token, { resumeId: first.resumeId })).status).toBe(200);
      }
      const over = await generate(first.token, { resumeId: first.resumeId });
      expect(over.status).toBe(429);
      expect(over.body.message).toBe(
        `You have used all your AI requests for now. Please try again in ${String(env.AI_RATE_LIMIT_WINDOW_MINUTES)} minutes.`,
      );

      // Another user, even from the same address, has their own allowance.
      const second = await userWithResume();
      expect((await generate(second.token, { resumeId: second.resumeId })).status).toBe(200);
    });
  });

  describe("save reviewed content", () => {
    const edited = {
      targetRole: "Frontend Developer",
      summary: "Edited summary.",
      skills: ["react", "Node.js"],
      experience: [{ index: 0, bullets: ["Built React components."] }],
      projects: [{ index: 0, bullets: ["Built a resume builder."] }],
    };

    it("saves the user's edited version on the resume (FR005)", async () => {
      const { token, resumeId } = await userWithResume();
      const res = await saveContent(token, resumeId, edited);

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("AI content saved");
      expect(res.body.data.resume.aiGeneratedContent).toMatchObject({
        targetRole: "Frontend Developer",
        summary: "Edited summary.",
        skills: ["React", "Node.js"],
        experience: [
          { index: 0, label: "Intern at Tech Co", bullets: ["Built React components."] },
        ],
        projects: [{ index: 0, label: "Resume Builder", bullets: ["Built a resume builder."] }],
      });
    });

    it("rejects skills and entries that are not in the profile", async () => {
      const { token, resumeId } = await userWithResume();
      const res = await saveContent(token, resumeId, {
        skills: ["Kubernetes"],
        experience: [{ index: 3, bullets: ["x"] }],
      });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([
        'Skill "Kubernetes" is not in your profile. Add it there first.',
        "Experience 4 does not exist",
      ]);
      expect((await Resume.findById(resumeId).lean())?.aiGeneratedContent).toBeNull();
    });

    it("validates limits like any other input", async () => {
      const { token, resumeId } = await userWithResume();
      const res = await saveContent(token, resumeId, {
        summary: "x".repeat(1001),
        experience: [{ index: 0, bullets: [] }],
      });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([
        "Summary must be at most 1000 characters",
        "Each entry needs at least one bullet point",
      ]);
    });

    it("cannot change another user's resume", async () => {
      const owner = await userWithResume();
      const intruder = await signUp();
      const res = await saveContent(intruder.token, owner.resumeId, edited);
      expect(res.status).toBe(404);
      expect((await Resume.findById(owner.resumeId).lean())?.aiGeneratedContent).toBeNull();
    });

    it("drops saved bullets and skills that no longer match the profile after an edit", async () => {
      const { token, resumeId } = await userWithResume();
      await saveContent(token, resumeId, edited);

      const res = await request(app)
        .put(`/api/resumes/${resumeId}`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          ...profile,
          experience: [{ ...profile.experience[0], jobTitle: "Junior Developer" }],
          skills: ["Node.js", "MongoDB"],
        });

      expect(res.body.data.resume.aiGeneratedContent).toMatchObject({
        summary: "Edited summary.",
        skills: ["Node.js"],
        experience: [],
        projects: [{ index: 0, label: "Resume Builder" }],
      });
    });
  });
});
