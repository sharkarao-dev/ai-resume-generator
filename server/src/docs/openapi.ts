import { z } from "zod";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

/**
 * The API's OpenAPI 3.1 description, served by Swagger UI at /api/docs.
 *
 * Request bodies are generated from the same Zod schemas that validate requests, so a change
 * to a validation rule changes the docs too. Rules Zod cannot express as JSON Schema, such as
 * the common-password check, are described in words. tests/api-docs.test.ts fails if a route
 * is added to the app without being documented here, or documented without existing.
 */

// --- Schemas -------------------------------------------------------------------------------

function jsonSchema(schema: z.ZodType) {
  // "input" describes what a client sends, before trimming and lowercasing.
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, { io: "input" });
  return rest;
}

const publicUser = z.object({
  id: z.string().meta({ example: "6765f1c2a1b2c3d4e5f60718" }),
  name: z.string().meta({ example: "Ayesha Khan" }),
  email: z.string().meta({ format: "email", example: "ayesha@example.com" }),
  role: z.enum(["user", "admin"]),
});

const errorResponse = z.object({
  success: z.literal(false),
  message: z.string(),
  errors: z
    .array(z.string())
    .optional()
    .meta({ description: "One message per invalid field. Present on validation errors only." }),
});

/** The success format from SDD section 6.2, wrapping a response's data. */
function successResponse(data: Record<string, unknown>, example: string) {
  return {
    type: "object",
    properties: {
      success: { const: true },
      message: { type: "string", example },
      data,
    },
    required: ["success", "message", "data"],
  };
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const emptyObject = { type: "object", additionalProperties: false };

// --- Responses -----------------------------------------------------------------------------

function ok(description: string, data: Record<string, unknown>, message: string) {
  return {
    description,
    content: { "application/json": { schema: successResponse(data, message) } },
  };
}

function error(description: string, message: string) {
  return {
    description,
    content: {
      "application/json": { schema: ref("ErrorResponse"), example: { success: false, message } },
    },
  };
}

const validationError = {
  description: "Invalid input. `errors` lists every problem.",
  content: {
    "application/json": {
      schema: ref("ErrorResponse"),
      example: {
        success: false,
        message: "Validation failed",
        errors: ["Email is not valid", "Password must be at least 8 characters"],
      },
    },
  },
};

const unauthorized = error(
  "Missing, invalid or expired token, or the account was logged out everywhere or deleted",
  "Please log in to continue",
);
const tooManyAttempts = error(
  "Rate limit reached for this network address",
  "Too many attempts. Please try again in 15 minutes.",
);

const bearer = [{ bearerAuth: [] }];

// --- Document ------------------------------------------------------------------------------

export function buildOpenApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "AI-Powered Resume Builder API",
      version: "0.1.0",
      description:
        "REST API for the AI-Powered Resume Builder & Job Matching System.\n\n" +
        "Every response uses one of two formats: `{ success: true, message, data }` or " +
        "`{ success: false, message, errors? }`.\n\n" +
        "To call a private endpoint here: log in, copy `data.token` from the response, " +
        "press **Authorize** and paste it.",
    },
    servers: [{ url: "/", description: "This server" }],
    tags: [
      { name: "System", description: "Service status" },
      { name: "Auth", description: "Accounts, login and sessions (FR001, FR002, NFR003)" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "The token returned by register or login. Valid for JWT_EXPIRES_IN_HOURS.",
        },
      },
      schemas: {
        RegisterRequest: jsonSchema(registerSchema),
        LoginRequest: jsonSchema(loginSchema),
        PublicUser: jsonSchema(publicUser),
        Session: {
          type: "object",
          properties: {
            user: ref("PublicUser"),
            token: {
              type: "string",
              description: "JWT to send as `Authorization: Bearer <token>`",
            },
          },
          required: ["user", "token"],
        },
        ErrorResponse: jsonSchema(errorResponse),
      },
    },
    paths: {
      "/api/health": {
        get: {
          tags: ["System"],
          summary: "Check that the API and database are running",
          operationId: "getHealth",
          responses: {
            200: ok("The API and its database are available", emptyObject, "API is running"),
            503: error("The database is not connected", "Database is not connected"),
          },
        },
      },
      "/api/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Create an account (FR001)",
          operationId: "register",
          description:
            "Creates an account and logs the user in. The email is trimmed and lowercased. " +
            "The password must also be at most 72 bytes, must not be a common password and " +
            "must not contain the user's name or the start of their email.\n\n" +
            "Limited to REGISTER_RATE_LIMIT_MAX requests per window for each network address.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("RegisterRequest"),
                example: {
                  name: "Ayesha Khan",
                  email: "ayesha@example.com",
                  password: "Blue-Kite-River-42",
                },
              },
            },
          },
          responses: {
            201: ok("Account created", ref("Session"), "Account created"),
            400: validationError,
            409: error(
              "The email is already registered",
              "An account with this email already exists",
            ),
            429: tooManyAttempts,
          },
        },
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Log in (FR002)",
          operationId: "login",
          description:
            "Returns a token for the account. A wrong password and an unknown email give the " +
            "same answer, so the response does not reveal which emails are registered.\n\n" +
            "Only failed attempts count towards LOGIN_RATE_LIMIT_MAX for each network address.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("LoginRequest"),
                example: { email: "ayesha@example.com", password: "Blue-Kite-River-42" },
              },
            },
          },
          responses: {
            200: ok("Logged in", ref("Session"), "Logged in"),
            400: validationError,
            401: error("Wrong email or password", "Incorrect email or password"),
            429: tooManyAttempts,
          },
        },
      },
      "/api/auth/me": {
        get: {
          tags: ["Auth"],
          summary: "Get the logged-in user",
          operationId: "getCurrentUser",
          security: bearer,
          responses: {
            200: ok(
              "The account the token belongs to",
              { type: "object", properties: { user: ref("PublicUser") }, required: ["user"] },
              "Current user",
            ),
            401: unauthorized,
          },
        },
      },
      "/api/auth/logout-all": {
        post: {
          tags: ["Auth"],
          summary: "Log out on all devices",
          operationId: "logoutEverywhere",
          description:
            "Makes every token issued to this account invalid, including the one used for " +
            "this request. Log in again to get a new token.",
          security: bearer,
          responses: {
            200: ok(
              "All of the account's tokens are now invalid",
              emptyObject,
              "Logged out on all devices",
            ),
            401: unauthorized,
          },
        },
      },
    },
  };
}
