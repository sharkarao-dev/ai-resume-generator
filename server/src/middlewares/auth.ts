import type { Request, RequestHandler } from "express";
import { User } from "../models/user.model.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";
import { isObjectId } from "../utils/object-id.js";
import { readToken } from "../utils/token.js";

const BEARER_HEADER = /^Bearer\s+(\S+)$/i;

/**
 * Allows the request only if it carries a valid token for an account that still exists and
 * has not been logged out everywhere since the token was issued. Sets req.user.
 */
export const authenticateUser: RequestHandler = async (req, _res, next) => {
  const token = BEARER_HEADER.exec(req.headers.authorization ?? "")?.[1];
  const claims = token ? readToken(token) : undefined;
  // Checked before querying, so a malformed ID gets 401 rather than a database error.
  if (!claims || !isObjectId(claims.userId)) throw new UnauthorizedError();

  const user = await User.findById(claims.userId).select("name email role tokenVersion").lean();
  // Fails for a deleted account too, because user is then null.
  if (user?.tokenVersion !== claims.tokenVersion) throw new UnauthorizedError();

  req.user = { id: String(user._id), name: user.name, email: user.email, role: user.role };
  next();
};

/** Allows only admins. Must run after authenticateUser. */
export const authorizeAdmin: RequestHandler = (req, _res, next) => {
  if (getAuthUser(req).role !== "admin") {
    throw new ForbiddenError("You do not have permission to do this");
  }
  next();
};

/** The logged-in user. Throws if authenticateUser did not run, so a route cannot skip it. */
export function getAuthUser(req: Request) {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}
