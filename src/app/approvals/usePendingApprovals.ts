import { createContext, useContext } from "react";
import type { CampaignApproval } from "../../services/campaignService";

export interface PendingApprovalsValue {
  /** Requests this user may decide: pending, of the current run mode, not their own. */
  pending: CampaignApproval[];
  /** Read again now, e.g. after approving or rejecting. */
  refresh: () => void;
}

export const PendingApprovalsContext = createContext<PendingApprovalsValue>({ pending: [], refresh: () => {} });

export function usePendingApprovals(): PendingApprovalsValue {
  return useContext(PendingApprovalsContext);
}
