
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

// Run mode (CAMPAIGN_DRY_RUN on the integration service)
export interface CampaignRunMode {
  dry_run: boolean;
  description: string;
}

export async function getCampaignRunMode(): Promise<CampaignRunMode> {
  const response = await api.get<CampaignRunMode>("/api/campaigns/run-mode");
  return response.data;
}

// =====================================================
// Campaign Approval
// =====================================================

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";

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
  // What the approver approves (recorded when the request was made).
  run_mode?: "DRY_RUN" | "LIVE" | null;
  recipient_count?: number | null;
  audience_synced_at?: string | null;
  // Customers removed at publish because they were no longer eligible.
  removed_at_publish?: number | null;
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
    `/api/campaigns/approvals/${approvalId}/approve`,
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
    `/api/campaigns/approvals/${approvalId}/reject`,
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

export interface ExistingCampaignResult {
  campaign_code: string;
  campaign_exists: boolean;
  campaign_version?: number | null;
  platform?: string | null;
  platform_campaign_id?: string | null;
  provision_status?: string | null;
  // DRY_RUN or LIVE: fixed when the campaign was created.
  run_mode?: "DRY_RUN" | "LIVE" | null;
  created_at?: string | null;
  published_at?: string | null;
  approval_status?: ApprovalStatus | null;
  approval_id?: number | null;
  requested_by?: string | null;
  requested_at?: string | null;
  decided_by?: string | null;
  decided_at?: string | null;
  decision_comments?: string | null;
  approval_run_mode?: "DRY_RUN" | "LIVE" | null;
  recipient_count?: number | null;
  audience_synced_at?: string | null;
  removed_at_publish?: number | null;
  // Who cancelled (before publishing) or stopped (after) the campaign, when and why.
  closed_by?: string | null;
  closed_at?: string | null;
  closed_reason?: string | null;
  // The last Workflow 1 (PREPARE) or Workflow 2 (PUBLISH) run of this campaign.
  last_run?: WorkflowRun | null;
  message: string;
}

export type WorkflowRunStatus = "RUNNING" | "SUCCEEDED" | "FAILED" | "TIMED_OUT";

export interface WorkflowRun {
  id: number;
  workflow: "PREPARE" | "PUBLISH";
  status: WorkflowRunStatus;
  execution_id: string | null;
  execution_url: string | null;
  started_by: string | null;
  started_at: string;
  finished_at: string | null;
  failed_step: string | null;
  error: string | null;
  approval_id: number | null;
}

export function runFailed(run: WorkflowRun | null | undefined): run is WorkflowRun {
  return Boolean(run && (run.status === "FAILED" || run.status === "TIMED_OUT"));
}

export async function getExistingCampaign(
  campaignCode: string,
): Promise<ExistingCampaignResult> {
  const response = await api.get<ExistingCampaignResult>(
    `/api/existing/${encodeURIComponent(campaignCode)}`,
  );

  return response.data;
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

export interface ApprovalWorkflowStartResult {
  status: string;
  campaign_code: string;
  campaign_id: string;
  approval_request_id: number;
  execution_id: string;
}

export async function launchApprovedCampaign(
  approvalId: number
): Promise<ApprovalWorkflowStartResult> {
  const response = await api.post<ApprovalWorkflowStartResult>(
    `/api/campaigns/approvals/${approvalId}/launch`,
    {}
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

export interface CampaignRelaunchRequest {
  campaign_code: string;
  campaign_id: string;
}

export async function relaunchExistingCampaign(
  request: CampaignRelaunchRequest
): Promise<CampaignStartResult> {
  const response = await api.post<CampaignStartResult>(
    "/api/campaigns/relaunch-existing",
    request
  );
  return response.data;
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

// =====================================================
// Approval trail and the requester's messages
// =====================================================

export type ApprovalEventType = "REQUESTED" | "WITHDRAWN" | "APPROVED" | "REJECTED" | "PUBLISHED" | "CANCELLED" | "STOPPED";

export interface ApprovalEvent {
  id: number;
  approval_id: number;
  campaign_code: string;
  run_mode: "DRY_RUN" | "LIVE" | null;
  event: ApprovalEventType;
  actor: string;
  comment: string | null;
  created_at: string;
  recipient: string | null;
  read_at: string | null;
}

/** Every request, decision (with its reason) and publish of a campaign, newest first. */
export async function getApprovalHistory(campaignCode: string): Promise<ApprovalEvent[]> {
  const response = await api.get<ApprovalEvent[]>(
    `/api/campaigns/${encodeURIComponent(campaignCode)}/approval-history`,
  );
  return response.data;
}

export interface CampaignMessages {
  unread: number;
  messages: ApprovalEvent[];
}

/** Decisions about the signed-in user's own approval requests. */
export async function getCampaignMessages(): Promise<CampaignMessages> {
  const response = await api.get<CampaignMessages>("/api/campaigns/messages");
  return response.data;
}

/** Marks the given messages read, or all of them without ids. */
export async function markCampaignMessagesRead(ids?: number[]): Promise<void> {
  await api.post("/api/campaigns/messages/read", { ids: ids ?? null });
}

// =====================================================
// Lifecycle: withdraw a request, cancel before publishing, stop after
// =====================================================

/** The requester takes back a pending request (comment optional). */
export async function withdrawApproval(approvalId: number, comments?: string): Promise<CampaignApproval> {
  const response = await api.post<CampaignApproval>(`/api/campaigns/approvals/${approvalId}/withdraw`, { comments });
  return response.data;
}

export interface CampaignCloseResult {
  campaign_code: string;
  status: "CANCELLED" | "STOPPED";
  withdrew_request?: boolean;
  mautic_warning?: string | null;
}

/** Cancel a campaign that is not published yet; it can be prepared again. */
export async function cancelCampaign(campaignCode: string, reason: string): Promise<CampaignCloseResult> {
  const response = await api.post<CampaignCloseResult>(`/api/campaigns/${encodeURIComponent(campaignCode)}/cancel`, { reason });
  return response.data;
}

/** Stop a published campaign: Mautic sends nothing more (sent messages stay sent). */
export async function stopCampaign(campaignCode: string, reason: string): Promise<CampaignCloseResult> {
  const response = await api.post<CampaignCloseResult>(`/api/campaigns/${encodeURIComponent(campaignCode)}/stop`, { reason });
  return response.data;
}
