import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Snackbar, Stack, Tab, Tabs, Typography } from "@mui/material";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import {
  getWarehouseOverview,
  listInventoryEvents,
  listReconcileRuns,
  type InventoryEventsResponse,
  type ReconcileRun,
} from "../../services/inventoryService";
import InsightsPanel from "./InsightsPanel";
import ReconciliationPanel from "./ReconciliationPanel";
import SnapshotSyncPanel from "./SnapshotSyncPanel";
import SyncActivityPanel from "./SyncActivityPanel";
import WarehouseMappingsPanel from "./WarehouseMappingsPanel";
import { StatCard, StatusChip } from "./shared";
import { formatDateTime, formatNumber, formatSeconds } from "./format";

type TabKey = "insights" | "activity" | "reconciliation" | "warehouses" | "full-sync";
type Toast = { message: string; severity: "success" | "info" | "error" } | null;

// NFR-P03: ERPNext stock changes reach Saleor within 60 seconds.
const LATENCY_TARGET_SECONDS = 60;

export default function InventoryDashboard() {
  const [tab, setTab] = useState<TabKey>("insights");
  const [toast, setToast] = useState<Toast>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [events, setEvents] = useState<InventoryEventsResponse | null>(null);
  const [lastRun, setLastRun] = useState<ReconcileRun | null>(null);
  const [mapped, setMapped] = useState<{ mapped: number; unmappedWithStock: number } | null>(null);
  const [kpiLoading, setKpiLoading] = useState(true);

  const notify = useCallback((message: string, severity: "success" | "info" | "error" = "success") => setToast({ message, severity }), []);
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([listInventoryEvents({ limit: 1 }), listReconcileRuns(1), getWarehouseOverview()]).then(([ev, runs, wh]) => {
      if (cancelled) return;
      if (ev.status === "fulfilled") setEvents(ev.value);
      if (runs.status === "fulfilled") setLastRun(runs.value[0] ?? null);
      if (wh.status === "fulfilled") setMapped({ mapped: wh.value.mapped_count, unmappedWithStock: wh.value.unmapped_with_stock.length });
      setKpiLoading(false);
    });
    return () => { cancelled = true; };
  }, [refreshKey]);

  const failed24h = events?.last_24h.counts.FAILED ?? 0;
  const synced24h = events?.last_24h.counts.SYNCED ?? 0;
  const p95 = events?.last_24h.webhook_latency_seconds.p95 ?? null;

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 0.5 }}>
        <Inventory2OutlinedIcon color="primary" />
        <Typography variant="h4">Inventory Operations</Typography>
      </Stack>
      <Typography sx={{ color: "text.secondary", mb: 2 }}>
        ERPNext owns stock. Stock movements update Saleor automatically, Saleor orders reserve stock in ERPNext, and ERPNext deliveries are recorded as Saleor fulfilments.
      </Typography>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2, flexWrap: "wrap", rowGap: 1.5 }}>
        <StatCard
          label="Warehouses synced"
          loading={kpiLoading && !mapped}
          value={formatNumber(mapped?.mapped)}
          hint={mapped?.unmappedWithStock ? `${mapped.unmappedWithStock} with stock not mapped` : "All stocked warehouses mapped"}
          tone={mapped?.unmappedWithStock ? "warning" : undefined}
        />
        <StatCard
          label="Last reconciliation"
          loading={kpiLoading && !lastRun}
          value={lastRun ? <StatusChip status={lastRun.status} size="medium" /> : "Never run"}
          hint={lastRun ? formatDateTime(lastRun.finished_at ?? lastRun.started_at) : undefined}
        />
        <StatCard
          label="Stock updates (24 h)"
          loading={kpiLoading && !events}
          value={formatNumber(synced24h)}
          hint={failed24h ? `${formatNumber(failed24h)} failed` : "No failures"}
          tone={failed24h ? "error" : undefined}
        />
        <StatCard
          label="ERPNext → Saleor time (p95)"
          loading={kpiLoading && !events}
          value={formatSeconds(p95)}
          hint={p95 === null ? "No stock changes measured yet" : `Target under ${LATENCY_TARGET_SECONDS} s`}
          tone={p95 === null ? undefined : p95 <= LATENCY_TARGET_SECONDS ? "success" : "error"}
        />
      </Stack>

      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}>
        <Tabs value={tab} onChange={(_, value: TabKey) => setTab(value)} variant="scrollable" allowScrollButtonsMobile>
          <Tab value="insights" label="Insights" />
          <Tab value="activity" label="Sync activity" />
          <Tab value="reconciliation" label="Reconciliation" />
          <Tab value="warehouses" label="Warehouse mappings" />
          <Tab value="full-sync" label="Full sync" />
        </Tabs>
      </Box>

      {tab === "insights" && <InsightsPanel />}
      {tab === "activity" && <SyncActivityPanel onNotify={notify} refreshKey={refreshKey} />}
      {tab === "reconciliation" && <ReconciliationPanel onNotify={notify} onChanged={refresh} />}
      {tab === "warehouses" && <WarehouseMappingsPanel onNotify={(m, s) => { notify(m, s); refresh(); }} />}
      {tab === "full-sync" && <SnapshotSyncPanel onChanged={refresh} />}

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={6000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        {toast ? (
          <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ width: "100%" }}>
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
