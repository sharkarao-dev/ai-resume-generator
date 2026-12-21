import { describe, expect, it } from "vitest";
import { AiServiceError } from "../src/integrations/ai/ai-provider.js";
import { checkGeneratedContent } from "../src/services/generated-content.check.js";
import {
  buildTailorPrompt,
  demoTailoring,
  removeMissingClaims,
  suggestionsFor,
  TAILOR_SYSTEM_PROMPT,
  type TailoringJob,
} from "../src/services/resume-tailoring.js";
import { GENERATED_SECTIONS } from "../src/validators/ai.validator.js";

const resume = {
  personalInfo: { fullName: "Ayesha Khan", email: "ayesha@example.com", headline: "BSIT student" },
  education: [{ degree: "BS IT" }],
  experience: [{ jobTitle: "Intern", company: "Tech Co", description: "Built React components." }],
  projects: [{ name: "Shop", technologies: ["PHP"] }],
  skills: ["PHP", "Git", "React"],
};

const job: TailoringJob = {
  jobTitle: "Frontend Developer",
  requirements: {
    skills: ["React", "Docker", "TypeScript"],
    keywords: ["Fintech"],
    responsibilities: ["Build web apps"],
  },
  missingKeywords: ["Docker", "TypeScript", "Fintech"],
};

describe("tailoring for a job (FR008)", () => {
  it("tells the AI the job and the requirements it must not claim", () => {
    expect(TAILOR_SYSTEM_PROMPT).toContain("Never claim a requirement the profile does not show");
    const prompt = buildTailorPrompt(resume, GENERATED_SECTIONS, job);
    expect(prompt).toContain(
      '"missingFromProfile": [\n    "Docker",\n    "TypeScript",\n    "Fintech"\n  ]',
    );
    expect(prompt).toContain("Target role: Frontend Developer");
    expect(prompt).not.toMatch(/Ayesha Khan|ayesha@example\.com/);
  });

  describe("removing claims of missing requirements", () => {
    it("removes summary sentences and bullets that mention one, in any spelling", () => {
      const { content, warnings } = removeMissingClaims(
        {
          summary: "Builds React apps. Experienced with typescript. Works in teams.",
          skills: ["React"],
          experience: [
            { index: 0, bullets: ["Built React components.", "Shipped docker images."] },
          ],
          projects: [{ index: 0, bullets: ["Built a fintech shop."] }],
        },
        job.missingKeywords,
      );
      expect(content).toEqual({
        summary: "Builds React apps. Works in teams.",
        skills: ["React"],
        experience: [{ index: 0, bullets: ["Built React components."] }],
        projects: [],
      });
      expect(warnings).toEqual([
        "Removed 3 sentences or bullet points that mention requirements not shown in your profile.",
      ]);
    });

    it("leaves content alone when nothing is missing", () => {
      const content = { summary: "Uses Docker.", experience: [] };
      expect(removeMissingClaims(content, [])).toEqual({ content, warnings: [] });
    });

    it("makes an answer that only claims missing requirements unusable", () => {
      try {
        removeMissingClaims({ summary: "Expert in Docker." }, job.missingKeywords);
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(AiServiceError);
        expect((error as AiServiceError).kind).toBe("invalid_response");
      }
    });
  });

  it("demo mode puts the job's skills first and claims nothing missing", () => {
    const answer = demoTailoring(resume, GENERATED_SECTIONS, job);
    expect(answer.skills).toEqual(["React", "PHP", "Git"]);
    const checked = checkGeneratedContent(answer, resume, GENERATED_SECTIONS);
    expect(removeMissingClaims(checked.content, job.missingKeywords).warnings).toEqual([]);
  });

  it("suggests adding missing requirements only if they are true", () => {
    expect(suggestionsFor(job)).toEqual([
      "The job asks for Docker. If you have used it, add it to your skills and say where you used it.",
      "The job asks for TypeScript. If you have used it, add it to your skills and say where you used it.",
      "The job mentions Fintech. If it describes you, show it in your summary or a bullet point.",
    ]);
  });
});
