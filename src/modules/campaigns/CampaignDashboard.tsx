
import { useState } from "react";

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
  previewCampaign,
  startCampaignWorkflow,
  type CampaignPreviewResult,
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

  // 2. Derived campaign
  const campaign = campaigns.find(
    (item) => item.code === selectedCampaign
  );

  // 3. Event handler
  const handleLaunchCampaign = async () => {
    setIsPreparing(true);
    setApiError(null);
    setPreview(null);

    try {
      const result = await startCampaignWorkflow({
        campaign_code: selectedCampaign,
        dry_run: true,
      });

      setExecutionId(result.execution_id);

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

  const [executionId, setExecutionId] = useState<string | null>(null);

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
            justifyContent="space-between"
            alignItems={{ xs: "stretch", sm: "center" }}
            spacing={2}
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
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", md: "center" }}
              spacing={2}
            >
              <Box sx={{ flex: 1 }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mb: 1 }}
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
                  flexWrap="wrap"
                  useFlexGap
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
                      : <RocketLaunchOutlinedIcon />
                  }
                  onClick={handleLaunchCampaign}
                  disabled={isPreparing}
                  sx={{ minWidth: 180 }}
                  >
                  {isPreparing ? "Starting Campaign..." : "Launch Campaign"}
              </Button>
            </Stack>

            {executionId && (
              <Alert severity="info">
                Campaign workflow started successfully.
                Execution ID: {executionId}
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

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
                      justifyContent="space-between"
                    >
                      <Typography variant="body2" color="text.secondary">
                        {reason.replaceAll("_", " ")}
                      </Typography>

                      <Typography variant="body2" fontWeight={600}>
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

              <Typography fontWeight={600}>
                No preparation result yet
              </Typography>

              <Typography variant="body2">
                Select a campaign and click Prepare Campaign.
              </Typography>
            </Box>
          )}

          
        </CardContent>
      </Card>

      {/* moving here */}
      {/* Approval area */}
      <Card sx={{ mt: 3 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6">
            Approval
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Approval and rejection will be enabled after a preparation
            result is available.
          </Typography>

          <Divider sx={{ my: 2 }} />

          <Stack direction="row" spacing={2}>
            <Button variant="contained" color="success" disabled>
              Approve Campaign
            </Button>

            <Button variant="outlined" color="error" disabled>
              Reject Campaign
            </Button>
          </Stack>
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

                <Typography fontWeight={600}>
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

                <Typography fontWeight={600}>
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

                <Typography fontWeight={600}>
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
