import { createContext, useContext } from "react";
import type { CurrentUser } from "../../services/authService";
import type { Role } from "./roles";

export type Status = "checking" | "unreachable" | "signed_out" | "signed_in";

export interface AuthContextValue {
  status: Status;
  user: CurrentUser | null;
  /** Why the user was sent back to the sign-in page, if not by choice. */
  notice: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (...allowed: Role[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** The signed-in user and what they may do (see AuthProvider). */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
