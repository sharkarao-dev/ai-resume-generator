import { Router } from "express";
import mongoose from "mongoose";
import { sendSuccess } from "../utils/response.js";
import { AppError } from "../utils/errors.js";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
    throw new AppError(503, "Database is not connected");
  }
  sendSuccess(res, "API is running");
});
