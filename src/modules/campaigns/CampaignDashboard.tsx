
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
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";

import CampaignIcon from "@mui/icons-material/Campaign";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
//import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
//import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
// import { previewCampaign, CampaignPreviewResult } from "../../services/campaignService";
import {
  getCampaignRunMode,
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
  type CampaignRunMode,
} from "../../services/campaignService";
import { useConfirm } from "../../components/feedback/ConfirmProvider";
import { useAuth } from "../../app/auth/useAuth";
import { needsRole } from "../../app/auth/roles";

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
  const confirm = useConfirm();
  const { can, user } = useAuth();
  const canLaunch = can("marketing");
  const canDecide = can("approver");
  const canStartApproved = can("approver", "marketing");
  const [isPreparing, setIsPreparing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [existingCampaign, setExistingCampaign] =
    useState<ExistingCampaignResult | null>(null);
  // The campaign whose status has been loaded; loading = it is not the selected one yet.
  const [loadedCampaign, setLoadedCampaign] = useState<string | null>(null);
  const isLoadingExisting = loadedCampaign !== selectedCampaign;
  const [existingCampaignError, setExistingCampaignError] = useState<string | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [launchResult, setLaunchResult] = useState<CampaignStartResult | null>(null);
  const [isDeciding, setIsDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null);
  const [approvedLaunchStarted, setApprovedLaunchStarted] = useState(false);
  // Dry run or live, from CAMPAIGN_DRY_RUN; null while loading or if it could not be read.
  const [runMode, setRunMode] = useState<CampaignRunMode | null>(null);
  const [runModeError, setRunModeError] = useState(false);
  // Acknowledgement of the last action the user took (or its outcome).
  const [ack, setAck] = useState<{ message: string; severity: "success" | "info" } | null>(null);
  // Unknown counts as live: the warnings err on the side of real customers.
  const isLive = runMode ? !runMode.dry_run : true;

  // Separation of duties: the requester cannot approve their own campaign.
  const isOwnRequest = Boolean(user && existingCampaign?.requested_by === user.user);

  // 2. Derived campaign
  const campaign = campaigns.find(
    (item) => item.code === selectedCampaign
  );

  // 3. Event handlers
  const selectCampaign = (code: string) => {
    // A different campaign starts with a clean slate.
    setSelectedCampaign(code);
    setExistingCampaignError(null);
    setLaunchError(null);
    setLaunchResult(null);
    setApprovedLaunchStarted(false);
    setDecisionError(null);
    setDecisionMessage(null);
  };

  useEffect(() => {
    getCampaignRunMode()
      .then(setRunMode)
      .catch(() => setRunModeError(true));
  }, []);

  useEffect(() => {
    let isCurrent = true;
    getExistingCampaign(selectedCampaign)
      .then((result) => {
        if (isCurrent) {
          setExistingCampaign(result);
          setExistingCampaignError(null);
        }
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        const message =
          error instanceof Error ? error.message : "Unable to load existing campaign information.";
        setExistingCampaignError(message);
        setExistingCampaign(null);
      })
      .finally(() => {
        if (isCurrent) setLoadedCampaign(selectedCampaign);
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
          setDecisionMessage("Campaign is published. No further action is needed.");
          setAck({ message: `${selectedCampaign} is published in Mautic.`, severity: "success" });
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

  // Who an action reaches, from the last Prepare of this campaign (if any).
  const audienceLine = () => {
    if (!preview || preview.campaign_code !== selectedCampaign) {
      return "Use Prepare first to see how many customers this campaign reaches.";
    }
    const reach = preview.demo_enabled
      ? `Dry run: only ${preview.demo_selected_count} test customers receive it.`
      : `Live: all ${preview.eligible_count} eligible customers receive it.`;
    return `Audience from the last Prepare: ${preview.eligible_count} eligible of ${preview.total_customers} customers. ${reach}`;
  };

  // Who the campaign reaches, for acknowledgements.
  const reachText = () =>
    runMode?.dry_run ? "its test customers only (dry run)" : "every eligible customer (live)";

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
    const confirmed = await confirm(
      isNew
        ? {
            title: `Launch campaign ${selectedCampaign}?`,
            message: <>Workflow 1 copies the eligible customers to Mautic and creates the campaign there. Nothing is sent to customers yet: the campaign then waits for approval.<br /><br />{audienceLine()}</>,
            confirmLabel: "Launch",
          }
        : {
            title: `Request approval for ${selectedCampaign}?`,
            message: <>The campaign already in Mautic goes back into the approval queue. Nothing is sent until someone approves it.<br /><br />{audienceLine()}</>,
            confirmLabel: "Request approval",
          }
    );
    if (!confirmed) return;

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
      setAck({
        message: isNew
          ? `${selectedCampaign} launched: Workflow 1 is preparing it for approval.`
          : `Approval requested for ${selectedCampaign}.`,
        severity: "success",
      });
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
    const confirmed = await confirm({
      title: `Approve and launch ${selectedCampaign}?`,
      message: <>Approving starts Workflow 2: Mautic publishes the campaign and sends its messages to the audience. Sent messages cannot be recalled.<br /><br />{audienceLine()}{isLive && <><br /><br /><strong>Live mode: real customers receive this campaign.</strong></>}</>,
      confirmLabel: "Approve & launch",
      tone: isLive ? "error" : "warning",
    });
    if (!confirmed) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await approveCampaign(existingCampaign.approval_id);
      setExistingCampaign({ ...existingCampaign, approval_status: "APPROVED" });
      const result = await launchApprovedCampaign(existingCampaign.approval_id);
      setApprovedLaunchStarted(true);
      setDecisionMessage(`Approved. Workflow 2 started (execution ${result.execution_id}).`);
      setAck({ message: `You approved ${selectedCampaign}. It is being published to ${reachText()}.`, severity: "success" });
    } catch (error: any) {
      const message = error.response?.data?.detail || error.message || "Unable to approve and launch campaign.";
      setDecisionError(typeof message === "string" ? message : JSON.stringify(message));
    } finally {
      setIsDeciding(false);
    }
  };

  const handleLaunchApprovedCampaign = async () => {
    if (!existingCampaign?.approval_id) return;
    const confirmed = await confirm({
      title: `Launch approved campaign ${selectedCampaign}?`,
      message: <>Workflow 2 publishes the campaign in Mautic and sends its messages to the audience. Sent messages cannot be recalled.<br /><br />{audienceLine()}{isLive && <><br /><br /><strong>Live mode: real customers receive this campaign.</strong></>}</>,
      confirmLabel: "Launch",
      tone: isLive ? "error" : "warning",
    });
    if (!confirmed) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      const result = await launchApprovedCampaign(existingCampaign.approval_id);
      setApprovedLaunchStarted(true);
      setDecisionMessage(`Workflow 2 started (execution ${result.execution_id}).`);
      setAck({ message: `${selectedCampaign} is being published to ${reachText()}.`, severity: "success" });
    } catch (error: any) {
      const message = error.response?.data?.detail || error.message || "Unable to start the approved campaign.";
      try {
        const latest = await getExistingCampaign(selectedCampaign);
        setExistingCampaign(latest);
        if (latest.provision_status === "PUBLISHED") {
          setDecisionMessage("This campaign is already published. No further action is needed.");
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
    const confirmed = await confirm({
      title: `Reject ${selectedCampaign}?`,
      message: "The campaign is not published and nobody receives it. You can request approval again later.",
      confirmLabel: "Reject",
      tone: "error",
    });
    if (!confirmed) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await rejectCampaign(existingCampaign.approval_id);
      setExistingCampaign({ ...existingCampaign, approval_status: "REJECTED" });
      setDecisionMessage("Campaign rejected. It has not been published.");
      setAck({ message: `You rejected ${selectedCampaign}. Nobody receives it.`, severity: "info" });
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
      <Box sx={{ mb: 2 }}>
        <Typography variant="h4">
          Campaign Operations
        </Typography>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 0.5, alignItems: { sm: "center" } }}>
          <Typography color="text.secondary">
            Prepare, review and launch customer campaigns.
          </Typography>
          {runMode ? (
            <Chip
              size="small"
              icon={runMode.dry_run ? <ScienceOutlinedIcon /> : <PublicOutlinedIcon />}
              label={runMode.dry_run ? "Dry run: test customers only" : "Live: real customers"}
              color={runMode.dry_run ? "info" : "error"}
              variant={runMode.dry_run ? "outlined" : "filled"}
              title={runMode.description}
            />
          ) : runModeError ? (
            <Chip size="small" label="Run mode unknown" color="warning" variant="outlined" />
          ) : null}
        </Stack>
      </Box>

      {runMode?.dry_run && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Dry run: messages go only to each campaign's test customers, and real customers are not contacted.
          Mautic still records the test contacts and the campaign (marked "[Dry run]").
          A dry-run campaign can never go live: in live mode, Launch creates a separate live campaign.
        </Alert>
      )}

      {runMode && !runMode.dry_run && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Live mode: launched campaigns reach every eligible customer. Set CAMPAIGN_DRY_RUN=true on the integration service to send only to test customers.
        </Alert>
      )}

      {/* Campaign selection */}
      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 2 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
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
                  selectCampaign(event.target.value)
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
        <Card sx={{ mb: 2 }}>
          <CardContent sx={{ p: 2 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.5}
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

              <Box sx={{ display: "flex", flexDirection: "column", alignItems: { xs: "flex-start", md: "flex-end" }, gap: 0.75 }}>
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
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: { md: "right" }, maxWidth: 260 }}>
                  The Prepare Campaign results will be shown in the Campaign Preparation Result section.
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 2 }}>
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
                {existingCampaign.run_mode && (
                  <Chip
                    label={existingCampaign.run_mode === "LIVE" ? "Live campaign" : "Dry-run campaign"}
                    color={existingCampaign.run_mode === "LIVE" ? "error" : "info"}
                    variant="outlined"
                    size="small"
                  />
                )}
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
                {existingCampaign.requested_by && <> · requested by <strong>{existingCampaign.requested_by}</strong></>}
                {existingCampaign.decided_by && existingCampaign.approval_status !== "PENDING" && <> · decided by <strong>{existingCampaign.decided_by}</strong></>}
              </Typography>
              {existingCampaign.provision_status === "READY" && existingCampaign.approval_status === "PENDING" && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  Campaign is ready for your decision. Approving will start its launch workflow.
                </Alert>
              )}
              {existingCampaign.approval_status === "PENDING" && existingCampaign.approval_id && (
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button variant="contained" color="success" onClick={handleApproveCampaign} disabled={isDeciding || !canDecide || isOwnRequest}>
                    {isDeciding ? "Saving decision..." : "Approve & Launch"}
                  </Button>
                  <Button variant="outlined" color="error" onClick={handleRejectCampaign} disabled={isDeciding || !canDecide}>
                    Reject
                  </Button>
                </Stack>
              )}
              {existingCampaign.approval_status === "PENDING" && (!canDecide || isOwnRequest) && (
                <Typography variant="caption" color="text.secondary">
                  {!canDecide ? needsRole(["approver"]) : "You requested this campaign, so another approver must approve it."}
                </Typography>
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.provision_status === "READY" && existingCampaign.approval_id && !approvedLaunchStarted && (
                <Button variant="contained" color="success" sx={{ alignSelf: "flex-start", mt: 1 }} onClick={handleLaunchApprovedCampaign} disabled={isDeciding || !canStartApproved}>
                  {isDeciding ? "Starting workflow..." : "Launch Approved Campaign"}
                </Button>
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.provision_status === "READY" && approvedLaunchStarted && (
                <Alert severity="info" sx={{ mt: 1 }}>Launch is in progress. Campaign status will update when Workflow 2 finishes.</Alert>
              )}
              {existingCampaign.provision_status === "READY" && (existingCampaign.approval_status == null || existingCampaign.approval_status === "REJECTED") && (
                <Button variant="outlined" sx={{ alignSelf: "flex-start", mt: 1 }} onClick={handleLaunchCampaign} disabled={isLaunching || !canLaunch}>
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

      <Box sx={{ mb: 2 }}>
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
            !canLaunch ||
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
          {!canLaunch && <> {needsRole(["marketing"])}</>}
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
        <CardContent sx={{ p: 2 }}>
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
                spacing={1.5}
                sx={{ mb: 2 }}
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
                  Run mode: <strong>{preview.demo_enabled ? "Dry run (test customers only)" : "Live (all eligible customers)"}</strong>
                </Typography>

                <Typography variant="body2">
                  Recipients at launch: <strong>{preview.demo_selected_count}</strong>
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

      <Snackbar
        open={ack !== null}
        autoHideDuration={6000}
        onClose={(_, reason) => { if (reason !== "clickaway") setAck(null); }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        {ack ? (
          <Alert severity={ack.severity} variant="filled" onClose={() => setAck(null)} sx={{ width: "100%" }}>
            {ack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
