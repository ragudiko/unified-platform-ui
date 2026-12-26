import api from "./api";

// ---------------------------------------------------------------- snapshot

export interface InventorySnapshotPreview {
  total_bins_fetched: number;
  mapped_records: number;
  items: number;
  mapped_warehouse_count: number;
  unmapped_warehouses: string[];
  unmapped_warehouse_count: number;
  unmapped_bin_counts: Record<string, number>;
  fractional_quantities_rounded_down: number;
}

export interface MismatchDetail {
  item_code: string;
  erp_warehouse: string;
  expected_quantity: number;
  saleor_quantity: number | null;
  repaired: boolean;
}

export interface ReconciliationSummary {
  run_id?: number;
  status: "MATCH" | "MISMATCH" | "REPAIRED" | "FAILED" | string;
  repair: boolean;
  total_items: number;
  warehouse_entries_checked: number;
  quantity_matched: number;
  quantity_mismatched: number;
  missing_stock_entries: number;
  repaired_entries: number;
  missing_variants: number;
  failed_items: number;
  unmapped_warehouses: string[];
  mismatch_details: MismatchDetail[];
  missing_variant_details: { item_code: string }[];
  failed_item_details: { item_code: string; error: string }[];
}

/** An item a full sync did not write to Saleor. */
export interface NotSyncedItem {
  item_code: string;
  /** "not_in_saleor": no variant with this SKU in the channel; "failed": an error. */
  reason: "not_in_saleor" | "failed" | string;
  error: string;
  /** Mapped warehouses the item has ERPNext stock records in. */
  stock_levels: number;
  /** Units Saleor would have offered across those warehouses. */
  sellable_quantity: number;
}

export interface InventorySnapshotSyncResult {
  snapshot: {
    total_bins_fetched: number;
    mapped_records: number;
    unmapped_warehouses: string[];
  };
  sync: {
    total_items: number;
    synced_items: number;
    missing_variants: number;
    failed_items: number;
    warehouse_entries_synced: number;
    fractional_quantities_rounded_down: number;
    missing_variant_details: NotSyncedItem[];
    failed_item_details: NotSyncedItem[];
  };
  reconciliation: ReconciliationSummary;
  overall_status: "SUCCESS" | "FAILED" | string;
}

export async function previewInventorySnapshot(): Promise<InventorySnapshotPreview> {
  const response = await api.get<InventorySnapshotPreview>("/sync/inventory/preview", { timeout: 600_000 });
  return response.data;
}

export async function syncInventorySnapshot(): Promise<InventorySnapshotSyncResult> {
  const response = await api.post<InventorySnapshotSyncResult>("/sync/inventory/snapshot", {}, { timeout: 900_000 });
  return response.data;
}

// ---------------------------------------------------------- warehouses

export interface SaleorWarehouse {
  id: string;
  name: string;
  isPrivate: boolean;
}

export interface ErpWarehouseRow {
  erp_warehouse_id: string;
  bin_count: number;
  stocked_item_count: number;
  mapping: {
    saleor_warehouse_id: string;
    saleor_warehouse_name: string | null;
    saleor_is_private: boolean | null;
    saleor_warehouse_missing: boolean;
  } | null;
  suggested_saleor_warehouse: { id: string; name: string } | null;
}

export interface WarehouseOverview {
  erp_warehouses: ErpWarehouseRow[];
  saleor_warehouses: SaleorWarehouse[];
  mapped_count: number;
  unmapped_with_stock: string[];
}

export async function getWarehouseOverview(): Promise<WarehouseOverview> {
  const response = await api.get<WarehouseOverview>("/api/inventory/warehouses", { timeout: 120_000 });
  return response.data;
}

export async function saveWarehouseMapping(erpWarehouseId: string, saleorWarehouseId: string): Promise<void> {
  await api.put("/api/inventory/warehouse-mappings", {
    erp_warehouse_id: erpWarehouseId,
    saleor_warehouse_id: saleorWarehouseId,
  });
}

export async function deleteWarehouseMapping(erpWarehouseId: string): Promise<void> {
  await api.delete("/api/inventory/warehouse-mappings", { params: { erp_warehouse_id: erpWarehouseId } });
}

export interface ApplySuggestionsResult {
  applied: { erp_warehouse_id: string; saleor_warehouse: string }[];
  skipped: { erp_warehouse_id: string; reason: string }[];
}

export async function applyWarehouseSuggestions(erpWarehouseIds?: string[]): Promise<ApplySuggestionsResult> {
  const response = await api.post<ApplySuggestionsResult>(
    "/api/inventory/warehouse-mappings/apply-suggestions",
    { erp_warehouse_ids: erpWarehouseIds ?? null },
    { timeout: 120_000 },
  );
  return response.data;
}

// ------------------------------------------------------ reconciliation

export interface ReconcileRun {
  id: number;
  trigger: string;
  repair: boolean;
  status: string;
  started_at: string | null;
  finished_at: string | null;
  warehouse_entries_checked?: number;
  quantity_matched?: number;
  quantity_mismatched?: number;
  missing_stock_entries?: number;
  repaired_entries?: number;
  missing_variants?: number;
  failed_items?: number;
  error?: string;
}

export async function runReconciliation(repair: boolean): Promise<ReconciliationSummary> {
  const response = await api.post<ReconciliationSummary>("/api/inventory/reconcile", null, {
    params: { repair },
    timeout: 900_000,
  });
  return response.data;
}

export async function listReconcileRuns(limit = 20): Promise<ReconcileRun[]> {
  const response = await api.get<ReconcileRun[]>("/api/inventory/reconcile/runs", { params: { limit } });
  return response.data;
}

export async function getReconcileRun(runId: number): Promise<ReconcileRun & { details: ReconciliationSummary }> {
  const response = await api.get<ReconcileRun & { details: ReconciliationSummary }>(`/api/inventory/reconcile/runs/${runId}`);
  return response.data;
}

// ------------------------------------------------------ item & events

export interface ItemResyncResult {
  /** "updated": some stock levels were written; "unchanged": Saleor already matched; "skipped": no mapped stock. */
  status: "updated" | "unchanged" | "skipped" | string;
  item_code: string;
  reason?: string;
  changed: number;
  unchanged: number;
  /** Changed warehouses first. previous_quantity is null when Saleor had no stock row there. */
  warehouses: { erp_warehouse: string; previous_quantity: number | null; saleor_quantity: number; changed: boolean }[];
}

export async function resyncItem(itemCode: string): Promise<ItemResyncResult> {
  const response = await api.post<ItemResyncResult>(
    `/api/inventory/items/${encodeURIComponent(itemCode)}/sync`,
    null,
    { timeout: 120_000 },
  );
  return response.data;
}

export interface InventorySyncEvent {
  id: number;
  source: string;
  item_code: string;
  erp_warehouse_id: string | null;
  saleor_quantity: number | null;
  status: "SYNCED" | "FAILED" | "SKIPPED" | string;
  error_message: string | null;
  latency_seconds: number | null;
  created_at: string;
}

export interface LatencySummary { samples: number; p50: number | null; p95: number | null; max: number | null }

export interface InventoryEventsResponse {
  last_24h: {
    counts: Record<string, number>;
    webhook_latency_seconds: LatencySummary;
  };
  /** The same latency figures for the 24 hours ending at the last measured stock change; null if none ever was. */
  latest_window?: (LatencySummary & { ends_at: string }) | null;
  /** Events matching the filters, across all pages. */
  total: number;
  events: InventorySyncEvent[];
}

export async function listInventoryEvents(params: {
  status?: string;
  item_code?: string;
  limit?: number;
  offset?: number;
  sort?: string;
  direction?: "asc" | "desc";
}): Promise<InventoryEventsResponse> {
  const response = await api.get<InventoryEventsResponse>("/api/inventory/events", { params });
  return response.data;
}

// ------------------------------------------------------------ insights

export type StockStatus = "out_of_stock" | "low" | "dead" | "overstock" | "healthy";
export type WarehouseRole = "store" | "distribution" | "sales_only";

/** One item in one warehouse. Stock is current; sales cover the window ending at as_of. */
export interface InsightLevel {
  item_code: string;
  item_name: string | null;
  warehouse: string;
  actual_qty: number;
  stock_value: number;
  sold_qty: number;
  daily_velocity: number;
  cover_days: number | null;
  last_sale: string | null;
  days_since_last_sale: number | null;
  reorder_level: number | null;
  reorder_qty: number | null;
  max_stock: number | null;
  lead_time_days: number | null;
  excess_qty: number;
  excess_value?: number;
  suggested_order_qty: number;
  status: StockStatus;
  /** "network": a distribution warehouse judged on the item's sales everywhere. */
  demand_basis: "warehouse" | "network";
}

export interface InsightWarehouse extends Record<StockStatus, number> {
  warehouse: string;
  role: WarehouseRole;
  stock_units: number;
  stock_value: number;
  units_sold: number;
  revenue: number;
  dead_value: number;
  cover_days: number | null;
}

export interface InsightItem {
  item_code: string;
  item_name: string | null;
  item_group: string | null;
  units_sold: number;
  revenue: number;
  stock_units: number;
  stock_value: number;
  warehouses: number;
  abc: "A" | "B" | "C";
  cover_days: number | null;
}

export interface InventoryInsights {
  as_of: string;
  window_days: number;
  window_start: string;
  dead_days: number;
  warehouse_filter: string | null;
  default_as_of: string | null;
  latest_sale_date: string | null;
  warehouse_roles: Record<string, WarehouseRole>;
  kpis: {
    stock_value: number;
    stock_units: number;
    skus_in_stock: number;
    stock_levels: number;
    healthy_share: number | null;
    status_counts: Record<StockStatus, number>;
    units_sold: number;
    revenue: number;
    orders: number;
    days_of_cover: number | null;
    dead_stock_units: number;
    dead_stock_value: number;
    overstock_excess_units: number;
    overstock_excess_value: number;
  };
  channels: { channel: string; orders: number; units: number; revenue: number; revenue_share: number | null }[];
  warehouses: InsightWarehouse[];
  aging: { bucket: string; levels: number; units: number; value: number }[];
  abc: { class: "A" | "B" | "C"; items: number; revenue: number; stock_value: number }[];
  fast_movers: InsightItem[];
  replenish: { total: number; rows: InsightLevel[] };
  dead_stock: { total: number; rows: InsightLevel[] };
  overstock: { total: number; rows: InsightLevel[] };
}

export async function getInventoryInsights(params: {
  as_of?: string;
  window_days?: number;
  dead_days?: number;
  warehouse?: string;
  refresh?: boolean;
}): Promise<InventoryInsights> {
  const response = await api.get<InventoryInsights>("/api/inventory/insights", { params, timeout: 120_000 });
  return response.data;
}

// ------------------------------------------------------------ helpers

export function apiErrorMessage(cause: unknown, fallback = "The request failed. Please try again."): string {
  const apiError = cause as { response?: { data?: { detail?: unknown } }; message?: string };
  const detail = apiError.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => (d as { msg?: string }).msg ?? String(d)).join("; ");
  return apiError.message ?? fallback;
}
