import { describe, expect, it } from "vitest";
import { RESUME_LIMITS, resumeSchema } from "../src/validators/resume.validator.js";

const errorsFor = (body: unknown) => {
  const result = resumeSchema.safeParse(body);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe("resume validator (FR003, NFR009)", () => {
  it("accepts a draft with only a title and fills in empty sections", () => {
    expect(resumeSchema.parse({ title: "Draft" })).toEqual({
      title: "Draft",
      personalInfo: { links: [] },
      education: [],
      experience: [],
      projects: [],
      skills: [],
      certifications: [],
      languages: [],
    });
  });

  it("requires a title", () => {
    expect(errorsFor({})).toContain("Title is required");
    expect(errorsFor({ title: "   " })).toContain("Title is required");
  });

  it("stores empty optional form fields as no value", () => {
    const parsed = resumeSchema.parse({
      title: "CV",
      personalInfo: { fullName: "", email: " ", phone: "" },
    });
    expect(parsed.personalInfo).toEqual({ links: [] });
  });

  it("drops fields clients may not set", () => {
    const parsed = resumeSchema.parse({
      title: "CV",
      userId: "6765f1c2a1b2c3d4e5f60718",
      aiGeneratedContent: { summary: "Invented" },
      _id: "6765f1c2a1b2c3d4e5f60718",
    });
    expect(parsed).not.toHaveProperty("userId");
    expect(parsed).not.toHaveProperty("aiGeneratedContent");
    expect(parsed).not.toHaveProperty("_id");
  });

  it("rejects values that are not text, including database operators", () => {
    expect(errorsFor({ title: { $gt: "" } })).toContain("Title is required");
    expect(errorsFor({ title: "CV", skills: [{ $ne: null }] })).toContain("Skill is required");
  });

  describe("contact details", () => {
    it.each(["+92 300 1234567", "(062) 925-5466", "03001234567"])("accepts phone %s", (phone) => {
      expect(errorsFor({ title: "CV", personalInfo: { phone } })).toEqual([]);
    });

    it.each(["12345", "call me", "0300-ABC-1234"])("rejects phone %s", (phone) => {
      expect(errorsFor({ title: "CV", personalInfo: { phone } })).toEqual([
        "Phone must contain at least 7 digits and only + ( ) - and spaces",
      ]);
    });

    it("rejects an invalid email and lowercases a valid one", () => {
      expect(errorsFor({ title: "CV", personalInfo: { email: "not-an-email" } })).toEqual([
        "Email is not valid",
      ]);
      const parsed = resumeSchema.parse({ title: "CV", personalInfo: { email: "A@Example.COM" } });
      expect(parsed.personalInfo.email).toBe("a@example.com");
    });
  });

  describe("links", () => {
    it.each(["javascript:alert(1)", "data:text/html,hi", "ftp://example.com", "www.example.com"])(
      "rejects %s, which could run script or is not a web address",
      (url) => {
        expect(
          errorsFor({ title: "CV", personalInfo: { links: [{ label: "Site", url }] } }),
        ).toContain("Link must start with http:// or https://");
      },
    );

    it("accepts http and https addresses", () => {
      const links = [
        { label: "GitHub", url: "https://github.com/ayesha" },
        { label: "Site", url: "http://example.com" },
      ];
      expect(errorsFor({ title: "CV", personalInfo: { links } })).toEqual([]);
    });
  });

  describe("dates", () => {
    it("accepts months written as YYYY-MM", () => {
      const education = [
        { institution: "IUB", degree: "BSIT", startDate: "2022-09", endDate: "2026-06" },
      ];
      expect(errorsFor({ title: "CV", education })).toEqual([]);
    });

    it.each(["2024-13", "2024-9", "24-09", "September 2024"])("rejects %s", (startDate) => {
      expect(
        errorsFor({ title: "CV", education: [{ institution: "IUB", degree: "BS", startDate }] }),
      ).toEqual(["Education start date must be a month such as 2024-09"]);
    });

    it("rejects an end date before the start date", () => {
      const experience = [
        { jobTitle: "Intern", company: "A", startDate: "2025-06", endDate: "2025-01" },
      ];
      expect(errorsFor({ title: "CV", experience })).toEqual([
        "Experience end date must be after its start date",
      ]);
    });

    it("rejects an end date on a current job", () => {
      const experience = [{ jobTitle: "Intern", company: "A", current: true, endDate: "2025-01" }];
      expect(errorsFor({ title: "CV", experience })).toEqual([
        "A current job cannot have an end date",
      ]);
    });
  });

  describe("limits", () => {
    it("rejects text over the limit", () => {
      expect(errorsFor({ title: "x".repeat(RESUME_LIMITS.title + 1) })).toEqual([
        `Title must be at most ${String(RESUME_LIMITS.title)} characters`,
      ]);
    });

    it("rejects too many entries", () => {
      const skills = Array.from(
        { length: RESUME_LIMITS.skills + 1 },
        (_, i) => `Skill ${String(i)}`,
      );
      expect(errorsFor({ title: "CV", skills })).toEqual([
        `Skills can have at most ${String(RESUME_LIMITS.skills)} entries`,
      ]);
    });

    it("rejects the same skill twice, ignoring case", () => {
      expect(errorsFor({ title: "CV", skills: ["React", "react"] })).toEqual([
        "Each skill can be listed only once",
      ]);
    });
  });
});
