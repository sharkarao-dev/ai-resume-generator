import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { logSecurityEvent } from "../utils/security-log.js";

function createLimiter(options: { max: number; minutes: number; countSuccesses: boolean }) {
  return rateLimit({
    windowMs: options.minutes * 60 * 1000,
    limit: options.max,
    skipSuccessfulRequests: !options.countSuccesses,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req) => {
      logSecurityEvent("auth.rate_limited", { path: req.originalUrl, ip: req.ip });
      throw new AppError(429, `Too many attempts. Please try again in ${options.minutes} minutes.`);
    },
  });
}

/** Slows down password guessing. Successful logins do not count towards the limit. */
export function createLoginLimiter() {
  return createLimiter({
    max: env.LOGIN_RATE_LIMIT_MAX,
    minutes: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES,
    countSuccesses: false,
  });
}

/**
 * Stops mass account creation. Every sign-up counts, because each one stores an account
 * and costs a bcrypt hash.
 */
export function createRegisterLimiter() {
  return createLimiter({
    max: env.REGISTER_RATE_LIMIT_MAX,
    minutes: env.REGISTER_RATE_LIMIT_WINDOW_MINUTES,
    countSuccesses: true,
  });
}
