import pdfmake from "pdfmake";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { Resume } from "../src/models/resume.model.js";
import { pdfText } from "./pdf-text.js";
import { useTestDatabase } from "./setup-db.js";

const profile = {
  title: "Frontend CV",
  personalInfo: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "+92 300 7654321",
    summary: "Student who builds web apps.",
  },
  education: [{ institution: "IUB", degree: "BS IT", endDate: "2026-06" }],
  experience: [
    {
      jobTitle: "Web Intern",
      company: "Tech Co",
      startDate: "2025-06",
      current: true,
      description: "Built React components.\nFixed 12 bugs.",
    },
  ],
  skills: ["JavaScript", "React"],
};

const aiContent = {
  summary: "Frontend developer with React internship experience.",
  skills: ["React"],
  experience: [{ index: 0, bullets: ["Built 8 reusable React components"] }],
  projects: [],
};

describe("PDF export (FR009, UC006)", () => {
  useTestDatabase();

  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  let accounts = 0;
  async function signUp() {
    accounts += 1;
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: `pdf${String(accounts)}@example.com`,
        password: "Harbor-Quill-81",
      });
    return String(res.body.data.token);
  }

  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function createResume(token: string, body: object = profile) {
    const res = await request(app).post("/api/resumes").set(as(token)).send(body);
    return String(res.body.data.resume.id);
  }

  const exportPdf = (token: string, id: string, query = "") =>
    request(app).get(`/api/pdf/resume/${id}${query}`).set(as(token)).responseType("blob");

  /** The JSON body of an error, which responseType("blob") leaves as bytes. */
  const errorBody = (res: request.Response) =>
    JSON.parse(Buffer.from(res.body as Buffer).toString("utf8")) as {
      message: string;
      errors?: string[];
    };

  it("requires a login", async () => {
    const res = await request(app).get("/api/pdf/resume/6765f2d4a1b2c3d4e5f60719");
    expect(res.status).toBe(401);
  });

  it("downloads the resume as a PDF file named after its title", async () => {
    const token = await signUp();
    const id = await createResume(token);

    const res = await exportPdf(token, id);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect(res.headers["content-disposition"]).toBe("attachment; filename=Frontend-CV.pdf");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    const body = res.body as Buffer;
    expect(body.subarray(0, 5).toString()).toBe("%PDF-");

    const text = await pdfText(body);
    for (const part of [
      "Ayesha Khan",
      "ayesha@example.com",
      "Student who builds web apps.",
      "Built React components.",
      "Fixed 12 bugs.",
    ]) {
      expect(text).toContain(part);
    }
  });

  it("uses the AI content the user saved, unless they ask for the profile only", async () => {
    const token = await signUp();
    const id = await createResume(token);
    await request(app).put(`/api/resumes/${id}/ai-content`).set(as(token)).send(aiContent);

    const withAi = await pdfText((await exportPdf(token, id)).body as Buffer);
    expect(withAi).toContain("Frontend developer with React internship experience.");
    expect(withAi).toContain("Built 8 reusable React components");
    expect(withAi).not.toContain("Fixed 12 bugs.");

    const profileOnly = await pdfText(
      (await exportPdf(token, id, "?content=profile")).body as Buffer,
    );
    expect(profileOnly).toContain("Student who builds web apps.");
    expect(profileOnly).toContain("Fixed 12 bugs.");
    expect(profileOnly).not.toContain("Built 8 reusable React components");
  });

  it("uses the template the user chose, for the user's own resume only", async () => {
    const token = await signUp();
    const id = await createResume(token);
    const path = `/api/resumes/${id}/template`;
    const choose = (who: string, body: object) => request(app).put(path).set(as(who)).send(body);
    const before = await Resume.findById(id).lean();
    expect(before?.template).toBe("classic");
    const classic = await pdfText((await exportPdf(token, id)).body as Buffer);
    expect(classic).toContain("EXPERIENCE");

    expect((await request(app).put(path).send({ template: "modern", color: "navy" })).status).toBe(
      401,
    );
    expect((await choose(await signUp(), { template: "modern", color: "navy" })).status).toBe(404);
    const invalid = await choose(token, { template: "../x", color: "#fff" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors).toEqual([
      "Template must be classic, modern or compact",
      "Color must be charcoal, green, navy, burgundy, purple or teal",
    ]);

    const res = await choose(token, { template: "modern", color: "navy", title: "Changed" });
    expect(res.body.data.resume).toMatchObject({ template: "modern", color: "navy" });
    // Nothing but the look (and the time) changes.
    const after = await Resume.findById(id).lean();
    expect(after).toEqual({
      ...before,
      template: "modern",
      color: "navy",
      updatedAt: after?.updatedAt,
    });
    const modern = await pdfText((await exportPdf(token, id)).body as Buffer);
    expect(modern).toContain("Experience");
    expect(modern).not.toContain("EXPERIENCE");
  });

  it("keeps the look when an update leaves it out", async () => {
    const token = await signUp();
    const id = await createResume(token, { ...profile, template: "compact", color: "teal" });
    const update = (body: object) =>
      request(app).put(`/api/resumes/${id}`).set(as(token)).send(body);
    expect((await update(profile)).body.data.resume).toMatchObject({
      template: "compact",
      color: "teal",
    });
    expect((await update({ ...profile, template: "modern" })).body.data.resume.template).toBe(
      "modern",
    );
  });

  it("exports a resume saved before templates existed as classic", async () => {
    const token = await signUp();
    const id = await createResume(token);
    await Resume.collection.updateOne(
      { title: profile.title },
      { $unset: { template: 1, color: 1 } },
    );
    const res = await request(app).get(`/api/resumes/${id}`).set(as(token));
    expect(res.body.data.resume).toMatchObject({ template: "classic", color: "charcoal" });
    expect(await pdfText((await exportPdf(token, id)).body as Buffer)).toContain("EXPERIENCE");
  });

  it("never prints AI bullets under an entry they were not written for", async () => {
    const token = await signUp();
    const id = await createResume(token);
    await request(app).put(`/api/resumes/${id}/ai-content`).set(as(token)).send(aiContent);
    // Changed directly in the database, so only the export's own check can catch it.
    await Resume.updateOne(
      { _id: id },
      { $set: { "experience.0.jobTitle": "Shop Assistant", "experience.0.company": "Store" } },
    );

    const text = await pdfText((await exportPdf(token, id)).body as Buffer);
    expect(text).toContain("Shop Assistant");
    expect(text).not.toContain("Built 8 reusable React components");
    expect(text).toContain("Fixed 12 bugs.");
  });

  it("asks for a complete resume first", async () => {
    const token = await signUp();
    const id = await createResume(token, { title: "Draft", personalInfo: { fullName: "A" } });

    const res = await exportPdf(token, id);

    expect(res.status).toBe(422);
    expect(errorBody(res)).toMatchObject({
      message: "Complete your resume before exporting it",
      errors: ["Missing: Email, At least one education entry, At least one skill"],
    });
  });

  it("gives another user's resume the same 404 as a missing one (NFR004)", async () => {
    const owner = await signUp();
    const id = await createResume(owner);
    const other = await signUp();

    const theirs = await exportPdf(other, id);
    const missing = await exportPdf(other, "6765f2d4a1b2c3d4e5f60719");

    expect(theirs.status).toBe(404);
    expect(errorBody(theirs)).toEqual(errorBody(missing));
  });

  it.each([
    ["a malformed ID", "not-an-id", "", "Resume ID is not valid"],
    [
      "an unknown content choice",
      "6765f2d4a1b2c3d4e5f60719",
      "?content=raw",
      "Content can only be ai or profile",
    ],
    [
      "a repeated content choice",
      "6765f2d4a1b2c3d4e5f60719",
      "?content=ai&content=profile",
      "Content can only be ai or profile",
    ],
  ])("rejects %s", async (_case, id, query, message) => {
    const token = await signUp();
    const res = await exportPdf(token, id, query);
    expect(res.status).toBe(400);
    expect(errorBody(res).errors).toEqual([message]);
  });

  it("explains a failed PDF build without showing its details", async () => {
    const token = await signUp();
    const id = await createResume(token);
    vi.spyOn(pdfmake, "createPdf").mockImplementation(() => {
      throw new Error("font file missing at /secret/path");
    });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await exportPdf(token, id);

    expect(res.status).toBe(500);
    expect(errorBody(res).message).toBe("The PDF could not be created. Please try again.");
    expect(JSON.stringify(errorBody(res))).not.toContain("/secret/path");
    expect(errors).toHaveBeenCalled();
  });

  it("limits downloads per user and logs the limit", async () => {
    const token = await signUp();
    const id = await createResume(token);
    const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});

    for (let i = 0; i < 5; i++) expect((await exportPdf(token, id)).status).toBe(200);
    const over = await exportPdf(token, id);

    expect(over.status).toBe(429);
    expect(errorBody(over).message).toBe(
      "You have downloaded too many PDFs for now. Please try again in 10 minutes.",
    );
    expect(String(warnings.mock.calls.at(-1)?.[0])).toContain('"event":"pdf.rate_limited"');
    // Another user has their own allowance.
    const other = await signUp();
    expect((await exportPdf(other, await createResume(other))).status).toBe(200);
  });
});
