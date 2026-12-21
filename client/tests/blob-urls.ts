import { vi } from "vitest";

// jsdom cannot make addresses for files; the app only passes them on to links and frames.
let count = 0;
export const createObjectURL = vi.fn(() => `blob:http://localhost/pdf-${String(++count)}`);
export const revokeObjectURL = vi.fn();
