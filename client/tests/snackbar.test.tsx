import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/client";
import { showError, showSuccess } from "../src/snackbar";
import { fail, mockApi, ok, renderApp, resumeId, savedResume, user } from "./helpers";

afterEach(() => {
  vi.useRealTimers();
});

const say = (action: () => void) => {
  act(action);
};

describe("snackbar", () => {
  it("shows one message at a time, and closes it on request", async () => {
    mockApi({});
    const app = renderApp("/login");
    await screen.findByRole("heading", { name: "Log in" });
    say(() => {
      showError(new ApiError(400, "Validation failed", ["Title is required"]));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please check the following:Title is required",
    );
    say(() => {
      showSuccess("Resume saved.");
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Resume saved.").closest("[aria-live]")).toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Close message" }));
    expect(screen.queryByText("Resume saved.")).not.toBeInTheDocument();
  });

  it("hides the details of errors that are not from the API", async () => {
    mockApi({});
    renderApp("/login");
    await screen.findByRole("heading", { name: "Log in" });
    say(() => {
      showError(new TypeError("x is not a function"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong. Please try again.");
    expect(screen.queryByText(/not a function/)).not.toBeInTheDocument();
  });

  it("takes good news away by itself, but not while it is pointed at, and never an error", async () => {
    mockApi({});
    renderApp("/login");
    await screen.findByRole("heading", { name: "Log in" });
    vi.useFakeTimers();
    const wait = (ms: number) => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };
    say(() => {
      showSuccess("Resume saved.");
    });
    const card = screen.getByText("Resume saved.").parentElement!.parentElement!;
    fireEvent.mouseEnter(card);
    wait(20_000);
    expect(screen.getByText("Resume saved.")).toBeInTheDocument();
    fireEvent.mouseLeave(card);
    wait(6000);
    expect(screen.queryByText("Resume saved.")).not.toBeInTheDocument();

    say(() => {
      showError(new ApiError(500, "Server problem"));
    });
    wait(60_000);
    expect(screen.getByRole("alert")).toHaveTextContent("Server problem");
  });

  it("leaves an error behind on its page, but carries good news to the next one", async () => {
    mockApi({});
    const app = renderApp("/login");
    await screen.findByRole("heading", { name: "Log in" });
    say(() => {
      showError(new ApiError(401, "Invalid email or password"));
    });
    await app.user.click(screen.getByRole("link", { name: "Create an account" }));
    await screen.findByRole("heading", { name: "Create your account" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    say(() => {
      showSuccess("Done.");
    });
    await app.user.click(screen.getAllByRole("link", { name: "Log in" })[0]!);
    await screen.findByRole("heading", { name: "Log in" });
    expect(screen.getByText("Done.")).toBeInTheDocument();
  });

  it("does not repeat an ended session as an error on the login page", async () => {
    mockApi({
      "GET /api/auth/me": ok({ user }),
      [`GET /api/resumes/${resumeId}`]: ok({ resume: savedResume() }),
      [`PUT /api/resumes/${resumeId}`]: fail(401, "Invalid or expired token"),
    });
    const app = renderApp(`/resumes/${resumeId}/edit`, { loggedIn: true });
    await app.user.click(await screen.findByRole("button", { name: "Save resume" }));
    expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });
});

describe("loading", () => {
  it("fills the screen until the saved login is checked, with no header", async () => {
    let answer: (value: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    renderApp("/dashboard", { loggedIn: true });
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    act(() => {
      answer(Response.json({ success: true, message: "OK", data: { user } }));
    });
    expect(await screen.findByRole("heading", { name: /Welcome/ })).toBeInTheDocument();
  });
});
