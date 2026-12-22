import { expect, test } from "@playwright/test";
import { startDatabase } from "../support/database";
import { startServer, testSettings } from "../support/stack";

// The compiled server as a separate process: what the server's own tests, which run its source
// inside the test process, cannot check.
test.describe("compiled server", () => {
  const PORT = 4181;

  test("starts, answers, protects private routes and stops cleanly", async () => {
    const mongo = await startDatabase();
    const server = startServer(
      testSettings({
        NODE_ENV: "production",
        API_DOCS_ENABLED: "false",
        PORT: String(PORT),
        MONGODB_URI: mongo.getUri("smoke"),
      }),
    );
    try {
      const url = await server.ready(PORT);
      const health = await fetch(`${url}/api/health`);
      expect(health.headers.get("x-content-type-options")).toBe("nosniff");
      expect(health.headers.get("x-powered-by")).toBeNull();

      for (const route of ["resumes", "jobs", "auth/me", "pdf/resume/0123456789abcdef01234567"]) {
        expect((await fetch(`${url}/api/${route}`)).status, route).toBe(401);
      }
      expect((await fetch(`${url}/api/nothing-here`)).status).toBe(404);
      expect((await fetch(`${url}/api/docs`)).status).toBe(404);
    } finally {
      expect(await server.stop()).toBe(0);
      await mongo.stop();
    }
  });

  test("refuses to start without a setting, and names it", async () => {
    const { JWT_SECRET: secret, ...settings } = testSettings({ PORT: "4182" });
    const server = startServer(settings);
    expect(await server.exited).toBe(1);
    expect(server.output()).toContain("JWT_SECRET: missing");
    expect(server.output()).not.toContain(secret);
  });

  test("stops with a message when the database cannot be reached", async () => {
    const server = startServer(
      testSettings({
        PORT: "4183",
        MONGODB_URI: "mongodb://127.0.0.1:1/none",
        DB_CONNECT_TIMEOUT_MS: "1000",
      }),
    );
    expect(await server.exited).toBe(1);
    expect(server.output()).toContain("Could not start the server");
  });
});
