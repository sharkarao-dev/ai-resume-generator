import type { RouteObject } from "react-router";
import { GuestOnly, RequireAuth } from "./auth/guards";
import { Layout } from "./components/Layout";
import { AiReviewPage } from "./pages/AiReviewPage";
import { LoginPage, NotFoundPage, RegisterPage } from "./pages/AuthPages";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { ResumeBuilderPage } from "./pages/ResumeBuilderPage";

/** Every page of the app. Tests use the same list with an in-memory router. */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: "/", element: <LandingPage /> },
      {
        path: "/login",
        element: (
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        ),
      },
      {
        path: "/register",
        element: (
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        ),
      },
      {
        path: "/dashboard",
        element: (
          <RequireAuth>
            <DashboardPage />
          </RequireAuth>
        ),
      },
      {
        path: "/resumes/new",
        element: (
          <RequireAuth>
            <ResumeBuilderPage />
          </RequireAuth>
        ),
      },
      // key: a new resume and an existing one are separate pages with their own state.
      {
        path: "/resumes/:id/edit",
        element: (
          <RequireAuth>
            <ResumeBuilderPage key="edit" />
          </RequireAuth>
        ),
      },
      {
        path: "/resumes/:id/ai",
        element: (
          <RequireAuth>
            <AiReviewPage />
          </RequireAuth>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
