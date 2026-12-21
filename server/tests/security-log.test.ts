import { describe, expect, it, vi } from "vitest";
import { logSecurityEvent, maskEmail } from "../src/utils/security-log.js";

describe("security log", () => {
  it.each([
    ["demo@example.com", "de***@example.com"],
    ["a@example.com", "a***@example.com"],
    ["not-an-email", "***"],
  ])("masks %s as %s", (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });

  it("writes one line even when input contains line breaks", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    logSecurityEvent("auth.login_failed", { email: "x\n{\"event\":\"forged\"}" });
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).not.toContain("\n");
    expect(JSON.parse(line).event).toBe("auth.login_failed");
    warn.mockRestore();
  });
});
