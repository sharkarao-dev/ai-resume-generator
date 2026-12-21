import { describe, expect, it } from "vitest";
import { scoreResume, SCORE_WEIGHTS, type ScoredResume } from "../src/services/ats-score.js";

const job = {
  jobTitle: "Junior Frontend Developer",
  requirements: {
    skills: ["React", "TypeScript", "Jest", "Docker"],
    keywords: ["Communication", "Fintech"],
    responsibilities: ["Build responsive web applications", "Write unit tests"],
  },
};

const complete: ScoredResume = {
  personalInfo: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "0300 1234567",
    headline: "Frontend Developer",
    summary:
      "Final-year student who builds responsive web applications with React and TypeScript and writes unit tests with Jest. Known for clear communication with designers and teammates.",
  },
  education: [{ degree: "BS IT", startDate: "2022-09", endDate: "2026-06" }],
  experience: [
    {
      jobTitle: "Frontend Intern",
      company: "Tech Co",
      startDate: "2025-06",
      current: true,
      description: "Built responsive web applications in React.",
    },
  ],
  projects: [{ name: "Resume Builder", technologies: ["React"], description: "A web app." }],
  skills: ["React", "TypeScript", "Jest"],
};

const sections = (feedback: { section: string; status: string }[], status: string) =>
  feedback.filter((item) => item.status === status).map((item) => item.section);

describe("ATS-style score (FR007, SDD 7.2)", () => {
  it("uses the SDD's weights, which add up to 100", () => {
    expect(SCORE_WEIGHTS).toEqual({
      keywords: 40,
      completeness: 25,
      relevance: 20,
      formatting: 15,
    });
  });

  it("scores a well-matched, complete resume highly and explains what is missing", () => {
    const result = scoreResume(complete, job);
    // Skills count twice: 3 of 4 skills (6) + 1 of 2 keywords (1) = 7 of 10 → 28 of 40.
    expect(result.scoreBreakdown).toEqual({
      keywords: 28,
      completeness: 25,
      relevance: 20,
      formatting: 15,
    });
    expect(result.atsScore).toBe(88);
    expect(result.matchedKeywords).toEqual(["React", "TypeScript", "Jest", "Communication"]);
    expect(result.missingKeywords).toEqual(["Docker", "Fintech"]);
    expect(result.feedback[0]).toEqual({
      section: "skills",
      status: "improve",
      message:
        "The job asks for Docker, which your resume does not mention. Add the ones you really have to your skills, experience or projects.",
    });
  });

  it("scores an empty resume at zero", () => {
    const result = scoreResume({}, job);
    expect(result.atsScore).toBe(0);
    expect(result.missingKeywords).toHaveLength(6);
  });

  it("gives the same score for the same resume and job", () => {
    expect(scoreResume(complete, job)).toEqual(scoreResume(complete, job));
  });

  it("finds keywords anywhere a recruiter would read, including saved AI bullets", () => {
    const withBullets: ScoredResume = {
      ...complete,
      aiGeneratedContent: {
        experience: [
          { index: 0, label: "Frontend Intern at Tech Co", bullets: ["Shipped Docker images."] },
        ],
      },
    };
    expect(scoreResume(withBullets, job).missingKeywords).toEqual(["Fintech"]);
  });

  it("does not count contact details as keywords", () => {
    const resume = {
      ...complete,
      personalInfo: { ...complete.personalInfo, email: "docker@fintech.com" },
    };
    expect(scoreResume(resume, job).missingKeywords).toEqual(["Docker", "Fintech"]);
  });

  it("gives 5 points per completed section", () => {
    const result = scoreResume({ ...complete, education: [], projects: [], experience: [] }, job);
    expect(result.scoreBreakdown.completeness).toBe(15);
    expect(sections(result.feedback, "improve")).toEqual(
      expect.arrayContaining(["education", "experience"]),
    );
  });

  describe("role relevance", () => {
    it("ignores seniority words in the job title", () => {
      const resume = {
        ...complete,
        personalInfo: { ...complete.personalInfo, headline: "Frontend Developer" },
      };
      const senior = { ...job, jobTitle: "Senior Frontend Developer" };
      expect(scoreResume(resume, senior).scoreBreakdown.relevance).toBe(20);
    });

    it("counts different forms of a word as the same, e.g. development and developer", () => {
      const resume: ScoredResume = {
        ...complete,
        personalInfo: { ...complete.personalInfo, headline: "Frontend Development Intern" },
      };
      const titleOnly = { ...job, requirements: { ...job.requirements, responsibilities: [] } };
      expect(scoreResume(resume, titleOnly).scoreBreakdown.relevance).toBe(20);
    });

    it("drops when neither the title nor the responsibilities appear", () => {
      const unrelated = {
        ...complete,
        personalInfo: {
          ...complete.personalInfo,
          headline: "Accountant",
          summary: "Prepares tax returns.",
        },
        experience: [
          { ...complete.experience?.[0], jobTitle: "Clerk", description: "Filed papers." },
        ],
        projects: [],
      };
      expect(scoreResume(unrelated, job).scoreBreakdown.relevance).toBe(0);
    });

    it("uses the keyword match when the job has no title or responsibilities", () => {
      const bare = { jobTitle: null, requirements: { ...job.requirements, responsibilities: [] } };
      // 7 of 10 weighted keywords → 14 of 20.
      expect(scoreResume(complete, bare).scoreBreakdown.relevance).toBe(14);
    });
  });

  describe("formatting readiness, 3 points per check", () => {
    it.each<[string, ScoredResume]>([
      ["no phone number", { ...complete, personalInfo: { ...complete.personalInfo, phone: null } }],
      [
        "a job without dates",
        { ...complete, experience: [{ ...complete.experience?.[0], startDate: null }] },
      ],
      [
        "a finished job without an end date",
        { ...complete, experience: [{ ...complete.experience?.[0], current: false }] },
      ],
      ["a project without a description", { ...complete, projects: [{ name: "X" }] }],
      [
        "a summary under 20 words",
        { ...complete, personalInfo: { ...complete.personalInfo, summary: "Short." } },
      ],
      ["emoji", { ...complete, skills: [...(complete.skills ?? []), "React 🚀"] }],
    ])("loses 3 points for %s", (_label, resume) => {
      expect(scoreResume(resume, job).scoreBreakdown.formatting).toBe(12);
    });

    it("accepts saved AI bullets instead of a description", () => {
      const resume: ScoredResume = {
        ...complete,
        projects: [{ name: "X" }],
        aiGeneratedContent: { projects: [{ index: 0, label: "X", bullets: ["Built X."] }] },
      };
      expect(scoreResume(resume, job).scoreBreakdown.formatting).toBe(15);
    });
  });
});
