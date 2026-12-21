import { z } from "zod";
import { objectId } from "./common.validator.js";

/** /api/pdf/resume/:id */
export const pdfResumeParams = z.object({ id: objectId("Resume ID") });

/**
 * ?content=ai (default) uses the AI content the user saved, where there is some, and the
 * profile for the rest. ?content=profile uses the profile only.
 */
export const pdfQuerySchema = z.object({
  content: z.enum(["ai", "profile"], { error: "Content can only be ai or profile" }).default("ai"),
});

export type PdfContent = z.infer<typeof pdfQuerySchema>["content"];
