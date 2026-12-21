import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { authenticateUser } from "../middlewares/auth.js";
import { createLoginLimiter, createRegisterLimiter } from "../middlewares/rate-limit.js";
import { validateBody } from "../middlewares/validate.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

export function createAuthRouter() {
  const router = Router();

  router.post(
    "/register",
    createRegisterLimiter(),
    validateBody(registerSchema),
    authController.register,
  );
  router.post("/login", createLoginLimiter(), validateBody(loginSchema), authController.login);
  router.get("/me", authenticateUser, authController.getCurrentUser);
  router.post("/logout-all", authenticateUser, authController.logoutEverywhere);

  return router;
}
