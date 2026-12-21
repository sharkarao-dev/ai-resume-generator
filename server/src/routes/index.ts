import { Router } from "express";
import mongoose from "mongoose";
import { AppError } from "../utils/errors.js";
import { sendSuccess } from "../utils/response.js";
import { createAuthRouter } from "./auth.routes.js";

export function createApiRouter() {
  const router = Router();

  router.get("/health", (_req, res) => {
    if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
      throw new AppError(503, "Database is not connected");
    }
    sendSuccess(res, "API is running");
  });

  router.use("/auth", createAuthRouter());

  return router;
}
