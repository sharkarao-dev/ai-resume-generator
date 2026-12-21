import { describe, expect, it, vi } from "vitest";
import {
  api,
  ApiError,
  attachmentName,
  getToken,
  setSessionExpiredHandler,
  setToken,
} from "../src/api/client";
import { fail, mockApi, ok } from "./helpers";

describe("API client", () => {
  it("sends JSON with the login token and returns the data", async () => {
    setToken("abc");
    const calls = mockApi({ "POST /api/resumes": ok({ resume: { id: "1" } }, "Resume created") });

    const result = await api<{ resume: { id: string } }>("/resumes", {
      method: "POST",
      body: { title: "CV" },
    });

    expect(result).toEqual({ message: "Resume created", data: { resume: { id: "1" } } });
    expect(calls[0]?.headers).toMatchObject({
      Authorization: "Bearer abc",
      "Content-Type": "application/json",
    });
    expect(calls[0]?.body).toEqual({ title: "CV" });
  });

  it("keeps the token for this tab only", () => {
    setToken("abc");
    expect(sessionStorage.getItem("resume-builder.token")).toBe("abc");
    expect(localStorage.length).toBe(0);
    setToken(null);
    expect(sessionStorage.length).toBe(0);
  });

  it("turns error answers into ApiError with the server's message and list", async () => {
    mockApi({ "POST /api/auth/register": fail(400, "Validation failed", ["Email is not valid"]) });
    const error = await api("/auth/register", { method: "POST", body: {} }).catch(
      (failure: unknown) => failure,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, errors: ["Email is not valid"] });
  });

  it("explains when the server cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    await expect(api("/health")).rejects.toMatchObject({
      status: 0,
      message: "Could not reach the server. Check your connection and try again.",
    });
  });

  it("forgets the token and reports it when the server ends the session", async () => {
    setToken("old");
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    mockApi({ "GET /api/resumes": fail(401, "Please log in to continue") });

    await expect(api("/resumes")).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
    setSessionExpiredHandler(undefined);
  });

  it("offers downloads only under a safe file name", () => {
    expect(attachmentName("attachment; filename=Frontend-CV.pdf", "resume.pdf")).toBe(
      "Frontend-CV.pdf",
    );
    expect(attachmentName('attachment; filename="My CV.pdf"', "resume.pdf")).toBe("MyCV.pdf");
    expect(attachmentName("attachment; filename*=UTF-8''..%2F..%2Fevil.pdf", "resume.pdf")).toBe(
      "evil.pdf",
    );
    expect(attachmentName('attachment; filename="<script>.pdf"', "resume.pdf")).toBe("script.pdf");
    expect(attachmentName(null, "resume.pdf")).toBe("resume.pdf");
    expect(attachmentName("attachment; filename=...", "resume.pdf")).toBe("resume.pdf");
  });
});
