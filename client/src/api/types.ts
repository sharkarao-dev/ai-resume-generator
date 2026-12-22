// Shapes of the API's requests and answers (see the API docs at /api/docs).

export interface User {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface Session {
  user: User;
  token: string;
}

export interface Link {
  label: string;
  url: string;
}

export interface PersonalInfo {
  fullName?: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  summary?: string;
  links?: Link[];
}

export interface Education {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate?: string;
  endDate?: string;
  grade?: string;
  description?: string;
}

export interface Experience {
  jobTitle: string;
  company: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  description?: string;
}

export interface Project {
  name: string;
  role?: string;
  technologies?: string[];
  link?: string;
  description?: string;
}

export interface Certification {
  name: string;
  issuer?: string;
  date?: string;
  link?: string;
}

export const PROFICIENCIES = ["basic", "conversational", "professional", "native"] as const;
export type Proficiency = (typeof PROFICIENCIES)[number];

export interface Language {
  name: string;
  proficiency?: Proficiency;
}

/** How the PDF looks. Classic is the default. */
export const TEMPLATES = ["classic", "modern", "compact"] as const;
export type ResumeTemplate = (typeof TEMPLATES)[number];

/** The accent colour. Charcoal is the default. */
export const RESUME_COLORS = ["charcoal", "green", "navy", "burgundy", "purple", "teal"] as const;
export type ResumeColor = (typeof RESUME_COLORS)[number];

export interface ResumeLook {
  template: ResumeTemplate;
  color: ResumeColor;
}

/** What the builder sends: the whole profile (PUT replaces it). */
export interface ResumeInput extends ResumeLook {
  title: string;
  personalInfo: PersonalInfo;
  education: Education[];
  experience: Experience[];
  projects: Project[];
  skills: string[];
  certifications: Certification[];
  languages: Language[];
}

export interface Completeness {
  isComplete: boolean;
  missing: string[];
}

export interface EntryBullets {
  index: number;
  bullets: string[];
}

/** AI content the user saved, with the entry each set of bullets belongs to. */
export interface SavedAiContent {
  targetRole?: string;
  summary?: string;
  skills: string[];
  experience: (EntryBullets & { label: string })[];
  projects: (EntryBullets & { label: string })[];
  savedAt: string;
}

/** The job a resume was copied and tailored for. */
export interface TailoredFor {
  analysisId: string;
  jobTitle: string | null;
}

export interface Resume extends ResumeInput {
  id: string;
  aiGeneratedContent: SavedAiContent | null;
  tailoredFor: TailoredFor | null;
  completeness: Completeness;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeSummary {
  id: string;
  title: string;
  fullName: string | null;
  completeness: Completeness;
  tailoredFor: TailoredFor | null;
  createdAt: string;
  updatedAt: string;
}

export const GENERATED_SECTIONS = ["summary", "skills", "experience", "projects"] as const;
export type GeneratedSection = (typeof GENERATED_SECTIONS)[number];

export interface GeneratedContent {
  summary?: string;
  skills?: string[];
  experience?: EntryBullets[];
  projects?: EntryBullets[];
}

export interface GenerationResult {
  content: GeneratedContent;
  sections: GeneratedSection[];
  targetRole?: string;
  provider: "gemini" | "demo";
  model: string;
  warnings: string[];
}

/** What PUT /api/resumes/:id/ai-content accepts. */
export interface AiContentInput {
  targetRole?: string;
  summary?: string;
  skills: string[];
  experience: EntryBullets[];
  projects: EntryBullets[];
}

/** What a job description asks for (FR006). */
export interface JobRequirements {
  skills: string[];
  keywords: string[];
  responsibilities: string[];
  qualifications: string[];
}

/** SDD 7.2: points earned for each part of the score out of 100. */
export interface ScoreBreakdown {
  keywords: number;
  completeness: number;
  relevance: number;
  formatting: number;
}

export interface ScoreFeedback {
  section: string;
  status: "good" | "improve";
  message: string;
}

/** Resume content written for a matched job (FR008). Suggestions only until saved. */
export interface TailoredContent {
  resumeId: string;
  targetRole?: string;
  sections: GeneratedSection[];
  content: GeneratedContent;
  suggestions: string[];
  warnings: string[];
  provider: "gemini" | "demo";
  model: string;
  createdAt: string;
}

export interface JobAnalysis {
  id: string;
  jobTitle: string | null;
  jobDescription: string;
  requirements: JobRequirements;
  extractedKeywords: string[];
  analysisProvider: "gemini" | "demo";
  resumeId: string | null;
  atsScore: number | null;
  scoreBreakdown: ScoreBreakdown | null;
  matchedKeywords: string[];
  missingKeywords: string[];
  feedback: ScoreFeedback[];
  matchedAt: string | null;
  tailoredContent: TailoredContent | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobAnalysisSummary {
  id: string;
  jobTitle: string | null;
  keywordCount: number;
  resumeId: string | null;
  atsScore: number | null;
  matchedAt: string | null;
  createdAt: string;
}

/** Which content a PDF uses: saved AI content where there is some, or the profile only. */
export type PdfContent = "ai" | "profile";
