import { z } from "zod";

const integer = (name: string, min: number, max: number) =>
  z.coerce
    .number({ error: `${name} must be a number` })
    .int(`${name} must be a whole number`)
    .min(min, `${name} must be at least ${min}`)
    .max(max, `${name} must be at most ${max}`);

/** Every setting must come from the environment: the code holds no fallback values. */
const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]),
    PORT: integer("PORT", 1, 65535),
    TRUST_PROXY: integer("TRUST_PROXY", 0, 10),
    CLIENT_ORIGIN: z.url("CLIENT_ORIGIN must be a URL such as http://localhost:5173"),
    JSON_BODY_LIMIT: z.string().regex(/^\d+(b|kb|mb)$/, "JSON_BODY_LIMIT must look like 200kb"),
    API_DOCS_ENABLED: z
      .enum(["true", "false"], { error: "API_DOCS_ENABLED must be true or false" })
      .transform((value) => value === "true"),

    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
    DB_CONNECT_TIMEOUT_MS: integer("DB_CONNECT_TIMEOUT_MS", 1000, 60000),

    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_ISSUER: z.string().min(1, "JWT_ISSUER is required"),
    JWT_AUDIENCE: z.string().min(1, "JWT_AUDIENCE is required"),
    JWT_EXPIRES_IN_HOURS: integer("JWT_EXPIRES_IN_HOURS", 1, 168),
    BCRYPT_COST: integer("BCRYPT_COST", 10, 15),

    LOGIN_RATE_LIMIT_MAX: integer("LOGIN_RATE_LIMIT_MAX", 1, 1000),
    LOGIN_RATE_LIMIT_WINDOW_MINUTES: integer("LOGIN_RATE_LIMIT_WINDOW_MINUTES", 1, 1440),
    REGISTER_RATE_LIMIT_MAX: integer("REGISTER_RATE_LIMIT_MAX", 1, 1000),
    REGISTER_RATE_LIMIT_WINDOW_MINUTES: integer("REGISTER_RATE_LIMIT_WINDOW_MINUTES", 1, 1440),

    RESUMES_PER_USER_MAX: integer("RESUMES_PER_USER_MAX", 1, 100),
    JOB_ANALYSES_PER_USER_MAX: integer("JOB_ANALYSES_PER_USER_MAX", 1, 1000),
    PDF_RATE_LIMIT_MAX: integer("PDF_RATE_LIMIT_MAX", 1, 1000),
    PDF_RATE_LIMIT_WINDOW_MINUTES: integer("PDF_RATE_LIMIT_WINDOW_MINUTES", 1, 1440),

    AI_PROVIDER: z.enum(["gemini", "demo"], { error: "AI_PROVIDER must be gemini or demo" }),
    // May be left empty when AI_PROVIDER is demo.
    GEMINI_API_KEY: z.string(),
    GEMINI_MODEL: z.string().trim(),
    AI_TIMEOUT_MS: integer("AI_TIMEOUT_MS", 1000, 120000),
    AI_RETRY_DELAY_MS: integer("AI_RETRY_DELAY_MS", 0, 10000),
    AI_RATE_LIMIT_MAX: integer("AI_RATE_LIMIT_MAX", 1, 1000),
    AI_RATE_LIMIT_WINDOW_MINUTES: integer("AI_RATE_LIMIT_WINDOW_MINUTES", 1, 1440),
  })
  .superRefine((config, ctx) => {
    if (config.AI_PROVIDER !== "gemini") return;
    for (const name of ["GEMINI_API_KEY", "GEMINI_MODEL"] as const) {
      if (config[name] === "") {
        ctx.addIssue({
          code: "custom",
          path: [name],
          message: `${name} is required when AI_PROVIDER is gemini`,
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => {
      const name = issue.path.join(".");
      return `  - ${name}: ${source[name] === undefined ? "missing" : issue.message}`;
    });
    throw new Error(
      `Invalid environment configuration:\n${problems.join("\n")}\nSee server/.env.example.`,
    );
  }
  return parsed.data;
}

export const env = parseEnv(process.env);
