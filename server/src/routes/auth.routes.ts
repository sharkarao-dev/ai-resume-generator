import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { createAuthLimiter } from "../middlewares/rate-limit.js";
import { validateBody } from "../middlewares/validate.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

export function createAuthRouter() {
  const router = Router();

  router.post("/register", createAuthLimiter(), validateBody(registerSchema), authController.register);
  router.post("/login", createAuthLimiter(), validateBody(loginSchema), authController.login);
  router.get("/me", requireAuth, authController.getCurrentUser);

  return router;
}
