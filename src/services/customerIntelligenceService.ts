import api from "./api";

export interface CustomerSegmentSummary {
  segment: string;
  segment_priority: number;
  customers: number;
  customer_pct: number;
  avg_recency: number | null;
  avg_frequency: number | null;
  avg_monetary: number | null;
  median_recency?: number | null;
  median_frequency?: number | null;
  median_monetary?: number | null;
  total_monetary: number;
  revenue_pct: number;
}

export interface CustomerSegment {
  customer_id: string;
  recency_days: number;
  frequency: number;
  monetary: number;
  cluster_id: number;
  segment: string;
}

export interface CustomerSegmentationResult {
  generated_at: string;
  /** "stored": the segments the last scoring run wrote to ERPNext customers; absent: a live run. */
  source?: "stored";
  customers: number;
  k: number;
  dry_run: boolean;
  /** The snapshot date a live run used (ISO date). */
  snapshot_date?: string | null;
  segment_summary: CustomerSegmentSummary[];
  customer_segment_summary: CustomerSegment[];
}

export interface CustomerSegmentationRequest {
  k: number;
  snapshot_date?: string;
}

export async function runCustomerSegmentation(
  request: CustomerSegmentationRequest,
): Promise<CustomerSegmentationResult> {
  const response = await api.post<CustomerSegmentationResult>(
    "/api/customer-intelligence/segments",
    request,
    { timeout: 600_000 },
  );
  return response.data;
}

/** Segments stored on ERPNext customers by the last scoring run (fast; no data_insights_ai needed). */
export async function getStoredCustomerSegments(): Promise<CustomerSegmentationResult> {
  const response = await api.get<CustomerSegmentationResult>(
    "/api/customer-intelligence/segments/stored",
  );
  return response.data;
}

export interface CustomerIntelligenceDates {
  /** What a run without a date uses: the end of the migrated history until live orders cover window_days. */
  default_snapshot_date: string | null;
  history_end: string | null;
  live_start: string | null;
  latest_order: string | null;
  window_days: number;
}

export async function getCustomerIntelligenceDates(): Promise<CustomerIntelligenceDates> {
  const response = await api.get<CustomerIntelligenceDates>("/api/customer-intelligence/dates");
  return response.data;
}
