import type { Request, Response } from "express";
import { getAuthUser } from "../middlewares/auth.js";
import * as generationService from "../services/resume-generation.service.js";
import { sendSuccess } from "../utils/response.js";
import type { GenerateResumeInput } from "../validators/ai.validator.js";

export async function generateResume(
  req: Request<Record<string, string>, unknown, GenerateResumeInput>,
  res: Response,
) {
  const result = await generationService.generateResumeContent(getAuthUser(req).id, req.body);
  sendSuccess(res, "Content generated. Review it, then save it to your resume.", result);
}
