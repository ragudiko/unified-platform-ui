import { useEffect, useState } from "react";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  MenuItem,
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
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import {
  apiErrorMessage,
  listInventoryEvents,
  resyncItem,
  type InventoryEventsResponse,
  type ItemResyncResult,
} from "../../services/inventoryService";
import { EmptyState, PanelHeader, StatusChip } from "./shared";
import { visuallyHidden } from "../../components/a11y/visuallyHidden";
import { formatDateTime, formatNumber, formatSeconds } from "./format";
import { useAuth } from "../../app/auth/useAuth";
import SortableCell from "../../components/table/SortableCell";
import { useSortState, type SortDirection, type SortState } from "../../components/table/useSort";

type EventColumn = "when" | "status" | "source" | "sku" | "warehouse" | "quantity" | "latency";

const NEWEST_FIRST: SortState<EventColumn> = { key: "when", direction: "desc" };
const PAGE_SIZES = [25, 50, 100];

// The server sorts and pages the events (GET /api/inventory/events); this only
// says which way each column's first click goes.
const EVENT_SORT: Record<EventColumn, { first?: SortDirection }> = {
  when: { first: "desc" },
  status: {},
  source: {},
  sku: {},
  warehouse: {},
  quantity: { first: "desc" },
  latency: { first: "desc" },
};

const SOURCE_LABELS: Record<string, string> = {
  webhook: "ERPNext stock change",
  manual: "Item resync",
  manual_override: "Manual quantity",
  reconcile: "Reconciliation repair",
  snapshot: "Full sync",
  fulfillment: "Delivery (fulfilment)",
  order_cancel: "Saleor order cancelled",
};

export default function SyncActivityPanel({ onNotify, refreshKey }: {
  onNotify: (message: string, severity?: "success" | "info" | "error") => void;
  refreshKey: number;
}) {
  const [data, setData] = useState<InventoryEventsResponse | null>(null);
  const [status, setStatus] = useState("ALL");
  const canResync = useAuth().can("operations");
  const [itemFilter, setItemFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resyncCode, setResyncCode] = useState("");
  const [resyncing, setResyncing] = useState(false);
  const [resyncResult, setResyncResult] = useState<ItemResyncResult | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(PAGE_SIZES[0]);

  // A new filter, sort or page size starts again from the first page.
  const restart = () => {
    setLoading(true);
    setPage(0);
  };
  const sorter = useSortState(EVENT_SORT, { initial: NEWEST_FIRST, onChange: restart });
  const sort = sorter.sort ?? NEWEST_FIRST;

  // refreshKey (parent) and reloadKey (this panel) trigger a reload.
  useEffect(() => {
    let cancelled = false;
    listInventoryEvents({
      status: status === "ALL" ? undefined : status,
      item_code: itemFilter.trim() || undefined,
      limit: rowsPerPage,
      offset: page * rowsPerPage,
      sort: sort.key,
      direction: sort.direction,
    })
      .then((result) => { if (!cancelled) { setData(result); setError(null); } })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [status, itemFilter, page, rowsPerPage, sort.key, sort.direction, refreshKey, reloadKey]);

  const changeStatus = (value: string) => {
    setStatus(value);
    restart();
  };

  const reload = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const handleResync = async (itemCode: string) => {
    const code = itemCode.trim();
    if (!code) return;
    setResyncing(true);
    setResyncResult(null);
    try {
      const result = await resyncItem(code);
      setResyncResult(result);
      const total = result.changed + result.unchanged;
      if (result.status === "updated") {
        onNotify(`${code}: ${formatNumber(result.changed)} of ${formatNumber(total)} Saleor stock levels updated from ERPNext.`);
      } else if (result.status === "unchanged") {
        onNotify(`${code}: already in sync. All ${formatNumber(total)} Saleor stock levels match ERPNext; nothing was changed.`, "info");
      } else {
        onNotify(`${code}: no stock in any mapped warehouse; nothing to sync.`, "info");
      }
      reload();
    } catch (cause) {
      onNotify(apiErrorMessage(cause), "error");
    } finally {
      setResyncing(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <PanelHeader
            title="Resync one item"
            description="Compares the item's ERPNext stock in every mapped warehouse with Saleor and writes only the levels that differ. Use it after fixing a failure listed below."
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField
              size="small"
              label="SKU (ERPNext item code)"
              value={resyncCode}
              onChange={(e) => setResyncCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void handleResync(resyncCode); }}
              sx={{ minWidth: 280 }}
            />
            <Button
              variant="contained"
              startIcon={resyncing ? <CircularProgress size={16} color="inherit" /> : <SyncOutlinedIcon />}
              onClick={() => void handleResync(resyncCode)}
              disabled={resyncing || !resyncCode.trim() || !canResync}
            >
              Resync item
            </Button>
          </Stack>
          {resyncResult && (
            <ResyncOutcome result={resyncResult} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <PanelHeader
            title="Sync activity"
            description="Every attempt to update Saleor stock from ERPNext. ERPNext retries a failed stock-change call five times with back-off; anything still missed is repaired by reconciliation."
            actions={
              <Button variant="outlined" startIcon={loading ? <CircularProgress size={16} /> : <RefreshOutlinedIcon />} onClick={reload} disabled={loading}>
                Refresh
              </Button>
            }
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
            <TextField select size="small" label="Status" value={status} onChange={(e) => changeStatus(e.target.value)} sx={{ minWidth: 160 }}>
              <MenuItem value="ALL">All</MenuItem>
              <MenuItem value="FAILED">Failed</MenuItem>
              <MenuItem value="SYNCED">Synced</MenuItem>
              <MenuItem value="SKIPPED">Skipped</MenuItem>
            </TextField>
            <TextField size="small" label="SKU" value={itemFilter} onChange={(e) => { setItemFilter(e.target.value); restart(); }} sx={{ minWidth: 220 }} />
          </Stack>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {status !== "FAILED" && (data?.last_24h.counts.FAILED ?? 0) > 0 && (
            <Alert
              severity="warning"
              sx={{ mb: 2 }}
              action={<Button color="inherit" size="small" onClick={() => changeStatus("FAILED")}>Show failures</Button>}
            >
              {formatNumber(data?.last_24h.counts.FAILED ?? 0)} stock syncs failed in the last 24 hours.
            </Alert>
          )}
          {data && data.total === 0 ? (
            <EmptyState>{status === "FAILED" ? "No failed stock syncs. ERPNext and Saleor are in step." : "No sync events match these filters."}</EmptyState>
          ) : data ? (
            <TableContainer sx={{ opacity: loading ? 0.6 : 1, transition: "opacity 0.2s" }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <SortableCell sorter={sorter} column="when">When</SortableCell>
                    <SortableCell sorter={sorter} column="status">Status</SortableCell>
                    <SortableCell sorter={sorter} column="source">Source</SortableCell>
                    <SortableCell sorter={sorter} column="sku">SKU</SortableCell>
                    <SortableCell sorter={sorter} column="warehouse">ERPNext warehouse</SortableCell>
                    <SortableCell sorter={sorter} column="quantity" align="right">Saleor qty</SortableCell>
                    <SortableCell sorter={sorter} column="latency" align="right">Latency</SortableCell>
                    <TableCell>Detail</TableCell>
                    <TableCell><Box component="span" sx={visuallyHidden}>Actions</Box></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.events.map((event) => (
                    <TableRow key={event.id} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(event.created_at)}</TableCell>
                      <TableCell><StatusChip status={event.status} /></TableCell>
                      <TableCell>{SOURCE_LABELS[event.source] ?? event.source}</TableCell>
                      <TableCell sx={{ fontFamily: "monospace" }}>{event.item_code}</TableCell>
                      <TableCell>{event.erp_warehouse_id ?? "all mapped"}</TableCell>
                      <TableCell align="right">{formatNumber(event.saleor_quantity)}</TableCell>
                      <TableCell align="right">{formatSeconds(event.latency_seconds)}</TableCell>
                      <TableCell sx={{ maxWidth: 320 }}>
                        {event.error_message && (
                          <Tooltip title={event.error_message}>
                            <Typography variant="body2" noWrap sx={{ color: event.status === "FAILED" ? "error.main" : "text.secondary" }}>
                              {event.error_message}
                            </Typography>
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell align="right">
                        {event.status === "FAILED" && (
                          <Button size="small" onClick={() => void handleResync(event.item_code)} disabled={resyncing || !canResync}>
                            Resync
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={data.total}
                page={page}
                onPageChange={(_, next: number) => { setLoading(true); setPage(next); }}
                rowsPerPage={rowsPerPage}
                rowsPerPageOptions={PAGE_SIZES}
                onRowsPerPageChange={(e) => { setRowsPerPage(Number(e.target.value)); restart(); }}
              />
            </TableContainer>
          ) : (
            <Stack sx={{ alignItems: "center", py: 5 }}><CircularProgress size={28} /></Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

function ResyncOutcome({ result }: { result: ItemResyncResult }) {
  const total = result.changed + result.unchanged;
  if (result.status === "skipped") {
    return (
      <Alert severity="info" sx={{ mt: 2 }}>
        <AlertTitle>{result.item_code}: nothing to sync</AlertTitle>
        The item has no stock record in any mapped ERPNext warehouse, and Saleor holds no stock for it in a mapped warehouse.
      </Alert>
    );
  }
  if (result.status === "unchanged") {
    return (
      <Alert severity="info" sx={{ mt: 2 }}>
        <AlertTitle>{result.item_code}: already in sync</AlertTitle>
        All {formatNumber(total)} Saleor stock levels already match ERPNext. Nothing was changed.
      </Alert>
    );
  }
  const changes = result.warehouses.filter((w) => w.changed);
  return (
    <Alert severity="success" sx={{ mt: 2 }}>
      <AlertTitle>
        {result.item_code}: {formatNumber(result.changed)} of {formatNumber(total)} stock levels updated
      </AlertTitle>
      {changes.map((w) => (
        <Typography key={w.erp_warehouse} variant="body2">
          {w.erp_warehouse}: {w.previous_quantity === null ? "no stock row" : formatNumber(w.previous_quantity)} → {formatNumber(w.saleor_quantity)}
        </Typography>
      ))}
      {result.unchanged > 0 && (
        <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
          The other {formatNumber(result.unchanged)} already matched ERPNext and were left unchanged.
        </Typography>
      )}
    </Alert>
  );
}
