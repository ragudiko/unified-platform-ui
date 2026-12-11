import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CONNECTION_EVENT, SESSION_EXPIRED_EVENT } from "../../services/api";
import { getCurrentUser, signIn, signOut, type CurrentUser } from "../../services/authService";
import { hasRole, type Role } from "./roles";
import { AuthContext, type Status } from "./useAuth";


/** The signed-in user (ERPNext login, UCP roles) for the whole app (BR-CFG-06, NFR-S03). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [status, setStatus] = useState<Status>("checking");
  const [notice, setNotice] = useState<string | null>(null);
  // The status as the window event handlers see it (they are registered once).
  const statusRef = useRef<Status>("checking");
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    let current = true;
    const check = () =>
      getCurrentUser()
        .then((me) => {
          if (!current) return;
          setUser(me);
          setStatus("signed_in");
        })
        .catch((error) => {
          if (!current) return;
          // Service unreachable: keep waiting; the connection banner retries and we check again.
          setStatus(error?.response ? "signed_out" : "unreachable");
        });
    void check();

    const expired = (event: Event) => {
      const reason = (event as CustomEvent<string | null>).detail;
      if (statusRef.current === "signed_in") setNotice(reason ?? "Your session has ended. Please sign in again.");
      setUser(null);
      setStatus("signed_out");
    };
    const connection = (event: Event) => {
      // Back online after a failed start: find out who is signed in.
      if ((event as CustomEvent<{ reachable: boolean }>).detail.reachable && statusRef.current === "unreachable") {
        void check();
      }
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    window.addEventListener(CONNECTION_EVENT, connection);
    return () => {
      current = false;
      window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
      window.removeEventListener(CONNECTION_EVENT, connection);
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const me = await signIn(username, password);
    setUser(me);
    setNotice(null);
    setStatus("signed_in");
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut();
    } finally {
      setUser(null);
      setNotice(null);
      setStatus("signed_out");
    }
  }, []);

  const can = useCallback((...allowed: Role[]) => hasRole(user?.roles, allowed), [user]);

  const value = useMemo(() => ({ status, user, notice, login, logout, can }), [status, user, notice, login, logout, can]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
