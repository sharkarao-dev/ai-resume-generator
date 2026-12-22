/** An error answer from the API, with the message the server says is safe to show. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors: string[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorBody {
  success: false;
  message: string;
  errors?: string[];
}
interface SuccessBody<T> {
  success: true;
  message: string;
  data: T;
}

const TOKEN_KEY = "resume-builder.token";

// The token is kept for this browser tab only (sessionStorage): closing the tab logs out, and
// other tabs and sites cannot read it. The app never renders HTML from data, which keeps
// script that could read it out of the page.
let token: string | null = sessionStorage.getItem(TOKEN_KEY);
let onSessionExpired: (() => void) | undefined;

export function getToken() {
  return token;
}

export function setToken(value: string | null) {
  token = value;
  if (value) sessionStorage.setItem(TOKEN_KEY, value);
  else sessionStorage.removeItem(TOKEN_KEY);
}

/** Called when the server rejects the token, e.g. after "log out everywhere". */
export function setSessionExpiredHandler(handler: (() => void) | undefined) {
  onSessionExpired = handler;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

async function send(path: string, options: RequestOptions, accept: string) {
  const headers: Record<string, string> = { Accept: accept };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    return await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }
}

async function failure(response: Response): Promise<ApiError> {
  if (response.status === 401 && token) {
    setToken(null);
    onSessionExpired?.();
  }
  const body = (await response.json().catch(() => null)) as ErrorBody | null;
  return new ApiError(
    response.status,
    body?.message ?? "Something went wrong. Please try again.",
    body?.errors ?? [],
  );
}

/**
 * Calls the API and returns the message and data of a successful answer. T is the data's
 * shape as the API documents it; the server's own tests check that the documents are right.
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export async function api<T>(path: string, options: RequestOptions = {}) {
  const response = await send(path, options, "application/json");
  if (!response.ok) throw await failure(response);
  const body = (await response.json()) as SuccessBody<T>;
  return { message: body.message, data: body.data };
}

/**
 * The file name in a Content-Disposition header, reduced to letters, digits, dots, dashes
 * and underscores, so it is safe to offer as a download name.
 */
export function attachmentName(header: string | null, fallback: string): string {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header ?? "");
  let name = match?.[1] ?? "";
  try {
    name = decodeURIComponent(name);
  } catch {
    // Not encoded: keep it as it is.
  }
  name = name.replace(/[^\w.-]/g, "").replace(/^\.+/, "");
  return name || fallback;
}

/** Calls an API endpoint that answers with a file, such as a PDF. */
export async function apiFile(path: string, options: RequestOptions = {}) {
  const response = await send(path, options, "application/pdf, application/json");
  if (!response.ok) throw await failure(response);
  return {
    blob: await response.blob(),
    fileName: attachmentName(response.headers.get("Content-Disposition"), "resume.pdf"),
  };
}

/** A message for any error: the server's when it gave one, otherwise a general one. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
