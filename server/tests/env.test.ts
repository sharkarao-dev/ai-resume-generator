import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env.js";

describe("environment configuration", () => {
  const valid = { ...process.env };

  it("accepts the complete test configuration", () => {
    expect(parseEnv(valid).CLIENT_ORIGIN).toBe("http://localhost:5173");
  });

  it("has no fallback for a missing setting", () => {
    const { CLIENT_ORIGIN: _removed, ...rest } = valid;
    expect(() => parseEnv(rest)).toThrow("CLIENT_ORIGIN: missing");
  });

  it("lists every invalid setting at once", () => {
    const run = () =>
      parseEnv({ ...valid, PORT: "abc", JWT_SECRET: "short", CLIENT_ORIGIN: "not a url" });
    expect(run).toThrow(/PORT[\s\S]*CLIENT_ORIGIN[\s\S]*JWT_SECRET/);
  });

  it("refuses a bcrypt cost too low to be safe", () => {
    expect(() => parseEnv({ ...valid, BCRYPT_COST: "4" })).toThrow(
      "BCRYPT_COST must be at least 10",
    );
  });
});
