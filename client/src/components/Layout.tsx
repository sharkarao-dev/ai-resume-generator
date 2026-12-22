import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { errorMessage } from "../api/client";
import { useAuth } from "../auth/auth-context";

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900">
      <img src="/favicon.svg" alt="" className="size-7" />
      {/* On phones only the icon shows; screen readers still hear the name. */}
      <span className="sr-only sm:not-sr-only">AI Resume Builder</span>
    </Link>
  );
}

function AccountMenu() {
  const { user, logout, logoutEverywhere } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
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
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100"
      >
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-full bg-indigo-100 font-medium text-indigo-800"
        >
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-40 truncate sm:inline">{user.name}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          <p className="truncate px-3 py-2 text-xs text-slate-500">{user.email}</p>
          <button
            type="button"
            role="menuitem"
            className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100"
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
            className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100"
            onClick={async () => {
              try {
                await logoutEverywhere();
                await navigate("/");
                logout();
              } catch (failure) {
                setError(errorMessage(failure));
              }
            }}
          >
            Log out on all devices
          </button>
          {error && (
            <p role="alert" className="px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { status } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Logo />
          <nav className="flex items-center gap-1 text-sm whitespace-nowrap" aria-label="Main">
            {status === "user" ? (
              <>
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 ${isActive ? "bg-slate-100 font-medium" : "hover:bg-slate-100"}`
                  }
                >
                  Dashboard
                </NavLink>
                <NavLink
                  to="/jobs"
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 ${isActive ? "bg-slate-100 font-medium" : "hover:bg-slate-100"}`
                  }
                >
                  Job matches
                </NavLink>
                <AccountMenu />
              </>
            ) : (
              <>
                <Link to="/login" className="rounded-lg px-3 py-2 hover:bg-slate-100">
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-indigo-600 px-3 py-2 font-medium text-white hover:bg-indigo-700"
                >
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        AI-Powered Resume Builder &amp; Job Matching System · BSIT Final Year Project
      </footer>
    </div>
  );
}
