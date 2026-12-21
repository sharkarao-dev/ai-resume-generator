import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { authenticateUser, authorizeAdmin } from "../src/middlewares/auth.js";
import { User } from "../src/models/user.model.js";
import { createToken } from "../src/utils/token.js";
import { useTestDatabase } from "./setup-db.js";

/** A minimal app that uses the middleware the way future routes will. */
function createTestApp() {
  const app = express();
  app.get("/private", authenticateUser, (req, res) => res.json({ user: req.user }));
  app.get("/admin", authenticateUser, authorizeAdmin, (_req, res) => res.json({ ok: true }));
  // A route that wrongly skips authentication must still refuse.
  app.get("/admin-misconfigured", authorizeAdmin, (_req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  return app;
}

async function createUser(role: "user" | "admin" = "user") {
  const user = await User.create({
    name: "Demo Student",
    email: `${role}@example.com`,
    passwordHash: "not-used-in-these-tests",
    role,
  });
  return { user, token: createToken(user.id, user.tokenVersion) };
}

const get = (path: string, token?: string) => {
  const req = request(createTestApp()).get(path);
  return token === undefined ? req : req.set("Authorization", `Bearer ${token}`);
};

describe("authenticateUser", () => {
  useTestDatabase();

  it("loads the current user from the database into req.user", async () => {
    const { user, token } = await createUser();
    await User.updateOne({ _id: user._id }, { name: "Renamed Student" });

    const res = await get("/private", token);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: user.id,
      name: "Renamed Student",
      email: "user@example.com",
      role: "user",
    });
  });

  it("rejects a valid token once the account is deleted", async () => {
    const { user, token } = await createUser();
    await User.deleteOne({ _id: user._id });
    expect((await get("/private", token)).status).toBe(401);
  });

  it("rejects a valid token once the token version is raised", async () => {
    const { user, token } = await createUser();
    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
    expect((await get("/private", token)).status).toBe(401);
  });

  it.each([
    ["Basic scheme", (t: string) => `Basic ${t}`],
    ["no scheme", (t: string) => t],
    ["two tokens", (t: string) => `Bearer ${t} ${t}`],
  ])("rejects a header with %s", async (_label, header) => {
    const { token } = await createUser();
    const res = await request(createTestApp())
      .get("/private")
      .set("Authorization", header(token));
    expect(res.status).toBe(401);
  });

  it("accepts a lowercase scheme and extra spaces", async () => {
    const { token } = await createUser();
    const res = await request(createTestApp())
      .get("/private")
      .set("Authorization", `bearer   ${token}`);
    expect(res.status).toBe(200);
  });
});

describe("authorizeAdmin", () => {
  useTestDatabase();

  it("allows an admin", async () => {
    const { token } = await createUser("admin");
    expect((await get("/admin", token)).status).toBe(200);
  });

  it("refuses a normal user with 403", async () => {
    const { token } = await createUser("user");
    const res = await get("/admin", token);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      message: "You do not have permission to do this",
    });
  });

  it("refuses without a login with 401", async () => {
    expect((await get("/admin")).status).toBe(401);
  });

  it("uses the role in the database, not one from before a demotion", async () => {
    const { user, token } = await createUser("admin");
    await User.updateOne({ _id: user._id }, { role: "user" });
    expect((await get("/admin", token)).status).toBe(403);
  });

  it("refuses even if a route forgets authenticateUser", async () => {
    const { token } = await createUser("admin");
    expect((await get("/admin-misconfigured", token)).status).toBe(401);
  });
});
