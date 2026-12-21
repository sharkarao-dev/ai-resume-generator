import { describe, expect, it } from "vitest";
import { checkGeneratedContent } from "../src/services/generated-content.check.js";
import {
  answerSchema,
  buildPrompt,
  demoAnswer,
  promptData,
  SYSTEM_PROMPT,
} from "../src/services/resume-generation.prompt.js";
import { GENERATED_SECTIONS } from "../src/validators/ai.validator.js";

const resume = {
  personalInfo: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "+92 300 1234567",
    location: "Bahawalpur",
    links: [{ label: "GitHub", url: "https://github.com/ayesha" }],
    headline: "Final-year BSIT student",
    summary: "",
  },
  education: [{ institution: "IUB", degree: "BS IT", fieldOfStudy: "Information Technology" }],
  experience: [
    {
      jobTitle: "Intern",
      company: "Tech Co",
      current: true,
      description: "built react components. fixed 12 bugs",
    },
    { jobTitle: "Tutor", company: "Academy" },
  ],
  projects: [{ name: "Resume Builder", technologies: ["React", "Node.js"] }],
  skills: ["React", "Node.js", "MongoDB"],
  certifications: [{ name: "AWS Cloud Practitioner" }],
};

describe("resume generation prompt", () => {
  it("never sends contact details to the AI service", () => {
    const sent = JSON.stringify(promptData(resume)) + buildPrompt(resume, GENERATED_SECTIONS);
    for (const detail of [
      "Ayesha Khan",
      "ayesha@example.com",
      "300 1234567",
      "Bahawalpur",
      "github.com",
    ]) {
      expect(sent).not.toContain(detail);
    }
  });

  it("sends the facts needed for writing, with entry indexes", () => {
    expect(promptData(resume, "Frontend Developer")).toEqual({
      targetRole: "Frontend Developer",
      headline: "Final-year BSIT student",
      education: [{ degree: "BS IT", fieldOfStudy: "Information Technology", institution: "IUB" }],
      experience: [
        {
          index: 0,
          jobTitle: "Intern",
          company: "Tech Co",
          current: true,
          description: "built react components. fixed 12 bugs",
        },
        { index: 1, jobTitle: "Tutor", company: "Academy" },
      ],
      projects: [{ index: 0, name: "Resume Builder", technologies: ["React", "Node.js"] }],
      skills: ["React", "Node.js", "MongoDB"],
      certifications: ["AWS Cloud Practitioner"],
    });
  });

  it("marks where the profile data starts and ends, and names the sections", () => {
    const prompt = buildPrompt(resume, ["summary", "skills"]);
    expect(prompt).toContain("Sections to write: summary, skills");
    expect(prompt).toContain("<<<PROFILE");
    expect(prompt).toContain("PROFILE>>>");
    expect(prompt).toContain("Target role: not given");
  });

  it("asks for numbers as digits, so the number check can see them", () => {
    expect(SYSTEM_PROMPT).toContain("Write every number as digits");
  });

  it("asks for exactly the requested sections", () => {
    const schema = answerSchema(["summary", "projects"]);
    expect(Object.keys(schema.properties)).toEqual(["summary", "projects"]);
    expect(schema.required).toEqual(["summary", "projects"]);
  });

  describe("demo answers", () => {
    it("pass the same checks as AI answers, with nothing removed", () => {
      const answer = demoAnswer(resume, GENERATED_SECTIONS, "React Developer");
      const { content, warnings } = checkGeneratedContent(answer, resume, GENERATED_SECTIONS);
      expect(warnings).toEqual([]);
      expect(content.summary).toContain("Final-year BSIT student");
      expect(content.experience).toHaveLength(2);
      expect(content.projects).toHaveLength(1);
    });

    it("put skills named in the target role first", () => {
      expect(demoAnswer(resume, ["skills"], "MongoDB Engineer").skills).toEqual([
        "MongoDB",
        "React",
        "Node.js",
      ]);
    });

    it("turn descriptions into bullet points and fall back to the entry itself", () => {
      const answer = demoAnswer(resume, ["experience", "projects"]);
      expect(answer.experience).toEqual([
        { index: 0, bullets: ["Built react components.", "Fixed 12 bugs."] },
        { index: 1, bullets: ["Worked as Tutor at Academy."] },
      ]);
      expect(answer.projects).toEqual([
        { index: 0, bullets: ["Built Resume Builder using React and Node.js."] },
      ]);
    });
  });
});
