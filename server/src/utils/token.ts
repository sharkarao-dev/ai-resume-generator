import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// Fixed in code: accepting other algorithms would allow forged tokens.
const ALGORITHM = "HS256";

export interface TokenClaims {
  userId: string;
  tokenVersion: number;
}

export function createToken(userId: string, tokenVersion: number): string {
  return jwt.sign({ ver: tokenVersion }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: userId,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN_HOURS * 3600,
  });
}

/**
 * Returns the token's claims, or undefined if it is invalid, expired or meant for another app.
 * The caller must still check that the user exists and the version is current.
 */
export function readToken(token: string): TokenClaims | undefined {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [ALGORITHM],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (typeof payload === "string" || !payload.sub || !Number.isInteger(payload.ver)) {
      return undefined;
    }
    return { userId: payload.sub, tokenVersion: payload.ver as number };
  } catch {
    return undefined;
  }
}
