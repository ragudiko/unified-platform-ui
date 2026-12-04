
import api from "./api";

// =====================================================
// Campaign Preview
// =====================================================

export interface CampaignPreviewRequest {
  campaign_code: string;
  dry_run: boolean;
}

export interface CampaignPreviewResult {
  campaign_code: string;
  total_customers: number;
  eligible_count: number;
  excluded_count: number;
  pending_count: number;
  demo_enabled: boolean;
  demo_selected_count: number;
  exclusion_reasons: Record<string, number>;
}

export async function previewCampaign(
  request: CampaignPreviewRequest
): Promise<CampaignPreviewResult> {
  const response = await api.post<CampaignPreviewResult>(
    "/api/campaigns/preview",
    request
  );

  return response.data;
}

// =====================================================
// Campaign Approval
// =====================================================

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface CampaignApprovalSubmitRequest {
  campaign_code: string;
}

export interface CampaignApprovalDecisionRequest {
  comments?: string;
}

export interface CampaignApproval {
  id: number;
  approval_request_id: string;
  campaign_code: string;
  campaign_version: number;
  platform: string;
  platform_campaign_id: string;
  status: ApprovalStatus;
  requested_by: string;
  requested_at: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_comments: string | null;
}

// Submit campaign for approval
export async function submitCampaignForApproval(
  request: CampaignApprovalSubmitRequest
): Promise<CampaignApproval> {
  const response = await api.post<CampaignApproval>(
    "/api/campaigns/submit-approval",
    request
  );

  return response.data;
}

// Get approval requests
export async function getCampaignApprovals(
  status?: ApprovalStatus
): Promise<CampaignApproval[]> {
  const response = await api.get<CampaignApproval[]>(
    "/api/campaigns/get-approvals",
    {
      params: status ? { status } : {},
    }
  );

  return response.data;
}

// Approve campaign
export async function approveCampaign(
  approvalId: number,
  request: CampaignApprovalDecisionRequest = {}
): Promise<CampaignApproval> {
  const response = await api.post<CampaignApproval>(
    `/api/campaigns/approve/${approvalId}`,
    request
  );

  return response.data;
}

// Reject campaign
export async function rejectCampaign(
  approvalId: number,
  request: CampaignApprovalDecisionRequest = {}
): Promise<CampaignApproval> {
  const response = await api.post<CampaignApproval>(
    `/api/campaigns/reject/${approvalId}`,
    request
  );

  return response.data;
}

// =====================================================
// Campaign Launch
// =====================================================

export interface CampaignLaunchRequest {
  campaign_id: string;
}

export interface CampaignLaunchResult {
  platform: string;
  campaign_id: string;
  campaign_code: string;
  execution_id: string;
  status: string;
  submitted_at: string;
  message: string;
}

export async function launchCampaign(
  request: CampaignLaunchRequest
): Promise<CampaignLaunchResult> {
  const response = await api.post<CampaignLaunchResult>(
    "/api/campaigns/launch",
    request
  );

  return response.data;
}


// =====================================================
// Campaign Workflow Start (WF1)
// =====================================================

export interface CampaignStartRequest {
  campaign_code: string;
}

export interface CampaignStartResult {
  status: string;
  campaign_code: string;
  execution_id: string;
}

export async function startCampaignWorkflow(
  request: CampaignStartRequest
): Promise<CampaignStartResult> {
  const response = await api.post<CampaignStartResult>(
    "/api/start",
    request
  );

  return response.data;
}
