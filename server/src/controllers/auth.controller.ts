import type { Request, Response } from "express";
import { getAuthUser } from "../middlewares/auth.js";
import type { ValidatedRequest } from "../middlewares/validate.js";
import * as authService from "../services/auth.service.js";
import { sendSuccess } from "../utils/response.js";
import type { LoginInput, RegisterInput } from "../validators/auth.validator.js";

export async function register(req: ValidatedRequest<RegisterInput>, res: Response) {
  const result = await authService.register(req.body);
  sendSuccess(res, "Account created", result, 201);
}

export async function login(req: ValidatedRequest<LoginInput>, res: Response) {
  const result = await authService.login(req.body, { ip: req.ip });
  sendSuccess(res, "Logged in", result);
}

export function getCurrentUser(req: Request, res: Response) {
  sendSuccess(res, "Current user", { user: getAuthUser(req) });
}

export async function logoutEverywhere(req: Request, res: Response) {
  await authService.logoutEverywhere(getAuthUser(req).id);
  sendSuccess(res, "Logged out on all devices");
}
