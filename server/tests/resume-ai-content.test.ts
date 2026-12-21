import { describe, expect, it } from "vitest";
import {
  aiContentProblems,
  reconcileAiContent,
  toStoredAiContent,
} from "../src/services/resume-ai-content.js";
import { aiContentSchema } from "../src/validators/ai.validator.js";

const intern = { jobTitle: "Intern", company: "Tech Co" };
const tutor = { jobTitle: "Tutor", company: "Academy" };
const resume = {
  experience: [intern, tutor],
  projects: [{ name: "Resume Builder" }],
  skills: ["React", "Node.js"],
};

const input = (body: object) => aiContentSchema.parse(body);

describe("saved AI content (FR005)", () => {
  it("accepts skills and entries from the profile, ignoring the case of skills", () => {
    const body = input({ skills: ["react"], experience: [{ index: 1, bullets: ["Taught."] }] });
    expect(aiContentProblems(body, resume)).toEqual([]);
  });

  it("lists every problem: unknown skills, missing entries and repeated entries", () => {
    const body = input({
      skills: ["Kubernetes"],
      experience: [
        { index: 2, bullets: ["x"] },
        { index: 0, bullets: ["y"] },
        { index: 0, bullets: ["z"] },
      ],
      projects: [{ index: 1, bullets: ["x"] }],
    });
    expect(aiContentProblems(body, resume)).toEqual([
      'Skill "Kubernetes" is not in your profile. Add it there first.',
      "Experience 3 does not exist",
      "Experience 1 is listed twice",
      "Project 2 does not exist",
    ]);
  });

  it("stores each entry with its label and skills with the profile's spelling", () => {
    const stored = toStoredAiContent(
      input({
        summary: "Summary.",
        skills: ["react", "React"],
        experience: [{ index: 1, bullets: ["Taught."] }],
        projects: [{ index: 0, bullets: ["Built it."] }],
      }),
      resume,
    );
    expect(stored).toMatchObject({
      summary: "Summary.",
      skills: ["React"],
      experience: [{ index: 1, label: "Tutor at Academy", bullets: ["Taught."] }],
      projects: [{ index: 0, label: "Resume Builder", bullets: ["Built it."] }],
    });
    expect(stored.savedAt).toBeInstanceOf(Date);
  });

  describe("after the profile changes", () => {
    const stored = toStoredAiContent(
      input({
        skills: ["React", "Node.js"],
        experience: [
          { index: 0, bullets: ["Interned."] },
          { index: 1, bullets: ["Taught."] },
        ],
        projects: [{ index: 0, bullets: ["Built it."] }],
      }),
      resume,
    );

    it("keeps everything when nothing relevant changed", () => {
      expect(reconcileAiContent(stored, resume)).toEqual(stored);
    });

    it("drops bullets whose entry moved, so they never show under the wrong job", () => {
      const reordered = { ...resume, experience: [tutor, intern] };
      expect(reconcileAiContent(stored, reordered)?.experience).toEqual([]);
    });

    it("drops bullets for a renamed or removed entry and keeps the rest", () => {
      const changed = {
        ...resume,
        experience: [{ jobTitle: "Senior Intern", company: "Tech Co" }, tutor],
        projects: [],
      };
      const result = reconcileAiContent(stored, changed);
      expect(result?.experience?.map((entry) => entry.label)).toEqual(["Tutor at Academy"]);
      expect(result?.projects).toEqual([]);
    });

    it("drops skills removed from the profile", () => {
      expect(reconcileAiContent(stored, { ...resume, skills: ["Node.js"] })?.skills).toEqual([
        "Node.js",
      ]);
    });

    it("handles no content and content stored without lists", () => {
      expect(reconcileAiContent(null, resume)).toBeNull();
      expect(reconcileAiContent({ summary: "Old" }, resume)).toEqual({
        summary: "Old",
        skills: [],
        experience: [],
        projects: [],
      });
    });
  });
});
