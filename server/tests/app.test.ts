import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import * as authService from "../src/services/auth.service.js";
import { useTestDatabase } from "./setup-db.js";

describe("API basics", () => {
  useTestDatabase();
  afterEach(() => vi.restoreAllMocks());

  it("reports that it is running", async () => {
    const res = await request(createApp()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: "API is running", data: {} });
  });

  it("tells browsers and proxies not to store API responses", async () => {
    const res = await request(createApp()).get("/api/health");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("returns 404 in the standard error format for an unknown route", async () => {
    const res = await request(createApp()).get("/api/nothing-here");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await request(createApp())
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Request body is not valid JSON");
  });

  it("hides internal details when something unexpected fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(authService, "login").mockRejectedValue(new Error("secret database detail"));
    const res = await request(createApp())
      .post("/api/auth/login")
      .send({ email: "someone@example.com", password: "password123" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("secret database detail");
  });
});
