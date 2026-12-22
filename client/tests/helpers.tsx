import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { setToken } from "../src/api/client";
import { AuthProvider } from "../src/auth/AuthProvider";
import { routes } from "../src/routes";

export interface Call {
  method: string;
  path: string;
  /** The path with its query string. */
  url: string;
  body: unknown;
  headers: Record<string, string>;
}

interface Answer {
  status?: number;
  body: unknown;
  /** Extra response headers; with file, the body is sent as it is instead of as JSON. */
  headers?: Record<string, string>;
  file?: boolean;
}

type Reply = Answer | ((call: Call) => Answer);

/**
 * Replaces fetch with fake API answers, keyed like "GET /api/resumes". Unknown requests fail
 * the test. Returns the list of calls made, to check what the app sent.
 */
export function mockApi(replies: Record<string, Reply>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const path = url.split("?")[0] ?? url;
      const call: Call = {
        method,
        path,
        url,
        body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
        headers: init.headers as Record<string, string>,
      };
      calls.push(call);
      const reply = replies[`${method} ${path}`];
      if (!reply) return Promise.reject(new Error(`Unexpected request: ${method} ${path}`));
      const answer = typeof reply === "function" ? reply(call) : reply;
      return Promise.resolve(
        new Response(answer.file ? (answer.body as BodyInit) : JSON.stringify(answer.body), {
          status: answer.status ?? 200,
          headers: { "Content-Type": "application/json", ...answer.headers },
        }),
      );
    }),
  );
  return calls;
}

export const ok = (data: unknown, message = "OK") => ({ body: { success: true, message, data } });
export const fail = (status: number, message: string, errors?: string[]) => ({
  status,
  body: { success: false, message, ...(errors && { errors }) },
});

export const user = { id: "u1", name: "Ayesha Khan", email: "ayesha@example.com", role: "user" };

/** Renders the whole app at a path, optionally logged in. */
export function renderApp(
  path: string,
  { loggedIn = false, state }: { loggedIn?: boolean; state?: unknown } = {},
) {
  if (loggedIn) setToken("test-token");
  const [pathname = path, search] = path.split("?");
  const router = createMemoryRouter(routes, {
    initialEntries: [{ pathname, search: search ? `?${search}` : "", state }],
  });
  const view = render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  return { ...view, router, user: userEvent.setup() };
}

export const resumeId = "6765f2d4a1b2c3d4e5f60719";

export function savedResume(overrides: object = {}) {
  return {
    id: resumeId,
    title: "Frontend CV",
    template: "classic",
    color: "charcoal",
    personalInfo: { fullName: "Ayesha Khan", email: "ayesha@example.com", links: [] },
    education: [{ institution: "IUB", degree: "BS IT" }],
    experience: [
      {
        jobTitle: "Web Intern",
        company: "Tech Co",
        current: true,
        description: "- Built React components\n- Fixed 12 bugs",
      },
    ],
    projects: [],
    skills: ["React", "Git", "JavaScript"],
    certifications: [],
    languages: [],
    aiGeneratedContent: null,
    tailoredFor: null,
    completeness: { isComplete: true, missing: [] },
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    ...overrides,
  };
}
