import { useState } from "react";
import { Alert, Button } from "@mui/material";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { campaignName } from "../../modules/campaigns/catalog";
import { usePendingApprovals } from "./usePendingApprovals";

/** On every page but Campaign Operations: approvers see what waits for them. */
export default function PendingApprovalsNotice() {
  const { pending } = usePendingApprovals();
  const { pathname } = useLocation();
  // Closed until a new request arrives (the sidebar badge keeps the count).
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const newest = pending.reduce<string | null>((latest, row) => (!latest || row.requested_at > latest ? row.requested_at : latest), null);
  if (pending.length === 0 || pathname.startsWith("/campaigns")) return null;
  if (dismissedAt && newest && newest <= dismissedAt) return null;
  const names = [...new Set(pending.map((row) => campaignName(row.campaign_code)))];
  const first = pending[0].campaign_code;
  return (
    <Alert
      severity="warning"
      sx={{ mb: 2 }}
      onClose={() => setDismissedAt(newest)}
      action={
        <>
          <Button color="inherit" size="small" component={RouterLink} to={`/campaigns?campaign=${encodeURIComponent(first)}`}>
            Review
          </Button>
          <Button color="inherit" size="small" onClick={() => setDismissedAt(newest)} aria-label="Dismiss until a new request arrives">
            Dismiss
          </Button>
        </>
      }
    >
      <strong>
        {pending.length} campaign{pending.length === 1 ? " is" : "s are"} waiting for your approval:
      </strong>{" "}
      {names.join(", ")}.
    </Alert>
  );
}
