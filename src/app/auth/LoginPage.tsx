import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { errorMessage } from "../../services/api";
import { APP_NAME } from "../routes";
import { useAuth } from "./useAuth";

export default function LoginPage() {
  const { login, notice } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your user name and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(errorMessage(err, "Sign-in failed. Please try again."));
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="main" sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "background.default", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: 400 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Stack spacing={1} sx={{ alignItems: "center", mb: 3 }}>
            <LockOutlinedIcon color="primary" sx={{ fontSize: 36 }} />
            <Typography variant="h5" component="h1">{APP_NAME}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
              Sign in with your ERPNext user name and password.
            </Typography>
          </Stack>
          <Box component="form" onSubmit={(event) => void submit(event)} noValidate>
            <Stack spacing={2}>
              {notice && !error && <Alert severity="info">{notice}</Alert>}
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="User name or email"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                autoFocus
                required
                fullWidth
              />
              <TextField
                label="Password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
                fullWidth
              />
              <Button type="submit" variant="contained" size="large" disabled={busy}
                startIcon={busy ? <CircularProgress size={18} color="inherit" /> : undefined}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
