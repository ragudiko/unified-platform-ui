import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import BuildOutlinedIcon from "@mui/icons-material/BuildOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import {
  apiErrorMessage,
  getReconcileRun,
  listReconcileRuns,
  runReconciliation,
  type MismatchDetail,
  type ReconcileRun,
  type ReconciliationSummary,
} from "../../services/inventoryService";
import { EmptyState, PanelHeader, StatCard, StatusChip } from "./shared";
import { formatDateTime, formatNumber } from "./format";
import { useAuth } from "../../app/auth/useAuth";
import RoleHint from "../../app/auth/RoleHint";
import SortableCell from "../../components/table/SortableCell";
import { useSort, type SortColumns } from "../../components/table/useSort";

const MISMATCH_SORT: SortColumns<MismatchDetail, "sku" | "warehouse" | "erpnext" | "saleor" | "difference" | "repaired"> = {
  sku: { value: (row) => row.item_code },
  warehouse: { value: (row) => row.erp_warehouse },
  erpnext: { value: (row) => row.expected_quantity, first: "desc" },
  saleor: { value: (row) => row.saleor_quantity, first: "desc" },
  // By size, either way: the biggest gaps first.
  difference: { value: (row) => (row.saleor_quantity === null ? null : Math.abs(row.expected_quantity - row.saleor_quantity)), first: "desc" },
  repaired: { value: (row) => row.repaired, first: "desc" },
};

export default function ReconciliationPanel({ onNotify, onChanged }: {
  onNotify: (message: string, severity?: "success" | "error") => void;
  onChanged: () => void;
}) {
  const [runs, setRuns] = useState<ReconcileRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);
  const [details, setDetails] = useState<ReconciliationSummary | null>(null);
  const [running, setRunning] = useState<"check" | "repair" | null>(null);
  const canRun = useAuth().can("operations");
  const [confirmRepair, setConfirmRepair] = useState(false);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [runsKey, setRunsKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listReconcileRuns(15)
      .then((result) => {
        if (cancelled) return;
        setRuns(result);
        setSelectedRunId((current) => current ?? result[0]?.id ?? null);
      })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); });
    return () => { cancelled = true; };
  }, [runsKey]);

  useEffect(() => {
    if (selectedRunId === null) return;
    let cancelled = false;
    getReconcileRun(selectedRunId)
      .then((run) => { if (!cancelled) { setDetails(run.details); setPage(0); } })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); });
    return () => { cancelled = true; };
  }, [selectedRunId]);

  const start = async (repair: boolean) => {
    setConfirmRepair(false);
    setRunning(repair ? "repair" : "check");
    setError(null);
    try {
      const summary = await runReconciliation(repair);
      onNotify(
        repair
          ? `Reconciliation finished: ${formatNumber(summary.repaired_entries)} Saleor stock levels repaired.`
          : `Reconciliation finished: ${summary.status}.`,
        summary.status === "FAILED" ? "error" : "success",
      );
      setRunsKey((key) => key + 1);
      setSelectedRunId(summary.run_id ?? null);
      onChanged();
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setRunning(null);
    }
  };

  const rows = useMemo(() => {
    const term = filter.trim().toLowerCase();
    const all = details?.mismatch_details ?? [];
    return term ? all.filter((r) => `${r.item_code} ${r.erp_warehouse}`.toLowerCase().includes(term)) : all;
  }, [details, filter]);
  const sorter = useSort(rows, MISMATCH_SORT, { onChange: () => setPage(0) });
  const rowsPerPage = 15;
  const drift = (details?.quantity_mismatched ?? 0) + (details?.missing_stock_entries ?? 0);

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <PanelHeader
            title="Reconciliation"
            description="Compares the stock ERPNext says Saleor should have (physical stock minus reservations from other open orders and the legacy hold; imported legacy orders don't count) with what Saleor shows. A check changes nothing; a repair writes the ERPNext figure to every Saleor stock level that differs and leaves the rest alone."
            actions={
              <>
                <Button
                  variant="outlined"
                  startIcon={running === "check" ? <CircularProgress size={16} /> : <FactCheckOutlinedIcon />}
                  onClick={() => void start(false)}
                  disabled={running !== null || !canRun}
                >
                  Run check
                </Button>
                <Button
                  variant="contained"
                  startIcon={running === "repair" ? <CircularProgress size={16} color="inherit" /> : <BuildOutlinedIcon />}
                  onClick={() => setConfirmRepair(true)}
                  disabled={running !== null || !canRun}
                >
                  Check and repair
                </Button>
              </>
            }
          />
          <RoleHint allowed={["operations"]} action="Running a check or repair" />
          {running && <Alert severity="info">Comparing every mapped stock level with Saleor. This takes a minute or two.</Alert>}
          {error && <Alert severity="error" sx={{ mt: running ? 1.5 : 0 }}>{error}</Alert>}

          {runs.length === 0 && !running ? (
            <EmptyState>No reconciliation has run yet. Run a check to compare ERPNext and Saleor.</EmptyState>
          ) : (
            <Stack direction="row" spacing={1} sx={{ mt: 2, overflowX: "auto", pb: 0.5 }}>
              {runs.map((run) => (
                <Chip
                  key={run.id}
                  clickable
                  onClick={() => setSelectedRunId(run.id)}
                  color={run.id === selectedRunId ? "primary" : "default"}
                  variant={run.id === selectedRunId ? "filled" : "outlined"}
                  label={`#${run.id} · ${run.status}${run.status === "REPAIRED" && run.repaired_entries ? ` ${formatNumber(run.repaired_entries)}` : ""} · ${run.trigger}${run.repair ? " (repair)" : ""} · ${formatDateTime(run.started_at)}`}
                />
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {details && (
        <>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ flexWrap: "wrap", rowGap: 1.5 }}>
            <StatCard label="Result" value={<StatusChip status={details.status} size="medium" />} />
            <StatCard label="Stock levels checked" value={formatNumber(details.warehouse_entries_checked)} hint={`${formatNumber(details.total_items)} items`} />
            <StatCard label="Matching" value={formatNumber(details.quantity_matched)} tone="success" hint="already correct, left unchanged" />
            <StatCard label="Different in Saleor" value={formatNumber(drift)} tone={drift ? "warning" : undefined} hint={details.repair ? `${formatNumber(details.repaired_entries)} repaired` : "not repaired (check only)"} />
            <StatCard label="Not in Saleor" value={formatNumber(details.missing_variants)} hint="ERPNext items with no Saleor variant" />
          </Stack>

          {details.failed_items > 0 && (
            <Alert severity="error">
              {formatNumber(details.failed_items)} items could not be checked: {details.failed_item_details.slice(0, 5).map((f) => `${f.item_code} (${f.error})`).join("; ")}
            </Alert>
          )}
          {details.unmapped_warehouses.length > 0 && (
            <Alert severity="info">Not compared (unmapped): {details.unmapped_warehouses.join(", ")}.</Alert>
          )}

          <Card>
            <CardContent>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1.5 }}>
                <Box>
                  <Typography variant="h6">
                    Stock levels that differed{drift > 0 ? ` (${formatNumber(drift)} of ${formatNumber(details.warehouse_entries_checked)})` : ""}
                  </Typography>
                  {drift > 0 && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      Only stock levels that differed when this run started are listed; the other {formatNumber(details.quantity_matched)} already matched.{" "}
                      {details.repair
                        ? `${formatNumber(details.repaired_entries)} of them were overwritten with the ERPNext figure in this run.`
                        : "This run was a check only and changed nothing. A later repair or sync may have fixed them; run a new check to see the current state."}
                    </Typography>
                  )}
                </Box>
                <TextField size="small" placeholder="Filter by SKU or warehouse" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }} sx={{ minWidth: 260 }} />
              </Stack>
              {rows.length === 0 ? (
                <EmptyState>{drift === 0 ? "Saleor matches ERPNext for every mapped stock level." : "No differences match this filter."}</EmptyState>
              ) : (
                <>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <SortableCell sorter={sorter} column="sku">SKU</SortableCell>
                          <SortableCell sorter={sorter} column="warehouse">ERPNext warehouse</SortableCell>
                          <SortableCell sorter={sorter} column="erpnext" align="right">ERPNext says</SortableCell>
                          <SortableCell sorter={sorter} column="saleor" align="right">Saleor had</SortableCell>
                          <SortableCell sorter={sorter} column="difference" align="right">Difference</SortableCell>
                          <SortableCell sorter={sorter} column="repaired">In this run</SortableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {sorter.sorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((row) => (
                          <TableRow key={`${row.item_code}-${row.erp_warehouse}`} hover>
                            <TableCell sx={{ fontFamily: "monospace" }}>{row.item_code}</TableCell>
                            <TableCell>{row.erp_warehouse}</TableCell>
                            <TableCell align="right">{formatNumber(row.expected_quantity)}</TableCell>
                            <TableCell align="right">{row.saleor_quantity === null ? "no stock row" : formatNumber(row.saleor_quantity)}</TableCell>
                            <TableCell align="right">
                              <Box component="span" sx={{ color: row.expected_quantity < (row.saleor_quantity ?? 0) ? "error.main" : "success.main", fontWeight: 600 }}>
                                {row.saleor_quantity === null ? "—" : `${row.expected_quantity - row.saleor_quantity > 0 ? "+" : ""}${formatNumber(row.expected_quantity - row.saleor_quantity)}`}
                              </Box>
                            </TableCell>
                            <TableCell>{row.repaired ? <Chip size="small" color="info" label="Repaired" /> : <Chip size="small" variant="outlined" label={details.repair ? "Not repaired" : "Found (check only)"} />}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    component="div"
                    count={rows.length}
                    page={page}
                    rowsPerPage={rowsPerPage}
                    rowsPerPageOptions={[rowsPerPage]}
                    onPageChange={(_, next) => setPage(next)}
                  />
                  {details.mismatch_details.length < drift && (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      Showing the first {formatNumber(details.mismatch_details.length)} of {formatNumber(drift)} differences.
                    </Typography>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={confirmRepair} onClose={() => setConfirmRepair(false)}>
        <DialogTitle>Repair Saleor stock from ERPNext?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Every mapped Saleor stock level that differs from ERPNext will be overwritten with the ERPNext figure. Products can become unavailable on the storefront if ERPNext shows no free stock for them.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmRepair(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void start(true)}>Repair Saleor stock</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
