
import api from "./api";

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
