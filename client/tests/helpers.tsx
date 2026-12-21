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
  body: unknown;
  headers: Record<string, string>;
}

type Reply =
  { status?: number; body: unknown } | ((call: Call) => { status?: number; body: unknown });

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
        body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
        headers: init.headers as Record<string, string>,
      };
      calls.push(call);
      const reply = replies[`${method} ${path}`];
      if (!reply) return Promise.reject(new Error(`Unexpected request: ${method} ${path}`));
      const { status = 200, body } = typeof reply === "function" ? reply(call) : reply;
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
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
  const router = createMemoryRouter(routes, { initialEntries: [{ pathname: path, state }] });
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
    completeness: { isComplete: true, missing: [] },
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    ...overrides,
  };
}
