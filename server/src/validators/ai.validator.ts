import { z } from "zod";
import { objectId } from "./common.validator.js";

export const GENERATED_SECTIONS = ["summary", "skills", "experience", "projects"] as const;
export type GeneratedSection = (typeof GENERATED_SECTIONS)[number];

/** Limits on AI content, whether generated or edited by the user (FR005). */
export const AI_CONTENT_LIMITS = {
  summary: 1000,
  bullet: 300,
  bulletsPerEntry: 6,
  targetRole: 100,
} as const;

/** POST /api/ai/generate-resume */
export const generateResumeSchema = z.object({
  resumeId: objectId("Resume ID"),
  targetRole: z
    .string({ error: "Target role must be text" })
    .trim()
    .max(AI_CONTENT_LIMITS.targetRole, "Target role must be at most 100 characters")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
  // Lets the user regenerate one section only (SRS UC003, alternative flow 1).
  sections: z
    .array(
      z.enum(GENERATED_SECTIONS, {
        error: "Sections can only be summary, skills, experience and projects",
      }),
      { error: "Sections must be a list" },
    )
    .min(1, "Choose at least one section")
    .transform((sections) => [...new Set(sections)])
    .default([...GENERATED_SECTIONS]),
});

export type GenerateResumeInput = z.infer<typeof generateResumeSchema>;

const bullets = z
  .array(
    z
      .string({ error: "Bullet point must be text" })
      .trim()
      .min(1, "Bullet point cannot be empty")
      .max(AI_CONTENT_LIMITS.bullet, "Bullet point must be at most 300 characters"),
    { error: "Bullet points must be a list" },
  )
  .min(1, "Each entry needs at least one bullet point")
  .max(AI_CONTENT_LIMITS.bulletsPerEntry, "Each entry can have at most 6 bullet points");

const entryBullets = (label: string) =>
  z.object({
    index: z
      .number({ error: `${label} index must be a number` })
      .int(`${label} index must be a whole number`)
      .min(0, `${label} index cannot be negative`),
    bullets,
  });

/**
 * PUT /api/resumes/:id/ai-content: the generated content after the user has reviewed and
 * edited it (SRS FR005, UC003 steps 6 and 7). Indexes point at the resume's experience and
 * project entries.
 */
export const aiContentSchema = z.object({
  targetRole: generateResumeSchema.shape.targetRole,
  summary: z
    .string({ error: "Summary must be text" })
    .trim()
    .max(AI_CONTENT_LIMITS.summary, "Summary must be at most 1000 characters")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
  skills: z
    .array(z.string({ error: "Skill must be text" }).trim().min(1, "Skill cannot be empty"), {
      error: "Skills must be a list",
    })
    .default([]),
  experience: z
    .array(entryBullets("Experience"), { error: "Experience must be a list" })
    .default([]),
  projects: z.array(entryBullets("Project"), { error: "Projects must be a list" }).default([]),
});

export type AiContentInput = z.infer<typeof aiContentSchema>;

/**
 * The shape asked of the AI. Deliberately loose: the answer is cleaned and checked by
 * checkGeneratedContent, which drops anything unusable instead of failing the whole answer.
 */
export const aiAnswerSchema = z.object({
  summary: z.string().optional(),
  skills: z.array(z.string()).optional(),
  experience: z.array(z.object({ index: z.number(), bullets: z.array(z.string()) })).optional(),
  projects: z.array(z.object({ index: z.number(), bullets: z.array(z.string()) })).optional(),
});

export type AiAnswer = z.infer<typeof aiAnswerSchema>;
