import type { RequestHandler } from "express";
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
