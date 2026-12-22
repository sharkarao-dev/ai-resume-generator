import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/auth-context";
import { ThemeSwitch } from "./ThemeSwitch";
import { showError } from "../snackbar";
import { ButtonLink } from "./Button";
import { PageLoading } from "./Feedback";
import { Snackbar } from "./Snackbar";

/** The R's leg is the road that runs through the design. */
function Logo({ nameClass = "" }: { nameClass?: string }) {
  return (
    <Link
      to="/"
      className="flex shrink-0 items-center gap-2.5 text-2xl leading-none font-bold text-brand-600"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="size-10"
        fill="none"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="64" height="64" rx="16" className="fill-logo" />
        <path stroke="#fff" d="M18 50V15H31A11.5 11.5 0 0 1 31 38H18" />
        <path className="stroke-route" d="M29 38C39 38 38 50 52 50" />
      </svg>
      {/* Where there is no room for the name, screen readers still hear it. */}
      <span className={nameClass}>Resuway</span>
    </Link>
  );
}

function AccountMenu() {
  const { user, logout, logoutEverywhere } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setOpen(!open);
        }}
        className="flex min-h-11 w-full items-center gap-2.5 rounded-2xl px-2 font-semibold hover:bg-current/10"
      >
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-on-accent"
        >
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-36 truncate sm:inline">{user.name}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-64 rounded-2xl bg-white p-1.5 font-medium text-ink shadow-xl"
        >
          <p className="truncate px-3 py-2 text-sm font-normal text-slate-600">{user.email}</p>
          <button
            type="button"
            role="menuitem"
            className="block min-h-11 w-full rounded-xl px-3 text-left hover:bg-brand-50"
            onClick={async () => {
              // Leave the private page first, or its guard would send the user to log in.
              await navigate("/");
              logout();
            }}
          >
            Log out
          </button>
          <button
            type="button"
            role="menuitem"
            className="block min-h-11 w-full rounded-xl px-3 text-left hover:bg-brand-50 disabled:text-slate-500"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await logoutEverywhere();
                await navigate("/");
                logout();
              } catch (failure) {
                showError(failure);
                setBusy(false);
              }
            }}
          >
            {busy ? "Logging out…" : "Log out on all devices"}
          </button>
        </div>
      )}
    </div>
  );
}

const pages = [
  { to: "/dashboard", name: "Dashboard" },
  { to: "/jobs", name: "Job matches" },
];

function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-full focus:bg-white focus:px-4 focus:py-2"
    >
      Skip to content
    </a>
  );
}

function Footer() {
  return (
    <footer className="px-4 py-8 text-center text-sm text-slate-600">
      Resuway · AI-Powered Resume Builder &amp; Job Matching System · BSIT Final Year Project
    </footer>
  );
}

/** Pages for visitors. The bar stays at the top, except on the landing page. */
function PublicLayout({ home }: { home: boolean }) {
  const { status } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <header className={home ? "bg-scene" : "sticky top-0 z-20 bg-ground"}>
        <div className="flex h-20 items-center justify-between gap-2 px-4 lg:px-8">
          <Logo nameClass={status === "user" ? "max-[359px]:sr-only" : "sr-only sm:not-sr-only"} />
          <nav className="flex items-center gap-1 whitespace-nowrap" aria-label="Main">
            <ThemeSwitch />
            {status === "loading" ? null : status === "user" ? (
              <ButtonLink to="/dashboard" className="max-sm:px-4">
                Dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="ghost">
                  Log in
                </ButtonLink>
                <ButtonLink to="/register">Sign up</ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main
        id="main"
        className={home ? "w-full flex-1" : "mx-auto w-full max-w-7xl flex-1 px-4 pt-8 sm:px-6"}
      >
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

/** Pages for logged-in users. */
function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col max-lg:pb-24">
      <SkipLink />
      <header className="sticky top-0 z-20 flex items-center justify-between bg-ground px-4 py-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-8">
        <Logo />
        {/* A floating bar at the top on wide screens, tabs at the bottom on phones. */}
        <nav
          className="on-brand flex items-center gap-1 rounded-full bg-panel p-1.5 whitespace-nowrap text-on-panel shadow-[0_10px_30px_#0c241940] max-lg:fixed max-lg:inset-x-4 max-lg:bottom-3"
          aria-label="Main"
        >
          {pages.map((page) => (
            <NavLink
              key={page.to}
              to={page.to}
              className={({ isActive }) =>
                `flex min-h-12 items-center justify-center rounded-full px-6 font-semibold max-lg:flex-1 max-lg:px-3 ${isActive ? "bg-accent text-on-accent" : "hover:bg-panel-strong"}`
              }
            >
              {page.name}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 lg:justify-self-end">
          <ThemeSwitch />
          <AccountMenu />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-10">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export function Layout() {
  const { status } = useAuth();
  const isHome = useLocation().pathname === "/";
  // Until the saved login is checked, it is not known which header to show.
  if (status === "loading" && !isHome) {
    return (
      <main className="flex min-h-dvh flex-col">
        <PageLoading />
      </main>
    );
  }
  return (
    <>
      {status === "user" && !isHome ? <AppLayout /> : <PublicLayout home={isHome} />}
      <Snackbar />
    </>
  );
}
