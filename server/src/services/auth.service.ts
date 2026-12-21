import { User, type UserDocument } from "../models/user.model.js";
import { ConflictError, UnauthorizedError } from "../utils/errors.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { logSecurityEvent, maskEmail } from "../utils/security-log.js";
import { createToken } from "../utils/token.js";
import type { LoginInput, RegisterInput } from "../validators/auth.validator.js";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

function toPublicUser(user: UserDocument): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function issueSession(user: UserDocument) {
  return { user: toPublicUser(user), token: createToken(user.id, user.tokenVersion) };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: number } | null)?.code === 11000;
}

export async function register(input: RegisterInput) {
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await User.create({ name: input.name, email: input.email, passwordHash });
    return issueSession(user);
  } catch (error) {
    // The unique index decides, so two simultaneous sign-ups cannot both succeed.
    if (isDuplicateKeyError(error)) {
      throw new ConflictError("An account with this email already exists");
    }
    throw error;
  }
}

// Compared against when the email is unknown, so both failures take about the same time.
const unknownUserHash = hashPassword("no account has this password");

export interface RequestContext {
  ip?: string;
}

export async function login(input: LoginInput, context: RequestContext = {}) {
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  const passwordMatches = await verifyPassword(
    input.password,
    user?.passwordHash ?? (await unknownUserHash),
  );
  if (!user || !passwordMatches) {
    logSecurityEvent("auth.login_failed", {
      email: maskEmail(input.email),
      reason: user ? "wrong_password" : "unknown_email",
      ip: context.ip,
    });
    throw new UnauthorizedError("Incorrect email or password");
  }
  return issueSession(user);
}

/** Makes every token issued to the user so far invalid, on all devices. */
export async function logoutEverywhere(userId: string): Promise<void> {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}
