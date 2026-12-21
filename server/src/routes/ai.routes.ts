import { Router } from "express";
import * as aiController from "../controllers/ai.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import type { RequestHandler } from "express";
import { validateBody } from "../middlewares/validate.js";
import { generateResumeSchema } from "../validators/ai.validator.js";

/**
 * AI features. Private, and limited per user because each request costs money. The limiter
 * is shared with the other routes that call the AI, so all count towards one allowance.
 */
export function createAiRouter(aiLimiter: RequestHandler) {
  const router = Router();
  router.use(authenticateUser);

  router.post(
    "/generate-resume",
    aiLimiter,
    validateBody(generateResumeSchema),
    aiController.generateResume,
  );

  return router;
}
