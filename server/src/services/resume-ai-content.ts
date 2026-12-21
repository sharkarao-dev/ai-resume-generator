import type { AiContentInput } from "../validators/ai.validator.js";
import { experienceLabel, projectLabel, type ResumeSource } from "./resume-source.js";

export interface StoredEntry {
  index: number;
  /** The entry this content was written for, e.g. "Intern at Tech Co". */
  label: string;
  bullets: string[];
}

export interface StoredAiContent {
  targetRole?: string;
  summary?: string;
  skills: string[];
  experience: StoredEntry[];
  projects: StoredEntry[];
  savedAt: Date;
}

/** Problems with edited content: skills and entries must exist in the profile. */
export function aiContentProblems(input: AiContentInput, resume: ResumeSource): string[] {
  const problems: string[] = [];
  const skills = new Set((resume.skills ?? []).map((skill) => skill.toLowerCase()));
  for (const skill of input.skills) {
    if (!skills.has(skill.toLowerCase())) {
      problems.push(`Skill "${skill}" is not in your profile. Add it there first.`);
    }
  }
  for (const [section, entries, list] of [
    ["Experience", input.experience, resume.experience ?? []],
    ["Project", input.projects, resume.projects ?? []],
  ] as const) {
    const seen = new Set<number>();
    for (const { index } of entries) {
      if (index >= list.length) problems.push(`${section} ${String(index + 1)} does not exist`);
      else if (seen.has(index)) problems.push(`${section} ${String(index + 1)} is listed twice`);
      seen.add(index);
    }
  }
  return problems;
}

/** The content to store, with each entry's label so it can be matched later. */
export function toStoredAiContent(input: AiContentInput, resume: ResumeSource): StoredAiContent {
  const profileSkills = new Map((resume.skills ?? []).map((skill) => [skill.toLowerCase(), skill]));
  return {
    ...(input.targetRole && { targetRole: input.targetRole }),
    ...(input.summary && { summary: input.summary }),
    skills: [
      ...new Set(input.skills.map((skill) => profileSkills.get(skill.toLowerCase()) ?? skill)),
    ],
    experience: input.experience.map(({ index, bullets }) => ({
      index,
      label: experienceLabel(resume.experience?.[index] ?? {}),
      bullets,
    })),
    projects: input.projects.map(({ index, bullets }) => ({
      index,
      label: projectLabel(resume.projects?.[index] ?? {}),
      bullets,
    })),
    savedAt: new Date(),
  };
}

/**
 * Keeps saved content in step with the profile after it is edited: bullets whose entry was
 * removed, renamed or moved are dropped, so they can never appear under the wrong job, and
 * skills removed from the profile are dropped too.
 */
export function reconcileAiContent(
  content: Partial<StoredAiContent> | null | undefined,
  resume: ResumeSource,
): Partial<StoredAiContent> | null {
  if (!content) return null;
  const skills = new Set((resume.skills ?? []).map((skill) => skill.toLowerCase()));
  // Lists may be missing from content stored in an older shape.
  return {
    ...content,
    skills: (content.skills ?? []).filter((skill) => skills.has(skill.toLowerCase())),
    experience: (content.experience ?? []).filter(
      (entry) => experienceLabel(resume.experience?.[entry.index] ?? {}) === entry.label,
    ),
    projects: (content.projects ?? []).filter(
      (entry) => projectLabel(resume.projects?.[entry.index] ?? {}) === entry.label,
    ),
  };
}
