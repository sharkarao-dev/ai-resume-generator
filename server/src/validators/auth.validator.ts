import { z } from "zod";
import { containsPersonalInfo, isCommonPassword } from "../utils/common-passwords.js";
import { MAX_PASSWORD_BYTES } from "../utils/password.js";

const email = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .min(1, { error: "Email is required", abort: true })
  .max(254, "Email is too long")
  .pipe(z.email("Email is not valid"))
  // The API docs describe what clients send, which the format check above does not reach.
  .meta({ format: "email" });

const passwordWithinLimit = (value: string) => Buffer.byteLength(value) <= MAX_PASSWORD_BYTES;

export const registerSchema = z
  .object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name must be at most 80 characters"),
    email,
    password: z
      .string({ error: "Password is required" })
      .min(8, "Password must be at least 8 characters")
      .refine(passwordWithinLimit, "Password is too long")
      .refine((value) => !isCommonPassword(value), "This password is too common. Choose another."),
  })
  // Runs once name and email are valid, because it needs both.
  .refine((input) => !containsPersonalInfo(input.password, input.name, input.email), {
    error: "Password must not contain your name or email",
    path: ["password"],
  });

export const loginSchema = z.object({
  email,
  // bcrypt would ignore anything past the limit, so a longer password must not be compared.
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .refine(passwordWithinLimit, "Password is too long"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
