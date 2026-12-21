import type { ScoreBreakdown } from "../api/types";

/** Mirrors the server's limits on job descriptions (server/src/validators/job.validator.ts). */
export const JOB_LIMITS = {
  descriptionMin: 100,
  descriptionMinWords: 20,
  descriptionMax: 10000,
  jobTitle: 120,
} as const;

/** SDD 7.2: the most each part adds to the score out of 100. Mirrors the server. */
export const SCORE_WEIGHTS: Record<keyof ScoreBreakdown, number> = {
  keywords: 40,
  completeness: 25,
  relevance: 20,
  formatting: 15,
};

export const SCORE_PARTS: { key: keyof ScoreBreakdown; name: string; explains: string }[] = [
  { key: "keywords", name: "Keyword match", explains: "Job skills and keywords in your resume" },
  { key: "completeness", name: "Section completeness", explains: "Resume sections filled in" },
  {
    key: "relevance",
    name: "Role relevance",
    explains: "How your roles and work match the job title and duties",
  },
  {
    key: "formatting",
    name: "Formatting readiness",
    explains: "Contact details, dates, descriptions and summary length",
  },
];

/** A plain-words band for a score out of 100. */
export function scoreBand(score: number): { label: string; tone: "good" | "fair" | "low" } {
  if (score >= 75) return { label: "Strong match", tone: "good" };
  if (score >= 50) return { label: "Fair match", tone: "fair" };
  return { label: "Weak match", tone: "low" };
}

const wordCount = (text: string) => text.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;

/** What is wrong with a job description before it is sent, matching the server's rules. */
export function descriptionProblem(text: string): string | undefined {
  const trimmed = text.trim();
  if (trimmed.length === 0) return "Paste the job description.";
  if (trimmed.length < JOB_LIMITS.descriptionMin) {
    return "Job description is too short. Paste the full description (at least 100 characters).";
  }
  if (trimmed.length > JOB_LIMITS.descriptionMax) {
    return "Job description must be at most 10000 characters";
  }
  if (wordCount(trimmed) < JOB_LIMITS.descriptionMinWords) {
    return "Job description must be written text of at least 20 words";
  }
  return undefined;
}
