import { Router } from "express";
import * as pdfController from "../controllers/pdf.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import { createPdfLimiter } from "../middlewares/rate-limit.js";
import { validateParams, validateQuery } from "../middlewares/validate.js";
import { pdfQuerySchema, pdfResumeParams } from "../validators/pdf.validator.js";

/** PDF export (FR009). Private, and only for the user's own resumes. */
export function createPdfRouter() {
  const router = Router();
  router.use(authenticateUser);

  router.get(
    "/resume/:id",
    createPdfLimiter(),
    validateParams(pdfResumeParams),
    validateQuery(pdfQuerySchema),
    pdfController.exportResume,
  );

  return router;
}
