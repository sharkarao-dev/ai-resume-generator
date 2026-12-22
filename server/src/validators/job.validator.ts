import { z } from "zod";
import { aiContentSchema } from "./ai.validator.js";
import { objectId } from "./common.validator.js";
import { resumeSchema } from "./resume.validator.js";

/**
 * Limits on job descriptions (SRS NFR009, UC004 exceptions; SDD: length limits control AI
 * cost and response time) and on what is kept from an analysis.
 */
export const JOB_LIMITS = {
  descriptionMin: 100,
  descriptionMinWords: 20,
  descriptionMax: 10000,
  jobTitle: 120,
  skills: 30,
  keywords: 20,
  responsibilities: 10,
  qualifications: 8,
  term: 60,
  phrase: 200,
} as const;

const wordCount = (text: string) => text.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;

/** POST /api/jobs/analyze */
export const analyzeJobSchema = z.object({
  jobDescription: z
    .string({ error: "Job description is required" })
    .trim()
    // Stop here when empty, so an empty description gets one message.
    .min(1, { error: "Job description is required", abort: true })
    .min(
      JOB_LIMITS.descriptionMin,
      "Job description is too short. Paste the full description (at least 100 characters).",
    )
    .max(JOB_LIMITS.descriptionMax, "Job description must be at most 10000 characters")
    // Only once the length is fine, so a short text gets one message.
    .refine(
      (text) =>
        text.length < JOB_LIMITS.descriptionMin ||
        wordCount(text) >= JOB_LIMITS.descriptionMinWords,
      {
        error: "Job description must be written text of at least 20 words",
      },
    ),
  jobTitle: z
    .string({ error: "Job title must be text" })
    .trim()
    .max(JOB_LIMITS.jobTitle, "Job title must be at most 120 characters")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
});

export type AnalyzeJobInput = z.infer<typeof analyzeJobSchema>;

/** POST /api/jobs/match */
export const matchJobSchema = z.object({
  analysisId: objectId("Analysis ID"),
  resumeId: objectId("Resume ID"),
});

export type MatchJobInput = z.infer<typeof matchJobSchema>;

/** POST /api/jobs/tailor */
export const tailorJobSchema = z.object({ analysisId: objectId("Analysis ID") });

export type TailorJobInput = z.infer<typeof tailorJobSchema>;

/** POST /api/jobs/tailored-resume: a copy of a resume with the reviewed content for a job. */
export const tailoredResumeSchema = z.object({
  analysisId: objectId("Analysis ID"),
  resumeId: objectId("Resume ID"),
  title: resumeSchema.shape.title,
  content: aiContentSchema,
});

export type TailoredResumeInput = z.infer<typeof tailoredResumeSchema>;

/** /api/jobs/:id */
export const analysisIdParams = z.object({ id: objectId("Analysis ID") });

/**
 * The shape asked of the AI when it reads a job description. Loose on purpose: the answer
 * is cleaned and checked against the description by checkJobAnalysis.
 */
export const jobAnalysisAnswerSchema = z.object({
  jobTitle: z.string().optional(),
  skills: z.array(z.string()).optional(),
  keywords: z.array(z.string()).optional(),
  responsibilities: z.array(z.string()).optional(),
  qualifications: z.array(z.string()).optional(),
});

export type JobAnalysisAnswer = z.infer<typeof jobAnalysisAnswerSchema>;
