import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createObjectURL, revokeObjectURL } from "./blob-urls";
import { fail, mockApi, ok, renderApp, resumeId, savedResume, user } from "./helpers";

const loggedIn = { "GET /api/auth/me": ok({ user }) };
const path = `/resumes/${resumeId}/export`;
const pdfPath = `GET /api/pdf/resume/${resumeId}`;

const pdf = {
  body: "%PDF-1.7 test",
  file: true,
  headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": "attachment; filename=Frontend-CV.pdf",
  },
};

const withAi = savedResume({
  aiGeneratedContent: {
    summary: "AI summary",
    skills: [],
    experience: [],
    projects: [],
    savedAt: "2026-12-21T10:00:00.000Z",
  },
});

describe("PDF export (FR009)", () => {
  it("previews the server's PDF and offers the same file for download", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: withAi }),
      [pdfPath]: pdf,
    });
    renderApp(path, { loggedIn: true });

    const download = await screen.findByRole("link", { name: "Download PDF" });
    const preview = screen.getByTitle("PDF preview");
    expect(download).toHaveAttribute("download", "Frontend-CV.pdf");
    expect(download.getAttribute("href")).toMatch(/^blob:/);
    expect(preview).toHaveAttribute("src", download.getAttribute("href"));
    // One request for both: each counts towards the download limit.
    expect(calls.filter((call) => call.path.startsWith("/api/pdf"))).toHaveLength(1);
    expect(calls.find((call) => call.path.startsWith("/api/pdf"))?.url).toBe(
      `/api/pdf/resume/${resumeId}?content=ai`,
    );
  });

  it("makes a profile-only PDF when chosen", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: withAi }),
      [pdfPath]: pdf,
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    await screen.findByRole("link", { name: "Download PDF" });
    await person.click(screen.getByRole("radio", { name: /Profile only/ }));

    await waitFor(() => {
      expect(calls.filter((call) => call.path.startsWith("/api/pdf")).at(-1)?.url).toBe(
        `/api/pdf/resume/${resumeId}?content=profile`,
      );
    });
    expect(await screen.findByRole("link", { name: "Download PDF" })).toBeInTheDocument();
    // The first PDF's address is released.
    expect(revokeObjectURL).toHaveBeenCalled();
  });

  it("uses the profile when no AI content is saved", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      [pdfPath]: pdf,
    });
    renderApp(path, { loggedIn: true });

    await screen.findByRole("link", { name: "Download PDF" });
    expect(screen.queryByRole("radio", { name: /Profile only/ })).toBeNull();
    expect(calls.find((call) => call.path.startsWith("/api/pdf"))?.url).toBe(
      `/api/pdf/resume/${resumeId}?content=profile`,
    );
  });

  it("saves the chosen template and makes the PDF again", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      [`PUT /api/resumes/${resumeId}/template`]: (call) => {
        return ok({ resume: savedResume(call.body as object) });
      },
      [pdfPath]: pdf,
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    await screen.findByRole("link", { name: "Download PDF" });
    expect(screen.getByRole("radio", { name: /Classic/ })).toBeChecked();
    await person.click(screen.getByRole("radio", { name: /Modern/ }));

    await waitFor(() => {
      expect(calls.filter((call) => call.path.startsWith("/api/pdf"))).toHaveLength(2);
    });
    // Saved first, because the server makes the PDF from the saved template.
    const order = calls.slice(-2).map((call) => call.method);
    expect(order).toEqual(["PUT", "GET"]);
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({
      template: "modern",
      color: "charcoal",
    });
    expect(await screen.findByRole("link", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Modern/ })).toBeChecked();

    // A new colour keeps the template, and makes the PDF again too.
    await person.click(screen.getByRole("radio", { name: "Navy" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.path.startsWith("/api/pdf"))).toHaveLength(3);
    });
    expect(calls.filter((call) => call.method === "PUT").at(-1)?.body).toEqual({
      template: "modern",
      color: "navy",
    });
  });

  it("goes back to the saved template when a new one cannot be saved", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      [`PUT /api/resumes/${resumeId}/template`]: fail(500, "Server problem"),
      [pdfPath]: pdf,
    });
    const { user: person } = renderApp(path, { loggedIn: true });
    await screen.findByRole("link", { name: "Download PDF" });
    await person.click(screen.getByRole("radio", { name: /Compact/ }));

    expect(await screen.findByText("Server problem")).toBeVisible();
    expect(screen.getByRole("radio", { name: /Classic/ })).toBeChecked();
    expect(screen.getByRole("link", { name: "Download PDF" })).toBeInTheDocument();
  });

  it("asks for a complete resume and does not request a PDF", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({
        resume: savedResume({ completeness: { isComplete: false, missing: ["Email"] } }),
      }),
    });
    renderApp(path, { loggedIn: true });

    expect(await screen.findByText("Complete your resume before exporting it")).toBeVisible();
    expect(screen.getByText("Missing: Email")).toBeVisible();
    expect(calls.some((call) => call.path.startsWith("/api/pdf"))).toBe(false);
  });

  it("shows why a PDF could not be made", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: withAi }),
      [pdfPath]: fail(
        429,
        "You have downloaded too many PDFs for now. Please try again in 10 minutes.",
      ),
    });
    renderApp(path, { loggedIn: true });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You have downloaded too many PDFs for now.",
    );
    expect(screen.queryByRole("link", { name: "Download PDF" })).toBeNull();
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("makes the PDF again after a failure", async () => {
    let tries = 0;
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: withAi }),
      [pdfPath]: () =>
        ++tries === 1 ? fail(500, "Server problem") : { body: "%PDF-1.7", file: true },
    });
    const { user: person } = renderApp(path, { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
