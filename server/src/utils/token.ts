import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const ALGORITHM = "HS256";

export function createToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn: Math.round(env.JWT_EXPIRES_IN_HOURS * 3600),
  });
}

/** Returns the user ID, or undefined if the token is invalid or expired. */
export function readToken(token: string): string | undefined {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
    return typeof payload === "string" ? undefined : payload.sub;
  } catch {
    return undefined;
  }
}
