import { describe, expect, it } from "vitest";
import { AiServiceError } from "../src/integrations/ai/ai-provider.js";
import { checkGeneratedContent } from "../src/services/generated-content.check.js";
import type { ResumeSource } from "../src/services/resume-source.js";

const resume: ResumeSource = {
  experience: [
    { jobTitle: "Intern", company: "Tech Co", description: "Fixed 12 bugs in 2025." },
    { jobTitle: "Tutor", company: "Academy" },
  ],
  projects: [{ name: "Resume Builder", technologies: ["React"] }],
  skills: ["React", "Node.js", "MongoDB"],
};

const kindOf = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof AiServiceError) return error.kind;
    throw error;
  }
  return "no error";
};

describe("checking generated content (FR004, SDD 7.1)", () => {
  describe("summary", () => {
    it("is trimmed and kept", () => {
      const { content } = checkGeneratedContent({ summary: "  Good summary.  " }, resume, [
        "summary",
      ]);
      expect(content).toEqual({ summary: "Good summary." });
    });

    it.each([
      ["missing", {}],
      ["empty", { summary: "   " }],
      ["too long", { summary: "x".repeat(1001) }],
    ])("makes the answer invalid when %s", (_label, answer) => {
      expect(kindOf(() => checkGeneratedContent(answer, resume, ["summary"]))).toBe(
        "invalid_response",
      );
    });
  });

  describe("skills", () => {
    it("keeps the suggested order with the user's own spelling", () => {
      const { content, warnings } = checkGeneratedContent(
        { skills: ["mongodb", "REACT", "Node.js"] },
        resume,
        ["skills"],
      );
      expect(content.skills).toEqual(["MongoDB", "React", "Node.js"]);
      expect(warnings).toEqual([]);
    });

    it("removes skills the user does not have and says so", () => {
      const { content, warnings } = checkGeneratedContent(
        { skills: ["Kubernetes", "React", "AWS"] },
        resume,
        ["skills"],
      );
      expect(content.skills).not.toContain("Kubernetes");
      expect(content.skills).not.toContain("AWS");
      expect(warnings).toEqual(["Removed 2 skills that are not in your profile."]);
    });

    it("adds back any of the user's skills the answer left out", () => {
      const { content } = checkGeneratedContent({ skills: ["Node.js"] }, resume, ["skills"]);
      expect(content.skills).toEqual(["Node.js", "React", "MongoDB"]);
    });

    it("drops repeated skills", () => {
      const { content } = checkGeneratedContent({ skills: ["React", "react"] }, resume, ["skills"]);
      expect(content.skills).toEqual(["React", "Node.js", "MongoDB"]);
    });
  });

  describe("bullet points", () => {
    it("keeps bullets for real entries, sorted by entry", () => {
      const { content } = checkGeneratedContent(
        {
          experience: [
            { index: 1, bullets: ["Taught students."] },
            { index: 0, bullets: ["Fixed 12 bugs."] },
          ],
        },
        resume,
        ["experience"],
      );
      expect(content.experience).toEqual([
        { index: 0, bullets: ["Fixed 12 bugs."] },
        { index: 1, bullets: ["Taught students."] },
      ]);
    });

    it.each([
      ["an entry that does not exist", 5],
      ["a negative index", -1],
      ["a fractional index", 0.5],
    ])("ignores bullets for %s", (_label, index) => {
      const { content } = checkGeneratedContent(
        {
          experience: [
            { index, bullets: ["Invented job."] },
            { index: 1, bullets: ["Taught."] },
          ],
        },
        resume,
        ["experience"],
      );
      expect(content.experience).toEqual([{ index: 1, bullets: ["Taught."] }]);
    });

    it("uses only the first answer for an entry given twice", () => {
      const { content } = checkGeneratedContent(
        {
          projects: [
            { index: 0, bullets: ["First."] },
            { index: 0, bullets: ["Second."] },
          ],
        },
        resume,
        ["projects"],
      );
      expect(content.projects).toEqual([{ index: 0, bullets: ["First."] }]);
    });

    it("keeps numbers that are in the entry, including its dates", () => {
      const { content, warnings } = checkGeneratedContent(
        { experience: [{ index: 0, bullets: ["Fixed 12 bugs during 2025."] }] },
        resume,
        ["experience"],
      );
      expect(content.experience?.[0]?.bullets).toEqual(["Fixed 12 bugs during 2025."]);
      expect(warnings).toEqual([]);
    });

    it("removes bullets with numbers the entry does not contain, and says so", () => {
      const { content, warnings } = checkGeneratedContent(
        {
          experience: [
            {
              index: 0,
              bullets: ["Fixed 12 bugs.", "Cut load time by 40%.", "Served 3,000 users."],
            },
            { index: 1, bullets: ["Taught 50 students."] },
          ],
        },
        resume,
        ["experience"],
      );
      expect(content.experience).toEqual([{ index: 0, bullets: ["Fixed 12 bugs."] }]);
      expect(warnings).toEqual([
        "Removed 3 experience bullet points with numbers not found in your profile.",
      ]);
    });

    it("reads numbers written as words, matching them to the entry's digits", () => {
      const { content } = checkGeneratedContent(
        { experience: [{ index: 0, bullets: ["Resolved twelve bugs.", "Resolved 12 bugs."] }] },
        resume,
        ["experience"],
      );
      expect(content.experience?.[0]?.bullets).toEqual([
        "Resolved twelve bugs.",
        "Resolved 12 bugs.",
      ]);
    });

    it.each([
      "Raised sales by forty percent.",
      "Cut costs by forty-five percent.",
      "Worked with two teams.",
      "Served thousands of users.",
      "Handled a dozen clients.",
    ])("removes the invented figure in %s", (bullet) => {
      const { content } = checkGeneratedContent(
        { experience: [{ index: 0, bullets: [bullet, "Fixed bugs."] }] },
        resume,
        ["experience"],
      );
      expect(content.experience?.[0]?.bullets).toEqual(["Fixed bugs."]);
    });

    it("allows a word for a large amount when the entry uses it too", () => {
      const withScale = {
        ...resume,
        experience: [
          { jobTitle: "Support", company: "Shop", description: "Helped hundreds of customers." },
        ],
      };
      const { content } = checkGeneratedContent(
        { experience: [{ index: 0, bullets: ["Supported hundreds of customers."] }] },
        withScale,
        ["experience"],
      );
      expect(content.experience?.[0]?.bullets).toEqual(["Supported hundreds of customers."]);
    });

    it('does not treat "one" as a figure, since it is mostly used as a word', () => {
      const { content } = checkGeneratedContent(
        { experience: [{ index: 0, bullets: ["Was one of the interns who fixed 12 bugs."] }] },
        resume,
        ["experience"],
      );
      expect(content.experience?.[0]?.bullets).toHaveLength(1);
    });

    it("does not accept a number from a different entry", () => {
      const { content } = checkGeneratedContent(
        {
          experience: [
            { index: 0, bullets: ["Fixed bugs."] },
            { index: 1, bullets: ["Taught 12 classes."] },
          ],
        },
        resume,
        ["experience"],
      );
      // 12 appears in the internship, not the tutoring job.
      expect(content.experience).toEqual([{ index: 0, bullets: ["Fixed bugs."] }]);
    });

    it("drops empty and over-long bullets and keeps at most 6", () => {
      const bullets = [
        "",
        "x".repeat(301),
        ...Array.from({ length: 8 }, (_, i) => `Point ${"I".repeat(i + 1)}.`),
      ];
      const { content } = checkGeneratedContent({ projects: [{ index: 0, bullets }] }, resume, [
        "projects",
      ]);
      expect(content.projects?.[0]?.bullets).toHaveLength(6);
      expect(content.projects?.[0]?.bullets[0]).toBe("Point I.");
    });
  });

  it("returns only the requested sections", () => {
    const { content } = checkGeneratedContent(
      { summary: "Summary.", skills: ["React"], projects: [{ index: 0, bullets: ["Built it."] }] },
      resume,
      ["projects"],
    );
    expect(Object.keys(content)).toEqual(["projects"]);
  });

  it("makes an answer with nothing usable invalid", () => {
    expect(
      kindOf(() =>
        checkGeneratedContent({ experience: [{ index: 9, bullets: ["Made up."] }] }, resume, [
          "experience",
        ]),
      ),
    ).toBe("invalid_response");
  });
});
