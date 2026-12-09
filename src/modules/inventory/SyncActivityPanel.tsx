import { useEffect, useState } from "react";
import {
  Alert,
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
import { formatDateTime, formatNumber, formatSeconds } from "./format";

const SOURCE_LABELS: Record<string, string> = {
  webhook: "ERPNext stock change",
  manual: "Item resync",
  manual_override: "Manual quantity",
  reconcile: "Reconciliation repair",
  snapshot: "Full sync",
  fulfillment: "Delivery (fulfilment)",
};

export default function SyncActivityPanel({ onNotify, refreshKey }: {
  onNotify: (message: string, severity?: "success" | "error") => void;
  refreshKey: number;
}) {
  const [data, setData] = useState<InventoryEventsResponse | null>(null);
  const [status, setStatus] = useState("FAILED");
  const [itemFilter, setItemFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resyncCode, setResyncCode] = useState("");
  const [resyncing, setResyncing] = useState(false);
  const [resyncResult, setResyncResult] = useState<ItemResyncResult | null>(null);

  // refreshKey (parent) and reloadKey (this panel) trigger a reload.
  useEffect(() => {
    let cancelled = false;
    listInventoryEvents({
      status: status === "ALL" ? undefined : status,
      item_code: itemFilter.trim() || undefined,
      limit: 200,
    })
      .then((result) => { if (!cancelled) { setData(result); setError(null); } })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [status, itemFilter, refreshKey, reloadKey]);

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
      onNotify(`${code}: ${result.warehouses.length} Saleor stock levels updated from ERPNext.`);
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
            description="Reads the item's current stock in every mapped ERPNext warehouse and writes it to Saleor. Use it after fixing a failure listed below."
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
              disabled={resyncing || !resyncCode.trim()}
            >
              Resync item
            </Button>
          </Stack>
          {resyncResult && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {resyncResult.item_code}: {resyncResult.warehouses.map((w) => `${w.erp_warehouse} → ${formatNumber(w.saleor_quantity)}`).join(", ") || "no mapped stock"}
            </Alert>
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
            <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 160 }}>
              <MenuItem value="FAILED">Failed</MenuItem>
              <MenuItem value="SYNCED">Synced</MenuItem>
              <MenuItem value="SKIPPED">Skipped</MenuItem>
              <MenuItem value="ALL">All</MenuItem>
            </TextField>
            <TextField size="small" label="SKU" value={itemFilter} onChange={(e) => setItemFilter(e.target.value)} sx={{ minWidth: 220 }} />
          </Stack>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {data && data.events.length === 0 ? (
            <EmptyState>{status === "FAILED" ? "No failed stock syncs. ERPNext and Saleor are in step." : "No sync events match these filters."}</EmptyState>
          ) : data ? (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>When</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Source</TableCell>
                    <TableCell>SKU</TableCell>
                    <TableCell>ERPNext warehouse</TableCell>
                    <TableCell align="right">Saleor qty</TableCell>
                    <TableCell align="right">Latency</TableCell>
                    <TableCell>Detail</TableCell>
                    <TableCell />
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
                          <Button size="small" onClick={() => void handleResync(event.item_code)} disabled={resyncing}>
                            Resync
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Stack sx={{ alignItems: "center", py: 5 }}><CircularProgress size={28} /></Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
