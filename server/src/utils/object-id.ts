const OBJECT_ID = /^[a-f\d]{24}$/i;

/**
 * True for a MongoDB ObjectId written as 24 hex characters. Stricter than Mongoose's own
 * check, which also accepts any 12-character string.
 */
export function isObjectId(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID.test(value);
}
