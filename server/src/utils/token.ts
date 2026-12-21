import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// Fixed in code: accepting other algorithms would allow forged tokens.
const ALGORITHM = "HS256";

export function createToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: userId,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN_HOURS * 3600,
  });
}

/** Returns the user ID, or undefined if the token is invalid, expired or meant for another app. */
export function readToken(token: string): string | undefined {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [ALGORITHM],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    return typeof payload === "string" ? undefined : payload.sub;
  } catch {
    return undefined;
  }
}
