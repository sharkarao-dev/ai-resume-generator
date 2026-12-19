import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // The first run downloads a MongoDB binary for the in-memory test database.
    hookTimeout: 120_000,
    env: {
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://unused-in-tests",
      JWT_SECRET: "test-only-secret-that-is-long-enough-to-pass",
    },
  },
});
