import { Router } from "express";
import mongoose from "mongoose";
import { AppError } from "../utils/errors.js";
import { sendSuccess } from "../utils/response.js";
import { env } from "../config/env.js";
import { createAuthRouter } from "./auth.routes.js";
import { createDocsRouter } from "./docs.routes.js";
import { createResumeRouter } from "./resume.routes.js";

export function createApiRouter() {
  const router = Router();

  router.get("/health", (_req, res) => {
    if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
      throw new AppError(503, "Database is not connected");
    }
    sendSuccess(res, "API is running");
  });

  router.use("/auth", createAuthRouter());
  router.use("/resumes", createResumeRouter());

  if (env.API_DOCS_ENABLED) {
    router.use("/docs", createDocsRouter());
  }

  return router;
}
