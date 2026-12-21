import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, getToken, setSessionExpiredHandler, setToken } from "../api/client";
import { authApi } from "../api/endpoints";
import type { Session, User } from "../api/types";
import { AuthContext, type AuthState } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>(getToken() ? "loading" : "guest");
  const [sessionExpired, setSessionExpired] = useState(false);

  // A token saved in this tab is checked with the server before it is trusted.
  useEffect(() => {
    if (!getToken()) return;
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then(({ data }) => {
        setUser(data.user);
        setStatus("user");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        // A server that cannot be reached leaves the session to try again later; any
        // other failure means the token is no good.
        if (!(error instanceof ApiError && error.status === 0)) setToken(null);
        setUser(null);
        setStatus("guest");
      });
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setStatus("guest");
      setSessionExpired(true);
    });
    return () => {
      setSessionExpiredHandler(undefined);
    };
  }, []);

  const start = useCallback((session: Session) => {
    setToken(session.token);
    setUser(session.user);
    setStatus("user");
    setSessionExpired(false);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      status,
      user,
      sessionExpired,
      login: async (email, password) => {
        start((await authApi.login({ email, password })).data);
      },
      register: async (name, email, password) => {
        start((await authApi.register({ name, email, password })).data);
      },
      logout: () => {
        setToken(null);
        setUser(null);
        setStatus("guest");
      },
      logoutEverywhere: async () => {
        await authApi.logoutEverywhere();
      },
    }),
    [status, user, sessionExpired, start],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
