import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError, NotFoundError } from "../utils/errors.js";

export const notFoundHandler: RequestHandler = (req) => {
  throw new NotFoundError(`No route for ${req.method} ${req.path}`);
};

/** Turns body-parser failures, which are the client's fault, into expected errors. */
function toAppError(err: unknown): AppError | undefined {
  if (err instanceof AppError) return err;
  const type = (err as { type?: string } | null)?.type;
  if (type === "entity.parse.failed") return new AppError(400, "Request body is not valid JSON");
  if (type === "entity.too.large") return new AppError(413, "Request body is too large");
  return undefined;
}

// Express recognises an error handler by its four parameters.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const known = toAppError(err);
  if (!known) {
    console.error(`Unexpected error on ${req.method} ${req.path}:`, err);
  }
  res.status(known?.status ?? 500).json({
    success: false,
    message: known?.message ?? "Something went wrong. Please try again.",
    ...(known?.errors && { errors: known.errors }),
  });
};
