import type { Request, Response } from "express";
import { getAuthUser } from "../middlewares/auth.js";
import * as resumeService from "../services/resume.service.js";
import { sendSuccess } from "../utils/response.js";
import type { AiContentInput } from "../validators/ai.validator.js";
import type { ResumeInput, TemplateInput } from "../validators/resume.validator.js";

type WithId = Request<{ id: string }>;
type WithBody = Request<Record<string, string>, unknown, ResumeInput>;
type WithIdAndBody = Request<{ id: string }, unknown, ResumeInput>;

export async function listResumes(req: Request, res: Response) {
  const resumes = await resumeService.listResumes(getAuthUser(req).id);
  sendSuccess(res, "Resumes", { resumes });
}

export async function getResume(req: WithId, res: Response) {
  const resume = await resumeService.getResume(getAuthUser(req).id, req.params.id);
  sendSuccess(res, "Resume", { resume });
}

export async function createResume(req: WithBody, res: Response) {
  const resume = await resumeService.createResume(getAuthUser(req).id, req.body);
  sendSuccess(res, "Resume created", { resume }, 201);
}

export async function updateResume(req: WithIdAndBody, res: Response) {
  const resume = await resumeService.updateResume(getAuthUser(req).id, req.params.id, req.body);
  sendSuccess(res, "Resume updated", { resume });
}

export async function deleteResume(req: WithId, res: Response) {
  await resumeService.deleteResume(getAuthUser(req).id, req.params.id);
  sendSuccess(res, "Resume deleted");
}

export async function saveTemplate(
  req: Request<{ id: string }, unknown, TemplateInput>,
  res: Response,
) {
  const { id } = getAuthUser(req);
  const resume = await resumeService.saveTemplate(id, req.params.id, req.body.template);
  sendSuccess(res, "Template saved", { resume });
}

export async function saveAiContent(
  req: Request<{ id: string }, unknown, AiContentInput>,
  res: Response,
) {
  const resume = await resumeService.saveAiContent(getAuthUser(req).id, req.params.id, req.body);
  sendSuccess(res, "AI content saved", { resume });
}
