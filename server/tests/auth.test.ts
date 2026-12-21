import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { User } from "../src/models/user.model.js";
import { useTestDatabase } from "./setup-db.js";

const newUser = { name: "Demo Student", email: "demo@example.com", password: "Kettle-Orbit-73" };

describe("authentication", () => {
  useTestDatabase();

  // A fresh app for each test also resets the rate limiter.
  let app: ReturnType<typeof createApp>;
  let securityLog: MockInstance<Console["warn"]>;
  beforeEach(() => {
    app = createApp();
    securityLog = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  const loggedEvents = () =>
    securityLog.mock.calls.map(([line]) => JSON.parse(String(line)) as Record<string, unknown>);

  const register = (body: object = newUser) => request(app).post("/api/auth/register").send(body);
  const login = (body: object) => request(app).post("/api/auth/login").send(body);
  const me = (token?: string) => {
    const req = request(app).get("/api/auth/me");
    return token === undefined ? req : req.set("Authorization", `Bearer ${token}`);
  };

  describe("FR001 registration", () => {
    it("creates an account and returns a working token", async () => {
      const res = await register();
      expect(res.status).toBe(201);
      expect(res.body.data.user).toEqual({
        id: expect.any(String),
        name: newUser.name,
        email: newUser.email,
        role: "user",
      });
      expect((await me(res.body.data.token)).status).toBe(200);
    });

    it("NFR003: stores a bcrypt hash at the configured cost and never returns it", async () => {
      const res = await register();
      const stored = await User.findOne({ email: newUser.email }).select("+passwordHash");
      expect(stored?.passwordHash).toMatch(new RegExp(`^\\$2[aby]\\$${env.BCRYPT_COST}\\$`));
      expect(JSON.stringify(res.body)).not.toContain(stored!.passwordHash);
      expect(JSON.stringify(res.body)).not.toContain(newUser.password);
    });

    it("rejects an email that is already used, ignoring case and spaces", async () => {
      await register();
      const res = await register({ ...newUser, email: "  DEMO@Example.com " });
      expect(res.status).toBe(409);
      expect(await User.countDocuments()).toBe(1);
    });

    it("creates one account when two identical sign-ups arrive together", async () => {
      const results = await Promise.all([register(), register()]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await User.countDocuments()).toBe(1);
    });

    it("NFR009: lists every invalid field", async () => {
      const res = await register({ name: "A", email: "not-an-email", password: "short" });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        success: false,
        message: "Validation failed",
        errors: [
          "Name must be at least 2 characters",
          "Email is not valid",
          "Password must be at least 8 characters",
        ],
      });
      expect(await User.countDocuments()).toBe(0);
    });

    it("reports missing fields when the body is empty", async () => {
      const res = await register({});
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([
        "Name is required",
        "Email is required",
        "Password is required",
      ]);
    });

    it.each([
      [7, 400],
      [8, 201],
      [72, 201],
      [73, 400],
    ])("handles a %i-character password with status %i", async (length, status) => {
      expect((await register({ ...newUser, password: "x".repeat(length) })).status).toBe(status);
    });

    it("allows 5 sign-ups per hour from one address, counting successful ones", async () => {
      for (let i = 1; i <= 5; i++) {
        expect((await register({ ...newUser, email: `user${i}@example.com` })).status).toBe(201);
      }
      const res = await register({ ...newUser, email: "user6@example.com" });
      expect(res.status).toBe(429);
      expect(res.body.message).toBe("Too many attempts. Please try again in 60 minutes.");
      expect(await User.countDocuments()).toBe(5);
      expect(loggedEvents()).toEqual([
        expect.objectContaining({ event: "auth.rate_limited", path: "/api/auth/register" }),
      ]);
    });

    it.each([
      ["a listed password", "password123", "This password is too common. Choose another."],
      [
        "a listed word plus numbers",
        "Sunshine2026!",
        "This password is too common. Choose another.",
      ],
      ["the email name", "demo-1234-xyz", "Password must not contain your name or email"],
      ["part of the name", "MyStudentCard9", "Password must not contain your name or email"],
    ])("rejects %s", async (_label, password, error) => {
      const res = await register({ ...newUser, password });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([error]);
    });

    it("does not let someone register as an admin", async () => {
      await register({ ...newUser, role: "admin" });
      expect((await User.findOne({ email: newUser.email }))?.role).toBe("user");
    });
  });

  describe("FR002 login", () => {
    beforeEach(async () => {
      await register();
    });

    it("logs in with the correct password", async () => {
      const res = await login({ email: "Demo@Example.com", password: newUser.password });
      expect(res.status).toBe(200);
      expect((await me(res.body.data.token)).body.data.user.email).toBe(newUser.email);
    });

    it("gives the same answer for a wrong password and an unknown email", async () => {
      const wrongPassword = await login({ email: newUser.email, password: "wrong-password" });
      const unknownEmail = await login({ email: "nobody@example.com", password: "wrong-password" });
      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it("logs failed logins with a masked email and never the password", async () => {
      await login({ email: newUser.email, password: "wrong-password" });
      await login({ email: "nobody@example.com", password: "wrong-password" });
      expect(loggedEvents()).toEqual([
        expect.objectContaining({
          event: "auth.login_failed",
          email: "de***@example.com",
          reason: "wrong_password",
          ip: expect.any(String),
        }),
        expect.objectContaining({
          event: "auth.login_failed",
          email: "no***@example.com",
          reason: "unknown_email",
        }),
      ]);
      expect(securityLog.mock.calls.join("")).not.toContain("wrong-password");
    });

    it("does not log successful logins as failures", async () => {
      await login({ email: newUser.email, password: newUser.password });
      expect(securityLog).not.toHaveBeenCalled();
    });

    it("does not accept extra characters after a 72-byte password", async () => {
      const longUser = { ...newUser, email: "long@example.com", password: "Zq7-".repeat(18) };
      expect((await register(longUser)).status).toBe(201);
      const res = await login({ email: longUser.email, password: `${longUser.password}extra` });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(["Password is too long"]);
    });

    it("rejects a database query object in place of a password", async () => {
      const res = await login({ email: newUser.email, password: { $ne: null } });
      expect(res.status).toBe(400);
    });

    it("cannot be bypassed by faking the client address", async () => {
      for (let i = 0; i < 10; i++) {
        await login({ email: newUser.email, password: "wrong" });
      }
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "203.0.113.99")
        .send({ email: newUser.email, password: newUser.password });
      expect(res.status).toBe(429);
    });

    it("blocks further attempts after 10 failures", async () => {
      for (let i = 0; i < 10; i++) {
        expect((await login({ email: newUser.email, password: "wrong" })).status).toBe(401);
      }
      const res = await login({ email: newUser.email, password: newUser.password });
      expect(res.status).toBe(429);
      expect(res.body.success).toBe(false);
      expect(loggedEvents().at(-1)).toMatchObject({
        event: "auth.rate_limited",
        path: "/api/auth/login",
      });
    });
  });

  describe("NFR003 protected routes", () => {
    const missingUserId = "507f1f77bcf86cd799439011";

    // Valid in every way except the options each case overrides.
    const tokenFor = (
      subject: string,
      options: jwt.SignOptions = {},
      secret = env.JWT_SECRET,
      claims: object = { ver: 0 },
    ) =>
      jwt.sign(claims, secret, {
        subject,
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: 60,
        ...options,
      });

    it("accepts a valid token for an existing user", async () => {
      const { body } = await register();
      expect((await me(tokenFor(body.data.user.id))).status).toBe(200);
    });

    // Each bad token, except the missing-user case, names a real account, so only the
    // flaw being tested can cause the rejection.
    it.each([
      ["no token", () => undefined],
      ["a meaningless token", () => "not-a-token"],
      ["an expired token", (id: string) => tokenFor(id, { expiresIn: -1 })],
      ["a token signed with another secret", (id: string) => tokenFor(id, {}, "x".repeat(40))],
      ["a token issued by another app", (id: string) => tokenFor(id, { issuer: "another-app" })],
      [
        "a token meant for another app",
        (id: string) => tokenFor(id, { audience: "another-client" }),
      ],
      ["an unsigned token", (id: string) => tokenFor(id, { algorithm: "none" }, "")],
      ["a token for a user who does not exist", () => tokenFor(missingUserId)],
      ["a token with a malformed user ID", () => tokenFor("not-an-object-id")],
      [
        "a token with an old version",
        (id: string) => tokenFor(id, {}, env.JWT_SECRET, { ver: -1 }),
      ],
      ["a token with no version", (id: string) => tokenFor(id, {}, env.JWT_SECRET, {})],
    ])("rejects %s", async (_label, makeToken: (id: string) => string | undefined) => {
      const { body } = await register();
      const res = await me(makeToken(body.data.user.id));
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ success: false, message: "Please log in to continue" });
    });
  });

  describe("log out everywhere", () => {
    const logoutAll = (token?: string) => {
      const req = request(app).post("/api/auth/logout-all");
      return token === undefined ? req : req.set("Authorization", `Bearer ${token}`);
    };

    it("ends every existing session, while a new login still works", async () => {
      const first = (await register()).body.data.token;
      const second = (await login({ email: newUser.email, password: newUser.password })).body.data
        .token;

      const res = await logoutAll(first);
      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Logged out on all devices");

      expect((await me(first)).status).toBe(401);
      expect((await me(second)).status).toBe(401);

      const fresh = await login({ email: newUser.email, password: newUser.password });
      expect((await me(fresh.body.data.token)).status).toBe(200);
    });

    it("requires a login", async () => {
      expect((await logoutAll()).status).toBe(401);
    });
  });
});
