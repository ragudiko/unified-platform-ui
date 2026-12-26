import api from "./api";

export interface SystemStatus {
  key: string;
  name: string;
  ok: boolean;
  /** Answer time in milliseconds; null when the system did not answer. */
  ms: number | null;
  detail: string | null;
}

export interface OverviewAttention {
  order_sync_failures: number;
  return_sync_failures: number;
  stock_failures_24h: number;
  orders_awaiting_approval: number;
  campaign_approvals_pending: number;
  last_reconciliation: { status: string; finished_at: string; checked: number | null; drift: number | null } | null;
}

export interface OverviewDay {
  date: string; // YYYY-MM-DD, business day
  stock_synced: number;
  stock_failed: number;
  orders_synced: number;
  orders_failed: number;
}

export interface Overview {
  systems: SystemStatus[];
  attention: OverviewAttention;
  /** The last 14 business days, oldest first. */
  daily: OverviewDay[];
  timezone: string;
}

export async function getOverview(): Promise<Overview> {
  const { data } = await api.get<Overview>("/api/overview");
  return data;
}
