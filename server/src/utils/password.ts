import bcrypt from "bcryptjs";

const COST = 12;

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected at validation.
export const MAX_PASSWORD_BYTES = 72;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
