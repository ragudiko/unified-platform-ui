import { Alert } from "@mui/material";
import { useAuth } from "./useAuth";
import { needsRole, type Role } from "./roles";

/** "View only" note for a panel whose actions the user's role does not allow. */
export default function RoleHint({ allowed, action }: { allowed: Role[]; action: string }) {
  const { can } = useAuth();
  if (can(...allowed)) return null;
  return (
    <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
      View only. {action} {needsRole(allowed).replace(/^Needs/, "needs")}
    </Alert>
  );
}
