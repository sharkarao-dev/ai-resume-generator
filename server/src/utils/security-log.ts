export type SecurityEvent =
  "auth.login_failed" | "auth.rate_limited" | "ai.rate_limited" | "pdf.rate_limited";

/**
 * Writes one JSON line per security event, so attacks leave a record that log tools can search.
 * JSON encoding also stops user input from forging extra log lines.
 */
export function logSecurityEvent(event: SecurityEvent, details: Record<string, unknown>): void {
  console.warn(JSON.stringify({ time: new Date().toISOString(), event, ...details }));
}

/** Keeps enough of an email to spot a pattern without storing the full address in logs. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email.slice(0, Math.min(2, at))}***${email.slice(at)}`;
}
