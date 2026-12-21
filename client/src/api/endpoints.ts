import { api } from "./client";
import type {
  AiContentInput,
  GeneratedSection,
  GenerationResult,
  Resume,
  ResumeInput,
  ResumeSummary,
  Session,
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
  saveAiContent: (id: string, input: AiContentInput) =>
    api<{ resume: Resume }>(`${resumePath(id)}/ai-content`, { method: "PUT", body: input }),
};

export const aiApi = {
  generate: (input: { resumeId: string; targetRole?: string; sections?: GeneratedSection[] }) =>
    api<GenerationResult>("/ai/generate-resume", { method: "POST", body: input }),
};
