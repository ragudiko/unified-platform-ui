import { createContext, useContext } from "react";
import type { CampaignApproval } from "../../services/campaignService";

export interface PendingApprovalsValue {
  /** Requests this user may decide: pending, of the current run mode, not their own. */
  pending: CampaignApproval[];
  /** High-value Saleor orders waiting for a UCP Order Approver (0 for other roles). */
  orderPending: number;
  /** Read again now, e.g. after approving or rejecting. */
  refresh: () => void;
}

export const PendingApprovalsContext = createContext<PendingApprovalsValue>({ pending: [], orderPending: 0, refresh: () => {} });

export function usePendingApprovals(): PendingApprovalsValue {
  return useContext(PendingApprovalsContext);
}
