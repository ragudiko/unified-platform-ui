import { Fragment, useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Divider, Drawer, IconButton, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import { askAssistant } from "../services/assistantService";
import { apiErrorMessage } from "../services/inventoryService";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
}

const EXAMPLES = [
  "Show Saleor order #41",
  "Which items are low in Pune?",
  "Are there any sync failures?",
];

function newConversationId(): string {
  return `c-${Date.now().toString(36)}`;
}

/** Bold (**text**) and inline code (`text`) inside one line; everything else stays plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <Box key={index} component="code" sx={{ fontFamily: "monospace", fontSize: "0.85em", bgcolor: "action.hover", px: 0.5, borderRadius: 0.5 }}>
          {part.slice(1, -1)}
        </Box>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

/** A small, safe subset of Markdown: paragraphs, bullet lists, bold, inline code. No HTML is ever injected. */
function AnswerText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <Box key={blocks.length} component="ul" sx={{ m: 0, pl: 2.5 }}>
          {bullets.map((item, index) => <li key={index}>{inline(item)}</li>)}
        </Box>,
      );
      bullets = [];
    }
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const bullet = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (bullet) {
      bullets.push(bullet[1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    blocks.push(
      <Typography key={blocks.length} variant="body2" sx={{ fontWeight: heading ? 650 : undefined }}>
        {inline(heading ? heading[1] : line)}
      </Typography>,
    );
  }
  flush();
  return <Stack spacing={0.75} sx={{ "& li": { typography: "body2" } }}>{blocks}</Stack>;
}

function Bubble({ message }: { message: ChatMessage }) {
  const mine = message.role === "user";
  return (
    <Box sx={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
      <Paper
        variant="outlined"
        sx={{
          px: 1.5,
          py: 1,
          maxWidth: "88%",
          bgcolor: mine ? "primary.main" : "background.paper",
          color: mine ? "primary.contrastText" : "text.primary",
          borderColor: mine ? "primary.main" : "divider",
          overflowWrap: "anywhere",
        }}
      >
        {mine ? <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{message.text}</Typography> : <AnswerText text={message.text} />}
      </Paper>
    </Box>
  );
}

/** Header button and side panel for the Operations assistant (read-only: it looks things up, it never changes data). */
export default function AssistantPanel() {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState(newConversationId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy, open]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setError(null);
    setMessages((list) => [...list, { id: nextId.current++, role: "user", text: message }]);
    setBusy(true);
    try {
      const answer = await askAssistant(message, conversationId);
      setMessages((list) => [...list, { id: nextId.current++, role: "assistant", text: answer || "The assistant gave no answer." }]);
    } catch (cause) {
      setError(apiErrorMessage(cause, "The assistant could not answer. Try again in a moment."));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(draft);
    }
  };

  const restart = () => {
    setConversationId(newConversationId());
    setMessages([]);
    setError(null);
  };

  return (
    <>
      <Tooltip title="Operations assistant">
        <IconButton aria-label="Open the operations assistant" onClick={() => setOpen(true)} sx={{ mr: 0.5 }}>
          <SmartToyOutlinedIcon />
        </IconButton>
      </Tooltip>
      <Drawer
        anchor="right"
        open={open}
        onClose={() => setOpen(false)}
        keepMounted
        slotProps={{ paper: { sx: { width: { xs: "100%", sm: 420 }, display: "flex", flexDirection: "column" } } }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 2, py: 1.5 }}>
          <SmartToyOutlinedIcon color="primary" />
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 650, lineHeight: 1.2 }}>Operations assistant</Typography>
            <Typography variant="caption" color="text.secondary">Orders, stock and sync health · read-only</Typography>
          </Box>
          <Tooltip title="New conversation">
            <span>
              <IconButton aria-label="Start a new conversation" onClick={restart} disabled={busy || messages.length === 0}>
                <AddCommentOutlinedIcon />
              </IconButton>
            </span>
          </Tooltip>
          <IconButton aria-label="Close the assistant" onClick={() => setOpen(false)}>
            <CloseOutlinedIcon />
          </IconButton>
        </Stack>
        <Divider />

        <Box sx={{ flexGrow: 1, overflowY: "auto", px: 2, py: 2 }} aria-live="polite">
          {messages.length === 0 && (
            <Box sx={{ color: "text.secondary" }}>
              <Typography variant="body2" sx={{ mb: 1.5 }}>
                Ask about an order (Sales Order or Saleor number), stock levels by item or warehouse, or failed syncs.
                The assistant looks the answer up in the integration service; it cannot change anything.
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
                {EXAMPLES.map((example) => (
                  <Chip key={example} label={example} variant="outlined" onClick={() => void send(example)} disabled={busy} />
                ))}
              </Stack>
            </Box>
          )}
          <Stack spacing={1.25}>
            {messages.map((message) => <Bubble key={message.id} message={message} />)}
            {busy && (
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "text.secondary" }}>
                <CircularProgress size={16} />
                <Typography variant="body2">Looking it up…</Typography>
              </Stack>
            )}
          </Stack>
          {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
          <div ref={endRef} />
        </Box>

        <Divider />
        <Box component="form" onSubmit={submit} sx={{ px: 2, pt: 1.5, pb: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "flex-end" }}>
            <TextField
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask a question"
              size="small"
              fullWidth
              multiline
              maxRows={5}
              slotProps={{ htmlInput: { "aria-label": "Question for the assistant", maxLength: 2000 } }}
            />
            <Button type="submit" variant="contained" disabled={busy || !draft.trim()} aria-label="Send" sx={{ minWidth: 0, px: 1.5 }}>
              <SendOutlinedIcon fontSize="small" />
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
            AI answers can be wrong. Check the Orders and Inventory pages before acting on them.
          </Typography>
        </Box>
      </Drawer>
    </>
  );
}
