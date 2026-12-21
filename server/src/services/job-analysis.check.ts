import { JOB_LIMITS, type JobAnalysisAnswer } from "../validators/job.validator.js";
import { containsTerm, normalizeTerm, searchable, uniqueTerms, wordCoverage } from "./keywords.js";

export interface CheckedJobAnalysis {
  jobTitle: string | null;
  requirements: {
    skills: string[];
    keywords: string[];
    responsibilities: string[];
    qualifications: string[];
  };
  /** Skills and keywords together: what a resume is matched against. */
  extractedKeywords: string[];
  /** How many items were dropped because the description does not contain them. */
  removed: number;
}

/**
 * Drops a term that is part of a longer listed term, such as "REST" next to "REST API":
 * matching the longer one already covers it.
 */
function withoutParts(terms: string[]): string[] {
  const keys = terms.map(normalizeTerm);
  return terms.filter((_term, i) =>
    keys.every((other, j) => j === i || !` ${other} `.includes(` ${keys[i] ?? ""} `)),
  );
}

const clean = (items: readonly string[] | undefined, max: number) =>
  (items ?? [])
    .map((item) => item.trim().replace(/\s+/g, " "))
    .filter((item) => item && item.length <= max);

/**
 * Keeps only what the job description really says (SRS NFR010, SDD 7.1): every skill and
 * keyword must appear in it, and at least half the words of each phrase. Removes repeats
 * and applies the limits.
 */
export function checkJobAnalysis(
  answer: JobAnalysisAnswer,
  description: string,
  jobTitle?: string,
): CheckedJobAnalysis {
  const text = searchable(description);
  let removed = 0;
  const keep = <T>(items: T[], test: (item: T) => boolean) =>
    items.filter((item) => {
      const ok = test(item);
      if (!ok) removed += 1;
      return ok;
    });

  const terms = (items: readonly string[] | undefined) =>
    uniqueTerms(keep(clean(items, JOB_LIMITS.term), (term) => containsTerm(text, term)));
  const phrases = (items: readonly string[] | undefined, max: number) =>
    uniqueTerms(
      keep(clean(items, JOB_LIMITS.phrase), (phrase) => wordCoverage(text, phrase) >= 0.5),
    ).slice(0, max);

  const skills = withoutParts(terms(answer.skills)).slice(0, JOB_LIMITS.skills);
  const skillKeys = new Set(skills.map(normalizeTerm));
  const keywords = withoutParts(terms(answer.keywords))
    .filter((term) => !skillKeys.has(normalizeTerm(term)))
    .slice(0, JOB_LIMITS.keywords);

  const aiTitle = answer.jobTitle?.trim() ?? "";
  const titleFromAnswer =
    aiTitle && aiTitle.length <= JOB_LIMITS.jobTitle && wordCoverage(text, aiTitle) >= 0.5
      ? aiTitle
      : null;

  if (aiTitle && !titleFromAnswer) removed += 1;

  return {
    jobTitle: jobTitle ?? titleFromAnswer,
    requirements: {
      skills,
      keywords,
      responsibilities: phrases(answer.responsibilities, JOB_LIMITS.responsibilities),
      qualifications: phrases(answer.qualifications, JOB_LIMITS.qualifications),
    },
    extractedKeywords: [...skills, ...keywords],
    removed,
  };
}
