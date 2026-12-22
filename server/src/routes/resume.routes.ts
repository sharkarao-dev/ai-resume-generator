import { Router } from "express";
import * as resumeController from "../controllers/resume.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import { validateBody, validateParams } from "../middlewares/validate.js";
import { aiContentSchema } from "../validators/ai.validator.js";
import { resumeIdParams, resumeSchema, templateSchema } from "../validators/resume.validator.js";

/** Resume profiles (FR003). Every route is private and works only on the user's own resumes. */
export function createResumeRouter() {
  const router = Router();
  router.use(authenticateUser);

  router.get("/", resumeController.listResumes);
  router.post("/", validateBody(resumeSchema), resumeController.createResume);
  router.get("/:id", validateParams(resumeIdParams), resumeController.getResume);
  router.put(
    "/:id",
    validateParams(resumeIdParams),
    validateBody(resumeSchema),
    resumeController.updateResume,
  );
  router.delete("/:id", validateParams(resumeIdParams), resumeController.deleteResume);
  router.put(
    "/:id/template",
    validateParams(resumeIdParams),
    validateBody(templateSchema),
    resumeController.saveTemplate,
  );
  // The generated content after the user's review and edits (FR005).
  router.put(
    "/:id/ai-content",
    validateParams(resumeIdParams),
    validateBody(aiContentSchema),
    resumeController.saveAiContent,
  );

  return router;
}
