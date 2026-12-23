import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { getCampaignApprovals, getCampaignRunMode, type CampaignApproval } from "../../services/campaignService";
import { listOrderApprovals } from "../../services/orderApprovalService";
import { useAuth } from "../auth/useAuth";
import { PendingApprovalsContext } from "./usePendingApprovals";

const POLL_MS = 60_000;

/** One poll of the pending approval requests for the whole app (sidebar badges, notice, campaign and order pages). */
export default function PendingApprovalsProvider({ children }: { children: ReactNode }) {
  const { user, can } = useAuth();
  const isApprover = can("approver");
  const isOrderApprover = can("order_approver");
  const [orderPending, setOrderPending] = useState(0);
  const me = user?.user;
  const [rows, setRows] = useState<CampaignApproval[]>([]);
  const [mode, setMode] = useState<"DRY_RUN" | "LIVE" | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    if (!isApprover) return;
    getCampaignRunMode()
      .then((result) => setMode(result.dry_run ? "DRY_RUN" : "LIVE"))
      .catch(() => { /* without the mode, every pending request is listed */ });
  }, [isApprover]);

  useEffect(() => {
    if (!isApprover) return;
    let active = true;
    const load = () => {
      getCampaignApprovals("PENDING")
        .then((result) => { if (active) setRows(result); })
        .catch(() => { /* the connection banner reports an unreachable service */ });
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [isApprover, tick]);

  useEffect(() => {
    if (!isOrderApprover) return;
    let active = true;
    const load = () => {
      listOrderApprovals("PENDING")
        .then((result) => { if (active) setOrderPending(result.pending); })
        .catch(() => { /* the connection banner reports an unreachable service */ });
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [isOrderApprover, tick]);

  const value = useMemo(() => ({
    pending: isApprover
      ? rows
          .filter((row) => row.requested_by !== me)
          // A request of the other mode cannot be approved while the service runs in this one.
          .filter((row) => !mode || !row.run_mode || row.run_mode === mode)
          .sort((a, b) => a.requested_at.localeCompare(b.requested_at))
      : [],
    orderPending: isOrderApprover ? orderPending : 0,
    refresh,
  }), [isApprover, isOrderApprover, rows, orderPending, me, mode, refresh]);

  return <PendingApprovalsContext.Provider value={value}>{children}</PendingApprovalsContext.Provider>;
}
