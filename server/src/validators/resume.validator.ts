import { z } from "zod";
import { objectId } from "./common.validator.js";

/** Limits on resume fields (SRS NFR009, FR005). They keep each resume to a sensible size. */
export const RESUME_LIMITS = {
  title: 100,
  shortText: 120,
  description: 2000,
  summary: 1500,
  entries: 20,
  skills: 50,
  technologies: 20,
  links: 5,
} as const;

/** How the PDF looks. Every template has one column, standard headings and real text. */
export const RESUME_TEMPLATES = ["classic", "modern", "compact"] as const;
export type ResumeTemplate = (typeof RESUME_TEMPLATES)[number];

/** The accent colour, which works with every template. */
export const RESUME_COLORS = ["charcoal", "green", "navy", "burgundy", "purple", "teal"] as const;
export type ResumeColor = (typeof RESUME_COLORS)[number];

const color = z.enum(RESUME_COLORS, {
  error: "Color must be charcoal, green, navy, burgundy, purple or teal",
});

const template = z.enum(RESUME_TEMPLATES, {
  error: "Template must be classic, modern or compact",
});

/** Optional text. Forms send "" for an empty field, which is stored as no value. */
const optionalText = (label: string, max: number = RESUME_LIMITS.shortText) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(max, `${label} must be at most ${String(max)} characters`)
    .optional()
    .transform((value) => (value === "" ? undefined : value));

const requiredText = (label: string, max: number = RESUME_LIMITS.shortText) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${String(max)} characters`);

/** Only web links, so a stored link can never run script when the preview or PDF shows it. */
const webLink = (label: string) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(300, `${label} must be at most 300 characters`)
    .optional()
    .transform((value) => (value === "" ? undefined : value))
    .refine((value) => value === undefined || /^https?:\/\/[^\s]+$/i.test(value), {
      error: `${label} must start with http:// or https://`,
    })
    .refine((value) => value === undefined || URL.canParse(value), {
      error: `${label} is not a valid address`,
    });

// Resumes show months, so dates are "YYYY-MM". The format also sorts correctly as text.
const yearMonth = (label: string) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .optional()
    .transform((value) => (value === "" ? undefined : value))
    .refine((value) => value === undefined || /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(value), {
      error: `${label} must be a month such as 2024-09`,
    });

const list = <T extends z.ZodType>(item: T, label: string, max: number) =>
  z
    .array(item, { error: `${label} must be a list` })
    .max(max, `${label} can have at most ${String(max)} entries`)
    .default([]);

/** Phone numbers as people write them: digits with optional +, spaces, dashes and brackets. */
const phone = optionalText("Phone", 25).refine(
  (value) =>
    value === undefined || (/^\+?[\d\s\-()]+$/.test(value) && value.replace(/\D/g, "").length >= 7),
  { error: "Phone must contain at least 7 digits and only + ( ) - and spaces" },
);

const email = z
  .string({ error: "Email must be text" })
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .optional()
  .transform((value) => (value === "" ? undefined : value))
  .refine((value) => value === undefined || z.email().safeParse(value).success, {
    error: "Email is not valid",
  })
  .meta({ format: "email" });

/** An end date must not come before the start date, for every dated section. */
function datesInOrder(entry: { startDate?: string; endDate?: string }) {
  return !entry.startDate || !entry.endDate || entry.startDate <= entry.endDate;
}

const personalInfo = z.object(
  {
    fullName: optionalText("Full name", 80),
    headline: optionalText("Headline"),
    email,
    phone,
    location: optionalText("Location"),
    summary: optionalText("Summary", RESUME_LIMITS.summary),
    links: list(
      z.object({ label: requiredText("Link label", 40), url: webLink("Link") }),
      "Links",
      RESUME_LIMITS.links,
    ),
  },
  { error: "Personal information must be an object" },
);

const education = z
  .object({
    institution: requiredText("Institution"),
    degree: requiredText("Degree"),
    fieldOfStudy: optionalText("Field of study"),
    startDate: yearMonth("Education start date"),
    endDate: yearMonth("Education end date"),
    grade: optionalText("Grade", 40),
    description: optionalText("Education description", RESUME_LIMITS.description),
  })
  .refine(datesInOrder, { error: "Education end date must be after its start date" });

const experience = z
  .object({
    jobTitle: requiredText("Job title"),
    company: requiredText("Company"),
    location: optionalText("Experience location"),
    startDate: yearMonth("Experience start date"),
    endDate: yearMonth("Experience end date"),
    current: z.boolean({ error: "Current must be true or false" }).default(false),
    description: optionalText("Experience description", RESUME_LIMITS.description),
  })
  .refine(datesInOrder, { error: "Experience end date must be after its start date" })
  .refine((entry) => !entry.current || !entry.endDate, {
    error: "A current job cannot have an end date",
  });

const project = z.object({
  name: requiredText("Project name"),
  role: optionalText("Project role"),
  technologies: list(requiredText("Technology", 40), "Technologies", RESUME_LIMITS.technologies),
  link: webLink("Project link"),
  description: optionalText("Project description", RESUME_LIMITS.description),
});

const certification = z.object({
  name: requiredText("Certification name"),
  issuer: optionalText("Certification issuer"),
  date: yearMonth("Certification date"),
  link: webLink("Certification link"),
});

const language = z.object({
  name: requiredText("Language", 40),
  proficiency: z
    .enum(["basic", "conversational", "professional", "native"], {
      error: "Proficiency must be basic, conversational, professional or native",
    })
    .optional(),
});

/**
 * A resume profile, for both create and update (PUT replaces the whole profile).
 * Only the title is required, so an unfinished profile can be saved as a draft (SRS UC002).
 * Fields such as userId and aiGeneratedContent are not listed, so clients cannot set them.
 */
export const resumeSchema = z.object({
  title: requiredText("Title", RESUME_LIMITS.title),
  // Left out, a new resume is classic in charcoal and an existing one keeps its look.
  template: template.optional(),
  color: color.optional(),
  personalInfo: personalInfo.prefault({}),
  education: list(education, "Education", RESUME_LIMITS.entries),
  experience: list(experience, "Experience", RESUME_LIMITS.entries),
  projects: list(project, "Projects", RESUME_LIMITS.entries),
  skills: list(requiredText("Skill", 60), "Skills", RESUME_LIMITS.skills).refine(
    (skills) => new Set(skills.map((skill) => skill.toLowerCase())).size === skills.length,
    { error: "Each skill can be listed only once" },
  ),
  certifications: list(certification, "Certifications", RESUME_LIMITS.entries),
  languages: list(language, "Languages", RESUME_LIMITS.entries),
});

export type ResumeInput = z.infer<typeof resumeSchema>;

/** PUT /api/resumes/:id/template */
export const templateSchema = z.object({ template, color });

export type TemplateInput = z.infer<typeof templateSchema>;

/** The :id in /api/resumes/:id. */
export const resumeIdParams = z.object({ id: objectId("Resume ID") });
