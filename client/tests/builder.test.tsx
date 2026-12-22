import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fail, mockApi, ok, renderApp, resumeId, savedResume, user } from "./helpers";

const loggedIn = { "GET /api/auth/me": ok({ user }) };

describe("resume builder (FR003, FR005)", () => {
  it("creates a resume from the form and opens it for editing", async () => {
    const calls = mockApi({
      ...loggedIn,
      "POST /api/resumes": ok({ resume: savedResume() }, "Resume created"),
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
    });
    const { user: person, router } = renderApp("/resumes/new", { loggedIn: true });

    const name = await screen.findByLabelText(/^Name/);
    await person.clear(name);
    await person.type(name, "Frontend CV");
    await person.type(screen.getByLabelText(/Full name/), "Ayesha Khan");
    await person.type(screen.getByLabelText(/^Email/), "ayesha@example.com");
    await person.click(screen.getByRole("button", { name: "+ Add education entry" }));
    await person.type(screen.getByLabelText(/Institution/), "IUB");
    await person.type(screen.getByLabelText(/Degree/), "BS IT");
    await person.type(screen.getByLabelText("Skills"), "React, Git, react{Enter}");

    // The checklist and preview follow the form.
    expect(screen.getByText("Ready for AI writing and PDF export")).toBeInTheDocument();
    const skills = screen.getByRole("list", { name: "Skills" });
    expect(within(skills).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("article", { name: "Resume preview" })).toHaveTextContent("BS IT, IUB");

    await person.click(screen.getByRole("button", { name: "Save resume" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/resumes/${resumeId}/edit`);
    });
    expect(await screen.findByText("Resume saved.")).toBeInTheDocument();
    const sent = calls.find((call) => call.method === "POST")?.body;
    expect(sent).toMatchObject({
      title: "Frontend CV",
      personalInfo: { fullName: "Ayesha Khan", email: "ayesha@example.com", links: [] },
      education: [{ institution: "IUB", degree: "BS IT" }],
      skills: ["React", "Git"],
    });
  });

  it("shows the server's validation problems", async () => {
    mockApi({
      ...loggedIn,
      "POST /api/resumes": fail(400, "Validation failed", [
        "Link must start with http:// or https://",
      ]),
    });
    const { user: person } = renderApp("/resumes/new", { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "+ Add link" }));
    await person.type(screen.getByLabelText("Label"), "Site");
    await person.type(screen.getByLabelText("Address"), "example.com");
    await person.click(screen.getByRole("button", { name: "Save resume" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Please check the following:");
    expect(alert).toHaveTextContent("Link must start with http:// or https://");
  });

  it("asks before leaving with unsaved changes, and stays when asked to", async () => {
    mockApi({ ...loggedIn, [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }) });
    const { user: person, router } = renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });

    const headline = await screen.findByLabelText("Headline");
    await person.type(headline, "Student");
    await person.click(screen.getByRole("link", { name: "Dashboard" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Leave without saving?" });
    await person.click(within(dialog).getByRole("button", { name: "Stay" }));
    expect(router.state.location.pathname).toBe(`/resumes/${resumeId}/edit`);
    expect(screen.getByLabelText("Headline")).toHaveValue("Student");
  });

  it("leaves without asking when nothing changed", async () => {
    mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      "GET /api/resumes": ok({ resumes: [] }),
    });
    const { user: person, router } = renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });

    await screen.findByLabelText("Headline");
    await person.click(screen.getByRole("link", { name: "Dashboard" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/dashboard");
    });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("clears and disables the end date of a current job", async () => {
    mockApi({ ...loggedIn, [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }) });
    renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });

    expect(await screen.findByRole("checkbox", { name: "I currently work here" })).toBeChecked();
    expect(screen.getByLabelText("End")).toBeDisabled();
  });

  it("reorders and removes entries", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({
        resume: savedResume({
          experience: [
            { jobTitle: "First", company: "A" },
            { jobTitle: "Second", company: "B" },
          ],
        }),
      }),
      [`PUT /api/resumes/${resumeId}`]: (call) => ok({ resume: savedResume(call.body as object) }),
    });
    const { user: person } = renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });

    await person.click(await screen.findByRole("button", { name: "Move job 2 up" }));
    await person.click(screen.getByRole("button", { name: "Remove job 2" }));
    await person.click(screen.getByRole("button", { name: "Save resume" }));

    await screen.findByText("Resume saved.");
    const sent = calls.find((call) => call.method === "PUT")?.body as {
      experience: { jobTitle: string }[];
    };
    expect(sent.experience.map((job) => job.jobTitle)).toEqual(["Second"]);
  });

  it("shows the chosen template and colour in the preview and saves them", async () => {
    const calls = mockApi({
      ...loggedIn,
      [`GET /api/resumes/${resumeId}`]: ok({
        resume: savedResume({ template: "compact", color: "teal" }),
      }),
      [`PUT /api/resumes/${resumeId}`]: (call) => ok({ resume: savedResume(call.body as object) }),
    });
    const { user: person } = renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });

    expect(await screen.findByRole("radio", { name: /Compact/ })).toBeChecked();
    const before = screen.getByRole("article", { name: "Resume preview" }).className;
    expect(screen.getByRole("radio", { name: "Teal" })).toBeChecked();
    await person.click(screen.getByRole("radio", { name: /Modern/ }));
    // A new template keeps the colour.
    expect(screen.getByRole("radio", { name: "Teal" })).toBeChecked();
    await person.click(screen.getByRole("radio", { name: "Burgundy" }));
    expect(screen.getByRole("article", { name: "Resume preview" })).toHaveStyle({
      "--accent": "#7a1f3d",
    });
    expect(screen.getByRole("article", { name: "Resume preview" }).className).not.toBe(before);
    await person.click(screen.getByRole("button", { name: "Save resume" }));

    await screen.findByText("Resume saved.");
    expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({
      template: "modern",
      color: "burgundy",
    });
  });

  it("says when a resume cannot be found", async () => {
    mockApi({ ...loggedIn, [`GET /api/resumes/${resumeId}`]: fail(404, "Resume not found") });
    renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });
    expect(await screen.findByRole("alert")).toHaveTextContent("Resume not found");
  });
});
