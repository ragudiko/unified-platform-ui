import { useEffect, useState } from "react";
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
  IconButton,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import AutoFixHighOutlinedIcon from "@mui/icons-material/AutoFixHighOutlined";
import LinkOffOutlinedIcon from "@mui/icons-material/LinkOffOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import {
  apiErrorMessage,
  applyWarehouseSuggestions,
  deleteWarehouseMapping,
  getWarehouseOverview,
  saveWarehouseMapping,
  type ErpWarehouseRow,
  type WarehouseOverview,
} from "../../services/inventoryService";
import { EmptyState, PanelHeader } from "./shared";
import { visuallyHidden } from "../../components/a11y/visuallyHidden";
import { formatNumber } from "./format";
import { useAuth } from "../../app/auth/useAuth";
import RoleHint from "../../app/auth/RoleHint";
import SortableCell from "../../components/table/SortableCell";
import { useSort, type SortColumns } from "../../components/table/useSort";

const NO_WAREHOUSES: ErpWarehouseRow[] = [];

function mappingState(row: ErpWarehouseRow): string {
  if (row.mapping?.saleor_warehouse_missing) return "Saleor warehouse missing";
  if (row.mapping) return "Mapped";
  if (row.suggested_saleor_warehouse) return "Suggested";
  return "Not synced";
}

const WAREHOUSE_SORT: SortColumns<ErpWarehouseRow, "erpnext" | "items" | "saleor" | "status"> = {
  erpnext: { value: (row) => row.erp_warehouse_id },
  items: { value: (row) => row.stocked_item_count, first: "desc" },
  saleor: { value: (row) => row.mapping?.saleor_warehouse_name ?? null },
  status: { value: mappingState },
};

export default function WarehouseMappingsPanel({ onNotify }: { onNotify: (message: string, severity?: "success" | "error") => void }) {
  const [overview, setOverview] = useState<WarehouseOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyRow, setBusyRow] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const canEdit = useAuth().can("admin");
  const [unmapTarget, setUnmapTarget] = useState<ErpWarehouseRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sorter = useSort(overview?.erp_warehouses ?? NO_WAREHOUSES, WAREHOUSE_SORT);

  useEffect(() => {
    let cancelled = false;
    getWarehouseOverview()
      .then((result) => { if (!cancelled) { setOverview(result); setError(null); } })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const reload = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const suggestions = overview?.erp_warehouses.filter((row) => row.suggested_saleor_warehouse) ?? [];
  const takenSaleorIds = new Set(
    overview?.erp_warehouses.flatMap((row) => (row.mapping ? [row.mapping.saleor_warehouse_id] : [])) ?? [],
  );

  const handleMap = async (row: ErpWarehouseRow, saleorWarehouseId: string) => {
    setBusyRow(row.erp_warehouse_id);
    try {
      await saveWarehouseMapping(row.erp_warehouse_id, saleorWarehouseId);
      onNotify(`Mapped ${row.erp_warehouse_id}.`);
      reload();
    } catch (cause) {
      onNotify(apiErrorMessage(cause), "error");
    } finally {
      setBusyRow(null);
    }
  };

  const handleUnmap = async () => {
    const row = unmapTarget;
    setUnmapTarget(null);
    if (!row) return;
    setBusyRow(row.erp_warehouse_id);
    try {
      await deleteWarehouseMapping(row.erp_warehouse_id);
      onNotify(`Removed the Saleor mapping for ${row.erp_warehouse_id}.`);
      reload();
    } catch (cause) {
      onNotify(apiErrorMessage(cause), "error");
    } finally {
      setBusyRow(null);
    }
  };

  const handleApplySuggestions = async () => {
    setApplying(true);
    try {
      const result = await applyWarehouseSuggestions();
      onNotify(
        `Mapped ${result.applied.length} warehouse${result.applied.length === 1 ? "" : "s"}` +
          (result.skipped.length ? `; ${result.skipped.length} skipped.` : "."),
        result.skipped.length ? "error" : "success",
      );
      reload();
    } catch (cause) {
      onNotify(apiErrorMessage(cause), "error");
    } finally {
      setApplying(false);
    }
  };

  return (
    <Card>
      <CardContent>
        <PanelHeader
          title="Warehouse mappings"
          description="Each ERPNext warehouse that sells online needs exactly one Saleor warehouse. Stock in unmapped warehouses is not sent to Saleor, and Saleor order lines allocated to an unmapped Saleor warehouse cannot be transferred to ERPNext."
          actions={
            <>
              <Button
                variant="outlined"
                startIcon={loading ? <CircularProgress size={16} /> : <RefreshOutlinedIcon />}
                onClick={reload}
                disabled={loading}
              >
                Refresh
              </Button>
              <Button
                variant="contained"
                startIcon={applying ? <CircularProgress size={16} color="inherit" /> : <AutoFixHighOutlinedIcon />}
                onClick={() => void handleApplySuggestions()}
                disabled={applying || loading || suggestions.length === 0 || !canEdit}
              >
                Map {suggestions.length || ""} matching
              </Button>
            </>
          }
        />
        <RoleHint allowed={["admin"]} action="Changing warehouse mappings" />

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {overview && overview.unmapped_with_stock.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {overview.unmapped_with_stock.length} ERPNext warehouse{overview.unmapped_with_stock.length === 1 ? " holds" : "s hold"} stock but {overview.unmapped_with_stock.length === 1 ? "is" : "are"} not mapped: {overview.unmapped_with_stock.join(", ")}.
          </Alert>
        )}

        {!overview && loading ? (
          <Stack sx={{ alignItems: "center", py: 5 }}><CircularProgress size={28} /></Stack>
        ) : overview && overview.erp_warehouses.length === 0 ? (
          <EmptyState>No ERPNext warehouses found.</EmptyState>
        ) : overview ? (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <SortableCell sorter={sorter} column="erpnext">ERPNext warehouse</SortableCell>
                  <SortableCell sorter={sorter} column="items" align="right">Items in stock</SortableCell>
                  <SortableCell sorter={sorter} column="saleor" sx={{ minWidth: 260 }}>Saleor warehouse</SortableCell>
                  <SortableCell sorter={sorter} column="status">Status</SortableCell>
                  <TableCell align="right"><Box component="span" sx={visuallyHidden}>Actions</Box></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sorter.sorted.map((row) => {
                  const busy = busyRow === row.erp_warehouse_id;
                  const selected = row.mapping?.saleor_warehouse_id ?? "";
                  return (
                    <TableRow key={row.erp_warehouse_id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.erp_warehouse_id}</Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{formatNumber(row.bin_count)} stock records</Typography>
                      </TableCell>
                      <TableCell align="right">{formatNumber(row.stocked_item_count)}</TableCell>
                      <TableCell>
                        <Select
                          size="small"
                          fullWidth
                          displayEmpty
                          inputProps={{ "aria-label": `Saleor warehouse for ${row.erp_warehouse_id}` }}
                          value={selected}
                          disabled={busy || !canEdit}
                          onChange={(event) => {
                            if (event.target.value && event.target.value !== selected) void handleMap(row, event.target.value);
                          }}
                          renderValue={(value) =>
                            value
                              ? overview.saleor_warehouses.find((w) => w.id === value)?.name ?? "Missing in Saleor"
                              : <Typography variant="body2" component="span" sx={{ color: "text.secondary" }}>Not mapped</Typography>
                          }
                        >
                          {overview.saleor_warehouses.map((warehouse) => (
                            <MenuItem key={warehouse.id} value={warehouse.id} disabled={takenSaleorIds.has(warehouse.id) && warehouse.id !== selected}>
                              {warehouse.name}
                              {warehouse.isPrivate ? " (private)" : ""}
                            </MenuItem>
                          ))}
                        </Select>
                      </TableCell>
                      <TableCell>
                        {busy ? (
                          <CircularProgress size={16} />
                        ) : row.mapping?.saleor_warehouse_missing ? (
                          <Chip size="small" color="error" label="Saleor warehouse missing" />
                        ) : row.mapping ? (
                          <Stack direction="row" spacing={0.5}>
                            <Chip size="small" color="success" label="Mapped" />
                            {row.mapping.saleor_is_private && (
                              <Tooltip title="Private Saleor warehouses are hidden from the storefront.">
                                <Chip size="small" color="warning" variant="outlined" label="Private" />
                              </Tooltip>
                            )}
                          </Stack>
                        ) : row.suggested_saleor_warehouse ? (
                          <Chip size="small" color="info" variant="outlined" label={`Suggested: ${row.suggested_saleor_warehouse.name}`} />
                        ) : (
                          <Chip size="small" variant="outlined" label="Not synced" />
                        )}
                      </TableCell>
                      <TableCell align="right">
                        {row.mapping && (
                          <Tooltip title="Remove mapping">
                            <span>
                              <IconButton size="small" onClick={() => setUnmapTarget(row)} disabled={busy || !canEdit} aria-label={`Remove mapping for ${row.erp_warehouse_id}`}>
                                <LinkOffOutlinedIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        ) : null}
      </CardContent>

      <Dialog open={Boolean(unmapTarget)} onClose={() => setUnmapTarget(null)}>
        <DialogTitle>Remove this mapping?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Stock in {unmapTarget?.erp_warehouse_id} will stop syncing to Saleor. The stock already in Saleor stays as it is until the warehouse is mapped again.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUnmapTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => void handleUnmap()}>Remove mapping</Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
