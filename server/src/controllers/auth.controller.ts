import type { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import { sendSuccess } from "../utils/response.js";

export async function register(req: Request, res: Response) {
  const result = await authService.register(req.body);
  sendSuccess(res, "Account created", result, 201);
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.body, { ip: req.ip });
  sendSuccess(res, "Logged in", result);
}

export async function getCurrentUser(req: Request, res: Response) {
  const user = await authService.getCurrentUser(req.userId!);
  sendSuccess(res, "Current user", { user });
}
