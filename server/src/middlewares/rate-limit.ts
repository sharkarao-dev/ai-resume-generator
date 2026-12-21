import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

/** Slows down password guessing. Successful logins do not count towards the limit. */
export function createLoginLimiter() {
  const minutes = env.LOGIN_RATE_LIMIT_WINDOW_MINUTES;
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit: env.LOGIN_RATE_LIMIT_MAX,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: () => {
      throw new AppError(429, `Too many attempts. Please try again in ${minutes} minutes.`);
    },
  });
}
