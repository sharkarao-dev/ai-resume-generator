import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { Resume } from "../src/models/resume.model.js";
import { User } from "../src/models/user.model.js";
import { useTestDatabase } from "./setup-db.js";

const fullResume = {
  title: "Software Engineer CV",
  personalInfo: {
    fullName: "Ayesha Khan",
    headline: "Full-stack developer",
    email: "ayesha@example.com",
    phone: "+92 300 1234567",
    location: "Bahawalpur, Pakistan",
    summary: "Final-year BSIT student.",
    links: [{ label: "GitHub", url: "https://github.com/ayesha" }],
  },
  education: [
    {
      institution: "The Islamia University of Bahawalpur",
      degree: "BS Information Technology",
      fieldOfStudy: "Information Technology",
      startDate: "2022-09",
      endDate: "2026-06",
      grade: "3.6 CGPA",
    },
  ],
  experience: [
    {
      jobTitle: "Web Development Intern",
      company: "Tech Co",
      location: "Lahore",
      startDate: "2025-06",
      current: true,
      description: "Built React components.",
    },
  ],
  projects: [
    {
      name: "Resume Builder",
      role: "Developer",
      technologies: ["React", "Node.js"],
      link: "https://github.com/ayesha/resume",
      description: "FYP.",
    },
  ],
  skills: ["TypeScript", "React", "MongoDB"],
  certifications: [{ name: "AWS Cloud Practitioner", issuer: "AWS", date: "2025-03" }],
  languages: [
    { name: "Urdu", proficiency: "native" },
    { name: "English", proficiency: "professional" },
  ],
};

describe("resume profiles (FR003, NFR004)", () => {
  useTestDatabase();

  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  let accounts = 0;
  async function signUp() {
    accounts += 1;
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: `student${String(accounts)}@example.com`,
        password: "Harbor-Quill-81",
      });
    expect(res.status).toBe(201);
    return { token: String(res.body.data.token), id: String(res.body.data.user.id) };
  }

  const as = (token: string) => ({
    list: () => request(app).get("/api/resumes").set("Authorization", `Bearer ${token}`),
    get: (id: string) =>
      request(app).get(`/api/resumes/${id}`).set("Authorization", `Bearer ${token}`),
    create: (body: object) =>
      request(app).post("/api/resumes").set("Authorization", `Bearer ${token}`).send(body),
    update: (id: string, body: object) =>
      request(app).put(`/api/resumes/${id}`).set("Authorization", `Bearer ${token}`).send(body),
    remove: (id: string) =>
      request(app).delete(`/api/resumes/${id}`).set("Authorization", `Bearer ${token}`),
  });

  describe("login", () => {
    const someId = "6765f1c2a1b2c3d4e5f60718";
    it.each([
      ["GET", "/api/resumes"],
      ["POST", "/api/resumes"],
      ["GET", `/api/resumes/${someId}`],
      ["PUT", `/api/resumes/${someId}`],
      ["DELETE", `/api/resumes/${someId}`],
    ])("%s %s requires a login", async (method, path) => {
      const res = await request(app)[method.toLowerCase() as "get"](path).send({ title: "CV" });
      expect(res.status).toBe(401);
      expect(await Resume.countDocuments()).toBe(0);
    });

    it("refuses the token of a deleted account", async () => {
      const user = await signUp();
      await User.deleteOne({ _id: user.id });
      expect((await as(user.token).list()).status).toBe(401);
    });
  });

  describe("create", () => {
    it("saves a draft with only a title and lists what is still missing", async () => {
      const { token, id } = await signUp();
      const res = await as(token).create({ title: "Draft" });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe("Resume created");
      expect(res.body.data.resume).toMatchObject({
        title: "Draft",
        education: [],
        skills: [],
        aiGeneratedContent: null,
        completeness: {
          isComplete: false,
          missing: ["Full name", "Email", "At least one education entry", "At least one skill"],
        },
      });
      const stored = await Resume.findById(res.body.data.resume.id);
      expect(String(stored?.userId)).toBe(id);
    });

    it("saves every section and returns it unchanged", async () => {
      const { token } = await signUp();
      const created = await as(token).create(fullResume);
      expect(created.status).toBe(201);

      const res = await as(token).get(created.body.data.resume.id);
      expect(res.status).toBe(200);
      expect(res.body.data.resume).toMatchObject({
        ...fullResume,
        completeness: { isComplete: true, missing: [] },
      });
      expect(res.body.data.resume).not.toHaveProperty("userId");
      expect(res.body.data.resume).not.toHaveProperty("_id");
    });

    it("ignores an owner or AI content sent by the client", async () => {
      const owner = await signUp();
      const other = await signUp();
      const res = await as(owner.token).create({
        title: "CV",
        userId: other.id,
        aiGeneratedContent: { summary: "Invented achievements" },
      });

      expect(res.status).toBe(201);
      const stored = await Resume.findById(res.body.data.resume.id).lean();
      expect(String(stored?.userId)).toBe(owner.id);
      expect(stored?.aiGeneratedContent).toBeNull();
      expect(
        await as(other.token)
          .list()
          .then((r) => r.body.data.resumes),
      ).toEqual([]);
    });

    it("rejects invalid input with every problem listed and saves nothing", async () => {
      const { token } = await signUp();
      const res = await as(token).create({
        title: "",
        personalInfo: { email: "nope", links: [{ label: "x", url: "javascript:alert(1)" }] },
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        message: "Validation failed",
        errors: [
          "Title is required",
          "Email is not valid",
          "Link must start with http:// or https://",
        ],
      });
      expect(await Resume.countDocuments()).toBe(0);
    });

    it("rejects database operators in place of values", async () => {
      const { token } = await signUp();
      const res = await as(token).create({ title: { $gt: "" }, skills: [{ $ne: null }] });
      expect(res.status).toBe(400);
      expect(await Resume.countDocuments()).toBe(0);
    });

    it(`stops at RESUMES_PER_USER_MAX resumes for each user`, async () => {
      const first = await signUp();
      for (let i = 0; i < env.RESUMES_PER_USER_MAX; i += 1) {
        expect((await as(first.token).create({ title: `CV ${String(i)}` })).status).toBe(201);
      }

      const over = await as(first.token).create({ title: "One too many" });
      expect(over.status).toBe(409);
      expect(over.body.message).toBe(
        `You can keep at most ${String(env.RESUMES_PER_USER_MAX)} resumes. Delete one to create another.`,
      );
      expect(await Resume.countDocuments()).toBe(env.RESUMES_PER_USER_MAX);

      // The limit is per user.
      const second = await signUp();
      expect((await as(second.token).create({ title: "CV" })).status).toBe(201);
    });
  });

  describe("list", () => {
    it("returns only the user's own resumes, most recently changed first", async () => {
      const me = await signUp();
      const other = await signUp();
      const older = await as(me.token).create({ title: "Older" });
      await as(me.token).create({ title: "Newer" });
      await as(other.token).create({ title: "Someone else's" });
      // Editing moves a resume to the top.
      await as(me.token).update(older.body.data.resume.id, { title: "Older, edited" });

      const res = await as(me.token).list();
      expect(res.status).toBe(200);
      expect(res.body.data.resumes.map((r: { title: string }) => r.title)).toEqual([
        "Older, edited",
        "Newer",
      ]);
    });

    it("returns summaries, not full profiles", async () => {
      const { token } = await signUp();
      await as(token).create(fullResume);

      const [summary] = (await as(token).list()).body.data.resumes;
      expect(Object.keys(summary).sort()).toEqual(
        ["completeness", "createdAt", "fullName", "id", "tailoredFor", "title", "updatedAt"].sort(),
      );
      expect(summary).toMatchObject({ title: fullResume.title, fullName: "Ayesha Khan" });
    });

    it("is empty for a new user", async () => {
      const { token } = await signUp();
      expect((await as(token).list()).body.data.resumes).toEqual([]);
    });
  });

  describe("update", () => {
    it("replaces the profile, so a section left out is cleared", async () => {
      const { token } = await signUp();
      const id = String((await as(token).create(fullResume)).body.data.resume.id);

      const res = await as(token).update(id, { title: "Short CV", skills: ["Go"] });
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Resume updated");
      expect(res.body.data.resume).toMatchObject({
        title: "Short CV",
        skills: ["Go"],
        education: [],
        experience: [],
        personalInfo: { links: [] },
      });
      // Personal details are nested, so check that the old ones are gone, not merged.
      expect(res.body.data.resume.personalInfo).toEqual({ links: [] });
      const stored = await Resume.findById(id).lean();
      expect(stored?.personalInfo).toEqual({ links: [] });
      expect((await as(token).get(id)).body.data.resume.title).toBe("Short CV");
    });

    it("keeps AI-generated content, which only the generation feature may change", async () => {
      const { token } = await signUp();
      const id = String((await as(token).create({ title: "CV" })).body.data.resume.id);
      const saved = { summary: "Generated", skills: [], experience: [], projects: [] };
      await Resume.updateOne({ _id: id }, { aiGeneratedContent: saved });

      const res = await as(token).update(id, {
        title: "CV v2",
        aiGeneratedContent: { summary: "Changed by client" },
      });
      expect(res.body.data.resume.aiGeneratedContent).toEqual(saved);
    });

    it("validates like create and changes nothing on error", async () => {
      const { token } = await signUp();
      const id = String((await as(token).create({ title: "CV" })).body.data.resume.id);

      const res = await as(token).update(id, { title: "CV", skills: ["React", "REACT"] });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(["Each skill can be listed only once"]);
      expect((await as(token).get(id)).body.data.resume.skills).toEqual([]);
    });
  });

  describe("delete", () => {
    it("removes the resume", async () => {
      const { token } = await signUp();
      const id = String((await as(token).create({ title: "CV" })).body.data.resume.id);

      const res = await as(token).remove(id);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true, message: "Resume deleted", data: {} });
      expect(await Resume.countDocuments()).toBe(0);
      expect((await as(token).remove(id)).status).toBe(404);
    });
  });

  describe("another user's resume (NFR004)", () => {
    it("cannot be read, changed or deleted, and looks the same as a missing one", async () => {
      const owner = await signUp();
      const intruder = await signUp();
      const id = String((await as(owner.token).create(fullResume)).body.data.resume.id);

      const responses = [
        await as(intruder.token).get(id),
        await as(intruder.token).update(id, { title: "Hacked" }),
        await as(intruder.token).remove(id),
      ];
      for (const res of responses) {
        expect(res.status).toBe(404);
        expect(res.body).toEqual({ success: false, message: "Resume not found" });
      }

      const missing = await as(intruder.token).get("6765f1c2a1b2c3d4e5f60718");
      expect(missing.body).toEqual(responses[0]?.body);

      const stored = await as(owner.token).get(id);
      expect(stored.body.data.resume).toMatchObject(fullResume);
    });
  });

  describe("resume IDs", () => {
    // "aaaaaaaaaaaa" is 12 characters, which Mongoose's own check would accept.
    it.each(["not-an-id", "123", "aaaaaaaaaaaa", "6765f1c2a1b2c3d4e5f6071z"])(
      "rejects the malformed ID %s with 400 before reaching the database",
      async (id) => {
        const { token } = await signUp();
        const invalid = {
          success: false,
          message: "Validation failed",
          errors: ["Resume ID is not valid"],
        };
        for (const res of [
          await as(token).get(id),
          await as(token).update(id, { title: "CV" }),
          await as(token).remove(id),
        ]) {
          expect(res.status).toBe(400);
          expect(res.body).toEqual(invalid);
        }
      },
    );

    it("checks the ID before the body, so a bad ID is reported even with a bad body", async () => {
      const { token } = await signUp();
      const res = await as(token).update("not-an-id", { title: "" });
      expect(res.body.errors).toEqual(["Resume ID is not valid"]);
    });

    it("still requires a login before checking the ID", async () => {
      expect((await request(app).get("/api/resumes/not-an-id")).status).toBe(401);
    });
  });
});
