import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  LinearProgress,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import ReplayOutlinedIcon from "@mui/icons-material/ReplayOutlined";
import DoNotDisturbOnOutlinedIcon from "@mui/icons-material/DoNotDisturbOnOutlined";
import SyncProblemOutlinedIcon from "@mui/icons-material/SyncProblemOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import { apiErrorMessage } from "../../services/inventoryService";
import {
  dismissOrderSyncFailure,
  getOrderSyncFailures,
  getTriageNotes,
  retryOrderSyncFailure,
  type FailedOrderSync,
  type FailedReturnSync,
  type FailureKind,
  type OrderSyncFailures,
  type RetryPolicy,
  type TriageNote,
} from "../../services/orderSyncService";
import { EmptyState, PanelHeader, StatCard } from "../inventory/shared";
import { formatDateTime, formatNumber } from "../inventory/format";
import { useAuth } from "../../app/auth/useAuth";
import RoleHint from "../../app/auth/RoleHint";
import SortableCell from "../../components/table/SortableCell";
import { useSort, type SortColumns, type SortDirection, type SortValue } from "../../components/table/useSort";

type Toast = { message: string; severity: "success" | "error" } | null;
type PendingRetry = { kind: FailureKind; id: number; title: string; effect: string } | null;
type PendingDismiss = { kind: FailureKind; id: number; label: string } | null;

const EVENT_LABEL: Record<string, string> = {
  ORDER_CONFIRMED: "Order confirmation",
  ORDER_CANCELLED: "Cancellation",
  ORDER_FULLY_PAID: "Payment",
};

const EVENT_EFFECT: Record<string, string> = {
  ORDER_CONFIRMED: "If it succeeds, ERPNext gets the submitted Sales Order and the stock is reserved.",
  ORDER_CANCELLED: "If it succeeds, the ERPNext Sales Order is cancelled (or closed) and the stock is released.",
};

const RETURN_STATUS_LABEL: Record<string, string> = {
  RETURNED: "Returned",
  REFUNDED_AND_RETURNED: "Returned and refunded",
  REFUNDED: "Refunded, goods kept",
};

const ROWS_PER_PAGE = 10;

interface FailureColumn<T> {
  label: string;
  /** Sortable when given. */
  sort?: (row: T) => SortValue;
  first?: SortDirection;
  align?: "right";
}

// "Needs attention" before "Retrying automatically".
const attentionFirst = (row: { auto_retry: boolean }) => (row.auto_retry ? 1 : 0);

const ORDER_COLUMNS: FailureColumn<FailedOrderSync>[] = [
  { label: "Saleor order", sort: (row) => row.saleor_order_number },
  { label: "Event", sort: (row) => EVENT_LABEL[row.event_type] ?? row.event_type },
  { label: "Error" },
  { label: "Attempts", sort: (row) => row.retry_count, first: "desc" },
  { label: "Last attempt", sort: (row) => row.updated_at, first: "desc" },
  { label: "State", sort: attentionFirst },
  { label: "Action", align: "right" },
];

const RETURN_COLUMNS: FailureColumn<FailedReturnSync>[] = [
  { label: "Sales Order", sort: (row) => row.erp_sales_order_id },
  { label: "In Saleor", sort: (row) => RETURN_STATUS_LABEL[row.saleor_status] ?? row.saleor_status },
  { label: "Error" },
  { label: "Attempts", sort: (row) => row.retry_count, first: "desc" },
  { label: "Last attempt", sort: (row) => row.updated_at, first: "desc" },
  { label: "State", sort: attentionFirst },
  { label: "Action", align: "right" },
];

function policyText(policy: RetryPolicy | undefined) {
  if (!policy) return "";
  if (policy.interval_minutes <= 0) return "Automatic retry is off: retry failures here.";
  return `Failures are retried automatically every ${policy.interval_minutes} minutes, up to ${policy.max_retries} times within ${policy.max_age_hours} hours. Older failures, and those that keep failing, wait for you here.`;
}

function RetryState({ auto }: { auto: boolean }) {
  return auto ? (
    <Chip size="small" color="info" variant="outlined" label="Retrying automatically" />
  ) : (
    <Chip size="small" color="warning" label="Needs attention" />
  );
}

function ErrorText({ text }: { text: string | null }) {
  if (!text) return <Typography variant="body2" sx={{ color: "text.secondary" }}>—</Typography>;
  return (
    <Tooltip title={text} placement="top-start">
      <Typography
        variant="body2"
        sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", maxWidth: 520 }}
      >
        {text}
      </Typography>
    </Tooltip>
  );
}

function FailureTable<T extends { id: number }>({
  title,
  description,
  rows,
  columns,
  renderRow,
  empty,
}: {
  title: string;
  description: string;
  rows: T[];
  columns: FailureColumn<T>[];
  renderRow: (row: T) => ReactNode;
  empty: string;
}) {
  const [page, setPage] = useState(0);
  const sortColumns = useMemo(
    () => Object.fromEntries(
      columns.filter((column) => column.sort).map((column) => [column.label, { value: column.sort!, first: column.first }]),
    ) as SortColumns<T, string>,
    [columns],
  );
  const sorter = useSort(rows, sortColumns, { onChange: () => setPage(0) });
  const lastPage = Math.max(0, Math.ceil(rows.length / ROWS_PER_PAGE) - 1);
  const shown = sorter.sorted.slice(Math.min(page, lastPage) * ROWS_PER_PAGE, (Math.min(page, lastPage) + 1) * ROWS_PER_PAGE);
  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <PanelHeader title={title} description={description} />
        {rows.length === 0 ? (
          <EmptyState>{empty}</EmptyState>
        ) : (
          <>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {columns.map((column) =>
                      column.sort ? (
                        <SortableCell key={column.label} sorter={sorter} column={column.label} align={column.align} sx={{ whiteSpace: "nowrap" }}>
                          {column.label}
                        </SortableCell>
                      ) : (
                        <TableCell key={column.label} align={column.align ?? "left"} sx={{ whiteSpace: "nowrap" }}>{column.label}</TableCell>
                      ),
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>{shown.map((row) => renderRow(row))}</TableBody>
              </Table>
            </TableContainer>
            {rows.length > ROWS_PER_PAGE && (
              <TablePagination
                component="div"
                count={rows.length}
                page={Math.min(page, lastPage)}
                onPageChange={(_, next) => setPage(next)}
                rowsPerPage={ROWS_PER_PAGE}
                rowsPerPageOptions={[ROWS_PER_PAGE]}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** What the Sync-failure triage agent wrote for recent alerts. Suggestions only: people decide and retry. */
function TriageNotes({ notes, error }: { notes: TriageNote[] | null; error: string | null }) {
  return (
    <Card variant="outlined" sx={{ mb: 2 }}>
      <CardContent>
        <PanelHeader
          title="AI triage notes"
          description="When a sync alert is raised, the triage agent reads the failure and writes a likely cause and a next step. Suggested by AI: check before acting."
        />
        {error && <Alert severity="warning">{error}</Alert>}
        {!error && notes && notes.length === 0 && <EmptyState>No triage notes yet. The agent writes one for each sync alert.</EmptyState>}
        {!error && notes && notes.length > 0 && (
          <Stack spacing={1.5} divider={<Box sx={{ borderTop: 1, borderColor: "divider" }} />}>
            {notes.map((note) => (
              <Box key={note.id}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5, flexWrap: "wrap", rowGap: 0.5 }}>
                  <SmartToyOutlinedIcon fontSize="small" color="action" aria-hidden />
                  <Typography variant="subtitle2" component="h3">{note.alert_title || "Sync alert"}</Typography>
                  <Typography variant="caption" color="text.secondary">{formatDateTime(note.created_at)}</Typography>
                  <Chip size="small" variant="outlined" label="Suggested by AI" />
                </Stack>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note.explanation}</Typography>
                <Tooltip title={<Box sx={{ whiteSpace: "pre-wrap" }}>{note.alert_text}</Box>}>
                  <Typography variant="caption" color="text.secondary" component="p" noWrap sx={{ mt: 0.5, maxWidth: 760, cursor: "help" }}>
                    Alert: {note.alert_text}
                  </Typography>
                </Tooltip>
              </Box>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

function retryOutcome(result: Record<string, unknown>): string {
  const status = String(result.status ?? "done").replace(/_/g, " ");
  const salesOrder = result.erpnext_sales_order_id ? ` (${String(result.erpnext_sales_order_id)})` : "";
  return `Retried: ${status}${salesOrder}.`;
}

export default function OrderSyncDashboard() {
  const [data, setData] = useState<OrderSyncFailures | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [pending, setPending] = useState<PendingRetry>(null);
  const canRetry = useAuth().can("operations");
  const [retrying, setRetrying] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [notes, setNotes] = useState<TriageNote[] | null>(null);
  const [dismissing, setDismissing] = useState<PendingDismiss>(null);
  const [dismissReason, setDismissReason] = useState("");
  const [dismissBusy, setDismissBusy] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getOrderSyncFailures()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((cause) => {
        if (!cancelled) setError(apiErrorMessage(cause, "Could not load the order sync failures."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    getTriageNotes()
      .then((result) => {
        if (cancelled) return;
        setNotes(result);
        setNotesError(null);
      })
      .catch((cause) => {
        if (!cancelled) setNotesError(apiErrorMessage(cause, "Could not load the AI triage notes."));
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const runRetry = async () => {
    if (!pending) return;
    setRetrying(true);
    try {
      const result = await retryOrderSyncFailure(pending.kind, pending.id);
      setToast({ message: `${pending.title.replace(/\?$/, "")}: ${retryOutcome(result)}`, severity: "success" });
    } catch (cause) {
      setToast({ message: apiErrorMessage(cause, "The retry failed."), severity: "error" });
    } finally {
      setRetrying(false);
      setPending(null);
      reload();
    }
  };

  const openDismiss = (target: NonNullable<PendingDismiss>) => {
    setDismissReason("");
    setDismissing(target);
  };

  const runDismiss = async () => {
    if (!dismissing) return;
    setDismissBusy(true);
    try {
      await dismissOrderSyncFailure(dismissing.kind, dismissing.id, dismissReason.trim());
      setToast({ message: `${dismissing.label}: dismissed.`, severity: "success" });
      setDismissing(null);
      reload();
    } catch (cause) {
      setToast({ message: apiErrorMessage(cause, "The failure could not be dismissed."), severity: "error" });
    } finally {
      setDismissBusy(false);
    }
  };

  const orders = data?.orders ?? [];
  const returns = data?.returns ?? [];
  const needAttention = [...orders, ...returns].filter((row) => !row.auto_retry).length;
  const autoRetrying = orders.length + returns.length - needAttention;
  const firstLoad = loading && !data;

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 0.5 }}>
        <SyncProblemOutlinedIcon color="primary" />
        <Typography variant="h4">Order Sync</Typography>
      </Stack>
      <Typography sx={{ color: "text.secondary", mb: 2, maxWidth: 980 }}>
        Saleor orders reach ERPNext on their own: confirmations, cancellations, payments, returns and refunds. This page lists
        what did not get through. {policyText(data?.retry_policy)}
      </Typography>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2, flexWrap: "wrap", rowGap: 1.5 }}>
        <StatCard label="Failed orders" loading={firstLoad} value={formatNumber(orders.length)} tone={orders.length ? "error" : undefined} hint="Confirmations and cancellations" />
        <StatCard label="Failed returns" loading={firstLoad} value={formatNumber(returns.length)} tone={returns.length ? "error" : undefined} hint="Returns and refunds" />
        <StatCard label="Retrying automatically" loading={firstLoad} value={formatNumber(autoRetrying)} hint="No action needed yet" />
        <StatCard label="Need attention" loading={firstLoad} value={formatNumber(needAttention)} tone={needAttention ? "warning" : "success"} hint={needAttention ? "Fix the cause, then retry" : "Nothing waiting for you"} />
      </Stack>

      <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 1 }}>
        <Button startIcon={<RefreshOutlinedIcon />} onClick={reload} disabled={loading}>
          Refresh
        </Button>
      </Stack>
      <RoleHint allowed={["operations"]} action="Retrying or dismissing a failed sync" />
      {loading && <LinearProgress sx={{ mb: 1 }} aria-label="Loading failures" />}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={reload}>Try again</Button>}>
          {error}
        </Alert>
      )}

      {data && (
        <>
          <FailureTable<FailedOrderSync>
            title="Orders"
            description="Saleor order events that did not create or cancel the ERPNext Sales Order. Hover over an error to read all of it."
            rows={orders}
            columns={ORDER_COLUMNS}
            empty="No failed orders. Every confirmed or cancelled Saleor order reached ERPNext."
            renderRow={(row) => (
              <TableRow key={row.id} hover>
                <TableCell sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>#{row.saleor_order_number ?? "?"}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{EVENT_LABEL[row.event_type] ?? row.event_type}</TableCell>
                <TableCell><ErrorText text={row.error_message} /></TableCell>
                <TableCell>{formatNumber(row.retry_count)} / {data.retry_policy.max_retries}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(row.updated_at)}</TableCell>
                <TableCell><RetryState auto={row.auto_retry} /></TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                  <Tooltip title={row.retryable ? "" : "Saleor resends this event itself"}>
                    <span>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<ReplayOutlinedIcon />}
                        disabled={!row.retryable || !canRetry}
                        onClick={() =>
                          setPending({
                            kind: "orders",
                            id: row.id,
                            title: `Retry order #${row.saleor_order_number ?? "?"}?`,
                            effect: EVENT_EFFECT[row.event_type] ?? "The event is processed again now.",
                          })
                        }
                      >
                        Retry
                      </Button>
                    </span>
                  </Tooltip>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<DoNotDisturbOnOutlinedIcon />}
                    disabled={!canRetry}
                    onClick={() => openDismiss({ kind: "orders", id: row.id, label: `Order #${row.saleor_order_number ?? "?"}` })}
                  >
                    Dismiss
                  </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            )}
          />
          <FailureTable<FailedReturnSync>
            title="Returns and refunds"
            description="Saleor returns or line refunds that did not become an ERPNext return Delivery Note or Credit Note."
            rows={returns}
            columns={RETURN_COLUMNS}
            empty="No failed returns. Every Saleor return and refund is recorded in ERPNext."
            renderRow={(row) => (
              <TableRow key={row.id} hover>
                <TableCell sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{row.erp_sales_order_id ?? "—"}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{RETURN_STATUS_LABEL[row.saleor_status] ?? row.saleor_status}</TableCell>
                <TableCell><ErrorText text={row.error_message} /></TableCell>
                <TableCell>{formatNumber(row.retry_count)} / {data.retry_policy.max_retries}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(row.updated_at)}</TableCell>
                <TableCell><RetryState auto={row.auto_retry} /></TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ReplayOutlinedIcon />}
                    disabled={!canRetry}
                    onClick={() =>
                      setPending({
                        kind: "returns",
                        id: row.id,
                        title: `Retry the return on ${row.erp_sales_order_id ?? "this order"}?`,
                        effect: "If it succeeds, ERPNext gets the return Delivery Note and Credit Note, and the refund is recorded.",
                      })
                    }
                  >
                    Retry
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<DoNotDisturbOnOutlinedIcon />}
                    disabled={!canRetry}
                    onClick={() => openDismiss({ kind: "returns", id: row.id, label: `Return on ${row.erp_sales_order_id ?? "this order"}` })}
                  >
                    Dismiss
                  </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            )}
          />
        </>
      )}

      <TriageNotes notes={notes} error={notesError} />

      <Dialog open={Boolean(pending)} onClose={() => (retrying ? undefined : setPending(null))} aria-labelledby="retry-title">
        <DialogTitle id="retry-title">{pending?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The service reads the order from Saleor again and repeats the sync now, whatever its age or attempt count.{" "}
            {pending?.effect} Fix the cause first (for example a missing warehouse mapping), or it fails again.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPending(null)} disabled={retrying}>Cancel</Button>
          <Button variant="contained" onClick={runRetry} disabled={retrying} startIcon={<ReplayOutlinedIcon />}>
            {retrying ? "Retrying…" : "Retry now"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(dismissing)} onClose={() => (dismissBusy ? undefined : setDismissing(null))} aria-labelledby="dismiss-title" fullWidth maxWidth="sm">
        <DialogTitle id="dismiss-title">Dismiss: {dismissing?.label}?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Use this when the sync cannot or need not succeed, for example when the order was deleted in Saleor or the
            record was fixed in ERPNext by hand. It leaves this list and the automatic retry; your name, the time and the
            reason are kept. If Saleor sends the event again, it is still processed.
          </DialogContentText>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={2}
            label="Reason"
            value={dismissReason}
            onChange={(event) => setDismissReason(event.target.value)}
            helperText="At least 5 characters, e.g. Order deleted in Saleor (test order)."
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDismissing(null)} disabled={dismissBusy}>Cancel</Button>
          <Button
            variant="contained"
            onClick={runDismiss}
            disabled={dismissBusy || dismissReason.trim().length < 5}
            startIcon={<DoNotDisturbOnOutlinedIcon />}
          >
            {dismissBusy ? "Dismissing…" : "Dismiss"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(toast)} autoHideDuration={8000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        {toast ? (
          <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ width: "100%" }}>
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
