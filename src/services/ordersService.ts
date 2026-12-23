import api from "./api";
import type { OrderApproval } from "./orderApprovalService";

export type OrderSource = "saleor" | "legacy" | "erpnext";

export interface OrderRow {
  name: string; // ERPNext Sales Order
  reference: string | null; // Saleor #number or legacy order ID
  source: OrderSource;
  channel: string;
  customer: string;
  date: string;
  grand_total: number;
  currency: string;
  status: string; // what happened (legacy orders: their legacy status)
  per_delivered: number;
  per_billed: number;
  flags: string[];
}

export interface OrderList {
  total: number;
  orders: OrderRow[];
}

export interface OrderListParams {
  search?: string;
  source?: string;
  channel?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  limit: number;
  offset: number;
  sort: string;
  direction: "asc" | "desc";
}

export interface OrderDocument {
  name: string;
  posting_date: string;
  status: string;
  docstatus: number;
  is_return: number;
  grand_total: number;
  outstanding_amount?: number;
  return_against?: string | null;
}

export interface OrderPayment {
  name: string;
  posting_date: string;
  payment_type: "Receive" | "Pay";
  paid_amount: number;
  unallocated_amount: number;
  mode_of_payment: string | null;
  reference_no: string | null;
  docstatus: number;
}

/** How a Saleor order is (to be) paid; to_collect is cash still due on delivery. */
export interface PaymentMethod {
  kind: "razorpay" | "cod" | "other" | "none";
  label: string;
  detail: string | null;
  to_collect: number | null;
}

export interface SaleorSide {
  id: string;
  error?: string;
  number?: string;
  status?: string;
  charge_status?: string;
  is_paid?: boolean;
  payment_method?: PaymentMethod;
  total?: number;
  charged?: number;
  refunded?: number;
  created?: string;
  shipping_method?: string | null;
  fulfilments?: { id: string; status: string; created: string; units: number }[];
}

export interface OrderFlag {
  level: "error" | "warning" | "info";
  text: string;
}

export interface OrderDetailResponse extends Omit<OrderRow, "flags"> {
  erpnext_status: string;
  legacy: boolean;
  customer_id: string;
  delivery_date: string | null;
  lines: { item_code: string; item_name: string; qty: number; uom: string; rate: number; amount: number; warehouse: string; delivered_qty: number }[];
  totals: { net_total: number; discount_amount: number; taxes: { description: string; amount: number }[]; grand_total: number; advance_paid: number };
  deliveries: OrderDocument[];
  invoices: OrderDocument[];
  payments: OrderPayment[];
  saleor: SaleorSide | null;
  sync: { kind: "order" | "fulfilment" | "return"; event: string; status: string; error: string | null; retries: number | null; at: string }[];
  approval: OrderApproval | null; // high-value order approval (BR-WRK-04)
  flags: OrderFlag[];
  timeline: { date: string; kind: string; title: string; doc: string | null }[];
}

export async function listOrders(params: OrderListParams): Promise<OrderList> {
  const { data } = await api.get<OrderList>("/api/orders", { params });
  return data;
}

export async function getOrder(name: string): Promise<OrderDetailResponse> {
  const { data } = await api.get<OrderDetailResponse>(`/api/orders/${encodeURIComponent(name)}`);
  return data;
}
