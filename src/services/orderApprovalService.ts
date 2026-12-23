import api from "./api";

export type OrderApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

/** A high-value Saleor order and its approval (BR-WRK-04). */
export interface OrderApproval {
  id: number;
  saleor_order_id: string;
  saleor_order_number: string | null;
  erp_sales_order_id: string | null;
  customer: string | null;
  amount: number;
  currency: string | null;
  threshold: number;
  status: OrderApprovalStatus;
  decided_by: string | null;
  decided_at: string | null;
  decision_comment: string | null;
  created_at: string;
}

export interface OrderApprovalList {
  threshold: number; // 0 = approval off
  pending: number;
  approvals: OrderApproval[];
}

export async function listOrderApprovals(status?: OrderApprovalStatus): Promise<OrderApprovalList> {
  const { data } = await api.get<OrderApprovalList>("/api/order-approvals", { params: status ? { status } : {} });
  return data;
}

export async function approveOrder(id: number, comment: string): Promise<OrderApproval & { payment?: { status: string } }> {
  const { data } = await api.post(`/api/order-approvals/${id}/approve`, { comment: comment || null });
  return data;
}

export async function rejectOrder(id: number, comment: string): Promise<OrderApproval> {
  const { data } = await api.post(`/api/order-approvals/${id}/reject`, { comment });
  return data;
}
