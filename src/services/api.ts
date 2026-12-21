import axios from "axios";

const api = axios.create({
  // Empty (production build): the API is on the same site as the UI. Unset: local service.
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8060",
  timeout: 30000,
  // The session is an httpOnly cookie set by /api/auth/login.
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

/** Fired when the API says the session is missing or ended; detail: the server's reason. */
export const SESSION_EXPIRED_EVENT = "ucp:session-expired";
/** Fired when the service cannot be reached, and again when it answers. */
export const CONNECTION_EVENT = "ucp:connection";

export interface ConnectionState {
  reachable: boolean;
  /** When the service last answered (ISO time), or null if it never did. */
  lastContact: string | null;
}

let connection: ConnectionState = { reachable: true, lastContact: null };

export function getConnectionState(): ConnectionState {
  return connection;
}

function setConnection(reachable: boolean) {
  const lastContact = reachable ? new Date().toISOString() : connection.lastContact;
  const changed = connection.reachable !== reachable;
  connection = { reachable, lastContact };
  if (changed) window.dispatchEvent(new CustomEvent<ConnectionState>(CONNECTION_EVENT, { detail: connection }));
}

export const UNREACHABLE_MESSAGE = "Can't reach the Unified Platform service. Check your network connection.";

api.interceptors.response.use(
  (response) => {
    setConnection(true);
    return response;
  },
  (error) => {
    const response = error?.response;
    if (!response) {
      // No answer at all (network down, service stopped). A slow long-running call that
      // times out is not a lost connection, so only network errors count.
      if (error?.code === "ERR_NETWORK") {
        setConnection(false);
        error.message = UNREACHABLE_MESSAGE;
      }
      return Promise.reject(error);
    }
    setConnection(true);
    const url: string = error?.config?.url ?? "";
    if (response.status === 401 && !url.startsWith("/api/auth/login")) {
      const detail = response.data?.detail;
      window.dispatchEvent(new CustomEvent<string | null>(SESSION_EXPIRED_EVENT, {
        detail: typeof detail === "string" && detail !== "Please sign in." ? detail : null,
      }));
    }
    return Promise.reject(error);
  },
);

/** The backend's error message (FastAPI "detail"), or a fallback. */
export function errorMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (detail) return JSON.stringify(detail);
  return error instanceof Error && error.message ? error.message : fallback;
}

export default api;
