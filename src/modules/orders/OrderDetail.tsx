import { useEffect, useState, type ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate } from "react-router-dom";
import { apiErrorMessage } from "../../services/inventoryService";
import { getOrder, type OrderDetailResponse, type OrderDocument, type PaymentMethod } from "../../services/ordersService";
import { PanelHeader } from "../inventory/shared";
import { useAuth } from "../../app/auth/useAuth";
import { usePendingApprovals } from "../../app/approvals/usePendingApprovals";
import OrderDecisionDialog, { type Decision } from "./OrderDecisionDialog";
import { formatDay, formatMoney, SOURCE_LABELS, statusColor } from "./format";

/** One order's journey: header, exceptions, timeline, the Saleor side, lines and every linked document. */
export default function OrderDetailView({ name }: { name: string }) {
  const navigate = useNavigate();
  const [order, setOrder] = useState<OrderDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [toast, setToast] = useState<{ message: string; severity: "success" | "error" } | null>(null);
  const canDecide = useAuth().can("order_approver");
  const { refresh: refreshBadge } = usePendingApprovals();

  useEffect(() => {
    let cancelled = false;
    getOrder(name)
      .then((result) => { if (!cancelled) { setOrder(result); setError(null); } })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); });
    return () => { cancelled = true; };
  }, [name, reloadKey]);

  // Back keeps the list's filters and page (they are in its URL).
  const back = (
    <Button startIcon={<ArrowBackIcon />} onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/orders"))} sx={{ alignSelf: "flex-start" }}>
      All orders
    </Button>
  );
  if (error) return <Stack spacing={2}>{back}<Alert severity="error">{error}</Alert></Stack>;
  if (!order) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress size={28} aria-label="Loading order" /></Box>;

  const paymentMethod = order.saleor?.payment_method;

  return (
    <Stack spacing={2}>
      {back}
      <Card>
        <CardContent>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between" }}>
            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
                <Typography variant="h6">{order.customer}</Typography>
                <Chip size="small" label={order.status} color={statusColor(order.status)} variant={order.legacy ? "outlined" : "filled"} />
                <Chip size="small" variant="outlined" label={order.channel || SOURCE_LABELS[order.source]} />
                {paymentMethod && paymentMethod.kind !== "none" && (
                  <Chip size="small" variant="outlined" label={paymentMethod.label} color={paymentMethod.to_collect ? "warning" : "default"} />
                )}
              </Stack>
              <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                {SOURCE_LABELS[order.source]} {order.source === "saleor" ? "order" : "order ID"} {order.reference ?? "—"} · placed {formatDay(order.date)}
                {order.delivery_date && !order.legacy ? ` · delivery by ${formatDay(order.delivery_date)}` : ""}{order.customer_id !== order.customer ? ` · customer ${order.customer_id}` : ""}
              </Typography>
            </Box>
            <Box sx={{ textAlign: { md: "right" } }}>
              <Typography variant="h5">{formatMoney(order.grand_total)}</Typography>
              {paymentMethod?.to_collect ? (
                <Typography variant="body2" sx={{ color: "warning.main", fontWeight: 600 }}>
                  Collect {formatMoney(paymentMethod.to_collect)} in cash on delivery
                </Typography>
              ) : null}
              {!order.legacy && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {Math.round(order.per_delivered)}% delivered · {Math.round(order.per_billed)}% billed · ERPNext: {order.erpnext_status}
                </Typography>
              )}
            </Box>
          </Stack>
          {order.flags.length > 0 && (
            <Stack spacing={1} sx={{ mt: 2 }}>
              {order.flags.map((flag) => <Alert key={flag.text} severity={flag.level}>{flag.text}</Alert>)}
            </Stack>
          )}
          {order.approval?.status === "PENDING" && (
            <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
              <Button variant="contained" disabled={!canDecide} onClick={() => setDecision("approve")}>Approve order</Button>
              <Button color="error" disabled={!canDecide} onClick={() => setDecision("reject")}>Reject</Button>
              {!canDecide && <Typography variant="body2" color="text.secondary">Needs the UCP Order Approver role in ERPNext.</Typography>}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: order.saleor ? "1fr 1fr" : "1fr" } }}>
        <Card>
          <CardContent>
            <PanelHeader title="Timeline" description={order.legacy ? "Only the order itself came across from the legacy system; its delivery and payment stayed there." : "What happened to the order, in order, across Saleor and ERPNext."} />
            <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {order.timeline.map((event, index) => (
                <Box component="li" key={`${event.kind}-${event.doc ?? index}-${index}`}
                  sx={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 1.5, py: 0.75, borderBottom: 1, borderColor: "divider" }}>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>{formatDay(event.date)}</Typography>
                  <Typography variant="body2">
                    {event.title}
                    {event.doc && event.doc !== order.name && <Typography component="span" variant="caption" sx={{ color: "text.secondary", ml: 0.75 }}>{event.doc}</Typography>}
                  </Typography>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
        {order.saleor && (
          <Card>
            <CardContent>
              <PanelHeader title="In Saleor" description="Read live from Saleor, the system of record for online orders and payments." />
              {order.saleor.error ? (
                <Alert severity="warning">{order.saleor.error}</Alert>
              ) : (
                <>
                  <Facts rows={[
                    ["Order", `#${order.saleor.number}`],
                    ["Status", humanise(order.saleor.status)],
                    ["Payment method", paymentMethodText(order.saleor.payment_method)],
                    ["Payment", `${humanise(order.saleor.charge_status)}${order.saleor.is_paid ? " (paid)" : ""}`],
                    ["Total", formatMoney(order.saleor.total)],
                    ["Charged", formatMoney(order.saleor.charged)],
                    ["Refunded", formatMoney(order.saleor.refunded)],
                    ["Shipping", order.saleor.shipping_method ?? "—"],
                  ]} />
                  {(order.saleor.fulfilments?.length ?? 0) > 0 && (
                    <TableContainer sx={{ mt: 2 }}>
                      <Table size="small">
                        <TableHead><TableRow><TableCell>Fulfilment</TableCell><TableCell>Status</TableCell><TableCell align="right">Units</TableCell></TableRow></TableHead>
                        <TableBody>
                          {order.saleor.fulfilments!.map((f) => (
                            <TableRow key={f.id}>
                              <TableCell>{formatDay(f.created)}</TableCell>
                              <TableCell>{humanise(f.status)}</TableCell>
                              <TableCell align="right">{f.units}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}
      </Box>

      <Card>
        <CardContent>
          <PanelHeader title="Items" />
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Item</TableCell>
                  <TableCell>Warehouse</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  {!order.legacy && <TableCell align="right">Delivered</TableCell>}
                  <TableCell align="right">Rate</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {order.lines.map((line, index) => (
                  <TableRow key={`${line.item_code}-${index}`}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: "monospace" }}>{line.item_code}</Typography>
                      {line.item_name !== line.item_code && <Typography variant="caption" sx={{ color: "text.secondary" }}>{line.item_name}</Typography>}
                    </TableCell>
                    <TableCell>{line.warehouse}</TableCell>
                    <TableCell align="right">{line.qty} {line.uom}</TableCell>
                    {!order.legacy && <TableCell align="right">{line.delivered_qty}</TableCell>}
                    <TableCell align="right">{formatMoney(line.rate)}</TableCell>
                    <TableCell align="right">{formatMoney(line.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{ ml: "auto", mt: 2, maxWidth: 360 }}>
            <Facts rows={[
              ["Net total", formatMoney(order.totals.net_total)],
              ...(order.totals.discount_amount ? [["Discount", `− ${formatMoney(order.totals.discount_amount)}`] as [string, string]] : []),
              ...order.totals.taxes.map((tax) => [tax.description, formatMoney(tax.amount)] as [string, string]),
              ["Grand total", formatMoney(order.totals.grand_total)],
            ]} />
          </Box>
        </CardContent>
      </Card>

      {!order.legacy && (
        <Card>
          <CardContent>
            <PanelHeader title="Documents in ERPNext" description="Deliveries, invoices and payments linked to this order, returns and refunds included." />
            <Stack spacing={2.5}>
              <DocumentTable title="Delivery Notes" empty="Nothing delivered yet." rows={order.deliveries} returnLabel="Return" />
              <DocumentTable title="Sales Invoices" empty="Not invoiced yet." rows={order.invoices} returnLabel="Credit note" outstanding />
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>Payments</Typography>
                {order.payments.length === 0 ? (
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>No payments recorded.</Typography>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Payment Entry</TableCell><TableCell>Date</TableCell><TableCell>Type</TableCell>
                          <TableCell>Mode</TableCell><TableCell>Reference</TableCell><TableCell align="right">Amount</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {order.payments.map((p) => (
                          <TableRow key={p.name} sx={{ opacity: p.docstatus === 2 ? 0.6 : 1 }}>
                            <TableCell>{p.name}{p.docstatus === 2 ? " (cancelled)" : ""}</TableCell>
                            <TableCell>{formatDay(p.posting_date)}</TableCell>
                            <TableCell>{p.payment_type === "Pay" ? "Refund" : "Receipt"}</TableCell>
                            <TableCell>{p.mode_of_payment ?? "—"}</TableCell>
                            <TableCell>{p.reference_no ?? "—"}</TableCell>
                            <TableCell align="right">{formatMoney(p.paid_amount)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Box>
            </Stack>
          </CardContent>
        </Card>
      )}

      {order.sync.length > 0 && (
        <Card>
          <CardContent>
            <PanelHeader title="Integration records" description="What the integration service did for this order. Failed steps are retried on the Order Sync page." />
            <TableContainer>
              <Table size="small">
                <TableHead><TableRow><TableCell>When</TableCell><TableCell>Step</TableCell><TableCell>Status</TableCell><TableCell>Detail</TableCell></TableRow></TableHead>
                <TableBody>
                  {order.sync.map((row, index) => (
                    <TableRow key={`${row.kind}-${index}`}>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{new Date(row.at).toLocaleString()}</TableCell>
                      <TableCell>{humanise(row.event)}</TableCell>
                      <TableCell><Chip size="small" label={humanise(row.status)} color={row.status === "FAILED" ? "error" : row.status === "COMPLETED" ? "success" : "default"} /></TableCell>
                      <TableCell sx={{ color: row.error ? "error.main" : "text.secondary", overflowWrap: "anywhere" }}>{row.error ?? (row.retries ? `${row.retries} retries` : "")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}
      <OrderDecisionDialog
        approval={decision ? order.approval : null}
        decision={decision ?? "approve"}
        onClose={() => setDecision(null)}
        onDone={(message, severity) => {
          setToast({ message, severity });
          if (severity === "success") { setDecision(null); setReloadKey((key) => key + 1); refreshBadge(); }
        }}
      />
      <Snackbar open={Boolean(toast)} autoHideDuration={8000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        {toast ? <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ width: "100%" }}>{toast.message}</Alert> : undefined}
      </Snackbar>
    </Stack>
  );
}

function DocumentTable({ title, empty, rows, returnLabel, outstanding = false }: {
  title: string; empty: string; rows: OrderDocument[]; returnLabel: string; outstanding?: boolean;
}) {
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 0.75 }}>{title}</Typography>
      {rows.length === 0 ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>{empty}</Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Document</TableCell><TableCell>Date</TableCell><TableCell>Status</TableCell>
                <TableCell align="right">Amount</TableCell>{outstanding && <TableCell align="right">Outstanding</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.name} sx={{ opacity: row.docstatus === 2 ? 0.6 : 1 }}>
                  <TableCell>
                    {row.name}
                    {row.is_return ? <Chip size="small" variant="outlined" label={returnLabel} sx={{ ml: 1 }} /> : null}
                  </TableCell>
                  <TableCell>{formatDay(row.posting_date)}</TableCell>
                  <TableCell>{row.docstatus === 2 ? "Cancelled" : row.docstatus === 0 ? "Draft" : row.status}</TableCell>
                  <TableCell align="right">{formatMoney(row.grand_total)}</TableCell>
                  {outstanding && <TableCell align="right">{formatMoney(row.outstanding_amount)}</TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 0.75, m: 0 }}>
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: "contents" }}>
          <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>{label}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, textAlign: "right" }}>{value}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/** "Razorpay · card (MasterCard)", "Cash on delivery · to collect on delivery" */
function paymentMethodText(method: PaymentMethod | undefined): string {
  if (!method) return "—";
  return method.detail ? `${method.label} · ${method.detail}` : method.label;
}

/** "PARTIALLY_RETURNED" -> "Partially returned" */
function humanise(value: string | null | undefined): string {
  if (!value) return "—";
  if (/[a-z]/.test(value)) return value; // already words, e.g. "Delivery note MAT-DN-2026-00009"
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
