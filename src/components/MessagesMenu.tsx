import { useCallback, useEffect, useState } from "react";
import { Badge, Box, Button, Divider, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import { useNavigate } from "react-router-dom";
import { campaignName } from "../modules/campaigns/catalog";
import { visuallyHidden } from "./a11y/visuallyHidden";
import {
  getCampaignMessages,
  markCampaignMessagesRead,
  type ApprovalEvent,
  type CampaignMessages,
} from "../services/campaignService";

const POLL_MS = 60_000;

const VERBS: Record<ApprovalEvent["event"], string> = {
  REQUESTED: "sent for approval",
  WITHDRAWN: "withdrawn",
  APPROVED: "approved",
  REJECTED: "rejected",
  PUBLISHED: "published",
  CANCELLED: "cancelled",
  STOPPED: "stopped",
};

const WITH_REASON = new Set<ApprovalEvent["event"]>(["REJECTED", "CANCELLED", "STOPPED"]);

function when(value: string): string {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`).toLocaleString();
}

/** Messages about the user's own approval requests: approved, rejected (with the reason), published. */
export default function MessagesMenu() {
  const [data, setData] = useState<CampaignMessages>({ unread: 0, messages: [] });
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();

  const load = useCallback(() => {
    getCampaignMessages()
      .then(setData)
      .catch(() => { /* the connection banner reports an unreachable service */ });
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, POLL_MS);
    window.addEventListener("focus", load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  const open = async (message: ApprovalEvent) => {
    setAnchor(null);
    if (!message.read_at) {
      await markCampaignMessagesRead([message.id]).catch(() => undefined);
      load();
    }
    navigate(`/campaigns?campaign=${encodeURIComponent(message.campaign_code)}`);
  };

  const markAll = async () => {
    await markCampaignMessagesRead().catch(() => undefined);
    load();
  };

  const label = data.unread ? `Messages, ${data.unread} unread` : "Messages";
  return (
    <>
      <Tooltip title={label} describeChild>
        <IconButton onClick={(event) => setAnchor(event.currentTarget)} aria-haspopup="menu" sx={{ mr: 1 }}>
          <Box component="span" sx={visuallyHidden}>{label}</Box>
          <Badge badgeContent={data.unread} color="error" aria-hidden>
            <NotificationsNoneOutlinedIcon />
          </Badge>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { width: 380, maxWidth: "calc(100vw - 32px)" } } }}
      >
        <Box sx={{ px: 2, py: 1, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="subtitle2" component="p">Campaign decisions</Typography>
          {data.unread > 0 && <Button size="small" onClick={markAll}>Mark all read</Button>}
        </Box>
        <Divider />
        {data.messages.length === 0 && (
          <Box sx={{ px: 2, py: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Decisions about campaigns you send for approval appear here.
            </Typography>
          </Box>
        )}
        {data.messages.slice(0, 20).map((message) => (
          <MenuItem
            key={message.id}
            onClick={() => void open(message)}
            sx={{ whiteSpace: "normal", alignItems: "flex-start", py: 1.25, bgcolor: message.read_at ? undefined : "action.hover" }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: message.read_at ? 400 : 600 }}>
                {campaignName(message.campaign_code)} was {VERBS[message.event]} by {message.actor}
              </Typography>
              {message.comment && (
                <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                  {WITH_REASON.has(message.event) ? "Reason: " : "Comment: "}“{message.comment}”
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary">{when(message.created_at)}</Typography>
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
