import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import {
  AiServiceError,
  setAiProviderForTests,
  type AiProvider,
  type AiTask,
} from "../src/integrations/ai/index.js";
import { AiRequestLog } from "../src/models/ai-request-log.model.js";
import { JobAnalysis } from "../src/models/job-analysis.model.js";
import { Resume } from "../src/models/resume.model.js";
import { useTestDatabase } from "./setup-db.js";

const jobDescription = `Junior Frontend Developer

We are a fintech startup. Send your CV to hr@example.com or call +92 300 1234567.

Responsibilities:
- Build responsive web applications using React and TypeScript
- Integrate REST APIs with the backend team
- Write unit tests with Jest

Requirements:
- Bachelor's degree in Computer Science
- Experience with JavaScript, HTML and CSS
- Good communication skills`;

const profile = {
  title: "CV",
  personalInfo: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "+92 300 7654321",
    headline: "Frontend Developer",
  },
  education: [{ institution: "IUB", degree: "BS IT", endDate: "2026-06" }],
  experience: [
    {
      jobTitle: "Web Intern",
      company: "Tech Co",
      startDate: "2025-06",
      current: true,
      description: "Built React components. Fixed 12 bugs.",
    },
  ],
  projects: [{ name: "Resume Builder", technologies: ["React"], description: "A web app." }],
  skills: ["JavaScript", "React", "HTML", "CSS", "Git"],
};

function fakeProvider(answer: unknown) {
  const tasks: AiTask[] = [];
  const provider: AiProvider = {
    name: "gemini",
    model: "gemini-test",
    run: (task) => {
      tasks.push(task);
      return answer instanceof AiServiceError
        ? Promise.reject(answer)
        : Promise.resolve({ output: answer, tokens: 100 });
    },
  };
  return { provider, tasks };
}

describe("job matching (FR006, FR007, FR008)", () => {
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
        email: `jobs${String(accounts)}@example.com`,
        password: "Harbor-Quill-81",
      });
    return { token: String(res.body.data.token), id: String(res.body.data.user.id) };
  }

  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function createResume(token: string, body: object = profile) {
    const res = await request(app).post("/api/resumes").set(as(token)).send(body);
    return String(res.body.data.resume.id);
  }

  const analyze = (token: string, body: object) =>
    request(app).post("/api/jobs/analyze").set(as(token)).send(body);
  const match = (token: string, body: object) =>
    request(app).post("/api/jobs/match").set(as(token)).send(body);
  const tailor = (token: string, body: object) =>
    request(app).post("/api/jobs/tailor").set(as(token)).send(body);

  async function analyzed(token: string) {
    const res = await analyze(token, { jobDescription });
    return String(res.body.data.analysis.id);
  }

  async function matched() {
    const user = await signUp();
    const resumeId = await createResume(user.token);
    const analysisId = await analyzed(user.token);
    await match(user.token, { analysisId, resumeId });
    return { ...user, resumeId, analysisId };
  }

  it.each([
    ["post", "/api/jobs/analyze"],
    ["post", "/api/jobs/match"],
    ["post", "/api/jobs/tailor"],
    ["post", "/api/jobs/tailored-resume"],
    ["get", "/api/jobs"],
    ["get", "/api/jobs/6765f2d4a1b2c3d4e5f60719"],
    ["delete", "/api/jobs/6765f2d4a1b2c3d4e5f60719"],
  ] as const)("%s %s requires a login", async (method, path) => {
    expect((await request(app)[method](path)).status).toBe(401);
  });

  describe("analyze (FR006, UC004)", () => {
    it("finds the job's requirements and saves the analysis", async () => {
      const { token, id } = await signUp();
      const res = await analyze(token, { jobDescription });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Job description analyzed");
      const { analysis } = res.body.data;
      expect(analysis).toMatchObject({
        jobTitle: "Junior Frontend Developer",
        jobDescription,
        analysisProvider: "demo",
        resumeId: null,
        atsScore: null,
        tailoredContent: null,
      });
      expect(analysis.requirements.skills).toEqual(
        expect.arrayContaining(["React", "TypeScript", "REST API", "Jest"]),
      );
      expect(analysis.extractedKeywords).toContain("Communication");
      expect(analysis).not.toHaveProperty("userId");

      const stored = await JobAnalysis.findById(analysis.id).lean();
      expect(String(stored?.userId)).toBe(id);
    });

    it("never sends contact details in the description to the AI service", async () => {
      const { provider, tasks } = fakeProvider({ skills: ["React"] });
      setAiProviderForTests(provider);
      const { token } = await signUp();
      await analyze(token, { jobDescription });

      const sent = JSON.stringify(tasks);
      expect(sent).not.toMatch(/hr@example\.com|1234567/);
      expect(sent).toContain("Integrate REST APIs");
    });

    it("drops requirements the AI listed that are not in the description, and says so", async () => {
      setAiProviderForTests(
        fakeProvider({
          jobTitle: "Junior Frontend Developer",
          skills: ["React", "Kubernetes"],
          keywords: ["Leadership"],
          responsibilities: [],
          qualifications: [],
        }).provider,
      );
      const { token } = await signUp();
      const res = await analyze(token, { jobDescription });

      expect(res.body.data.analysis.extractedKeywords).toEqual(["React"]);
      expect(res.body.data.warnings).toEqual([
        "Removed 2 items the AI listed that the job description does not contain.",
      ]);
    });

    it("keeps the user's job title", async () => {
      const { token } = await signUp();
      const res = await analyze(token, { jobDescription, jobTitle: "Frontend Intern" });
      expect(res.body.data.analysis.jobTitle).toBe("Frontend Intern");
    });

    it.each([
      [{}, "Job description is required"],
      [{ jobDescription: "  " }, "Job description is required"],
      [
        { jobDescription: "Need a React developer." },
        "Job description is too short. Paste the full description (at least 100 characters).",
      ],
      [
        { jobDescription: "1234567890 ".repeat(15) },
        "Job description must be written text of at least 20 words",
      ],
      [
        { jobDescription: "word ".repeat(2001) },
        "Job description must be at most 10000 characters",
      ],
    ])("validates the description (%#)", async (body, error) => {
      const { token } = await signUp();
      const res = await analyze(token, body);
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([error]);
    });

    it("refuses a description with no requirements, without saving it", async () => {
      const { token } = await signUp();
      const res = await analyze(token, {
        jobDescription:
          "We are looking for a friendly person to join our bakery for the morning shift. You will greet customers, arrange the shelves and help with daily orders.",
      });
      expect(res.status).toBe(422);
      expect(res.body.message).toBe(
        "No skills or requirements were found in this job description. Paste the full description and try again.",
      );
      expect(await JobAnalysis.countDocuments()).toBe(0);
    });

    it("limits how many analyses a user keeps, before calling the AI", async () => {
      const { token } = await signUp();
      for (let i = 0; i < env.JOB_ANALYSES_PER_USER_MAX; i += 1) await analyzed(token);
      const logsBefore = await AiRequestLog.countDocuments();

      const res = await analyze(token, { jobDescription });
      expect(res.status).toBe(409);
      expect(res.body.message).toBe(
        `You can keep at most ${String(env.JOB_ANALYSES_PER_USER_MAX)} job analyses. Delete one to analyze another.`,
      );
      expect(await AiRequestLog.countDocuments()).toBe(logsBefore);
    });

    it("reports an AI failure with a message the user can act on, and logs it", async () => {
      setAiProviderForTests(fakeProvider(new AiServiceError("busy", "429")).provider);
      const { token } = await signUp();
      const res = await analyze(token, { jobDescription });
      expect(res.status).toBe(503);
      expect(res.body.message).toBe(
        "The AI service is busy right now. Please try again in a minute.",
      );
      expect(await AiRequestLog.findOne().lean()).toMatchObject({
        requestType: "analyze-job",
        status: "failed",
      });
      expect(await JobAnalysis.countDocuments()).toBe(0);
    });

    it("treats an answer in the wrong shape as unusable", async () => {
      setAiProviderForTests(fakeProvider({ skills: "React" }).provider);
      const { token } = await signUp();
      expect((await analyze(token, { jobDescription })).status).toBe(502);
    });
  });

  describe("match (FR007, UC005)", () => {
    it("scores the resume and saves the result on the analysis", async () => {
      const { token, resumeId, analysisId } = await matched();
      const res = await request(app).get(`/api/jobs/${analysisId}`).set(as(token));

      const { analysis } = res.body.data;
      expect(analysis.resumeId).toBe(resumeId);
      const parts = Object.values(analysis.scoreBreakdown as Record<string, number>);
      expect(analysis.atsScore).toBe(parts.reduce((sum, part) => sum + part, 0));
      expect(analysis.atsScore).toBeGreaterThan(0);
      expect(analysis.atsScore).toBeLessThanOrEqual(100);
      expect(analysis.matchedKeywords).toEqual(
        expect.arrayContaining(["JavaScript", "HTML", "CSS", "React"]),
      );
      expect(analysis.missingKeywords).toEqual(expect.arrayContaining(["TypeScript", "Jest"]));
      expect(analysis.feedback[0]).toMatchObject({ section: "skills", status: "improve" });
      expect(analysis.matchedAt).toEqual(expect.any(String));
    });

    it("does not call the AI service or count towards the AI limit", async () => {
      const { token, resumeId, analysisId } = await matched();
      const logs = await AiRequestLog.countDocuments();
      for (let i = 0; i < env.AI_RATE_LIMIT_MAX + 1; i += 1) {
        expect((await match(token, { analysisId, resumeId })).status).toBe(200);
      }
      expect(await AiRequestLog.countDocuments()).toBe(logs);
    });

    it("scores higher after the user adds the missing skills", async () => {
      const { token, resumeId, analysisId } = await matched();
      const before = (await request(app).get(`/api/jobs/${analysisId}`).set(as(token))).body.data
        .analysis.atsScore as number;
      await request(app)
        .put(`/api/resumes/${resumeId}`)
        .set(as(token))
        .send({ ...profile, skills: [...profile.skills, "TypeScript", "Jest", "REST API"] });
      const after = await match(token, { analysisId, resumeId });
      expect(after.body.data.analysis.atsScore).toBeGreaterThan(before);
    });

    it("validates the IDs", async () => {
      const { token } = await signUp();
      const res = await match(token, { analysisId: "x" });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(["Analysis ID is not valid", "Resume ID is required"]);
    });

    it("cannot use another user's resume or analysis", async () => {
      const owner = await matched();
      const intruder = await signUp();
      const ownResume = await createResume(intruder.token);
      const ownAnalysis = await analyzed(intruder.token);

      const theirAnalysis = await match(intruder.token, {
        analysisId: owner.analysisId,
        resumeId: ownResume,
      });
      expect(theirAnalysis.status).toBe(404);
      expect(theirAnalysis.body.message).toBe("Job analysis not found");

      const theirResume = await match(intruder.token, {
        analysisId: ownAnalysis,
        resumeId: owner.resumeId,
      });
      expect(theirResume.status).toBe(404);
      expect(theirResume.body.message).toBe("Resume not found");
    });
  });

  describe("tailor (FR008, UC005)", () => {
    it("returns suggestions for the job without changing the resume", async () => {
      const { token, resumeId, analysisId } = await matched();
      const res = await tailor(token, { analysisId });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe(
        "Suggestions ready. Review them, then save what you accept to your resume.",
      );
      expect(res.body.data).toMatchObject({
        analysisId,
        resumeId,
        targetRole: "Junior Frontend Developer",
        sections: ["summary", "skills", "experience", "projects"],
        provider: "demo",
        warnings: [],
      });
      expect(res.body.data.content.skills[0]).toBe("JavaScript");
      expect(res.body.data.suggestions).toContain(
        "The job asks for TypeScript. If you have used it, add it to your skills and say where you used it.",
      );
      expect((await Resume.findById(resumeId).lean())?.aiGeneratedContent).toBeNull();

      const saved = (await request(app).get(`/api/jobs/${analysisId}`).set(as(token))).body.data
        .analysis.tailoredContent;
      expect(saved).toMatchObject({ resumeId, content: res.body.data.content });
    });

    it("removes AI claims of requirements the resume does not show", async () => {
      const { token, analysisId } = await matched();
      setAiProviderForTests(
        fakeProvider({
          summary: "Frontend developer using React. Skilled in TypeScript and Jest.",
          skills: ["React"],
          experience: [
            { index: 0, bullets: ["Built React components.", "Wrote Jest unit tests."] },
          ],
          projects: [{ index: 0, bullets: ["Built a web app."] }],
        }).provider,
      );
      const res = await tailor(token, { analysisId });

      expect(res.body.data.content.summary).toBe("Frontend developer using React.");
      expect(res.body.data.content.experience).toEqual([
        { index: 0, bullets: ["Built React components."] },
      ]);
      expect(res.body.data.warnings).toEqual([
        "Removed 2 sentences or bullet points that mention requirements not shown in your profile.",
      ]);
    });

    it("tells the AI what is missing, using the resume as it is now", async () => {
      const { token, resumeId, analysisId } = await matched();
      await request(app)
        .put(`/api/resumes/${resumeId}`)
        .set(as(token))
        .send({ ...profile, skills: [...profile.skills, "TypeScript"] });
      const { provider, tasks } = fakeProvider({ summary: "Uses React." });
      setAiProviderForTests(provider);
      await tailor(token, { analysisId });

      const prompt = tasks[0]?.prompt ?? "";
      expect(prompt).toMatch(/"missingFromProfile": \[[^\]]*"Jest"/);
      expect(prompt).not.toMatch(/"missingFromProfile": \[[^\]]*"TypeScript"/);
      expect(prompt).not.toMatch(/Ayesha Khan|ayesha@example\.com|7654321/);
    });

    it("needs the job to be matched first", async () => {
      const { token } = await signUp();
      const res = await tailor(token, { analysisId: await analyzed(token) });
      expect(res.status).toBe(422);
      expect(res.body.message).toBe("Match this job with one of your resumes first");
    });

    it("needs a complete resume", async () => {
      const user = await signUp();
      const resumeId = await createResume(user.token, { title: "Draft", skills: ["React"] });
      const analysisId = await analyzed(user.token);
      await match(user.token, { analysisId, resumeId });
      const res = await tailor(user.token, { analysisId });
      expect(res.status).toBe(422);
      expect(res.body.message).toBe("Complete your resume before generating content");
    });

    it("says so when the matched resume was deleted", async () => {
      const { token, resumeId, analysisId } = await matched();
      await request(app).delete(`/api/resumes/${resumeId}`).set(as(token));
      expect((await tailor(token, { analysisId })).status).toBe(404);
    });

    it("cannot use another user's analysis", async () => {
      const owner = await matched();
      const intruder = await signUp();
      const res = await tailor(intruder.token, { analysisId: owner.analysisId });
      expect(res.status).toBe(404);
    });
  });

  describe("save as a new resume (FR008)", () => {
    const content = {
      targetRole: "Junior Frontend Developer",
      summary: "Frontend developer who builds responsive web applications with React.",
      skills: ["react", "CSS"],
      experience: [{ index: 0, bullets: ["Built React components for web applications."] }],
      projects: [],
    };
    const title = "CV - Junior Frontend Developer";
    const copy = (token: string, body: object) =>
      request(app).post("/api/jobs/tailored-resume").set(as(token)).send(body);

    it("copies the resume with the reviewed content and leaves the original alone", async () => {
      const { token, id, resumeId, analysisId } = await matched();
      await request(app)
        .put(`/api/resumes/${resumeId}/template`)
        .set(as(token))
        .send({ template: "modern", color: "navy" });
      const own = { summary: "Saved before.", skills: [], experience: [], projects: [] };
      await request(app).put(`/api/resumes/${resumeId}/ai-content`).set(as(token)).send(own);
      const before = await Resume.findById(resumeId).lean();

      const res = await copy(token, { analysisId, resumeId, title, content });
      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Tailored resume created");
      const { resume } = res.body.data;
      expect(resume.id).not.toBe(resumeId);
      expect(resume).toMatchObject({
        title,
        template: "modern",
        color: "navy",
        personalInfo: profile.personalInfo,
        education: profile.education,
        experience: profile.experience,
        projects: profile.projects,
        skills: profile.skills,
        completeness: { isComplete: true },
        tailoredFor: { analysisId, jobTitle: "Junior Frontend Developer" },
        aiGeneratedContent: {
          summary: content.summary,
          skills: ["React", "CSS"],
          experience: [{ index: 0, label: "Web Intern at Tech Co" }],
        },
      });
      expect(resume).not.toHaveProperty("userId");
      expect(String((await Resume.findById(resume.id).lean())?.userId)).toBe(id);
      expect(await Resume.findById(resumeId).lean()).toEqual(before);
    });

    it("matches the job with the new resume", async () => {
      const { token, resumeId, analysisId } = await matched();
      const res = await copy(token, { analysisId, resumeId, title, content });
      const { resume, analysis } = res.body.data;
      expect(analysis.resumeId).toBe(resume.id);

      const saved = await request(app).get(`/api/jobs/${analysisId}`).set(as(token));
      expect(saved.body.data.analysis).toEqual(analysis);
      const again = await match(token, { analysisId, resumeId: resume.id });
      expect(again.body.data.analysis.atsScore).toBe(analysis.atsScore);
      const original = await match(token, { analysisId, resumeId });
      expect(original.body.data.analysis.atsScore).toBeLessThan(analysis.atsScore);
    });

    it("keeps a separate copy for each job", async () => {
      const { token, resumeId, analysisId } = await matched();
      const secondJob = await analyzed(token);
      const first = await copy(token, { analysisId, resumeId, title: "First", content });
      await copy(token, {
        analysisId: secondJob,
        resumeId,
        title: "Second",
        content: { ...content, summary: "For the second job." },
      });

      const kept = await Resume.findById(first.body.data.resume.id).lean();
      expect(kept?.aiGeneratedContent).toMatchObject({ summary: content.summary });
      const list = await request(app).get("/api/resumes").set(as(token));
      expect(
        list.body.data.resumes.map((r: { title: string; tailoredFor: unknown }) => [
          r.title,
          r.tailoredFor,
        ]),
      ).toEqual([
        ["Second", { analysisId: secondJob, jobTitle: "Junior Frontend Developer" }],
        ["First", { analysisId, jobTitle: "Junior Frontend Developer" }],
        ["CV", null],
      ]);
    });

    it("keeps the job's label when the resume is edited or the job is deleted", async () => {
      const { token, resumeId, analysisId } = await matched();
      const made = await copy(token, { analysisId, resumeId, title, content });
      const path = `/api/resumes/${String(made.body.data.resume.id)}`;
      await request(app).delete(`/api/jobs/${analysisId}`).set(as(token));
      const edited = await request(app)
        .put(path)
        .set(as(token))
        // Only the server sets the label.
        .send({ ...profile, title: "Renamed", tailoredFor: { jobTitle: "Forged" } });
      expect(edited.body.data.resume).toMatchObject({
        title: "Renamed",
        tailoredFor: { analysisId, jobTitle: "Junior Frontend Developer" },
      });
    });

    it.each([
      [{ title: " " }, "Title is required"],
      [{ title: "x".repeat(101) }, "Title must be at most 100 characters"],
      [{ resumeId: "x" }, "Resume ID is not valid"],
      [
        { content: { skills: ["Kubernetes"] } },
        'Skill "Kubernetes" is not in your profile. Add it there first.',
      ],
      [
        { content: { experience: [{ index: 4, bullets: ["Led it."] }] } },
        "Experience 5 does not exist",
      ],
    ])("refuses invalid input without saving anything (%#)", async (change, message) => {
      const { token, resumeId, analysisId } = await matched();
      const res = await copy(token, { analysisId, resumeId, title, content, ...change });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([message]);
      expect(await Resume.countDocuments()).toBe(1);
      expect(String((await JobAnalysis.findById(analysisId).lean())?.resumeId)).toBe(resumeId);
    });

    it("counts towards the resume limit", async () => {
      const { token, resumeId, analysisId } = await matched();
      for (let i = 1; i < env.RESUMES_PER_USER_MAX; i += 1) {
        await createResume(token, { title: `CV ${String(i)}` });
      }
      const res = await copy(token, { analysisId, resumeId, title, content });
      expect(res.status).toBe(409);
      expect(await Resume.countDocuments()).toBe(env.RESUMES_PER_USER_MAX);
      expect(String((await JobAnalysis.findById(analysisId).lean())?.resumeId)).toBe(resumeId);
    });

    it("cannot copy another user's resume or use their analysis", async () => {
      const owner = await matched();
      const intruder = await matched();
      const theirResume = await copy(intruder.token, {
        analysisId: intruder.analysisId,
        resumeId: owner.resumeId,
        title,
        content,
      });
      expect(theirResume.status).toBe(404);
      expect(theirResume.body.message).toBe("Resume not found");
      const theirAnalysis = await copy(intruder.token, {
        analysisId: owner.analysisId,
        resumeId: intruder.resumeId,
        title,
        content,
      });
      expect(theirAnalysis.status).toBe(404);
      expect(theirAnalysis.body.message).toBe("Job analysis not found");
      expect(await Resume.countDocuments()).toBe(2);
    });
  });

  it("shares one AI allowance across resume writing, analysis and tailoring", async () => {
    const { token, resumeId, analysisId } = await matched();
    // matched() made one AI request (analysis).
    for (let i = 1; i < env.AI_RATE_LIMIT_MAX - 1; i += 1) {
      expect((await tailor(token, { analysisId })).status).toBe(200);
    }
    expect(
      (await request(app).post("/api/ai/generate-resume").set(as(token)).send({ resumeId })).status,
    ).toBe(200);
    expect((await analyze(token, { jobDescription })).status).toBe(429);
    expect((await tailor(token, { analysisId })).status).toBe(429);
    expect(
      (await request(app).post("/api/ai/generate-resume").set(as(token)).send({ resumeId })).status,
    ).toBe(429);
  });

  describe("history", () => {
    it("lists the user's own analyses, newest first, as summaries", async () => {
      const { token, analysisId } = await matched();
      const second = await analyzed(token);
      await matched();

      const res = await request(app).get("/api/jobs").set(as(token));
      expect(res.body.data.analyses.map((a: { id: string }) => a.id)).toEqual([second, analysisId]);
      expect(res.body.data.analyses[1]).toEqual({
        id: analysisId,
        jobTitle: "Junior Frontend Developer",
        keywordCount: expect.any(Number),
        resumeId: expect.any(String),
        atsScore: expect.any(Number),
        matchedAt: expect.any(String),
        createdAt: expect.any(String),
      });
    });

    it("deletes an analysis, and only the user's own", async () => {
      const owner = await matched();
      const intruder = await signUp();
      const path = `/api/jobs/${owner.analysisId}`;

      expect((await request(app).get(path).set(as(intruder.token))).status).toBe(404);
      expect((await request(app).delete(path).set(as(intruder.token))).status).toBe(404);
      expect(await JobAnalysis.countDocuments({ _id: owner.analysisId })).toBe(1);

      const res = await request(app).delete(path).set(as(owner.token));
      expect(res.body).toEqual({ success: true, message: "Job analysis deleted", data: {} });
      expect((await request(app).get(path).set(as(owner.token))).status).toBe(404);
    });

    it("rejects a malformed analysis ID", async () => {
      const { token } = await signUp();
      const res = await request(app).get("/api/jobs/not-an-id").set(as(token));
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(["Analysis ID is not valid"]);
    });
  });
});
