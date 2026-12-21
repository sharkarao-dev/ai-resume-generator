import type { Request, Response } from "express";
import { getAuthUser } from "../middlewares/auth.js";
import * as pdfService from "../services/pdf.service.js";
import { pdfQuerySchema } from "../validators/pdf.validator.js";

export async function exportResume(req: Request<{ id: string }>, res: Response) {
  // Checked by validateQuery; parsed again because Express 5 keeps the raw query.
  const { content } = pdfQuerySchema.parse(req.query);
  const { buffer, fileName } = await pdfService.exportResumePdf(
    getAuthUser(req).id,
    req.params.id,
    content,
  );
  res.attachment(fileName);
  res.type("application/pdf");
  res.send(buffer);
}
