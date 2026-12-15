
import { useEffect, useState, type ReactNode } from "react";

import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  InputLabel,
  Link,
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
  getApprovalHistory,
  withdrawApproval,
  cancelCampaign,
  stopCampaign,
  runFailed,
  type ApprovalEvent,
  type ExistingCampaignResult,
  type WorkflowRun,
  type CampaignPreviewResult,
  type CampaignStartResult,
  type CampaignRunMode,
} from "../../services/campaignService";
import { useConfirm, usePrompt } from "../../components/feedback/ConfirmProvider";
import { useSearchParams } from "react-router-dom";
import { usePendingApprovals } from "../../app/approvals/usePendingApprovals";
import { campaigns } from "./catalog";
import { useAuth } from "../../app/auth/useAuth";
import { needsRole } from "../../app/auth/roles";

// const [preview, setPreview] = useState<CampaignPreviewResult | null>(null);

// const [isPreparing, setIsPreparing] = useState(false);

// const [apiError, setApiError] = useState<string | null>(null);



/** The service stores UTC without a zone; mark it as UTC before showing local time. */
function utcDate(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
}

function utcTime(value: string): string {
  return utcDate(value).toLocaleString();
}

/** "3 test customers (dry run)": who the approval request covers. */
function approvalAudience(campaign: ExistingCampaignResult): string | null {
  if (campaign.recipient_count == null) return null;
  const dry = campaign.approval_run_mode !== "LIVE";
  const noun = dry ? "test customer" : "customer";
  const people = `${campaign.recipient_count} ${noun}${campaign.recipient_count === 1 ? "" : "s"}`;
  const synced = campaign.audience_synced_at ? `, copied to Mautic ${utcTime(campaign.audience_synced_at)}` : "";
  return `${people} (${dry ? "dry run" : "LIVE"}${synced})`;
}

const EVENT_LABELS: Record<ApprovalEvent["event"], { label: string; color: "default" | "success" | "error" | "info" }> = {
  REQUESTED: { label: "Sent for approval", color: "default" },
  WITHDRAWN: { label: "Withdrawn", color: "default" },
  APPROVED: { label: "Approved", color: "success" },
  REJECTED: { label: "Rejected", color: "error" },
  PUBLISHED: { label: "Published", color: "info" },
  CANCELLED: { label: "Cancelled", color: "default" },
  STOPPED: { label: "Stopped", color: "error" },
};

/** The campaign's approval trail: who asked, who decided and why, when it went out. */
function ApprovalHistory({ events }: { events: ApprovalEvent[] }) {
  if (events.length === 0) return null;
  return (
    <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: "divider" }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>Approval history</Typography>
      <Stack component="ol" spacing={1} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {events.map((item) => (
          <Box component="li" key={item.id} sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
            <Chip size="small" label={EVENT_LABELS[item.event].label} color={EVENT_LABELS[item.event].color} variant="outlined" sx={{ minWidth: 128 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                <strong>{item.actor}</strong>
                <Typography component="span" variant="caption" color="text.secondary"> · {utcTime(item.created_at)}{item.run_mode === "LIVE" ? " · LIVE" : ""}</Typography>
              </Typography>
              {item.comment && (
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                  “{item.comment}”
                </Typography>
              )}
            </Box>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

const RUN_LABELS = { PREPARE: "Preparation (Workflow 1)", PUBLISH: "Publishing (Workflow 2)" } as const;

/** Why the last n8n workflow run of a campaign did not finish, and what to do. */
function RunFailureAlert({ run, action, hint }: { run: WorkflowRun; action?: ReactNode; hint?: string }) {
  const label = RUN_LABELS[run.workflow];
  const title = run.status === "TIMED_OUT"
    ? `${label} did not finish`
    : `${label} failed${run.failed_step ? ` at ${run.failed_step}` : ""}`;
  return (
    <Alert severity="error" action={action} sx={{ mt: 2 }}>
      <AlertTitle>{title}</AlertTitle>
      {run.error ?? "No reason was reported."}
      <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>
        {run.started_by && <>Started by {run.started_by} </>}at {utcTime(run.started_at)}
        {run.execution_id && (
          <> · n8n execution{" "}
            {run.execution_url
              ? <Link href={run.execution_url} target="_blank" rel="noopener noreferrer" color="inherit">{run.execution_id}</Link>
              : run.execution_id}
          </>
        )}
        {run.workflow === "PREPARE" && <>. Nothing was sent to customers.</>}
        {hint && <> {hint}</>}
      </Typography>
    </Alert>
  );
}

/** One status for the campaign card, from its provisioning and approval state. */
/** One sentence under the status chips: where the campaign stands and who acts next. */
function statusNote(campaign: ExistingCampaignResult, decidesIt: boolean): string {
  if (campaign.provision_status === "CANCELLED") return "Cancelled before publishing; nothing was sent to customers.";
  if (campaign.provision_status === "STOPPED") return "Stopped in Mautic; no more messages are sent.";
  if (campaign.provision_status === "PUBLISHED") return "Published in Mautic; its messages go to the audience.";
  switch (campaign.approval_status) {
    case "PENDING":
      return decidesIt
        ? "Waiting for your decision. Nothing is sent to customers until it is approved."
        : "Waiting for a Campaign Approver. Nothing is sent to customers until it is approved.";
    case "APPROVED":
      return "Approved; ready to publish.";
    case "REJECTED":
      return "Not published; nothing was sent to customers.";
    case "WITHDRAWN":
      return "Request withdrawn; send it for approval again when it is ready.";
  }
  if (campaign.provision_status === "READY") return "In Mautic, unpublished. Send it for approval to publish it.";
  return campaign.message;
}

/** Label and value rows of the campaign card. */
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box
      component="dl"
      sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "180px 1fr" }, columnGap: 2, rowGap: 0.5, m: 0, mt: 0.5 }}
    >
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: "contents" }}>
          <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600, overflowWrap: "anywhere" }}>{value}</Typography>
        </Box>
      ))}
    </Box>
  );
}

function workflowStatus(campaign: ExistingCampaignResult): { label: string; color: "default" | "info" | "success" | "warning" | "error" } {
  if (campaign.provision_status === "CANCELLED") return { label: "Cancelled", color: "default" };
  if (campaign.provision_status === "STOPPED") return { label: "Stopped", color: "error" };
  if (campaign.provision_status === "PUBLISHED") return { label: "Published", color: "success" };
  switch (campaign.approval_status) {
    case "PENDING":
      return { label: "Approval pending", color: "warning" };
    case "APPROVED":
      return { label: "Approved", color: "success" };
    case "REJECTED":
      return { label: "Rejected", color: "error" };
    case "WITHDRAWN":
      return { label: "Request withdrawn", color: "default" };
  }
  if (campaign.provision_status === "READY") return { label: "Ready, not sent for approval", color: "info" };
  return { label: campaign.provision_status ?? "Found", color: "default" };
}

export default function CampaignDashboard() {
  // 1. State declarations
  // ?campaign=CODE (from the approval notice) opens that campaign.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCode = searchParams.get("campaign");
  const { pending: pendingForMe, refresh: refreshPending } = usePendingApprovals();
  const known = (code: string | null | undefined) => campaigns.some((item) => item.code === code);
  // The campaign the user picked; until then the one asked for in the URL, else
  // (for an approver) the first one waiting for them, else the first campaign.
  const [pickedCampaign, setSelectedCampaign] = useState<string | null>(null);
  const firstPending = pendingForMe[0]?.campaign_code;
  const selectedCampaign =
    pickedCampaign ??
    (known(requestedCode) ? requestedCode! : known(firstPending) ? firstPending! : campaigns[0].code);

  const [preview, setPreview] = useState<CampaignPreviewResult | null>(null);
  const confirm = useConfirm();
  const prompt = usePrompt();
  const [history, setHistory] = useState<ApprovalEvent[]>([]);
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
  // Workflow 1 did not create the approval request within the polling window.
  const [launchTimedOut, setLaunchTimedOut] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null);
  const [approvedLaunchStarted, setApprovedLaunchStarted] = useState(false);
  // n8n execution of the Workflow 2 run this page started, to spot its failure.
  const [publishExecution, setPublishExecution] = useState<string | null>(null);
  // Dry run or live, from CAMPAIGN_DRY_RUN; null while loading or if it could not be read.
  const [runMode, setRunMode] = useState<CampaignRunMode | null>(null);
  const [runModeError, setRunModeError] = useState(false);
  // Acknowledgement of the last action the user took (or its outcome).
  const [ack, setAck] = useState<{ message: string; severity: "success" | "info" } | null>(null);
  // Unknown counts as live: the warnings err on the side of real customers.
  const isLive = runMode ? !runMode.dry_run : true;

  // Separation of duties: the requester cannot approve their own campaign.
  const isOwnRequest = Boolean(user && existingCampaign?.requested_by === user.user);

  // Cancelled (before publishing) or stopped (after): it can be prepared again as a new campaign.
  const isClosed = existingCampaign?.provision_status === "CANCELLED" || existingCampaign?.provision_status === "STOPPED";
  const showPrepare = !existingCampaign?.campaign_exists || isClosed;
  const canAskApproval = existingCampaign?.approval_status == null ||
    existingCampaign.approval_status === "REJECTED" || existingCampaign.approval_status === "WITHDRAWN";
  const canWithdraw = existingCampaign?.approval_status === "PENDING" &&
    (isOwnRequest || can("admin"));
  const canCancel = canLaunch && Boolean(existingCampaign?.campaign_exists) && !isClosed &&
    existingCampaign?.provision_status !== "PUBLISHED" && !approvedLaunchStarted;
  const canStop = canDecide && existingCampaign?.provision_status === "PUBLISHED";

  // The last n8n run of this campaign, if it failed or never finished.
  // A later approval request (Send for approval) supersedes it.
  const lastRunFailed = !isClosed && runFailed(existingCampaign?.last_run) &&
    !(existingCampaign?.requested_at && utcDate(existingCampaign.requested_at) > utcDate(existingCampaign.last_run!.started_at))
    ? existingCampaign!.last_run!
    : null;
  const prepareFailed = lastRunFailed?.workflow === "PREPARE" ? lastRunFailed : null;
  const thisLaunchFailed = Boolean(prepareFailed && launchResult && prepareFailed.execution_id === String(launchResult.execution_id));

  // 2. Derived campaign
  const campaign = campaigns.find(
    (item) => item.code === selectedCampaign
  );

  // 3. Event handlers
  const selectCampaign = (code: string) => {
    // A different campaign starts with a clean slate.
    if (searchParams.has("campaign")) setSearchParams({}, { replace: true });
    setSelectedCampaign(code);
    setExistingCampaignError(null);
    setLaunchError(null);
    setLaunchResult(null);
    setLaunchTimedOut(false);
    setApprovedLaunchStarted(false);
    setPublishExecution(null);
    setDecisionError(null);
    setDecisionMessage(null);
  };

  // The approval trail; read again whenever the approval or publish state changes.
  const approvalKey = `${existingCampaign?.approval_id}:${existingCampaign?.approval_status}:${existingCampaign?.provision_status}`;
  useEffect(() => {
    let current = true;
    getApprovalHistory(selectedCampaign)
      .then((rows) => { if (current) setHistory(rows); })
      .catch(() => { if (current) setHistory([]); });
    return () => { current = false; };
  }, [selectedCampaign, approvalKey]);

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
          setAck({ message: `${selectedCampaign} is sent for approval.`, severity: "success" });
          return;
        }
        const run = result.last_run;
        if (run?.execution_id === launchResult.execution_id && runFailed(run)) {
          // Shown by RunFailureAlert; the service and n8n reported where it stopped.
          window.clearInterval(timer);
          return;
        }
      } catch {
        // Keep polling while Workflow 1 is preparing and provisioning.
      }
      // Slow after 2 minutes; the service gives up on a run after 10.
      if (attempts === 60) setLaunchTimedOut(true);
      if (attempts >= 330) window.clearInterval(timer);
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
          return;
        }
        const run = result.last_run;
        if (run?.workflow === "PUBLISH" && run.execution_id === publishExecution && runFailed(run)) {
          // The card shows the failure and offers Publish again.
          setDecisionMessage(null);
          setApprovedLaunchStarted(false);
          window.clearInterval(timer);
          return;
        }
      } catch {
        // Keep checking the persisted campaign state while Workflow 2 runs.
      }
      if (attempts >= 330) {
        setApprovedLaunchStarted(false);
        window.clearInterval(timer);
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [approvedLaunchStarted, publishExecution, selectedCampaign]);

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

  // For the approver: the audience recorded with the request, else the last Prepare.
  const approvalLine = () => {
    const audience = existingCampaign ? approvalAudience(existingCampaign) : null;
    const base = audience ? `Approval request covers ${audience}.` : audienceLine();
    return `${base} Consent is checked again just before publishing; anyone who withdrew it is left out.`;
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
    const isNew = existingCampaign?.campaign_exists === false || isClosed;
    const canRelaunch = Boolean(
      existingCampaign?.campaign_exists &&
      existingCampaign.provision_status === "READY" &&
      existingCampaign.platform_campaign_id &&
      canAskApproval
    );
    if ((!isNew && !canRelaunch) || isLoadingExisting || existingCampaignError) {
      return;
    }
    const confirmed = await confirm(
      isNew
        ? {
            title: `Prepare ${selectedCampaign} and send it for approval?`,
            message: <>Workflow 1 copies the eligible customers to Mautic and creates the campaign there, unpublished. Nothing is sent to customers yet: the campaign then waits for approval.<br /><br />{audienceLine()}</>,
            confirmLabel: "Prepare & send for approval",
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
    setLaunchTimedOut(false);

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
          ? `${selectedCampaign} is being prepared; it is sent for approval when Workflow 1 finishes.`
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
    const comment = await prompt({
      title: `Approve and publish ${selectedCampaign}?`,
      message: <>Approving starts Workflow 2: Mautic publishes the campaign and sends its messages to the audience. Sent messages cannot be recalled.<br /><br />{approvalLine()}{isLive && <><br /><br /><strong>Live mode: real customers receive this campaign.</strong></>}</>,
      confirmLabel: "Approve & publish",
      tone: isLive ? "error" : "warning",
      input: {
        label: "Comment for the requester (optional)",
        helperText: `${existingCampaign.requested_by ?? "The requester"} sees it in the Unified Platform and by email; it stays in the approval history.`,
      },
    });
    if (comment === null) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await approveCampaign(existingCampaign.approval_id, { comments: comment || undefined });
      setSelectedCampaign(selectedCampaign);
      refreshPending();
      setExistingCampaign({ ...existingCampaign, approval_status: "APPROVED" });
      const result = await launchApprovedCampaign(existingCampaign.approval_id);
      setPublishExecution(String(result.execution_id));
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
      title: `Publish approved campaign ${selectedCampaign}?`,
      message: <>Workflow 2 publishes the campaign in Mautic and sends its messages to the audience. Sent messages cannot be recalled.<br /><br />{approvalLine()}{isLive && <><br /><br /><strong>Live mode: real customers receive this campaign.</strong></>}</>,
      confirmLabel: "Publish",
      tone: isLive ? "error" : "warning",
    });
    if (!confirmed) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      const result = await launchApprovedCampaign(existingCampaign.approval_id);
      setPublishExecution(String(result.execution_id));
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

  // After a lifecycle action: show the campaign as the service now has it.
  const reloadCampaign = async () => {
    try {
      setExistingCampaign(await getExistingCampaign(selectedCampaign));
    } catch {
      // The next load shows it; the action itself succeeded.
    }
    refreshPending();
  };

  const errorText = (error: any, fallback: string) => {
    const message = error?.response?.data?.detail || error?.message || fallback;
    return typeof message === "string" ? message : JSON.stringify(message);
  };

  const handleWithdraw = async () => {
    if (!existingCampaign?.approval_id) return;
    const comment = await prompt({
      title: `Withdraw the approval request for ${selectedCampaign}?`,
      message: "The approvers no longer see it. The campaign stays in Mautic, unpublished; you can send it for approval again.",
      confirmLabel: "Withdraw request",
      input: { label: "Comment for the approvers (optional)", helperText: "Kept in the approval history." },
    });
    if (comment === null) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await withdrawApproval(existingCampaign.approval_id, comment || undefined);
      setSelectedCampaign(selectedCampaign);
      await reloadCampaign();
      setAck({ message: `Approval request for ${selectedCampaign} withdrawn.`, severity: "info" });
    } catch (error: any) {
      setDecisionError(errorText(error, "Unable to withdraw the request."));
    } finally {
      setIsDeciding(false);
    }
  };

  const handleCancelCampaign = async () => {
    const pending = existingCampaign?.approval_status === "PENDING";
    const reason = await prompt({
      title: `Cancel ${selectedCampaign}?`,
      message: (
        <>
          The campaign is closed before it is published: nothing is sent to customers, and it is marked
          “[Cancelled]” in Mautic.{pending && <> Its pending approval request is withdrawn.</>} To run it later,
          prepare it again; that creates a new campaign.
        </>
      ),
      confirmLabel: "Cancel campaign",
      cancelLabel: "Keep it",
      tone: "error",
      input: {
        label: "Reason for cancelling",
        helperText: "Required. Kept in the approval history and shared with the requester.",
        minLength: 5,
      },
    });
    if (reason === null) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      const result = await cancelCampaign(selectedCampaign, reason);
      setSelectedCampaign(selectedCampaign);
      setLaunchResult(null);
      await reloadCampaign();
      if (result.mautic_warning) setDecisionMessage(result.mautic_warning);
      setAck({ message: `${selectedCampaign} is cancelled. Nothing was sent to customers.`, severity: "info" });
    } catch (error: any) {
      setDecisionError(errorText(error, "Unable to cancel the campaign."));
    } finally {
      setIsDeciding(false);
    }
  };

  const handleStopCampaign = async () => {
    const reason = await prompt({
      title: `Stop ${selectedCampaign}?`,
      message: (
        <>
          The campaign is unpublished in Mautic: no more messages are sent, including to customers who join its
          segment later. <strong>Messages already sent cannot be recalled.</strong>
        </>
      ),
      confirmLabel: "Stop campaign",
      cancelLabel: "Keep it running",
      tone: "error",
      input: {
        label: "Reason for stopping",
        helperText: "Required. Kept in the approval history and shared with the requester.",
        minLength: 5,
      },
    });
    if (reason === null) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await stopCampaign(selectedCampaign, reason);
      setSelectedCampaign(selectedCampaign);
      await reloadCampaign();
      setAck({ message: `${selectedCampaign} is stopped. Mautic sends no more messages.`, severity: "info" });
    } catch (error: any) {
      setDecisionError(errorText(error, "Unable to stop the campaign."));
    } finally {
      setIsDeciding(false);
    }
  };

  const handleRejectCampaign = async () => {
    if (!existingCampaign?.approval_id) return;
    const reason = await prompt({
      title: `Reject ${selectedCampaign}?`,
      message: "The campaign is not published and nobody receives it. The requester can fix it and send it for approval again.",
      confirmLabel: "Reject",
      tone: "error",
      input: {
        label: "Reason for rejection",
        placeholder: "What has to change before you can approve it?",
        helperText: `Required. ${existingCampaign.requested_by ?? "The requester"} sees it in the Unified Platform and by email; it stays in the approval history.`,
        minLength: 5,
      },
    });
    if (reason === null) return;
    setIsDeciding(true);
    setDecisionError(null);
    setDecisionMessage(null);
    try {
      await rejectCampaign(existingCampaign.approval_id, { comments: reason });
      setSelectedCampaign(selectedCampaign);
      refreshPending();
      setExistingCampaign({ ...existingCampaign, approval_status: "REJECTED", decided_by: user?.user ?? null, decision_comments: reason });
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
          {pendingForMe.length > 0 && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              <AlertTitle>
                {pendingForMe.length} campaign{pendingForMe.length === 1 ? " is" : "s are"} waiting for your approval
              </AlertTitle>
              <Stack spacing={0.75}>
                {pendingForMe.map((row) => (
                  <Stack key={row.id} direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
                    <Typography variant="body2" sx={{ minWidth: 0 }}>
                      <strong>{campaigns.find((item) => item.code === row.campaign_code)?.name ?? row.campaign_code}</strong>
                      {" "}· requested by {row.requested_by} {utcTime(row.requested_at)}
                      {row.recipient_count != null && <> · {row.recipient_count} {row.run_mode === "LIVE" ? "customer" : "test customer"}{row.recipient_count === 1 ? "" : "s"}{row.run_mode === "LIVE" ? " (LIVE)" : " (dry run)"}</>}
                    </Typography>
                    {row.campaign_code === selectedCampaign ? (
                      <Chip size="small" label="Shown below" variant="outlined" />
                    ) : (
                      <Button size="small" color="inherit" variant="outlined" onClick={() => selectCampaign(row.campaign_code)}>
                        Review
                      </Button>
                    )}
                  </Stack>
                ))}
              </Stack>
            </Alert>
          )}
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
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
                <Chip
                  label={workflowStatus(existingCampaign).label}
                  color={workflowStatus(existingCampaign).color}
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
                <Typography variant="body2" color="text.secondary">{statusNote(existingCampaign, canDecide && !isOwnRequest)}</Typography>
              </Stack>
              <Facts
                rows={[
                  ["Campaign code", existingCampaign.campaign_code],
                  ["Mautic campaign ID", existingCampaign.platform_campaign_id ?? "—"],
                  ["Version", existingCampaign.campaign_version ?? "—"],
                  ...(existingCampaign.requested_by
                    ? [["Requested by", <>{existingCampaign.requested_by}{existingCampaign.requested_at && <Typography component="span" variant="caption" color="text.secondary"> · {utcTime(existingCampaign.requested_at)}</Typography>}</>] as [string, ReactNode]]
                    : []),
                  ...(existingCampaign.decided_by && existingCampaign.approval_status !== "PENDING"
                    ? [[existingCampaign.approval_status === "WITHDRAWN" ? "Withdrawn by" : "Decided by", <>{existingCampaign.decided_by}{existingCampaign.decided_at && <Typography component="span" variant="caption" color="text.secondary"> · {utcTime(existingCampaign.decided_at)}</Typography>}</>] as [string, ReactNode]]
                    : []),
                  ...(approvalAudience(existingCampaign)
                    ? [["Audience for approval", approvalAudience(existingCampaign)] as [string, ReactNode]]
                    : []),
                  ["Published", existingCampaign.published_at ? utcTime(existingCampaign.published_at) : "—"],
                  ...(isClosed && existingCampaign.closed_by
                    ? [[existingCampaign.provision_status === "STOPPED" ? "Stopped by" : "Cancelled by", <>{existingCampaign.closed_by}{existingCampaign.closed_at && <Typography component="span" variant="caption" color="text.secondary"> · {utcTime(existingCampaign.closed_at)}</Typography>}</>] as [string, ReactNode]]
                    : []),
                ]}
              />
              {isClosed && (
                <Alert severity={existingCampaign.provision_status === "STOPPED" ? "error" : "info"} sx={{ mt: 1 }}>
                  <AlertTitle sx={{ mb: 0.5 }}>
                    Reason for {existingCampaign.provision_status === "STOPPED" ? "stopping" : "cancelling"}
                  </AlertTitle>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", borderLeft: 3, borderColor: "divider", pl: 1.25, py: 0.25 }}>
                    {existingCampaign.closed_reason || "No reason was recorded."}
                  </Typography>
                  {canLaunch && (
                    <Typography variant="caption" component="div" sx={{ mt: 1 }}>
                      Prepare & send for approval below creates a new campaign in Mautic.
                    </Typography>
                  )}
                </Alert>
              )}
              {!isClosed && existingCampaign.approval_status === "REJECTED" && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  <AlertTitle sx={{ mb: 0.5 }}>Reason for rejection</AlertTitle>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", borderLeft: 3, borderColor: "warning.main", pl: 1.25, py: 0.25 }}>
                    {existingCampaign.decision_comments || "No reason was recorded."}
                  </Typography>
                  {canLaunch && (
                    <Typography variant="caption" component="div" sx={{ mt: 1 }}>
                      Please fix it and send it for approval again.
                    </Typography>
                  )}
                </Alert>
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.decision_comments && (
                <Alert severity="success" sx={{ mt: 1 }}>
                  <AlertTitle sx={{ mb: 0.5 }}>Approver&apos;s comment</AlertTitle>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                    {existingCampaign.decision_comments}
                  </Typography>
                </Alert>
              )}
              {existingCampaign.removed_at_publish != null && existingCampaign.removed_at_publish > 0 && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  {existingCampaign.removed_at_publish} customer{existingCampaign.removed_at_publish === 1 ? " was" : "s were"} left
                  out at publish: no longer eligible (for example, marketing consent withdrawn after the audience was copied).
                </Alert>
              )}
              {existingCampaign.approval_status === "PENDING" && existingCampaign.approval_id && (
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button variant="contained" color="success" onClick={handleApproveCampaign} disabled={isDeciding || !canDecide || isOwnRequest}>
                    {isDeciding ? "Saving decision..." : "Approve & publish"}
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
              {!approvedLaunchStarted && lastRunFailed?.workflow === "PUBLISH" && existingCampaign.provision_status !== "PUBLISHED" && (
                <RunFailureAlert
                  run={lastRunFailed}
                  hint={existingCampaign.approval_status === "APPROVED" ? "The approval still stands: use Publish approved campaign to try again." : undefined}
                />
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.provision_status === "READY" && existingCampaign.approval_id && !approvedLaunchStarted && (
                <Button variant="contained" color="success" sx={{ alignSelf: "flex-start", mt: 1 }} onClick={handleLaunchApprovedCampaign} disabled={isDeciding || !canStartApproved}>
                  {isDeciding ? "Starting workflow..." : "Publish approved campaign"}
                </Button>
              )}
              {existingCampaign.approval_status === "APPROVED" && existingCampaign.provision_status === "READY" && approvedLaunchStarted && (
                <Alert severity="info" sx={{ mt: 1 }}>Launch is in progress. Campaign status will update when Workflow 2 finishes.</Alert>
              )}
              {existingCampaign.provision_status === "READY" && canAskApproval && (
                <Button variant="outlined" sx={{ alignSelf: "flex-start", mt: 1 }} onClick={handleLaunchCampaign} disabled={isLaunching || !canLaunch}>
                  {isLaunching ? "Sending for approval..." : existingCampaign.approval_status ? "Send for approval again" : "Send for approval"}
                </Button>
              )}
              {(canWithdraw || canCancel || canStop) && (
                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap", rowGap: 1 }}>
                  {canWithdraw && (
                    <Button variant="outlined" color="inherit" onClick={handleWithdraw} disabled={isDeciding}>
                      Withdraw request
                    </Button>
                  )}
                  {canCancel && (
                    <Button variant="text" color="error" onClick={handleCancelCampaign} disabled={isDeciding}>
                      Cancel campaign
                    </Button>
                  )}
                  {canStop && (
                    <Button variant="contained" color="error" onClick={handleStopCampaign} disabled={isDeciding}>
                      Stop campaign
                    </Button>
                  )}
                </Stack>
              )}
              {decisionError && <Alert severity="error" sx={{ mt: 1 }}>{decisionError}</Alert>}
              {decisionMessage && <Alert severity="success" sx={{ mt: 1 }}>{decisionMessage}</Alert>}
              <ApprovalHistory events={history} />
            </Stack>
          ) : (
            <Alert severity="info">
              {existingCampaign?.message ?? "No existing campaign information found."}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Box sx={{ mb: 2 }}>
        {showPrepare && <Button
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
            !(existingCampaign?.campaign_exists === false || isClosed) ||
            isLaunching ||
            (launchResult?.campaign_code === selectedCampaign && !thisLaunchFailed)
          }
        >
          {isLaunching ? "Preparing..." : "Prepare & send for approval"}
        </Button>}
        {showPrepare && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Workflow 1 copies the audience to Mautic, creates the campaign there unpublished and sends it for approval. Nothing reaches customers before an approver publishes it.
          {!canLaunch && <> {needsRole(["marketing"])}</>}
        </Typography>}
        {launchError && <Alert severity="error" sx={{ mt: 2 }}>{launchError}</Alert>}
        {prepareFailed && existingCampaign?.approval_status !== "PENDING" && (!launchResult || thisLaunchFailed) && (
          <RunFailureAlert
            run={prepareFailed}
            hint={existingCampaign?.campaign_exists ? "The campaign is in Mautic: use Send for approval above to try again." : undefined}
            action={!existingCampaign?.campaign_exists && canLaunch ? (
              <Button color="inherit" size="small" onClick={handleLaunchCampaign} disabled={isLaunching}>
                Try again
              </Button>
            ) : undefined}
          />
        )}
        {launchResult && launchResult.campaign_code === selectedCampaign && !thisLaunchFailed && (
          existingCampaign?.approval_status === "PENDING" ? (
            <Alert severity="success" sx={{ mt: 2 }}>
              <strong>Sent for approval.</strong> Workflow 1 prepared {launchResult.campaign_code} in Mautic and created
              the approval request (execution {launchResult.execution_id}). Nothing is sent to customers until a Campaign
              Approver approves it.
            </Alert>
          ) : launchTimedOut ? (
            <Alert severity="warning" icon={<CircularProgress size={18} color="inherit" />} sx={{ mt: 2 }}>
              Workflow 1 is taking longer than usual (execution {launchResult.execution_id}). This page keeps checking,
              and shows where it stopped if it fails.
            </Alert>
          ) : (
            <Alert severity="info" icon={<CircularProgress size={18} />} sx={{ mt: 2 }}>
              Workflow 1 is preparing {launchResult.campaign_code} in Mautic (execution {launchResult.execution_id}).
              It then sends the campaign for approval; this takes up to a minute.
            </Alert>
          )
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
