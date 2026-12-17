import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Link,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlineOutlined";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { apiErrorMessage } from "../../services/inventoryService";
import { listOrders, type OrderList as OrderListData } from "../../services/ordersService";
import SortableCell from "../../components/table/SortableCell";
import { nextSort, type SortDirection, type SortState } from "../../components/table/useSort";
import { EmptyState, PanelHeader } from "../inventory/shared";
import { formatDay, formatMoney, SOURCE_LABELS, statusColor } from "./format";

type OrderColumn = "order" | "date" | "customer" | "total" | "status";

const FIRST: Record<OrderColumn, SortDirection> = { order: "desc", date: "desc", customer: "asc", total: "desc", status: "asc" };
const NEWEST_FIRST: SortState<OrderColumn> = { key: "date", direction: "desc" };
const PAGE_SIZES = [25, 50, 100];
const STATUSES = ["To Deliver and Bill", "To Deliver", "To Bill", "Completed", "Closed", "Cancelled"];
const CHANNELS: [string, string][] = [["india", "Online store (Saleor)"], ["pos", "Store (POS)"], ["online", "Online"], ["marketplace", "Marketplace"], ["phone", "Phone"]];

/** All channels' orders from ERPNext. Filters, page and sort live in the URL, so Back returns here unchanged. */
export default function OrderList() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const source = params.get("source") ?? "";
  const channel = params.get("channel") ?? "";
  const status = params.get("status") ?? "";
  const dateFrom = params.get("from") ?? "";
  const dateTo = params.get("to") ?? "";
  const page = Number(params.get("page") ?? 0);
  const rowsPerPage = Number(params.get("size") ?? PAGE_SIZES[0]);
  const sortKey = (params.get("sort") ?? NEWEST_FIRST.key) as OrderColumn;
  const direction = (params.get("dir") ?? NEWEST_FIRST.direction) as SortDirection;
  const sort: SortState<OrderColumn> = { key: sortKey in FIRST ? sortKey : NEWEST_FIRST.key, direction };

  const [typed, setTyped] = useState(search);
  const [data, setData] = useState<OrderListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Change some URL parameters; anything but the page goes back to the first page. */
  const update = (changes: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, String(value));
    }
    if (!("page" in changes)) next.delete("page");
    setLoading(true);
    setParams(next, { replace: true });
  };

  // Search after a short pause in typing.
  useEffect(() => {
    if (typed === search) return;
    const timer = window.setTimeout(() => update({ q: typed.trim() || null }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  useEffect(() => {
    let cancelled = false;
    listOrders({
      search: search || undefined,
      source: source || undefined,
      channel: channel || undefined,
      status: status || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      limit: rowsPerPage,
      offset: page * rowsPerPage,
      sort: sort.key,
      direction: sort.direction,
    })
      .then((result) => { if (!cancelled) { setData(result); setError(null); } })
      .catch((cause: unknown) => { if (!cancelled) setError(apiErrorMessage(cause)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [search, source, channel, status, dateFrom, dateTo, page, rowsPerPage, sort.key, sort.direction]);

  const sorter = {
    sort,
    toggle: (key: OrderColumn) => {
      const next = nextSort(sort, key, FIRST[key], NEWEST_FIRST) ?? NEWEST_FIRST;
      update({ sort: next.key === NEWEST_FIRST.key && next.direction === NEWEST_FIRST.direction ? null : next.key,
               dir: next.key === NEWEST_FIRST.key && next.direction === NEWEST_FIRST.direction ? null : next.direction });
    },
  };

  return (
    <Card>
      <CardContent>
        <PanelHeader
          title="All orders"
          description="Orders from every channel, as ERPNext holds them: Saleor online orders and the orders imported from the legacy system. Open an order to follow it through delivery, invoice and payment. Read-only."
        />
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} useFlexGap sx={{ mb: 2, flexWrap: "wrap" }}>
          <TextField size="small" label="Search" placeholder="Order, customer, #Saleor number, legacy ID" value={typed}
            onChange={(e) => setTyped(e.target.value)} sx={{ minWidth: 220 }} />
          <TextField select size="small" label="Source" value={source} onChange={(e) => update({ source: e.target.value })} sx={{ minWidth: 140 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="saleor">Saleor</MenuItem>
            <MenuItem value="legacy">Legacy</MenuItem>
          </TextField>
          <TextField select size="small" label="Channel" value={channel} onChange={(e) => update({ channel: e.target.value })} sx={{ minWidth: 170 }}>
            <MenuItem value="">All</MenuItem>
            {CHANNELS.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="ERPNext status" value={status} onChange={(e) => update({ status: e.target.value })} sx={{ minWidth: 170 }}>
            <MenuItem value="">All</MenuItem>
            {STATUSES.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="From" value={dateFrom} onChange={(e) => update({ from: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 160 }} />
          <TextField size="small" type="date" label="To" value={dateTo} onChange={(e) => update({ to: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 160 }} />
        </Stack>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {data && data.total === 0 ? (
          <EmptyState>No orders match these filters.</EmptyState>
        ) : data ? (
          <TableContainer sx={{ opacity: loading ? 0.6 : 1, transition: "opacity 0.2s" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <SortableCell sorter={sorter} column="order">Order</SortableCell>
                  <TableCell>Reference</TableCell>
                  <SortableCell sorter={sorter} column="date">Date</SortableCell>
                  <SortableCell sorter={sorter} column="customer">Customer</SortableCell>
                  <TableCell>Channel</TableCell>
                  <SortableCell sorter={sorter} column="total" align="right">Total</SortableCell>
                  <SortableCell sorter={sorter} column="status">Status</SortableCell>
                  <TableCell align="right">Delivered</TableCell>
                  <TableCell align="right">Billed</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.orders.map((order) => (
                  <TableRow key={order.name} hover>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Link component={RouterLink} to={`/orders/${encodeURIComponent(order.name)}`} underline="hover" sx={{ fontWeight: 600 }}>
                        {order.name}
                      </Link>
                      {order.flags.length > 0 && (
                        <Tooltip title={order.flags.join("; ")}>
                          <ErrorOutlineIcon color="error" fontSize="small" aria-label={order.flags.join("; ")} sx={{ ml: 0.75, verticalAlign: "middle" }} />
                        </Tooltip>
                      )}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Typography variant="body2" component="span">{order.reference ?? "—"}</Typography>
                      <Typography variant="caption" component="span" sx={{ color: "text.secondary", ml: 0.75 }}>{SOURCE_LABELS[order.source]}</Typography>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDay(order.date)}</TableCell>
                    <TableCell>{order.customer}</TableCell>
                    <TableCell>{order.channel}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(order.grand_total)}</TableCell>
                    <TableCell><Chip size="small" label={order.status} color={statusColor(order.status)} variant={order.source === "legacy" ? "outlined" : "filled"} /></TableCell>
                    <TableCell align="right">{order.source === "legacy" ? "—" : `${Math.round(order.per_delivered)}%`}</TableCell>
                    <TableCell align="right">{order.source === "legacy" ? "—" : `${Math.round(order.per_billed)}%`}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={data.total}
              page={page}
              onPageChange={(_, next: number) => update({ page: next })}
              rowsPerPage={rowsPerPage}
              rowsPerPageOptions={PAGE_SIZES}
              onRowsPerPageChange={(e) => update({ size: Number(e.target.value) === PAGE_SIZES[0] ? null : Number(e.target.value) })}
            />
          </TableContainer>
        ) : (
          <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}><CircularProgress size={28} aria-label="Loading orders" /></Box>
        )}
      </CardContent>
    </Card>
  );
}
