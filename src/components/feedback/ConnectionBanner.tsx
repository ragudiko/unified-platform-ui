import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import CloudOffOutlinedIcon from "@mui/icons-material/CloudOffOutlined";
import api, { CONNECTION_EVENT, getConnectionState, type ConnectionState } from "../../services/api";

const RETRY_SECONDS = 15;

/** One app-wide notice when the integration service cannot be reached; retries until it answers. */
export default function ConnectionBanner() {
  const [state, setState] = useState<ConnectionState>(getConnectionState);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const update = (event: Event) => setState((event as CustomEvent<ConnectionState>).detail);
    window.addEventListener(CONNECTION_EVENT, update);
    return () => window.removeEventListener(CONNECTION_EVENT, update);
  }, []);

  const probe = async () => {
    setChecking(true);
    try {
      // Any answer, even 401, means the service is back; the interceptor records it.
      await api.get("/api/auth/me", { timeout: 10000 }).catch(() => undefined);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (state.reachable) return;
    const timer = window.setInterval(() => void probe(), RETRY_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [state.reachable]);

  if (state.reachable) return null;
  const since = state.lastContact
    ? ` The data on screen may be out of date: last loaded at ${new Date(state.lastContact).toLocaleTimeString()}.`
    : "";
  return (
    <Alert
      severity="warning"
      icon={<CloudOffOutlinedIcon />}
      role="status"
      sx={{ borderRadius: 0, position: "sticky", top: 0, zIndex: (theme) => theme.zIndex.appBar + 1 }}
      action={
        <Button color="inherit" size="small" onClick={() => void probe()} disabled={checking}
          startIcon={checking ? <CircularProgress size={14} color="inherit" /> : undefined}>
          {checking ? "Checking…" : "Retry now"}
        </Button>
      }
    >
      Can't reach the Unified Platform service.{since} Retrying every {RETRY_SECONDS} seconds.
    </Alert>
  );
}
