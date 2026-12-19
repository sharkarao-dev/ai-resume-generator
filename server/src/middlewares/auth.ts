import type { RequestHandler } from "express";
import { UnauthorizedError } from "../utils/errors.js";
import { readToken } from "../utils/token.js";

/** Allows the request only with a valid "Authorization: Bearer <token>" header. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  const userId = scheme?.toLowerCase() === "bearer" && token ? readToken(token) : undefined;
  if (!userId) throw new UnauthorizedError();
  req.userId = userId;
  next();
};
