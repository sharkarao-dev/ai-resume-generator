import { fireEvent, screen, waitFor, within as inside } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { position, within } from "../src/landing/scroll";
import { setDevice } from "./device";
import { mockApi, ok, renderApp, user } from "./helpers";

describe("scroll steps", () => {
  it("rests on a step, then moves to the next one", () => {
    expect(position(0, 4)).toBe(0);
    expect(position(0.6, 4)).toBe(0);
    expect(position(0.81, 4)).toBeGreaterThan(0);
    expect(position(0.81, 4)).toBeLessThan(1);
    expect(position(1, 4)).toBe(1);
  });

  it("stays on the last step to the end", () => {
    expect(position(3.9, 4)).toBe(3);
    expect(position(4, 4)).toBe(3);
  });

  it("finishes a step's change while the step rests", () => {
    expect(within(0.5, 1)).toBe(0);
    expect(within(1.2, 1)).toBeGreaterThan(0);
    expect(within(1.6, 1)).toBe(1);
  });
});

/** Puts the pinned section at a share of its scroll distance. */
function scrollTo(section: HTMLElement, share: number) {
  const stage = section.firstElementChild!;
  vi.spyOn(stage, "clientHeight", "get").mockReturnValue(800);
  section.getBoundingClientRect = () => ({ top: -share * 3200, height: 4000 }) as DOMRect;
  fireEvent.scroll(window);
}

describe("landing page", () => {
  it("names the app and explains the four steps", async () => {
    mockApi({});
    renderApp("/");
    const steps = await screen.findByRole("region", { name: "How it works" });
    expect(inside(steps).getAllByRole("heading")).toHaveLength(4);
    expect(screen.getByRole("link", { name: "Resuway" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "AI-Powered Resume Builder & Job Matching System",
    );
  });

  it("fills in the score as the page scrolls, and empties it on the way back", async () => {
    mockApi({});
    renderApp("/");
    const steps = await screen.findByRole("region", { name: "How it works" });
    const score = () => inside(steps).getByText("out of 100").previousElementSibling;
    expect(score()).toHaveTextContent("0");

    scrollTo(steps, 0.65);
    await waitFor(() => {
      expect(score()).toHaveTextContent("64");
    });
    scrollTo(steps, 0);
    await waitFor(() => {
      expect(score()?.textContent).toBe("0");
    });
  });

  it("goes straight to a step's result with reduced motion", async () => {
    setDevice({ reducedMotion: true });
    mockApi({});
    renderApp("/");
    const steps = await screen.findByRole("region", { name: "How it works" });
    scrollTo(steps, 0.505);
    await waitFor(() => {
      expect(inside(steps).getByText("out of 100").previousElementSibling).toHaveTextContent("64");
    });
  });

  it("asks visitors to sign up and sends users to their dashboard", async () => {
    mockApi({ "GET /api/auth/me": ok({ user }) });
    const visitor = renderApp("/");
    expect(await screen.findByRole("link", { name: "Create a free account" })).toHaveAttribute(
      "href",
      "/register",
    );
    visitor.unmount();

    renderApp("/", { loggedIn: true });
    expect(await screen.findByRole("link", { name: "Go to your dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.queryByRole("link", { name: "Sign up" })).not.toBeInTheDocument();
  });
});
