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
 * Checks the route parameters, such as :id. The parameters are left as they are, because
 * Express sets them again for each route; the check only rejects invalid ones.
 */
export function validateParams(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      throw new ValidationError(result.error.issues.map((issue) => issue.message));
    }
    next();
  };
}

/**
 * Checks the query string, such as ?content=profile. Express 5 does not let the query be
 * replaced, so handlers read it again; the check guarantees it is valid.
 */
export function validateQuery(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      throw new ValidationError(result.error.issues.map((issue) => issue.message));
    }
    next();
  };
}

/**
 * A request whose body has passed validateBody. Use it only on routes that run
 * validateBody with the matching schema, which is what makes the type true.
 */
export type ValidatedRequest<Body> = Request<Record<string, string>, unknown, Body>;
