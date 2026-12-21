import type { StoredAiContent } from "./resume-ai-content.js";
import { containsTerm, searchable, significantWords, stem, wordCoverage } from "./keywords.js";

/** The resume fields scoring reads, including contact details (checked, never sent anywhere). */
export interface ScoredResume {
  personalInfo?: {
    fullName?: string | null;
    email?: string | null;
    phone?: string | null;
    headline?: string | null;
    summary?: string | null;
  } | null;
  education?: {
    institution?: string | null;
    degree?: string | null;
    fieldOfStudy?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    description?: string | null;
  }[];
  experience?: {
    jobTitle?: string | null;
    company?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    current?: boolean | null;
    description?: string | null;
  }[];
  projects?: {
    name?: string | null;
    role?: string | null;
    technologies?: string[];
    description?: string | null;
  }[];
  skills?: string[];
  certifications?: { name?: string | null; issuer?: string | null }[];
  aiGeneratedContent?: Partial<StoredAiContent> | null;
}

export interface ScoredJob {
  jobTitle?: string | null;
  requirements: { skills: string[]; keywords: string[]; responsibilities: string[] };
}

export interface Feedback {
  section: string;
  status: "good" | "improve";
  message: string;
}

/** SDD 7.2: the most each factor adds to the score out of 100. */
export const SCORE_WEIGHTS = {
  keywords: 40,
  completeness: 25,
  relevance: 20,
  formatting: 15,
} as const;

/** Words in a job title that describe seniority rather than the kind of work. */
const SENIORITY = new Set(
  "junior senior intern internship trainee associate lead principal mid level entry sr jr ii iii head chief staff"
    .split(" ")
    .map(stem),
);

/** Emoji, symbols and box-drawing characters that ATS parsers may misread. */
const UNUSUAL_CHARACTERS = /[\p{Extended_Pictographic}\u2500-\u259F\u25A0-\u25FF]/u;

const list = (items: (string | null | undefined)[], limit = 6) => {
  const shown = items.filter(Boolean).slice(0, limit).join(", ");
  return items.length > limit ? `${shown} and ${String(items.length - limit)} more` : shown;
};

function summaryOf(resume: ScoredResume) {
  return resume.aiGeneratedContent?.summary ?? resume.personalInfo?.summary ?? "";
}

/** Everything a recruiter reads, except contact details. */
function resumeText(resume: ScoredResume) {
  const ai = resume.aiGeneratedContent;
  return [
    resume.personalInfo?.headline,
    summaryOf(resume),
    ai?.targetRole,
    ...(resume.skills ?? []),
    ...(resume.education ?? []).flatMap((e) => [e.degree, e.fieldOfStudy, e.description]),
    ...(resume.experience ?? []).flatMap((e) => [e.jobTitle, e.company, e.description]),
    ...(resume.projects ?? []).flatMap((p) => [
      p.name,
      p.role,
      ...(p.technologies ?? []),
      p.description,
    ]),
    ...(resume.certifications ?? []).flatMap((c) => [c.name, c.issuer]),
    ...[...(ai?.experience ?? []), ...(ai?.projects ?? [])].flatMap((entry) => entry.bullets),
  ]
    .filter(Boolean)
    .join("\n");
}

/** Where the user names their role: headline, job titles, project roles and target role. */
function roleText(resume: ScoredResume) {
  return [
    resume.personalInfo?.headline,
    resume.aiGeneratedContent?.targetRole,
    summaryOf(resume),
    ...(resume.experience ?? []).map((e) => e.jobTitle),
    ...(resume.projects ?? []).map((p) => p.role),
  ]
    .filter(Boolean)
    .join("\n");
}

function hasBullets(resume: ScoredResume, section: "experience" | "projects", index: number) {
  return (resume.aiGeneratedContent?.[section] ?? []).some(
    (entry) => entry.index === index && entry.bullets.length > 0,
  );
}

/**
 * Points for a list of checks, each worth the same. A check with nothing to look at
 * (`ok: null`, such as dates when there are no entries) earns nothing and gives no feedback:
 * the completeness checks already ask for the missing section.
 */
function checks(
  weight: number,
  results: { ok: boolean | null; good: Feedback; improve: Feedback }[],
) {
  const passed = results.filter((check) => check.ok === true).length;
  return {
    points: Math.round((weight * passed) / results.length),
    feedback: results.flatMap((check) =>
      check.ok === null ? [] : [check.ok ? check.good : check.improve],
    ),
  };
}

const fb = (section: string, status: Feedback["status"], message: string): Feedback => ({
  section,
  status,
  message,
});

/**
 * Estimates how well a resume fits a job (FR007, SDD 7.2), out of 100. Rule-based, so the
 * same resume and job always give the same score, and every point can be explained. It is an
 * estimate, not the result of any company's real ATS.
 */
export function scoreResume(resume: ScoredResume, job: ScoredJob) {
  const text = searchable(resumeText(resume));

  // Keyword match (40): skills count twice as much as other keywords.
  const weighted = [
    ...job.requirements.skills.map((term) => ({ term, weight: 2 })),
    ...job.requirements.keywords.map((term) => ({ term, weight: 1 })),
  ];
  const matched = weighted.filter(({ term }) => containsTerm(text, term));
  const missing = weighted.filter(({ term }) => !containsTerm(text, term));
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  const matchedWeight = matched.reduce((sum, item) => sum + item.weight, 0);
  const keywordShare = totalWeight === 0 ? 0 : matchedWeight / totalWeight;
  const keywordPoints = Math.round(SCORE_WEIGHTS.keywords * keywordShare);
  const missingSkills = missing.filter((item) => item.weight === 2).map((item) => item.term);
  const missingOther = missing.filter((item) => item.weight === 1).map((item) => item.term);

  const keywordFeedback: Feedback[] = [];
  if (missingSkills.length > 0) {
    keywordFeedback.push(
      fb(
        "skills",
        "improve",
        `The job asks for ${list(missingSkills)}, which your resume does not mention. ` +
          "Add the ones you really have to your skills, experience or projects.",
      ),
    );
  }
  if (missingOther.length > 0) {
    keywordFeedback.push(
      fb(
        "keywords",
        "improve",
        `Your resume does not mention ${list(missingOther)}. Where they describe you, use these ` +
          "words in your summary or bullet points.",
      ),
    );
  }
  if (missing.length === 0) {
    keywordFeedback.push(
      fb("keywords", "good", "Your resume mentions every skill and keyword found in the job."),
    );
  }

  // Section completeness (25).
  const info = resume.personalInfo;
  const experience = resume.experience ?? [];
  const projects = resume.projects ?? [];
  const education = resume.education ?? [];
  const completeness = checks(SCORE_WEIGHTS.completeness, [
    {
      ok: Boolean(info?.fullName && info.email),
      good: fb("contact", "good", "Your name and email are included."),
      improve: fb("contact", "improve", "Add your full name and email."),
    },
    {
      ok: summaryOf(resume).trim() !== "",
      good: fb("summary", "good", "You have a summary."),
      improve: fb("summary", "improve", "Add a short summary at the top of your resume."),
    },
    {
      ok: (resume.skills ?? []).length > 0,
      good: fb("skills", "good", "You list your skills."),
      improve: fb("skills", "improve", "Add a skills section."),
    },
    {
      ok: education.length > 0,
      good: fb("education", "good", "Your education is included."),
      improve: fb("education", "improve", "Add your education."),
    },
    {
      ok: experience.length > 0 || projects.length > 0,
      good: fb("experience", "good", "You have experience or projects to show."),
      improve: fb(
        "experience",
        "improve",
        "Add work experience or projects, including university projects.",
      ),
    },
  ]);

  // Role relevance (20): the job title in the user's own role wording, and the job's
  // responsibilities in what the user has done.
  const titleWords = significantWords(job.jobTitle ?? "").filter((word) => !SENIORITY.has(word));
  const titleShare =
    titleWords.length === 0
      ? null
      : titleWords.filter((word) => searchable(roleText(resume)).words.has(word)).length /
        titleWords.length;
  const duties = job.requirements.responsibilities;
  const dutyShare =
    duties.length === 0
      ? null
      : duties.reduce((sum, duty) => sum + wordCoverage(text, duty), 0) / duties.length;
  const relevanceShare =
    titleShare !== null && dutyShare !== null
      ? 0.4 * titleShare + 0.6 * dutyShare
      : (titleShare ?? dutyShare ?? keywordShare);
  const relevancePoints = Math.round(SCORE_WEIGHTS.relevance * relevanceShare);
  const relevanceFeedback: Feedback[] = [];
  if (titleShare !== null) {
    relevanceFeedback.push(
      titleShare >= 0.5
        ? fb("relevance", "good", "Your headline or job titles match the role.")
        : fb(
            "relevance",
            "improve",
            `Your headline and job titles do not mention "${job.jobTitle ?? ""}". If the role fits ` +
              "you, say so in your headline or summary.",
          ),
    );
  }
  if (dutyShare !== null) {
    relevanceFeedback.push(
      dutyShare >= 0.5
        ? fb("relevance", "good", "Your experience and projects cover the job's responsibilities.")
        : fb(
            "relevance",
            "improve",
            "Describe work like the job's responsibilities in your experience or project " +
              "descriptions, where you have done it.",
          ),
    );
  }

  // Formatting readiness (15).
  const summaryWords = summaryOf(resume).split(/\s+/).filter(Boolean).length;
  const formatting = checks(SCORE_WEIGHTS.formatting, [
    {
      ok: Boolean(info?.email && info.phone),
      good: fb("formatting", "good", "Recruiters can reach you by email and phone."),
      improve: fb("formatting", "improve", "Add a phone number as well as your email."),
    },
    {
      ok:
        experience.length + education.length === 0
          ? null
          : experience.every(
              (e) => Boolean(e.startDate) && (Boolean(e.endDate) || e.current === true),
            ) && education.every((e) => Boolean(e.startDate) || Boolean(e.endDate)),
      good: fb("formatting", "good", "Your experience and education have dates."),
      improve: fb(
        "formatting",
        "improve",
        "Add dates to every experience and education entry. ATS systems use them to work out " +
          "your experience.",
      ),
    },
    {
      ok:
        experience.length + projects.length === 0
          ? null
          : experience.every(
              (e, i) => Boolean(e.description) || hasBullets(resume, "experience", i),
            ) &&
            projects.every((p, i) => Boolean(p.description) || hasBullets(resume, "projects", i)),
      good: fb("formatting", "good", "Every job and project is described."),
      improve: fb(
        "formatting",
        "improve",
        "Describe every job and project, or generate bullet points for them.",
      ),
    },
    {
      ok: summaryWords >= 20 && summaryWords <= 120,
      good: fb("formatting", "good", "Your summary is a good length."),
      improve: fb(
        "formatting",
        "improve",
        summaryWords === 0
          ? "A summary of 20 to 120 words helps recruiters and ATS systems see what you offer."
          : `Keep your summary between 20 and 120 words (it has ${String(summaryWords)}).`,
      ),
    },
    {
      ok: resumeText(resume).trim() === "" ? null : !UNUSUAL_CHARACTERS.test(resumeText(resume)),
      good: fb("formatting", "good", "Your resume uses plain text that ATS systems can read."),
      improve: fb(
        "formatting",
        "improve",
        "Remove emoji and decorative symbols. ATS systems may misread them.",
      ),
    },
  ]);

  const scoreBreakdown = {
    keywords: keywordPoints,
    completeness: completeness.points,
    relevance: relevancePoints,
    formatting: formatting.points,
  };
  return {
    atsScore:
      scoreBreakdown.keywords +
      scoreBreakdown.completeness +
      scoreBreakdown.relevance +
      scoreBreakdown.formatting,
    scoreBreakdown,
    matchedKeywords: matched.map((item) => item.term),
    missingKeywords: missing.map((item) => item.term),
    // What to improve first, then what is already good.
    feedback: [
      ...keywordFeedback,
      ...relevanceFeedback,
      ...completeness.feedback,
      ...formatting.feedback,
    ].sort((a, b) => Number(a.status === "good") - Number(b.status === "good")),
  };
}
