import { AiServiceError } from "../integrations/ai/ai-provider.js";
import type { GeneratedSection } from "../validators/ai.validator.js";
import type { GeneratedContent } from "./generated-content.check.js";
import { containsTerm, normalizeTerm, searchable } from "./keywords.js";
import { buildPrompt, demoAnswer, SYSTEM_PROMPT } from "./resume-generation.prompt.js";
import type { ResumeSource } from "./resume-source.js";

/** What tailoring knows about the job: what it asks for, and what the resume does not show. */
export interface TailoringJob {
  jobTitle: string | null;
  requirements: { skills: string[]; keywords: string[]; responsibilities: string[] };
  /** Requirements the resume does not mention. They must never be claimed. */
  missingKeywords: string[];
}

/** Resume writing rules plus rules for writing towards a job (FR008, SDD 7.1). */
export const TAILOR_SYSTEM_PROMPT = [
  SYSTEM_PROMPT,
  "9. The content is for the job described after the profile. Bring forward the profile's facts that match the job, using the job's wording where the profile shows the same thing.",
  "10. Never claim a requirement the profile does not show. Do not mention any requirement listed as missing.",
].join("\n");

export function buildTailorPrompt(
  resume: ResumeSource,
  sections: readonly GeneratedSection[],
  job: TailoringJob,
) {
  return [
    buildPrompt(resume, sections, job.jobTitle ?? undefined),
    "",
    "The job (JSON, between the markers):",
    "<<<JOB",
    JSON.stringify(
      {
        jobTitle: job.jobTitle,
        skills: job.requirements.skills,
        keywords: job.requirements.keywords,
        responsibilities: job.requirements.responsibilities,
        missingFromProfile: job.missingKeywords,
      },
      null,
      2,
    ),
    "JOB>>>",
  ].join("\n");
}

/** Demo mode's tailoring: the demo resume answer, with the job's skills that the user has first. */
export function demoTailoring(
  resume: ResumeSource,
  sections: readonly GeneratedSection[],
  job: TailoringJob,
) {
  const answer = demoAnswer(resume, sections, job.jobTitle ?? undefined);
  if (sections.includes("skills")) {
    const wanted = job.requirements.skills.map(normalizeTerm);
    const rank = (skill: string) => {
      const position = wanted.indexOf(normalizeTerm(skill));
      return position === -1 ? wanted.length : position;
    };
    answer.skills = [...(resume.skills ?? [])].sort((a, b) => rank(a) - rank(b));
  }
  return answer;
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).filter(Boolean);

/**
 * Removes any bullet point or summary sentence that mentions a requirement the resume does
 * not show (SRS FR008: "preserving the user's actual profile information"). The other checks
 * have already run.
 */
export function removeMissingClaims(content: GeneratedContent, missingKeywords: string[]) {
  const claims = (text: string) => {
    const searchableText = searchable(text);
    return missingKeywords.some((keyword) => containsTerm(searchableText, keyword));
  };
  let removed = 0;
  const result: GeneratedContent = { ...content };

  if (content.summary !== undefined) {
    const kept = sentences(content.summary).filter((sentence) => {
      if (!claims(sentence)) return true;
      removed += 1;
      return false;
    });
    if (kept.length > 0) result.summary = kept.join(" ");
    else delete result.summary;
  }
  for (const section of ["experience", "projects"] as const) {
    const entries = content[section];
    if (!entries) continue;
    result[section] = entries
      .map((entry) => ({
        index: entry.index,
        bullets: entry.bullets.filter((bullet) => {
          if (!claims(bullet)) return true;
          removed += 1;
          return false;
        }),
      }))
      .filter((entry) => entry.bullets.length > 0);
  }

  const usable =
    result.summary !== undefined ||
    (result.skills?.length ?? 0) > 0 ||
    (result.experience?.length ?? 0) > 0 ||
    (result.projects?.length ?? 0) > 0;
  if (!usable) throw new AiServiceError("invalid_response", "Only claims of missing requirements");

  const warnings =
    removed > 0
      ? [
          `Removed ${String(removed)} ${removed === 1 ? "sentence or bullet point that mentions a requirement" : "sentences or bullet points that mention requirements"} not shown in your profile.`,
        ]
      : [];
  return { content: result, warnings };
}

/** Honest next steps for missing requirements: add them only if they are true. */
export function suggestionsFor(job: TailoringJob) {
  const missing = new Set(job.missingKeywords.map(normalizeTerm));
  const skills = job.requirements.skills.filter((skill) => missing.has(normalizeTerm(skill)));
  const keywords = job.requirements.keywords.filter((term) => missing.has(normalizeTerm(term)));
  return [
    ...skills.map(
      (skill) =>
        `The job asks for ${skill}. If you have used it, add it to your skills and say where you used it.`,
    ),
    ...keywords.map(
      (term) =>
        `The job mentions ${term}. If it describes you, show it in your summary or a bullet point.`,
    ),
  ].slice(0, 10);
}
