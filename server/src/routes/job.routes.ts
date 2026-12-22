import { Router, type RequestHandler } from "express";
import * as jobController from "../controllers/job.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import { validateBody, validateParams } from "../middlewares/validate.js";
import {
  analysisIdParams,
  analyzeJobSchema,
  matchJobSchema,
  tailoredResumeSchema,
  tailorJobSchema,
} from "../validators/job.validator.js";

/**
 * Job matching (FR006 to FR008). Every route is private and works only on the user's own
 * analyses and resumes. Analysing and tailoring call the AI service, so they count towards
 * the user's AI allowance; matching and saving a tailored copy do not.
 */
export function createJobRouter(aiLimiter: RequestHandler) {
  const router = Router();
  router.use(authenticateUser);

  router.post("/analyze", aiLimiter, validateBody(analyzeJobSchema), jobController.analyzeJob);
  router.post("/match", validateBody(matchJobSchema), jobController.matchJob);
  router.post("/tailor", aiLimiter, validateBody(tailorJobSchema), jobController.tailorResume);
  router.post(
    "/tailored-resume",
    validateBody(tailoredResumeSchema),
    jobController.createTailoredResume,
  );
  router.get("/", jobController.listAnalyses);
  router.get("/:id", validateParams(analysisIdParams), jobController.getAnalysis);
  router.delete("/:id", validateParams(analysisIdParams), jobController.deleteAnalysis);

  return router;
}
