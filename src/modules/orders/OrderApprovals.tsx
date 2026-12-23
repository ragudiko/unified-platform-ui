import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  LinearProgress,
  Link,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import { Link as RouterLink } from "react-router-dom";
import { useAuth } from "../../app/auth/useAuth";
import RoleHint from "../../app/auth/RoleHint";
import { usePendingApprovals } from "../../app/approvals/usePendingApprovals";
import { apiErrorMessage } from "../../services/inventoryService";
import { listOrderApprovals, type OrderApproval, type OrderApprovalList, type OrderApprovalStatus } from "../../services/orderApprovalService";
import { formatMoney } from "./format";
import OrderDecisionDialog, { type Decision } from "./OrderDecisionDialog";

const FILTERS: { value: OrderApprovalStatus | "ALL"; label: string }[] = [
  { value: "PENDING", label: "Waiting" },
  { value: "REJECTED", label: "Rejected" },
  { value: "APPROVED", label: "Approved" },
  { value: "ALL", label: "All" },
];

const STATUS_COLOR = { PENDING: "warning", APPROVED: "success", REJECTED: "error", CANCELLED: "default" } as const;
const STATUS_LABEL = { PENDING: "Waiting", APPROVED: "Approved", REJECTED: "Rejected", CANCELLED: "Cancelled" } as const;

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** High-value Saleor orders that wait as draft Sales Orders until approved (BR-WRK-04). */
export default function OrderApprovals() {
  const canDecide = useAuth().can("order_approver");
  const { refresh: refreshBadge } = usePendingApprovals();
  const [filter, setFilter] = useState<OrderApprovalStatus | "ALL">("PENDING");
  const [data, setData] = useState<OrderApprovalList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [target, setTarget] = useState<{ approval: OrderApproval; decision: Decision } | null>(null);
  const [toast, setToast] = useState<{ message: string; severity: "success" | "error" } | null>(null);

  const reload = useCallback(() => { setLoading(true); setReloadKey((key) => key + 1); }, []);

  useEffect(() => {
    let cancelled = false;
    listOrderApprovals(filter === "ALL" ? undefined : filter)
      .then((result) => { if (!cancelled) { setData(result); setError(null); } })
      .catch((cause) => { if (!cancelled) setError(apiErrorMessage(cause, "Could not load the order approvals.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [filter, reloadKey]);

  const rows = data?.approvals ?? [];
  const threshold = data?.threshold ?? 0;

  return (
    <Stack spacing={2}>
      <Typography sx={{ color: "text.secondary", maxWidth: 980 }}>
        {threshold > 0
          ? `Saleor orders of ${formatMoney(threshold)} or more wait here as draft Sales Orders: they reserve nothing in ERPNext and cannot be delivered until a UCP Order Approver approves them. Saleor keeps their stock allocated meanwhile.`
          : "Order approval is off (ORDER_APPROVAL_THRESHOLD = 0): every Saleor order is submitted in ERPNext straight away."}
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={filter}
          onChange={(_, value) => { if (value) { setLoading(true); setFilter(value); } }}
          aria-label="Approval status"
        >
          {FILTERS.map((item) => (
            <ToggleButton key={item.value} value={item.value}>
              {item.label}{item.value === "PENDING" && data ? ` (${data.pending})` : ""}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Button startIcon={<RefreshOutlinedIcon />} onClick={reload} disabled={loading}>Refresh</Button>
      </Stack>
      <RoleHint allowed={["order_approver"]} action="Approving or rejecting an order" />
      {loading && <LinearProgress aria-label="Loading approvals" />}
      {error && <Alert severity="error">{error}</Alert>}
      <Card>
        <TableContainer>
          <Table size="small" aria-label="Order approvals">
            <TableHead>
              <TableRow>
                <TableCell>Saleor order</TableCell>
                <TableCell>Sales Order</TableCell>
                <TableCell>Customer</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Waiting since</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Decision</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={8}>
                    <Typography sx={{ color: "text.secondary", py: 2, textAlign: "center" }}>
                      {filter === "PENDING" ? "No order is waiting for approval." : "No orders here."}
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>#{row.saleor_order_number}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {row.erp_sales_order_id
                      ? <Link component={RouterLink} to={`/orders/${encodeURIComponent(row.erp_sales_order_id)}`}>{row.erp_sales_order_id}</Link>
                      : "—"}
                  </TableCell>
                  <TableCell>{row.customer ?? "—"}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(row.amount)}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{when(row.created_at)}</TableCell>
                  <TableCell><Chip size="small" label={STATUS_LABEL[row.status]} color={STATUS_COLOR[row.status]} /></TableCell>
                  <TableCell sx={{ maxWidth: 320 }}>
                    {row.decided_by ? (
                      <Box>
                        <Typography variant="body2">{row.decided_by}, {when(row.decided_at)}</Typography>
                        {row.decision_comment && <Typography variant="body2" color="text.secondary">{row.decision_comment}</Typography>}
                        {row.status === "REJECTED" && <Typography variant="caption" color="error">Cancel it in Saleor.</Typography>}
                      </Box>
                    ) : "—"}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {row.status === "PENDING" && (
                      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                        <Button size="small" variant="contained" disabled={!canDecide} onClick={() => setTarget({ approval: row, decision: "approve" })}>Approve</Button>
                        <Button size="small" color="error" disabled={!canDecide} onClick={() => setTarget({ approval: row, decision: "reject" })}>Reject</Button>
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <OrderDecisionDialog
        approval={target?.approval ?? null}
        decision={target?.decision ?? "approve"}
        onClose={() => setTarget(null)}
        onDone={(message, severity) => {
          setToast({ message, severity });
          if (severity === "success") { setTarget(null); reload(); refreshBadge(); }
        }}
      />
      <Snackbar open={Boolean(toast)} autoHideDuration={8000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        {toast ? <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ width: "100%" }}>{toast.message}</Alert> : undefined}
      </Snackbar>
    </Stack>
  );
}
