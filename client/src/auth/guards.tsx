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

/** Login and sign-up pages: a logged-in user goes straight to the dashboard. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === "loading") return <PageLoading />;
  if (status === "user") return <Navigate to="/dashboard" replace />;
  return children;
}
