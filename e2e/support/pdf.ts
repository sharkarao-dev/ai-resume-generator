import { readFile } from "node:fs/promises";
import type { Download } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/** The text of a downloaded PDF, as an applicant tracking system would read it. */
export async function downloadedText(download: Download): Promise<string> {
  const data = new Uint8Array(await readFile(await download.path()));
  const task = getDocument({ data, verbosity: 0 });
  const doc = await task.promise;
  let text = "";
  for (let number = 1; number <= doc.numPages; number++) {
    const content = await (await doc.getPage(number)).getTextContent();
    text += content.items.map((item) => ("str" in item ? item.str : "")).join(" ") + " ";
  }
  await task.destroy();
  return text.replace(/\s+/g, " ");
}
