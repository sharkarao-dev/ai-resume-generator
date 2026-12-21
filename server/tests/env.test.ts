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

  it("reads API_DOCS_ENABLED as a strict true or false", () => {
    expect(parseEnv({ ...valid, API_DOCS_ENABLED: "false" }).API_DOCS_ENABLED).toBe(false);
    expect(parseEnv({ ...valid, API_DOCS_ENABLED: "true" }).API_DOCS_ENABLED).toBe(true);
    expect(() => parseEnv({ ...valid, API_DOCS_ENABLED: "yes" })).toThrow(
      "API_DOCS_ENABLED must be true or false",
    );
  });

  it("needs a Gemini key and model only when the provider is gemini", () => {
    expect(parseEnv({ ...valid, AI_PROVIDER: "demo", GEMINI_API_KEY: "" }).AI_PROVIDER).toBe(
      "demo",
    );
    expect(() =>
      parseEnv({ ...valid, AI_PROVIDER: "gemini", GEMINI_API_KEY: "", GEMINI_MODEL: "" }),
    ).toThrow(
      /GEMINI_API_KEY is required when AI_PROVIDER is gemini[\s\S]*GEMINI_MODEL is required/,
    );
    expect(
      parseEnv({ ...valid, AI_PROVIDER: "gemini", GEMINI_API_KEY: "test-key" }).AI_PROVIDER,
    ).toBe("gemini");
  });

  it("never prints a setting's value in its error", () => {
    expect(() => parseEnv({ ...valid, AI_PROVIDER: "openai", JWT_SECRET: "s3cret" })).toThrow(
      /^(?![\s\S]*s3cret)/,
    );
  });

  it("refuses a bcrypt cost too low to be safe", () => {
    expect(() => parseEnv({ ...valid, BCRYPT_COST: "4" })).toThrow(
      "BCRYPT_COST must be at least 10",
    );
  });
});
