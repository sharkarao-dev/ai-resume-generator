import { describe, expect, it } from "vitest";
import { draftFromSaved, mergeGenerated, toAiContentInput } from "../src/resume/ai-draft";
import {
  checkCompleteness,
  dateRange,
  descriptionLines,
  emptyResume,
  formatMonth,
  isWebLink,
  toPayload,
} from "../src/resume/resume-form";

describe("resume form rules", () => {
  it("asks for the same fields as the server before AI writing and export", () => {
    expect(checkCompleteness(emptyResume())).toEqual({
      isComplete: false,
      missing: ["Full name", "Email", "At least one education entry", "At least one skill"],
    });
    expect(
      checkCompleteness({
        ...emptyResume(),
        personalInfo: { fullName: "A", email: "a@example.com" },
        education: [{ institution: "IUB", degree: "BS" }],
        skills: ["Git"],
      }),
    ).toEqual({ isComplete: true, missing: [] });
    // Spaces alone are not a name.
    expect(
      checkCompleteness({ ...emptyResume(), personalInfo: { fullName: "  " } }).missing,
    ).toContain("Full name");
  });

  it("drops empty link rows and the end date of a current job before saving", () => {
    const payload = toPayload({
      ...emptyResume(),
      personalInfo: {
        links: [
          { label: "", url: "" },
          { label: "GitHub", url: "https://github.com/x" },
        ],
      },
      experience: [
        { jobTitle: "Intern", company: "Co", current: true, endDate: "2025-01" },
        { jobTitle: "Tutor", company: "Academy", current: false, endDate: "2024-01" },
      ],
    });
    expect(payload.personalInfo.links).toEqual([{ label: "GitHub", url: "https://github.com/x" }]);
    expect(payload.experience[0]?.endDate).toBeUndefined();
    expect(payload.experience[1]?.endDate).toBe("2024-01");
  });

  it("formats dates and descriptions as the PDF does", () => {
    expect(formatMonth("2024-09")).toBe("Sep 2024");
    expect(dateRange("2022-09", "2026-06")).toBe("Sep 2022 – Jun 2026");
    expect(dateRange("2025-06", undefined, true)).toBe("Jun 2025 – Present");
    expect(descriptionLines("- One\n* Two\n\n• Three")).toEqual(["One", "Two", "Three"]);
  });

  it("treats only http and https addresses as links", () => {
    expect(isWebLink("https://example.com")).toBe(true);
    expect(isWebLink("HTTP://example.com")).toBe(true);
    expect(isWebLink("javascript:alert(1)")).toBe(false);
    expect(isWebLink("data:text/html,x")).toBe(false);
    expect(isWebLink(undefined)).toBe(false);
  });
});

describe("AI content drafts", () => {
  const saved = {
    targetRole: "Frontend Developer",
    summary: "Saved summary",
    skills: ["React"],
    experience: [{ index: 0, label: "Intern at Co", bullets: ["Saved bullet"] }],
    projects: [],
    savedAt: "2026-12-21T10:00:00.000Z",
  };

  it("starts from the saved content", () => {
    expect(draftFromSaved(saved)).toEqual({
      targetRole: "Frontend Developer",
      summary: "Saved summary",
      skills: ["React"],
      experience: { 0: ["Saved bullet"] },
      projects: {},
    });
    expect(draftFromSaved(null).summary).toBe("");
  });

  it("replaces only the sections that were generated", () => {
    const merged = mergeGenerated(
      draftFromSaved(saved),
      { summary: "New summary", experience: [{ index: 0, bullets: ["New bullet"] }] },
      ["summary"],
    );
    expect(merged.summary).toBe("New summary");
    expect(merged.experience).toEqual({ 0: ["Saved bullet"] });
  });

  it("saves trimmed content without empty bullets or entries", () => {
    expect(
      toAiContentInput({
        targetRole: " ",
        summary: " Summary ",
        skills: ["Git"],
        experience: { 2: ["  Did a thing  ", ""], 0: ["First"] },
        projects: { 0: ["", " "] },
      }),
    ).toEqual({
      targetRole: undefined,
      summary: "Summary",
      skills: ["Git"],
      experience: [
        { index: 0, bullets: ["First"] },
        { index: 2, bullets: ["Did a thing"] },
      ],
      projects: [],
    });
  });
});
