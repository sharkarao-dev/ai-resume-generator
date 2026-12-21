import { describe, expect, it } from "vitest";
import { checkCompleteness } from "../src/services/resume-completeness.js";

const complete = {
  personalInfo: { fullName: "Ayesha Khan", email: "ayesha@example.com" },
  education: [{ institution: "IUB", degree: "BSIT" }],
  skills: ["TypeScript"],
};

describe("resume completeness (FR003)", () => {
  it("is complete with name, email, education and a skill", () => {
    expect(checkCompleteness(complete)).toEqual({ isComplete: true, missing: [] });
  });

  it("lists everything missing from an empty draft, in form order", () => {
    expect(checkCompleteness({})).toEqual({
      isComplete: false,
      missing: ["Full name", "Email", "At least one education entry", "At least one skill"],
    });
  });

  it.each([
    ["Full name", { ...complete, personalInfo: { ...complete.personalInfo, fullName: "" } }],
    ["Email", { ...complete, personalInfo: { ...complete.personalInfo, email: null } }],
    ["At least one education entry", { ...complete, education: [] }],
    ["At least one skill", { ...complete, skills: [] }],
  ])("reports %s alone when only that is missing", (missing, resume) => {
    expect(checkCompleteness(resume)).toEqual({ isComplete: false, missing: [missing] });
  });

  it("does not require experience, projects or certifications", () => {
    expect(checkCompleteness({ ...complete }).isComplete).toBe(true);
  });
});
