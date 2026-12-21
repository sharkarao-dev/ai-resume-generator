import type { Request, RequestHandler } from "express";
import type { ZodType } from "zod";
import { ValidationError } from "../utils/errors.js";

/** Checks the request body and replaces it with the cleaned result. Unknown fields are dropped. */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      throw new ValidationError(result.error.issues.map((issue) => issue.message));
    }
    req.body = result.data;
    next();
  };
}

/**
 * A request whose body has passed validateBody. Use it only on routes that run
 * validateBody with the matching schema, which is what makes the type true.
 */
export type ValidatedRequest<Body> = Request<Record<string, string>, unknown, Body>;
