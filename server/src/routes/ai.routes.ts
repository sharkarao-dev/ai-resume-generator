import { Router } from "express";
import * as aiController from "../controllers/ai.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import { createAiLimiter } from "../middlewares/rate-limit.js";
import { validateBody } from "../middlewares/validate.js";
import { generateResumeSchema } from "../validators/ai.validator.js";

/** AI features. Private, and limited per user because each request costs money. */
export function createAiRouter() {
  const router = Router();
  router.use(authenticateUser);

  router.post(
    "/generate-resume",
    createAiLimiter(),
    validateBody(generateResumeSchema),
    aiController.generateResume,
  );

  return router;
}
