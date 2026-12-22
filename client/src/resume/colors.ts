import type { CSSProperties } from "react";
import type { ResumeColor } from "../api/types";

// The same colours as the PDF's (PALETTES in server/src/services/resume-pdf.layout.ts).
const PALETTES: Record<ResumeColor, { accent: string; tint: string }> = {
  charcoal: { accent: "#2f343b", tint: "#eceef0" },
  green: { accent: "#1d4d36", tint: "#e4efe8" },
  navy: { accent: "#1f3b73", tint: "#e6ebf5" },
  burgundy: { accent: "#7a1f3d", tint: "#f6e8ed" },
  purple: { accent: "#4b2e83", tint: "#ede8f6" },
  teal: { accent: "#0f5c66", tint: "#e2f0f1" },
};

/** Sets `--accent` and `--tint` for everything inside the element. */
export function colorVariables(color: ResumeColor) {
  const { accent, tint } = PALETTES[color];
  return { "--accent": accent, "--tint": tint } as CSSProperties;
}
