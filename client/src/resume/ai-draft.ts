import type {
  AiContentInput,
  GeneratedContent,
  GeneratedSection,
  Resume,
  SavedAiContent,
} from "../api/types";
import { LIMITS } from "./resume-form";

/** The content being reviewed. Bullets are kept per entry index; an empty list means none. */
export interface Draft {
  targetRole: string;
  summary: string;
  skills: string[];
  experience: Record<number, string[]>;
  projects: Record<number, string[]>;
}

const byIndex = (entries: { index: number; bullets: string[] }[] = []) =>
  Object.fromEntries(entries.map((entry) => [entry.index, entry.bullets]));

export function draftFromSaved(saved: SavedAiContent | null): Draft {
  return {
    targetRole: saved?.targetRole ?? "",
    summary: saved?.summary ?? "",
    skills: saved?.skills ?? [],
    experience: byIndex(saved?.experience),
    projects: byIndex(saved?.projects),
  };
}

/** Puts newly generated sections into the draft and keeps the others as they are. */
export function mergeGenerated(
  draft: Draft,
  content: GeneratedContent,
  sections: GeneratedSection[],
): Draft {
  return {
    ...draft,
    ...(sections.includes("summary") && { summary: content.summary ?? "" }),
    ...(sections.includes("skills") && { skills: content.skills ?? [] }),
    ...(sections.includes("experience") && { experience: byIndex(content.experience) }),
    ...(sections.includes("projects") && { projects: byIndex(content.projects) }),
  };
}

const toEntries = (bullets: Record<number, string[]>) =>
  Object.entries(bullets)
    .map(([index, lines]) => ({
      index: Number(index),
      bullets: lines.map((line) => line.trim()).filter(Boolean),
    }))
    .filter((entry) => entry.bullets.length > 0)
    .sort((a, b) => a.index - b.index);

/** What is saved: empty bullet points and entries without any are left out. */
export function toAiContentInput(draft: Draft): AiContentInput {
  return {
    targetRole: draft.targetRole.trim() || undefined,
    summary: draft.summary.trim() || undefined,
    skills: draft.skills,
    experience: toEntries(draft.experience),
    projects: toEntries(draft.projects),
  };
}

/**
 * A name for a copy of the resume made for a job, such as "Frontend CV - Junior Developer".
 * A copy of a copy names the new job instead of adding to the old one.
 */
export function copyTitle(resume: Pick<Resume, "title" | "tailoredFor">, job: string) {
  const oldJob = resume.tailoredFor?.jobTitle;
  const suffix = oldJob ? ` - ${oldJob}` : "";
  const base =
    suffix && resume.title.endsWith(suffix) ? resume.title.slice(0, -suffix.length) : resume.title;
  return `${base} - ${job}`.slice(0, LIMITS.title).trim();
}
