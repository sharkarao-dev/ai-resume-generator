import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { PageLoading } from "../components/Feedback";
import { useAuth } from "./auth-context";

/** Shows its page only to logged-in users; others go to the login page and come back after. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <PageLoading />;
  if (status === "guest") {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return children;
}

/** Where to go after logging in: the page the user asked for, if it is one of ours. */
function returnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
    ? from
    : "/dashboard";
}

/**
 * Login and sign-up pages. A logged-in user goes on to the page they asked for, or to the
 * dashboard. This also runs when a login succeeds, so those pages do not navigate themselves.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <PageLoading />;
  if (status === "user") return <Navigate to={returnPath(location.state)} replace />;
  return children;
}
