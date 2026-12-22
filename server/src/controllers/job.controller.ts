import type { Request, Response } from "express";
import { getAuthUser } from "../middlewares/auth.js";
import * as jobService from "../services/job.service.js";
import { sendSuccess } from "../utils/response.js";
import type {
  AnalyzeJobInput,
  MatchJobInput,
  TailoredResumeInput,
  TailorJobInput,
} from "../validators/job.validator.js";

type WithBody<T> = Request<Record<string, string>, unknown, T>;
type WithId = Request<{ id: string }>;

export async function analyzeJob(req: WithBody<AnalyzeJobInput>, res: Response) {
  const result = await jobService.analyzeJob(getAuthUser(req).id, req.body);
  sendSuccess(res, "Job description analyzed", result, 201);
}

export async function matchJob(req: WithBody<MatchJobInput>, res: Response) {
  const analysis = await jobService.matchJob(getAuthUser(req).id, req.body);
  sendSuccess(res, "Resume matched with the job", { analysis });
}

export async function tailorResume(req: WithBody<TailorJobInput>, res: Response) {
  const result = await jobService.tailorResume(getAuthUser(req).id, req.body);
  sendSuccess(
    res,
    "Suggestions ready. Review them, then save what you accept to your resume.",
    result,
  );
}

export async function createTailoredResume(req: WithBody<TailoredResumeInput>, res: Response) {
  const result = await jobService.createTailoredResume(getAuthUser(req).id, req.body);
  sendSuccess(res, "Tailored resume created", result, 201);
}

export async function listAnalyses(req: Request, res: Response) {
  const analyses = await jobService.listAnalyses(getAuthUser(req).id);
  sendSuccess(res, "Job analyses", { analyses });
}

export async function getAnalysis(req: WithId, res: Response) {
  const analysis = await jobService.getAnalysis(getAuthUser(req).id, req.params.id);
  sendSuccess(res, "Job analysis", { analysis });
}

export async function deleteAnalysis(req: WithId, res: Response) {
  await jobService.deleteAnalysis(getAuthUser(req).id, req.params.id);
  sendSuccess(res, "Job analysis deleted");
}
