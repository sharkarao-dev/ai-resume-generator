import { api, apiFile } from "./client";
import type {
  AiContentInput,
  GeneratedSection,
  GenerationResult,
  JobAnalysis,
  JobAnalysisSummary,
  PdfContent,
  Resume,
  ResumeInput,
  ResumeSummary,
  ResumeTemplate,
  Session,
  TailoredContent,
  User,
} from "./types";

export const authApi = {
  register: (input: { name: string; email: string; password: string }) =>
    api<Session>("/auth/register", { method: "POST", body: input }),
  login: (input: { email: string; password: string }) =>
    api<Session>("/auth/login", { method: "POST", body: input }),
  me: (signal?: AbortSignal) => api<{ user: User }>("/auth/me", { signal }),
  logoutEverywhere: () => api<Record<string, never>>("/auth/logout-all", { method: "POST" }),
};

const resumePath = (id: string) => `/resumes/${encodeURIComponent(id)}`;

export const resumeApi = {
  list: (signal?: AbortSignal) => api<{ resumes: ResumeSummary[] }>("/resumes", { signal }),
  get: (id: string, signal?: AbortSignal) => api<{ resume: Resume }>(resumePath(id), { signal }),
  create: (input: ResumeInput) =>
    api<{ resume: Resume }>("/resumes", { method: "POST", body: input }),
  update: (id: string, input: ResumeInput) =>
    api<{ resume: Resume }>(resumePath(id), { method: "PUT", body: input }),
  remove: (id: string) => api<Record<string, never>>(resumePath(id), { method: "DELETE" }),
  saveTemplate: (id: string, template: ResumeTemplate) =>
    api<{ resume: Resume }>(`${resumePath(id)}/template`, { method: "PUT", body: { template } }),
  saveAiContent: (id: string, input: AiContentInput) =>
    api<{ resume: Resume }>(`${resumePath(id)}/ai-content`, { method: "PUT", body: input }),
};

export const aiApi = {
  generate: (input: { resumeId: string; targetRole?: string; sections?: GeneratedSection[] }) =>
    api<GenerationResult>("/ai/generate-resume", { method: "POST", body: input }),
};

const jobPath = (id: string) => `/jobs/${encodeURIComponent(id)}`;

export const jobApi = {
  list: (signal?: AbortSignal) => api<{ analyses: JobAnalysisSummary[] }>("/jobs", { signal }),
  get: (id: string, signal?: AbortSignal) =>
    api<{ analysis: JobAnalysis }>(jobPath(id), { signal }),
  analyze: (input: { jobDescription: string; jobTitle?: string }) =>
    api<{ analysis: JobAnalysis; warnings: string[] }>("/jobs/analyze", {
      method: "POST",
      body: input,
    }),
  match: (input: { analysisId: string; resumeId: string }) =>
    api<{ analysis: JobAnalysis }>("/jobs/match", { method: "POST", body: input }),
  tailor: (analysisId: string) =>
    api<TailoredContent & { analysisId: string }>("/jobs/tailor", {
      method: "POST",
      body: { analysisId },
    }),
  createTailoredResume: (input: {
    analysisId: string;
    resumeId: string;
    title: string;
    content: AiContentInput;
  }) =>
    api<{ resume: Resume; analysis: JobAnalysis }>("/jobs/tailored-resume", {
      method: "POST",
      body: input,
    }),
  remove: (id: string) => api<Record<string, never>>(jobPath(id), { method: "DELETE" }),
};

export const pdfApi = {
  resume: (id: string, content: PdfContent, signal?: AbortSignal) =>
    apiFile(`/pdf/resume/${encodeURIComponent(id)}?content=${content}`, { signal }),
};
