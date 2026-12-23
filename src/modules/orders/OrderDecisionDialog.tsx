import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from "@mui/material";
import { apiErrorMessage } from "../../services/inventoryService";
import { approveOrder, rejectOrder, type OrderApproval } from "../../services/orderApprovalService";
import { formatMoney } from "./format";

export type Decision = "approve" | "reject";

/** Approve (comment optional) or reject (reason required) one high-value order. */
export default function OrderDecisionDialog({ approval, decision, onClose, onDone }: {
  approval: OrderApproval | null;
  decision: Decision;
  onClose: () => void;
  onDone: (message: string, severity: "success" | "error") => void;
}) {
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const rejecting = decision === "reject";
  const label = approval ? `Saleor #${approval.saleor_order_number} (${formatMoney(approval.amount)})` : "";

  const close = () => { if (!busy) { setComment(""); onClose(); } };
  const run = async () => {
    if (!approval) return;
    setBusy(true);
    try {
      if (rejecting) {
        await rejectOrder(approval.id, comment.trim());
        onDone(`${label}: rejected. Cancel the order in Saleor (refund it there if it was paid).`, "success");
      } else {
        const result = await approveOrder(approval.id, comment.trim());
        const payment = result.payment?.status === "recorded" ? " Payment recorded." : "";
        onDone(`${label}: approved, ${approval.erp_sales_order_id} submitted.${payment}`, "success");
      }
      setComment("");
    } catch (cause) {
      onDone(apiErrorMessage(cause, rejecting ? "The order could not be rejected." : "The order could not be approved."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(approval)} onClose={close} aria-labelledby="order-decision-title" fullWidth maxWidth="sm">
      <DialogTitle id="order-decision-title">{rejecting ? "Reject" : "Approve"} {label}?</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          {rejecting
            ? "The decision is recorded and alerted; the order is not cancelled automatically. Cancel it in the Saleor dashboard afterwards (refund it there if it was paid); the draft Sales Order is then removed."
            : `${approval?.erp_sales_order_id ?? "The Sales Order"} is submitted in ERPNext: it reserves the stock and can be delivered. What Saleor has already charged is recorded as a payment.`}
        </DialogContentText>
        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={2}
          label={rejecting ? "Reason" : "Comment (optional)"}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          helperText={rejecting ? "At least 5 characters, e.g. Credit limit exceeded." : undefined}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy}>Cancel</Button>
        <Button
          variant="contained"
          color={rejecting ? "error" : "primary"}
          onClick={run}
          disabled={busy || (rejecting && comment.trim().length < 5)}
        >
          {busy ? (rejecting ? "Rejecting…" : "Approving…") : rejecting ? "Reject" : "Approve"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
