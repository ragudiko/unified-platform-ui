import { useState } from "react";
import {
  Alert,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import {
  apiErrorMessage,
  previewInventorySnapshot,
  syncInventorySnapshot,
  type InventorySnapshotPreview,
  type InventorySnapshotSyncResult,
} from "../../services/inventoryService";
import NotSyncedItemsCard from "./NotSyncedItemsCard";
import { PanelHeader, StatCard, StatusChip } from "./shared";
import { formatNumber } from "./format";
import { useAuth } from "../../app/auth/useAuth";
import RoleHint from "../../app/auth/RoleHint";

export default function SnapshotSyncPanel({ onChanged }: { onChanged: () => void }) {
  const [preview, setPreview] = useState<InventorySnapshotPreview | null>(null);
  const [previewedAt, setPreviewedAt] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<InventorySnapshotSyncResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const canSync = useAuth().can("operations");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePreview = async () => {
    setLoadingPreview(true);
    setError(null);
    try {
      setPreview(await previewInventorySnapshot());
      setPreviewedAt(new Date().toLocaleString());
    } catch (cause) {
      setError(apiErrorMessage(cause, "Inventory operation failed. Please try again."));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSync = async () => {
    setConfirmOpen(false);
    setSyncing(true);
    setError(null);
    try {
      setSyncResult(await syncInventorySnapshot());
      onChanged();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Inventory operation failed. Please try again."));
    } finally {
      setSyncing(false);
    }
  };

  const reconciliation = syncResult?.reconciliation;
  const notSynced = syncResult ? [...syncResult.sync.failed_item_details, ...syncResult.sync.missing_variant_details] : [];

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <PanelHeader
            title="Full sync: ERPNext → Saleor"
            description="Day to day, every ERPNext stock movement updates Saleor within seconds. Use a full sync after importing data or changing warehouse mappings. Saleor receives physical stock minus stock reserved by other open orders and the stock held back from the legacy system, rounded down to whole units. Imported legacy orders, already delivered, do not reduce it."
            actions={
              <>
                <Button
                  variant="outlined"
                  startIcon={loadingPreview ? <CircularProgress size={16} /> : <RefreshOutlinedIcon />}
                  onClick={() => void handlePreview()}
                  disabled={loadingPreview || syncing}
                >
                  {loadingPreview ? "Loading…" : "Preview"}
                </Button>
                <Button
                  variant="contained"
                  startIcon={syncing ? <CircularProgress size={16} color="inherit" /> : <SyncOutlinedIcon />}
                  onClick={() => setConfirmOpen(true)}
                  disabled={!preview || loadingPreview || syncing || !canSync}
                >
                  {syncing ? "Syncing…" : "Sync to Saleor"}
                </Button>
              </>
            }
          />
          <RoleHint allowed={["operations"]} action="A full sync to Saleor" />
          {preview && (
            <>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ flexWrap: "wrap", rowGap: 1.5 }}>
                <StatCard label="ERPNext stock records" value={formatNumber(preview.total_bins_fetched)} />
                <StatCard label="Stock levels to send" value={formatNumber(preview.mapped_records)} hint={`${formatNumber(preview.items)} items · ${formatNumber(preview.mapped_warehouse_count)} warehouses`} />
                <StatCard label="Unmapped warehouses" value={formatNumber(preview.unmapped_warehouse_count)} tone={preview.unmapped_warehouse_count ? "warning" : undefined} />
                <StatCard label="Fractional stock rounded down" value={formatNumber(preview.fractional_quantities_rounded_down)} />
              </Stack>
              <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>Preview loaded {previewedAt}.</Typography>
              {preview.unmapped_warehouses.length > 0 && (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  Not sent to Saleor (no mapping): {preview.unmapped_warehouses.map((w) => `${w} (${formatNumber(preview.unmapped_bin_counts[w] ?? 0)})`).join(", ")}
                </Alert>
              )}
            </>
          )}
          {!preview && !error && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>Preview first to see what a full sync would send.</Typography>
          )}
          {syncing && <Alert severity="info" sx={{ mt: 2 }}>Syncing every mapped stock level and checking the result. This can take a few minutes; keep this page open.</Alert>}
          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </CardContent>
      </Card>

      {syncResult && (
        <>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ flexWrap: "wrap", rowGap: 1.5 }}>
            <StatCard label="Sync result" value={<StatusChip status={syncResult.overall_status} size="medium" />} />
            <StatCard
              label="Items synced"
              value={`${formatNumber(syncResult.sync.synced_items)} / ${formatNumber(syncResult.sync.total_items)}`}
              hint={notSynced.length ? `${formatNumber(notSynced.length)} not synced (listed below)` : "Every item synced"}
              tone={syncResult.sync.failed_items ? "error" : notSynced.length ? "warning" : undefined}
            />
            <StatCard label="Stock levels written" value={formatNumber(syncResult.sync.warehouse_entries_synced)} />
            <StatCard label="Still different after sync" value={formatNumber((reconciliation?.quantity_mismatched ?? 0) + (reconciliation?.missing_stock_entries ?? 0))} />
          </Stack>
          <SyncOutcome result={syncResult} />
          {notSynced.length > 0 && <NotSyncedItemsCard items={notSynced} />}
        </>
      )}

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <DialogTitle>Sync all ERPNext stock to Saleor?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Saleor stock for {formatNumber(preview?.mapped_records ?? 0)} item-warehouse combinations will be overwritten with the ERPNext figures, then checked.
            {preview?.unmapped_warehouse_count ? ` ${preview.unmapped_warehouse_count} unmapped warehouses are left out.` : ""}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button onClick={() => void handleSync()} variant="contained" disabled={syncing}>Start full sync</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function SyncOutcome({ result }: { result: InventorySnapshotSyncResult }) {
  const { sync, reconciliation } = result;
  const stillDifferent = (reconciliation?.quantity_mismatched ?? 0) + (reconciliation?.missing_stock_entries ?? 0);
  const missingUnits = sync.missing_variant_details.reduce((sum, item) => sum + item.sellable_quantity, 0);
  const lines: string[] = [];

  if (sync.failed_items > 0) {
    lines.push(`${formatNumber(sync.failed_items)} items could not be synced because of an error (see "Error" below). Run the full sync again; if they keep failing, check the Saleor connection.`);
  }
  if (sync.missing_variants > 0) {
    lines.push(
      `${formatNumber(sync.missing_variants)} ERPNext items are not in Saleor (no product variant with their SKU), so they cannot be stocked there. ` +
        (missingUnits > 0
          ? `They hold ${formatNumber(missingUnits)} sellable units that are not offered online; sync those items to Saleor first if they should sell online.`
          : "None of them has sellable stock in ERPNext, so nothing is missing online."),
    );
  }
  if (stillDifferent > 0) {
    lines.push(`${formatNumber(stillDifferent)} stock levels still differ from ERPNext after the sync; see the Reconciliation tab.`);
  }

  const severity = sync.failed_items > 0 || stillDifferent > 0 ? "error" : lines.length ? "warning" : "success";
  return (
    <Alert severity={severity}>
      <AlertTitle>
        {lines.length === 0
          ? "Saleor now matches ERPNext for every mapped stock level."
          : `${formatNumber(sync.synced_items)} of ${formatNumber(sync.total_items)} items synced${stillDifferent === 0 && sync.failed_items === 0 ? "; Saleor matches ERPNext for all of them" : ""}.`}
      </AlertTitle>
      {lines.map((line) => (
        <Typography key={line} variant="body2" sx={{ mt: 0.5 }}>{line}</Typography>
      ))}
    </Alert>
  );
}
