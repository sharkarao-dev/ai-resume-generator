import type { Response } from "express";

/** Sends the success format defined in SDD section 6.2. */
export function sendSuccess(res: Response, message: string, data: unknown = {}, status = 200) {
  res.status(status).json({ success: true, message, data });
}
