
import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";

import CampaignIcon from "@mui/icons-material/Campaign";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
//import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
//import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
// import { previewCampaign, CampaignPreviewResult } from "../../services/campaignService";
import {
  getExistingCampaign,
  previewCampaign,
  startCampaignWorkflow,
  relaunchExistingCampaign,
  approveCampaign,
  rejectCampaign,
  launchApprovedCampaign,
  type ExistingCampaignResult,
  type CampaignPreviewResult,
  type CampaignStartResult,
} from "../../services/campaignService";

// const [preview, setPreview] = useState<CampaignPreviewResult | null>(null);

// const [isPreparing, setIsPreparing] = useState(false);

// const [apiError, setApiError] = useState<string | null>(null);

const campaigns = [
  {
    code: "HIGH_VALUE_AT_RISK",
    name: "High-Value At-Risk Win-back",
    description:
      "Re-engage high-value customers who show signs of reduced purchasing activity.",
    audience: "At-Risk High-Value",
    channel: "Email · Mautic",
  },
  {
    code: "CHAMPIONS_EXCLUSIVE_LAUNCH",
    name: "Champions Exclusive Launch",
    description:
      "Engage Champions and VIP customers with exclusive collection launches and offers.",
    audience: "Champions/VIP",
    channel: "Email · Mautic",
  },
  {
    code: "LOYAL_REGULAR_LAUNCH",
    name: "Loyal/Regular Cross-sell",
    description:
      "Drive repeat purchases through relevant product recommendations and cross-sell campaigns.",
    audience: "Loyal/Regular",
    channel: "Email · Mautic",
  },
];


export default function CampaignDashboard() {
  // 1. State declarations
  const [selectedCampaign, setSelectedCampaign] = useState(
    campaigns[0].code
  );

  const [preview, setPreview] = useState<CampaignPreviewResult | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [existingCampaign, setExistingCampaign] =
    useState<ExistingCampaignResult | null>(null);
  const [isLoadingExisting, setIsLoadingExisting] = useState(true);
  const [existingCampaignError, setExistingCampaignError] = useState<string | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [launchResult, setLaunchResult] = useState<CampaignStartResult | null>(null);
  const [isDeciding, setIsDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null);
  const [approvedLaunchStarted, setApprovedLaunchStarted] = useState(false);

  // 2. Derived campaign
  const campaign = campaigns.find(
    (item) => item.code === selectedCampaign
  );

  // 3. Event handler
  useEffect(() => {
    let isCurrent = true;
    setIsLoadingExisting(true);
    setExistingCampaignError(null);
    setLaunchError(null);
    setLaunchResult(null);
    setApprovedLaunchStarted(false);
    setDecisionError(null);
    setDecisionMessage(null);

    getExistingCampaign(selectedCampaign)
      .then((result) => {
        if (isCurrent) setExistingCampaign(result);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        const message =
          error instanceof Error ? error.message : "Unable to load existing campaign information.";
        setExistingCampaignError(message);
        setExistingCampaign(null);
      })
      .finally(() => {
        if (isCurrent) setIsLoadingExisting(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedCampaign]);

  useEffect(() => {
    if (launchResult?.campaign_code !== selectedCampaign) return;
    let attempts = 0;
    const timer = window.setInterval(async () => {
      attempts += 1;
      try {
        const result = await getExistingCampaign(selectedCampaign);
        setExistingCampaign(result);
        setExistingCampaignError(null);
        if (result.campaign_exists && result.approval_status === "PENDING") {
          window.clearInterval(timer);
        }
      } catch {
        // Keep polling while Workflow 1 is preparing and provisioning.
      }
      if (attempts >= 60) window.clearInterval(timer);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [launchResult, selectedCampaign]);

  useEffect(() => {
    if (!approvedLaunchStarted) return;
    let attempts = 0;
    const timer = window.setInterval(async () => {
      attempts += 1;
      try {
        const result = await getExistingCampaign(selectedCampaign);
        setExistingCampaign(result);
        setExistingCampaignError(null);
        if (result.provision_status === "PUBLISHED") {
          setDecisionMessage("Campaign is published. No further launch is needed.");
          setApprovedLaunchStarted(false);
          window.clearInterval(timer);
        }
      } catch {
        // Keep checking the persisted campaign state while Workflow 2 runs.
      }
      if (attempts >= 150) window.clearInterval(timer);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [approvedLaunchStarted, selectedCampaign]);

  const handlePrepareCampaign = async () => {
    setIsPreparing(true);
    setApiError(null);
    setPreview(null);

    try {
      const result = await previewCampaign({
        campaign_code: selectedCampaign,
        dry_run: true,
      });

      setPreview(result);
    } catch (error: any) {
      console.error("Campaign preparation failed:", error);

      const message =
        error.response?.data?.detail ||
        error.message ||
        "Unable to prepare campaign. Please try again.";

      setApiError(
        typeof message === "string" ? message : JSON.stringify(message)
      );
    } finally {
      setIsPreparing(false);
    }
  };

  const handleLaunchCampaign = async () => {
    const isNew = existingCampaign?.campaign_exists === false;
    const canRelaunch = Boolean(
      existingCampaign?.campaign_exists &&
      existingCampaign.provision_status === "READY" &&
      existingCampaign.platform_campaign_id &&
      (existingCampaign.approval_status == null || existingCampaign.approval_status === "REJECTED")
    );
    if ((!isNew && !canRelaunch) || isLoadingExisting || existingCampaignError) {
      return;
    }

    setIsLaunching(true);
    setLaunchError(null);
    setLaunchResult(null);

    try {
      const result = isNew
        ? await startCampaignWorkflow({ campaign_code: selectedCampaign })
        : await relaunchExistingCampaign({
            campaign_code: selectedCampaign,
            campaign_id: existingCampaign!.platform_campaign_id!,
          });
      setLaunchResult(result);
      if (!isNew && existingCampaign) {
        setExistingCampaign({ ...existingCampaign, approval_status: "PENDING" });
      }
    } catch (error: any) {
      const message =
        error.response?.data?.detail ||
        error.message ||
        "Unable to launch campaign workflow. Please try again.";
      setLaunchError(typeof message === "string" ? message : JSON.stringify(message));
    } finally {
      setIsLaunching(false);
    }
  };

  const handleApproveCampaign = async () => {
    if (!existingCampaign?.approval_id) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await approveCampaign(existingCampaign.approval_id);
      setExistingCampaign({ ...existingCampaign, approval_status: "APPROVED" });
      const result = await launchApprovedCampaign(existingCampaign.approval_id);
      setApprovedLaunchStarted(true);
      setDecisionMessage(`Approved. Workflow 2 started (execution ${result.execution_id}).`);
    } catch (error: any) {
      const message = error.response?.data?.detail || error.message || "Unable to approve and launch campaign.";
      setDecisionError(typeof message === "string" ? message : JSON.stringify(message));
    } finally {
      setIsDeciding(false);
    }
  };

  const handleLaunchApprovedCampaign = async () => {
    if (!existingCampaign?.approval_id) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      const result = await launchApprovedCampaign(existingCampaign.approval_id);
      setApprovedLaunchStarted(true);
      setDecisionMessage(`Workflow 2 started (execution ${result.execution_id}).`);
    } catch (error: any) {
      const message = error.response?.data?.detail || error.message || "Unable to start the approved campaign.";
      try {
        const latest = await getExistingCampaign(selectedCampaign);
        setExistingCampaign(latest);
        if (latest.provision_status === "PUBLISHED") {
          setDecisionMessage("This campaign is already published. No further launch is needed.");
          return;
        }
      } catch {
        // Preserve the launch error if refreshing campaign status also fails.
      }
      setDecisionError(typeof message === "string" ? message : JSON.stringify(message));
    } finally {
      setIsDeciding(false);
    }
  };

  const handleRejectCampaign = async () => {
    if (!existingCampaign?.approval_id) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await rejectCampaign(existingCampaign.approval_id);
      setExistingCampaign({ ...existingCampaign, approval_status: "REJECTED" });
      setDecisionMessage("Campaign rejected. It has not been published.");
    } catch (error: any) {
      const message = error.response?.data?.detail || error.message || "Unable to reject campaign.";
      setDecisionError(typeof message === "string" ? message : JSON.stringify(message));
    } finally {
      setIsDeciding(false);
    }
  };

  // 4. Return JSX

  return (
    <Box>
      {/* Page heading */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4">
          Campaign Operations
        </Typography>

        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Prepare, review and launch customer campaigns.
        </Typography>
      </Box>

      {/* Campaign selection */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "stretch", sm: "center" },
            }}
          >
            <Box>
              <Typography variant="h6">
                Select Campaign
              </Typography>

              <Typography variant="body2" color="text.secondary">
                Choose a configured campaign to begin preparation.
              </Typography>
            </Box>

            <FormControl sx={{ minWidth: { xs: "100%", sm: 320 } }}>
              <InputLabel id="campaign-select-label">
                Campaign
              </InputLabel>

              <Select
                labelId="campaign-select-label"
                value={selectedCampaign}
                label="Campaign"
                onChange={(event) =>
                  setSelectedCampaign(event.target.value)
                }
              >
                {campaigns.map((item) => (
                  <MenuItem key={item.code} value={item.code}>
                    {item.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </CardContent>
      </Card>

      {/* Selected campaign details */}
      {campaign && (
        <Card sx={{ mb: 3 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              sx={{
                justifyContent: "space-between",
                alignItems: { xs: "flex-start", md: "center" },
              }}
            >
              <Box sx={{ flex: 1 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ mb: 1, alignItems: "center" }}
                >
                  <CampaignIcon color="primary" />

                  <Typography variant="h6">
                    {campaign.name}
                  </Typography>

                  <Chip
                    label="Configured"
                    color="success"
                    size="small"
                    variant="outlined"
                  />
                </Stack>

                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 2 }}
                >
                  {campaign.description}
                </Typography>

                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: "wrap" }}
                >
                  <Chip
                    icon={<GroupsOutlinedIcon />}
                    label={`Audience: ${campaign.audience}`}
                    variant="outlined"
                  />

                  <Chip
                    label={`Channel: ${campaign.channel}`}
                    variant="outlined"
                  />
                </Stack>
              </Box>

              <Button
                  variant="contained"
                  startIcon={
                    isPreparing
                      ? <CircularProgress size={18} color="inherit" />
                      : <FactCheckOutlinedIcon />
                  }
                  onClick={handlePrepareCampaign}
                  disabled={isPreparing}
                  sx={{ minWidth: 180 }}
              >
                  {isPreparing ? "Preparing..." : "Prepare Campaign"}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6">Existing Campaign in Mautic</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Published or provisioned campaign information for the selected campaign code.
          </Typography>
          <Divider sx={{ my: 2 }} />

          {isLoadingExisting ? (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <CircularProgress size={18} />
              <Typography variant="body2" color="text.secondary">
                Loading existing campaign information...
              </Typography>
            </Stack>
          ) : existingCampaignError ? (
            <Alert severity="error">{existingCampaignError}</Alert>
          ) : existingCampaign?.campaign_exists ? (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Chip
                  label={existingCampaign.provision_status ?? "Found"}
                  color={existingCampaign.provision_status === "PUBLISHED" ? "success" : "info"}
                  size="small"
                />
                <Typography variant="body2">{existingCampaign.message}</Typography>
              </Stack>
              <Typography variant="body2">
                Campaign code: <strong>{existingCampaign.campaign_code}</strong>
              </Typography>
              <Typography variant="body2">
                Platform campaign ID: <strong>{existingCampaign.platform_campaign_id ?? "—"}</strong>
              </Typography>
              <Typography variant="body2">
                Version: <strong>{existingCampaign.campaign_version ?? "—"}</strong>
              </Typography>
              <Typography variant="body2">
                Published at: <strong>{existingCampaign.published_at ? new Date(existingCampaign.published_at).toLocaleString() : "—"}</strong>
              </Typography>
              <Typography variant="body2">
                Approval: <strong>{existingCampaign.approval_status ?? "—"}</strong>
              </Typography>
              {existingCampaign.provision_status === "READY" && existingCampaign.approval_status === "PENDING" && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  Campaign is ready for your decision. Approving will start its launch workflow.
                </Alert>
              )}
              {existingCampaign.approval_status === "PENDING" && existingCampaign.approval_id && (
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button variant="contained" color="success" onClick={handleApproveCampaign} disabled={isDeciding}>
                    {isDeciding ? "Saving decision..." : "Approve & Launch"}
                  </Button>
                  <Button variant="outlined" color="error" onClick={handleRejectCampaign} disabled={isDeciding}>
                    Reject
                  </Button>
                </Stack>
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.provision_status === "READY" && existingCampaign.approval_id && !approvedLaunchStarted && (
                <Button variant="contained" color="success" sx={{ alignSelf: "flex-start", mt: 1 }} onClick={handleLaunchApprovedCampaign} disabled={isDeciding}>
                  {isDeciding ? "Starting workflow..." : "Launch Approved Campaign"}
                </Button>
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.provision_status === "READY" && approvedLaunchStarted && (
                <Alert severity="info" sx={{ mt: 1 }}>Launch is in progress. Campaign status will update when Workflow 2 finishes.</Alert>
              )}
              {existingCampaign.provision_status === "READY" && (existingCampaign.approval_status == null || existingCampaign.approval_status === "REJECTED") && (
                <Button variant="outlined" sx={{ alignSelf: "flex-start", mt: 1 }} onClick={handleLaunchCampaign} disabled={isLaunching}>
                  {isLaunching ? "Requesting approval..." : existingCampaign.approval_status === "REJECTED" ? "Request Approval Again" : "Request Approval"}
                </Button>
              )}
              {decisionError && <Alert severity="error" sx={{ mt: 1 }}>{decisionError}</Alert>}
              {decisionMessage && <Alert severity="success" sx={{ mt: 1 }}>{decisionMessage}</Alert>}
            </Stack>
          ) : (
            <Alert severity="info">
              {existingCampaign?.message ?? "No existing campaign information found."}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Box sx={{ mb: 3 }}>
        {!existingCampaign?.campaign_exists && <Button
          variant="contained"
          color="primary"
          startIcon={
            isLaunching
              ? <CircularProgress size={18} color="inherit" />
              : <RocketLaunchOutlinedIcon />
          }
          onClick={handleLaunchCampaign}
          disabled={
            isLoadingExisting ||
            Boolean(existingCampaignError) ||
            existingCampaign?.campaign_exists !== false ||
            isLaunching ||
            launchResult?.campaign_code === selectedCampaign
          }
        >
          {isLaunching ? "Launching..." : "Launch Campaign"}
        </Button>}
        {!existingCampaign?.campaign_exists && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Launch starts Workflow 1, which prepares and provisions before creating an approval request.
        </Typography>}
        {launchError && <Alert severity="error" sx={{ mt: 2 }}>{launchError}</Alert>}
        {launchResult && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Workflow started for {launchResult.campaign_code}.
            Execution ID: {launchResult.execution_id}
          </Alert>
        )}
      </Box>

      {/* Preparation result area */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6">
            Campaign Preparation Result
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            The audience preview and eligibility summary returned by
            Workflow 1 will appear here.
          </Typography>

          <Divider sx={{ my: 2 }} />

          {apiError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {apiError}
            </Alert>
          )}

          {preview ? (
            <Box>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ mb: 3 }}
              >
                <Card variant="outlined" sx={{ flex: 1 }}>
                  <CardContent>
                    <Typography variant="body2" color="text.secondary">
                      Total Customers
                    </Typography>
                    <Typography variant="h5">
                      {preview.total_customers}
                    </Typography>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ flex: 1 }}>
                  <CardContent>
                    <Typography variant="body2" color="text.secondary">
                      Eligible
                    </Typography>
                    <Typography variant="h5" color="success.main">
                      {preview.eligible_count}
                    </Typography>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ flex: 1 }}>
                  <CardContent>
                    <Typography variant="body2" color="text.secondary">
                      Excluded
                    </Typography>
                    <Typography variant="h5" color="error.main">
                      {preview.excluded_count}
                    </Typography>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ flex: 1 }}>
                  <CardContent>
                    <Typography variant="body2" color="text.secondary">
                      Pending
                    </Typography>
                    <Typography variant="h5">
                      {preview.pending_count}
                    </Typography>
                  </CardContent>
                </Card>
              </Stack>

              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Preparation Details
              </Typography>

              <Stack spacing={1}>
                <Typography variant="body2">
                  Campaign: <strong>{preview.campaign_code}</strong>
                </Typography>

                <Typography variant="body2">
                  Demo Mode: <strong>{preview.demo_enabled ? "Enabled" : "Disabled"}</strong>
                </Typography>

                <Typography variant="body2">
                  Demo Selected: <strong>{preview.demo_selected_count}</strong>
                </Typography>
              </Stack>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Exclusion Reasons
              </Typography>

              {Object.keys(preview.exclusion_reasons || {}).length > 0 ? (
                <Stack spacing={1}>
                  {Object.entries(preview.exclusion_reasons).map(([reason, count]) => (
                    <Stack
                      key={reason}
                      direction="row"
                      sx={{ justifyContent: "space-between" }}
                    >
                      <Typography variant="body2" color="text.secondary">
                        {reason.replaceAll("_", " ")}
                      </Typography>

                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {count}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No exclusions reported.
                </Typography>
              )}
            </Box>
          ) : (
            <Box
              sx={{
                minHeight: 130,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                gap: 1,
                color: "text.secondary",
              }}
            >
              <GroupsOutlinedIcon sx={{ fontSize: 38, opacity: 0.5 }} />

              <Typography sx={{ fontWeight: 600 }}>
                No preparation result yet
              </Typography>

              <Typography variant="body2">
                Select a campaign and click Prepare Campaign.
              </Typography>
            </Box>
          )}

          
        </CardContent>
      </Card>

      {/* Campaign lifecycle */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Campaign Lifecycle
        </Typography>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(3, minmax(0, 1fr))",
            },
            gap: 2,
          }}
        >
          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <FactCheckOutlinedIcon
                  color="primary"
                  sx={{ fontSize: 30 }}
                />

                <Typography sx={{ fontWeight: 600 }}>
                  1. Prepare
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  Run the existing workflow to resolve the audience,
                  check eligibility and generate the preparation summary.
                </Typography>

                <Chip
                  label="Awaiting preparation"
                  size="small"
                  sx={{ alignSelf: "flex-start" }}
                />
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <FactCheckOutlinedIcon
                  color="action"
                  sx={{ fontSize: 30 }}
                />

                <Typography sx={{ fontWeight: 600 }}>
                  2. Review & Approve
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  Review the prepared audience and approve or reject
                  the specific preparation result.
                </Typography>

                <Chip
                  label="Awaiting preparation"
                  size="small"
                  sx={{ alignSelf: "flex-start" }}
                />
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Stack spacing={1.5}>
                <RocketLaunchOutlinedIcon
                  color="action"
                  sx={{ fontSize: 30 }}
                />

                <Typography sx={{ fontWeight: 600 }}>
                  3. Execute
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  On approval, invoke the existing execution workflow
                  and display its actual outcome.
                </Typography>

                <Chip
                  label="Awaiting approval"
                  size="small"
                  sx={{ alignSelf: "flex-start" }}
                />
              </Stack>
            </CardContent>
          </Card>
        </Box>
      </Box>

    </Box>
  );
}
