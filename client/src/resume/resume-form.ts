import type { Completeness, EntryBullets, Resume, ResumeInput } from "../api/types";

/** The server's limits (server/src/validators), shown in the form so users see them early. */
export const LIMITS = {
  title: 100,
  shortText: 120,
  fullName: 80,
  phone: 25,
  summary: 1500,
  description: 2000,
  entries: 20,
  skills: 50,
  skill: 60,
  technologies: 20,
  technology: 40,
  links: 5,
  linkLabel: 40,
  url: 300,
  grade: 40,
  language: 40,
  aiSummary: 1000,
  bullet: 300,
  bulletsPerEntry: 6,
  targetRole: 100,
} as const;

export function emptyResume(): ResumeInput {
  return {
    title: "My resume",
    template: "classic",
    color: "charcoal",
    personalInfo: { links: [] },
    education: [],
    experience: [],
    projects: [],
    skills: [],
    certifications: [],
    languages: [],
  };
}

/** The editable part of a saved resume. */
export function toInput(resume: Resume): ResumeInput {
  return {
    title: resume.title,
    template: resume.template,
    color: resume.color,
    personalInfo: { ...resume.personalInfo, links: resume.personalInfo.links ?? [] },
    education: resume.education,
    experience: resume.experience,
    projects: resume.projects.map((project) => ({
      ...project,
      technologies: project.technologies ?? [],
    })),
    skills: resume.skills,
    certifications: resume.certifications,
    languages: resume.languages,
  };
}

/**
 * The same rule as the server (FR003): name, email, an education entry and a skill are
 * needed before AI writing and PDF export. The server's answer stays the one that counts.
 */
export function checkCompleteness(resume: ResumeInput): Completeness {
  const missing = [
    !resume.personalInfo.fullName?.trim() && "Full name",
    !resume.personalInfo.email?.trim() && "Email",
    resume.education.length === 0 && "At least one education entry",
    resume.skills.length === 0 && "At least one skill",
  ].filter((item): item is string => typeof item === "string");
  return { isComplete: missing.length === 0, missing };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2024-09" becomes "Sep 2024", as in the PDF. */
export function formatMonth(value: string | undefined): string {
  if (!value) return "";
  const [year, month] = value.split("-");
  const name = MONTHS[Number(month) - 1];
  return name && year ? `${name} ${year}` : value;
}

export function dateRange(start?: string, end?: string, current?: boolean): string {
  const from = formatMonth(start);
  const to = current ? "Present" : formatMonth(end);
  if (from && to) return `${from} – ${to}`;
  return from || to;
}

/** A description as lines, without the "-", "*" or "•" users type, as in the PDF. */
export function descriptionLines(description: string | undefined): string[] {
  return (description ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•·]\s*/, "").trim())
    .filter(Boolean);
}

/** Only web addresses become links, so stored text can never run script when clicked. */
export function isWebLink(url: string | undefined): url is string {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

/** "Intern at Tech Co": how AI content is tied to an experience entry. */
export const experienceLabel = (entry: { jobTitle?: string; company?: string }) =>
  `${entry.jobTitle ?? ""} at ${entry.company ?? ""}`;

/** AI content to show with a resume: the parts that are empty are left out. */
export interface PreviewAiContent {
  summary?: string;
  skills?: string[];
  experience?: EntryBullets[];
  projects?: EntryBullets[];
}

/** What is sent: link rows left completely empty are dropped, and a current job has no end. */
export function toPayload(form: ResumeInput): ResumeInput {
  return {
    ...form,
    personalInfo: {
      ...form.personalInfo,
      links: (form.personalInfo.links ?? []).filter(
        (link) => link.label.trim() !== "" || link.url.trim() !== "",
      ),
    },
    experience: form.experience.map((job) => (job.current ? { ...job, endDate: undefined } : job)),
  };
}
