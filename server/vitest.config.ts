import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // The first run downloads a MongoDB binary for the in-memory test database.
    hookTimeout: 120_000,
    // Test settings. MONGODB_URI is replaced by a temporary in-memory database.
    env: {
      NODE_ENV: "test",
      PORT: "4000",
      TRUST_PROXY: "0",
      CLIENT_ORIGIN: "http://localhost:5173",
      JSON_BODY_LIMIT: "200kb",
      API_DOCS_ENABLED: "true",
      MONGODB_URI: "mongodb://unused-in-tests",
      DB_CONNECT_TIMEOUT_MS: "5000",
      JWT_SECRET: "test-only-secret-that-is-long-enough-to-pass",
      JWT_ISSUER: "ai-resume-builder-api",
      JWT_AUDIENCE: "ai-resume-builder-client",
      JWT_EXPIRES_IN_HOURS: "8",
      // The lowest allowed cost keeps the tests fast.
      BCRYPT_COST: "10",
      LOGIN_RATE_LIMIT_MAX: "10",
      LOGIN_RATE_LIMIT_WINDOW_MINUTES: "15",
      REGISTER_RATE_LIMIT_MAX: "5",
      REGISTER_RATE_LIMIT_WINDOW_MINUTES: "60",
      // Low, so the limit test needs only a few requests.
      RESUMES_PER_USER_MAX: "3",
      JOB_ANALYSES_PER_USER_MAX: "3",
      PDF_RATE_LIMIT_MAX: "5",
      PDF_RATE_LIMIT_WINDOW_MINUTES: "10",
      // Tests never call the real AI service.
      AI_PROVIDER: "demo",
      GEMINI_API_KEY: "",
      GEMINI_MODEL: "gemini-3.5-flash-lite",
      AI_TIMEOUT_MS: "1000",
      AI_RETRY_DELAY_MS: "0",
      AI_RATE_LIMIT_MAX: "5",
      AI_RATE_LIMIT_WINDOW_MINUTES: "60",
    },
  },
});
