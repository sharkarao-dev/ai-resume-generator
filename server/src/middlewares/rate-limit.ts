import { rateLimit } from "express-rate-limit";
import { AppError } from "../utils/errors.js";

/** Slows down password guessing. Successful requests do not count towards the limit. */
export function createAuthLimiter(limit = 10) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: () => {
      throw new AppError(429, "Too many attempts. Please try again in 15 minutes.");
    },
  });
}
