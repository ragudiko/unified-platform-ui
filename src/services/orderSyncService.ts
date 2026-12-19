import api from "./api";

export interface RetryPolicy {
  interval_minutes: number; // 0 = automatic retry off
  max_retries: number;
  max_age_hours: number;
}

export interface FailedOrderSync {
  id: number;
  saleor_order_id: string;
  saleor_order_number: string | null;
  event_type: string;
  error_message: string | null;
  retry_count: number;
  retryable: boolean; // false: Saleor retries this event itself (e.g. payments)
  auto_retry: boolean; // the scheduled job will still retry it
  updated_at: string;
}

export interface FailedReturnSync {
  id: number;
  saleor_order_id: string;
  saleor_fulfillment_id: string;
  saleor_status: string;
  erp_sales_order_id: string | null;
  error_message: string | null;
  retry_count: number;
  auto_retry: boolean;
  updated_at: string;
}

export interface OrderSyncFailures {
  retry_policy: RetryPolicy;
  orders: FailedOrderSync[];
  returns: FailedReturnSync[];
}

export type FailureKind = "orders" | "returns";

/** Closes a failure that cannot or need not be retried (e.g. the order was deleted in Saleor); a reason is required. */
export async function dismissOrderSyncFailure(kind: FailureKind, id: number, reason: string): Promise<void> {
  await api.post(`/api/order-sync/failures/${kind}/${id}/dismiss`, { reason });
}

/** An explanation the Sync-failure triage agent (n8n) wrote for an alert. Suggested by AI: check before acting. */
export interface TriageNote {
  id: number;
  alert_title: string | null;
  alert_text: string;
  explanation: string;
  n8n_execution_id: string | null;
  created_at: string;
}

export async function getTriageNotes(limit = 20): Promise<TriageNote[]> {
  const { data } = await api.get<{ notes: TriageNote[] }>("/api/order-sync/triage-notes", { params: { limit } });
  return data.notes;
}

export async function getOrderSyncFailures(): Promise<OrderSyncFailures> {
  const { data } = await api.get<OrderSyncFailures>("/api/order-sync/failures");
  return data;
}

/** Runs the sync again now; the result is the service's answer (e.g. status "created"). */
export async function retryOrderSyncFailure(kind: FailureKind, id: number): Promise<Record<string, unknown>> {
  // Creating a Sales Order or a return can take longer than the default timeout.
  const { data } = await api.post<Record<string, unknown>>(`/api/order-sync/failures/${kind}/${id}/retry`, undefined, { timeout: 120000 });
  return data;
}
