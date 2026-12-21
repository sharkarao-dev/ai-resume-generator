import { Router } from "express";
import * as resumeController from "../controllers/resume.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import { validateBody, validateParams } from "../middlewares/validate.js";
import { resumeIdParams, resumeSchema } from "../validators/resume.validator.js";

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

  return router;
}
