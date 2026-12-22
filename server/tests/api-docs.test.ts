import SwaggerParser from "@apidevtools/swagger-parser";
import type { Router } from "express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { buildOpenApiDocument } from "../src/docs/openapi.js";
import { useTestDatabase } from "./setup-db.js";

type Layer = Router["stack"][number] & { rawPath?: string };
interface Schema {
  $ref?: string;
  type?: string | string[];
  items?: Schema;
  const?: boolean | string | number;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
}

/**
 * Lists every route the app serves as "METHOD /path". Reads Express 5's router internals,
 * which is acceptable in a test: if they change, this test fails loudly rather than passing.
 */
/** Express writes "/resumes/:id/" where OpenAPI writes "/resumes/{id}". */
function toOpenApiPath(path: string) {
  return path.replace(/:(\w+)/g, "{$1}").replace(/(.)\/$/, "$1");
}

function listRoutes(stack: Layer[], prefix = ""): string[] {
  return stack.flatMap((layer) => {
    if (layer.route) {
      return Object.keys((layer.route as unknown as { methods: object }).methods).map(
        (method) => `${method.toUpperCase()} ${toOpenApiPath(prefix + String(layer.route?.path))}`,
      );
    }
    const inner = (layer.handle as { stack?: Layer[] }).stack;
    return inner ? listRoutes(inner, prefix + (layer.rawPath ?? "")) : [];
  });
}

function listDocumentedRoutes() {
  return Object.entries(buildOpenApiDocument().paths).flatMap(([path, operations]) =>
    Object.keys(operations)
      // "parameters" holds parameters shared by a path's operations, not an operation.
      .filter((key) => key !== "parameters")
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
}

/** Checks a real response against a documented schema: required fields present, none extra. */
function problemsWith(value: unknown, schema: Schema, at = "body"): string[] {
  if (schema.$ref) {
    const name = schema.$ref.split("/").pop() ?? "";
    const schemas = buildOpenApiDocument().components.schemas as Record<string, Schema>;
    return problemsWith(value, schemas[name] ?? {}, at);
  }
  if (Array.isArray(schema.type)) {
    // A list of types, such as ["string", "null"], allows null alongside the other type.
    if (value === null && schema.type.includes("null")) return [];
    const type = schema.type.find((t) => t !== "null");
    return problemsWith(value, { ...schema, ...(type ? { type } : {}) }, at);
  }
  if (schema.type === "array") {
    if (!Array.isArray(value)) return [`${at} is not a list`];
    const items = schema.items;
    return items
      ? value.flatMap((item, i) => problemsWith(item, items, `${at}[${String(i)}]`))
      : [];
  }
  if (schema.const !== undefined)
    return value === schema.const ? [] : [`${at} is not ${String(schema.const)}`];
  if (schema.type === "string") return typeof value === "string" ? [] : [`${at} is not a string`];
  if (schema.type !== "object") return [];
  if (typeof value !== "object" || value === null) return [`${at} is not an object`];

  const record = value as Record<string, unknown>;
  const properties = schema.properties ?? {};
  const missing = (schema.required ?? [])
    .filter((key) => !(key in record))
    .map((key) => `${at}.${key} is missing`);
  const extra = Object.keys(record)
    .filter((key) => !(key in properties))
    .map((key) => `${at}.${key} is not documented`);
  const nested = Object.entries(properties).flatMap(([key, child]) =>
    key in record ? problemsWith(record[key], child, `${at}.${key}`) : [],
  );
  return [...missing, ...extra, ...nested];
}

function documentedSchema(path: string, method: string, status: number): Schema {
  const paths = buildOpenApiDocument().paths as unknown as Record<
    string,
    Record<string, { responses: Record<number, { content: Record<string, { schema: Schema }> }> }>
  >;
  const schema = paths[path]?.[method]?.responses[status]?.content["application/json"]?.schema;
  if (!schema) throw new Error(`No documented ${String(status)} response for ${method} ${path}`);
  return schema;
}

describe("API documentation", () => {
  useTestDatabase();
  afterEach(() => {
    env.API_DOCS_ENABLED = true;
  });

  it("is a valid OpenAPI 3.1 document", async () => {
    await expect(SwaggerParser.validate(buildOpenApiDocument() as never)).resolves.toBeDefined();
  });

  it("documents every route the API serves, and no route it does not", () => {
    const served = listRoutes(createApp().router.stack as Layer[]).filter(
      (route) => !route.includes("/api/docs"),
    );
    expect(served.length).toBeGreaterThan(0);
    expect(listDocumentedRoutes().sort()).toEqual(served.sort());
  });

  it("serves the document as JSON", async () => {
    const res = await request(createApp()).get("/api/docs/openapi.json");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(JSON.parse(JSON.stringify(buildOpenApiDocument())));
  });

  it("serves the Swagger UI page using only files from this server", async () => {
    const res = await request(createApp()).get("/api/docs/");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.text).toContain("swagger-ui");
    expect(res.text).not.toMatch(/(src|href)="https?:\/\//);
  });

  it("is not served when API_DOCS_ENABLED is false", async () => {
    env.API_DOCS_ENABLED = false;
    const app = createApp();
    expect((await request(app).get("/api/docs/")).status).toBe(404);
    expect((await request(app).get("/api/docs/openapi.json")).status).toBe(404);
  });

  describe("matches the real responses", () => {
    const user = { name: "Docs Check", email: "docs@example.com", password: "Lantern-Pike-58" };

    it("for health, register, login, me and logout-all", async () => {
      const app = createApp();
      const check = (res: request.Response, path: string, method: string) => {
        expect(problemsWith(res.body, documentedSchema(path, method, res.status))).toEqual([]);
      };

      check(await request(app).get("/api/health"), "/api/health", "get");

      const registered = await request(app).post("/api/auth/register").send(user);
      expect(registered.status).toBe(201);
      check(registered, "/api/auth/register", "post");

      const loggedIn = await request(app).post("/api/auth/login").send(user);
      expect(loggedIn.status).toBe(200);
      check(loggedIn, "/api/auth/login", "post");
      const token = String(loggedIn.body.data.token);

      const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
      expect(me.status).toBe(200);
      check(me, "/api/auth/me", "get");

      const out = await request(app)
        .post("/api/auth/logout-all")
        .set("Authorization", `Bearer ${token}`);
      expect(out.status).toBe(200);
      check(out, "/api/auth/logout-all", "post");
    });

    it("for every resume endpoint", async () => {
      const app = createApp();
      const signedUp = await request(app)
        .post("/api/auth/register")
        .send({ ...user, email: "resumes@example.com" });
      const auth = { Authorization: `Bearer ${String(signedUp.body.data.token)}` };
      const check = (res: request.Response, path: string, method: string) => {
        expect(problemsWith(res.body, documentedSchema(path, method, res.status))).toEqual([]);
      };

      const created = await request(app)
        .post("/api/resumes")
        .set(auth)
        .send({
          title: "CV",
          personalInfo: {
            fullName: "Docs Check",
            email: "docs@example.com",
            phone: "+92 300 1234567",
            links: [{ label: "Site", url: "https://example.com" }],
          },
          education: [{ institution: "IUB", degree: "BSIT", startDate: "2022-09" }],
          experience: [{ jobTitle: "Intern", company: "A", current: true }],
          projects: [{ name: "App", technologies: ["React"] }],
          skills: ["React"],
          certifications: [{ name: "Cert" }],
          languages: [{ name: "Urdu", proficiency: "native" }],
        });
      expect(created.status).toBe(201);
      check(created, "/api/resumes", "post");
      const id = String(created.body.data.resume.id);

      const generated = await request(app)
        .post("/api/ai/generate-resume")
        .set(auth)
        .send({ resumeId: id, targetRole: "Frontend Developer" });
      expect(generated.status).toBe(200);
      check(generated, "/api/ai/generate-resume", "post");

      const saved = await request(app)
        .put(`/api/resumes/${id}/ai-content`)
        .set(auth)
        .send({
          summary: "Summary.",
          skills: ["React"],
          experience: [{ index: 0, bullets: ["Did it."] }],
        });
      expect(saved.status).toBe(200);
      check(saved, "/api/resumes/{id}/ai-content", "put");

      check(
        await request(app)
          .put(`/api/resumes/${id}/template`)
          .set(auth)
          .send({ template: "modern", color: "navy" }),
        "/api/resumes/{id}/template",
        "put",
      );

      const incomplete = await request(app).post("/api/resumes").set(auth).send({ title: "Draft" });
      const refused = await request(app)
        .post("/api/ai/generate-resume")
        .set(auth)
        .send({ resumeId: String(incomplete.body.data.resume.id) });
      expect(refused.status).toBe(422);
      check(refused, "/api/ai/generate-resume", "post");

      const analyzed = await request(app)
        .post("/api/jobs/analyze")
        .set(auth)
        .send({
          jobDescription:
            "Junior Frontend Developer\n\nResponsibilities:\n- Build web applications using React " +
            "and TypeScript\n- Write unit tests with Jest\n\nRequirements:\n- Bachelor's degree " +
            "in Computer Science\n- Good communication skills",
        });
      expect(analyzed.status).toBe(201);
      check(analyzed, "/api/jobs/analyze", "post");
      const analysisId = String(analyzed.body.data.analysis.id);

      const notMatched = await request(app).post("/api/jobs/tailor").set(auth).send({ analysisId });
      expect(notMatched.status).toBe(422);
      check(notMatched, "/api/jobs/tailor", "post");

      const matched = await request(app)
        .post("/api/jobs/match")
        .set(auth)
        .send({ analysisId, resumeId: id });
      expect(matched.status).toBe(200);
      check(matched, "/api/jobs/match", "post");

      const tailored = await request(app).post("/api/jobs/tailor").set(auth).send({ analysisId });
      expect(tailored.status).toBe(200);
      check(tailored, "/api/jobs/tailor", "post");

      const copied = await request(app)
        .post("/api/jobs/tailored-resume")
        .set(auth)
        .send({ analysisId, resumeId: id, title: "CV for a job", content: { summary: "Mine." } });
      expect(copied.status).toBe(201);
      check(copied, "/api/jobs/tailored-resume", "post");

      check(await request(app).get("/api/jobs").set(auth), "/api/jobs", "get");
      const fetched = await request(app).get(`/api/jobs/${analysisId}`).set(auth);
      expect(fetched.body.data.analysis.tailoredContent).not.toBeNull();
      check(fetched, "/api/jobs/{id}", "get");
      check(
        await request(app).delete(`/api/jobs/${analysisId}`).set(auth),
        "/api/jobs/{id}",
        "delete",
      );

      check(await request(app).get("/api/resumes").set(auth), "/api/resumes", "get");
      check(await request(app).get(`/api/resumes/${id}`).set(auth), "/api/resumes/{id}", "get");
      check(
        await request(app).put(`/api/resumes/${id}`).set(auth).send({ title: "CV 2" }),
        "/api/resumes/{id}",
        "put",
      );
      check(
        await request(app).delete(`/api/resumes/${id}`).set(auth),
        "/api/resumes/{id}",
        "delete",
      );

      const malformed = await request(app).get("/api/resumes/not-an-id").set(auth);
      expect(malformed.status).toBe(400);
      check(malformed, "/api/resumes/{id}", "get");

      const missing = await request(app).get(`/api/resumes/${id}`).set(auth);
      expect(missing.status).toBe(404);
      check(missing, "/api/resumes/{id}", "get");
    });

    it("for errors, including validation errors", async () => {
      const app = createApp();
      const invalid = await request(app).post("/api/auth/register").send({});
      expect(invalid.status).toBe(400);
      expect(
        problemsWith(invalid.body, documentedSchema("/api/auth/register", "post", 400)),
      ).toEqual([]);

      const noToken = await request(app).get("/api/auth/me");
      expect(noToken.status).toBe(401);
      expect(problemsWith(noToken.body, documentedSchema("/api/auth/me", "get", 401))).toEqual([]);
    });

    it("for PDF export", async () => {
      const app = createApp();
      const signedUp = await request(app)
        .post("/api/auth/register")
        .send({ ...user, email: "pdf-docs@example.com" });
      const auth = { Authorization: `Bearer ${String(signedUp.body.data.token)}` };
      const path = "/api/pdf/resume/{id}";
      const documented = (
        buildOpenApiDocument().paths[path] as {
          get: { responses: Record<number, { content: Record<string, unknown> }> };
        }
      ).get.responses;

      const draft = await request(app)
        .post("/api/resumes")
        .set(auth)
        .send({ title: "Draft", personalInfo: { fullName: "Docs Check" } });
      const draftId = String(draft.body.data.resume.id);
      const incomplete = await request(app).get(`/api/pdf/resume/${draftId}`).set(auth);
      expect(incomplete.status).toBe(422);
      expect(problemsWith(incomplete.body, documentedSchema(path, "get", 422))).toEqual([]);

      const invalid = await request(app).get(`/api/pdf/resume/${draftId}?content=x`).set(auth);
      expect(invalid.status).toBe(400);
      expect(problemsWith(invalid.body, documentedSchema(path, "get", 400))).toEqual([]);

      const completed = await request(app)
        .put(`/api/resumes/${draftId}`)
        .set(auth)
        .send({
          title: "Draft",
          personalInfo: { fullName: "Docs Check", email: "pdf-docs@example.com" },
          education: [{ institution: "IUB", degree: "BS IT" }],
          skills: ["Git"],
        });
      expect(completed.body).toMatchObject({ success: true });
      const file = await request(app).get(`/api/pdf/resume/${draftId}`).set(auth);
      expect(file.status).toBe(200);
      expect(Object.keys(documented[200]?.content ?? {})).toEqual([file.headers["content-type"]]);
    });
  });
});
