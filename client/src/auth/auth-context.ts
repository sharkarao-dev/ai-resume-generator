import { createContext, useContext } from "react";
import type { User } from "../api/types";

export interface AuthState {
  /** "loading" while a saved session is checked with the server. */
  status: "loading" | "guest" | "user";
  user: User | null;
  /** Set when the server ended the session, so the login page can say why. */
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  /** Forgets the session in this tab. */
  logout: () => void;
  /** Ends every session of the account on the server. Call logout() after it. */
  logoutEverywhere: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
