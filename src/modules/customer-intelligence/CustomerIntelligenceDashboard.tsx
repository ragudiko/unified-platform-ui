import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import {
  getCustomerIntelligenceDates,
  getStoredCustomerSegments,
  runCustomerSegmentation,
  type CustomerIntelligenceDates,
  type CustomerSegment,
  type CustomerSegmentationResult,
} from "../../services/customerIntelligenceService";
import SortableCell from "../../components/table/SortableCell";
import { useSort, type SortColumns } from "../../components/table/useSort";

const CUSTOMER_SORT: SortColumns<CustomerSegment, "customer" | "segment" | "recency" | "orders" | "monetary" | "cluster"> = {
  customer: { value: (row) => row.customer_id },
  segment: { value: (row) => row.segment },
  recency: { value: (row) => row.recency_days },
  orders: { value: (row) => row.frequency, first: "desc" },
  monetary: { value: (row) => row.monetary, first: "desc" },
  cluster: { value: (row) => row.cluster_id },
};

const formatNumber = (value: number | null | undefined, digits = 0) =>
  value == null
    ? "—"
    : new Intl.NumberFormat(undefined, {
        maximumFractionDigits: digits,
      }).format(value);

// ISO date (yyyy-mm-dd) as a readable local date, without a time-zone shift.
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (fromIso: string, toIso: string) =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);

/** Why a snapshot after the default date misleads; null when the date is fine. */
function lateSnapshotWarning(snapshotDate: string, dates: CustomerIntelligenceDates | null): string | null {
  const limit = dates?.default_snapshot_date;
  if (!dates || !limit || !snapshotDate || snapshotDate <= limit) return null;
  const gap = daysBetween(limit, snapshotDate);
  const beforeLiveOrders = !dates.live_start || snapshotDate < dates.live_start;
  if (gap < dates.window_days && beforeLiveOrders) {
    // A short gap with no orders in it: every recency grows by the gap, nothing else changes.
    return (
      `There are no orders between ${formatDate(limit)} and ${formatDate(snapshotDate)}. This snapshot adds ` +
      `${gap} ${gap === 1 ? "day" : "days"} to every customer's recency and finds nothing new.`
    );
  }
  const live = dates.live_start
    ? ` Live orders began on ${formatDate(dates.live_start)} and cover fewer than ${dates.window_days} days, too few to analyse on their own.`
    : "";
  return (
    `The order history ends on ${formatDate(limit)}.${live} A snapshot after ${formatDate(limit)} counts every day ` +
    "since then as inactivity, so most customers will look at risk or lost."
  );
}

const BUSINESS_SEGMENTS = [
  { segment: "Champions/VIP", segment_priority: 1 },
  { segment: "At-Risk High-Value", segment_priority: 2 },
  { segment: "Loyal/Regular", segment_priority: 3 },
  { segment: "New/Potential Loyalists", segment_priority: 4 },
  { segment: "Lost/Dormant", segment_priority: 5 },
];

export default function CustomerIntelligenceDashboard() {
  const [clusterCount, setClusterCount] = useState(5);
  const [snapshotDate, setSnapshotDate] = useState("");
  const [analyzedSnapshotDate, setAnalyzedSnapshotDate] = useState<string | null>(null);
  const [result, setResult] = useState<CustomerSegmentationResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoadingStored, setIsLoadingStored] = useState(true);
  const [dates, setDates] = useState<CustomerIntelligenceDates | null>(null);
  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const segmentRows = result?.segment_summary ?? [];
  const segments = result
    ? BUSINESS_SEGMENTS.map((definition) =>
        segmentRows.find((row) => row.segment === definition.segment) ?? {
          ...definition,
          customers: 0,
          customer_pct: 0,
          avg_recency: null,
          avg_frequency: null,
          avg_monetary: null,
          total_monetary: 0,
          revenue_pct: 0,
        },
      )
    : [];
  const populatedSegmentCount = segments.filter((segment) => segment.customers > 0).length;
  const customers = useMemo(() => result?.customer_segment_summary ?? [], [result]);
  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return customers.filter((customer) => {
      const matchesSearch =
        !query ||
        customer.customer_id.toLowerCase().includes(query) ||
        customer.segment.toLowerCase().includes(query);
      const matchesSegment =
        segmentFilter === "all" || customer.segment === segmentFilter;
      return matchesSearch && matchesSegment;
    });
  }, [customers, search, segmentFilter]);
  const snapshotWarning = lateSnapshotWarning(snapshotDate, dates);
  const customerSort = useSort(filteredCustomers, CUSTOMER_SORT, { onChange: () => setPage(0) });

  useEffect(() => {
    let active = true;
    getStoredCustomerSegments()
      .then((stored) => {
        if (active) setResult((current) => current ?? stored);
      })
      .catch(() => {
        if (active) setError("Stored customer segments could not be loaded. Run an analysis to see segments.");
      })
      .finally(() => {
        if (active) setIsLoadingStored(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCustomerIntelligenceDates()
      .then((loaded) => {
        if (!active) return;
        setDates(loaded);
        // Fill in the default unless the user already picked a date.
        setSnapshotDate((current) => current || loaded.default_snapshot_date || "");
      })
      .catch(() => {
        // Without the dates the field stays blank; a run without a date uses the same default.
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRunAnalysis = async () => {
    setIsRunning(true);
    setError(null);
    setNotice(null);
    setPage(0);
    try {
      const analysis = await runCustomerSegmentation({
        k: clusterCount,
        ...(snapshotDate ? { snapshot_date: snapshotDate } : {}),
      });
      setResult(analysis);
      setAnalyzedSnapshotDate(analysis.snapshot_date ?? (snapshotDate || null));
    } catch (cause: unknown) {
      const apiError = cause as {
        response?: { status?: number; data?: { detail?: unknown } };
        message?: string;
      };
      const detail = apiError.response?.data?.detail;
      if (apiError.response?.status === 503 && typeof detail === "string") {
        // Scoring is not installed on this server: the stored segments stay on screen.
        setNotice(detail);
        return;
      }
      setError(
        typeof detail === "string"
          ? detail
          : apiError.message ?? "Customer analysis failed. Please try again.",
      );
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <Box>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 2 }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <InsightsOutlinedIcon color="primary" />
            <Typography variant="h4">Customer Intelligence</Typography>
          </Stack>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Analyze ERPNext customer purchase history and review RFM segments.
          </Typography>
        </Box>
      </Stack>

      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ p: 2 }}>
          <Typography variant="h6">Run customer segmentation</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
            Uses ERPNext sales orders to calculate recency, frequency, and monetary value, then groups customers into business segments.
          </Typography>
          {isLoadingStored && !result && (
            <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: "center" }}>
              <CircularProgress size={16} />
              <Typography variant="body2" color="text.secondary">Loading stored segments…</Typography>
            </Stack>
          )}
          {result && (
            <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", rowGap: 1 }}>
              {result.source === "stored" ? (
                <Chip color="success" variant="outlined" label="Showing segments from the last scoring run" />
              ) : (
                <>
                  <Chip
                    color="success"
                    variant="outlined"
                    label={`Displayed results from ${new Date(result.generated_at).toLocaleString()}`}
                  />
                  <Chip
                    color="primary"
                    variant="outlined"
                    label={`Snapshot: ${analyzedSnapshotDate ? formatDate(analyzedSnapshotDate) : "Default"}`}
                  />
                </>
              )}
            </Stack>
          )}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{ alignItems: { sm: "center" } }}
          >
            <TextField
              size="small"
              label="Number of clusters"
              type="number"
              value={clusterCount}
              onChange={(event) => setClusterCount(Math.min(10, Math.max(2, Number(event.target.value) || 2)))}
              slotProps={{ htmlInput: { min: 2, max: 10 } }}
              sx={{ width: { sm: 180 } }}
              disabled={isRunning}
            />
            <TextField
              size="small"
              label="Snapshot date"
              type="date"
              value={snapshotDate}
              onChange={(event) => setSnapshotDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ width: { sm: 240 } }}
              disabled={isRunning}
            />
            <Button
              variant="contained"
              startIcon={isRunning ? <CircularProgress size={18} color="inherit" /> : <PlayArrowOutlinedIcon />}
              onClick={handleRunAnalysis}
              disabled={isRunning}
              sx={{ minWidth: 170 }}
            >
              {isRunning ? "Analyzing customers…" : "Run analysis"}
            </Button>
          </Stack>
          <Alert severity="info" sx={{ mt: 2 }}>
            Analysis runs in dry-run mode and does not update ERPNext customer fields. Recency is counted up to the snapshot date, and orders placed after it are left out.
            {dates?.default_snapshot_date
              ? ` The date starts at ${formatDate(dates.default_snapshot_date)}, the end of the order history, until live orders cover ${dates.window_days} days.`
              : ""}
          </Alert>
          {snapshotWarning && (
            <Alert
              severity="warning"
              sx={{ mt: 2 }}
              action={
                dates?.default_snapshot_date ? (
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => setSnapshotDate(dates.default_snapshot_date ?? "")}
                    disabled={isRunning}
                    sx={{ whiteSpace: "nowrap" }}
                  >
                    Use {formatDate(dates.default_snapshot_date)}
                  </Button>
                ) : undefined
              }
            >
              {snapshotWarning}
            </Alert>
          )}
          {isRunning && (
            <Alert severity="info" sx={{ mt: 2 }}>
              The analysis runs against ERPNext order data and may take several minutes. Keep this page open while it runs.
            </Alert>
          )}
          {notice && <Alert severity="warning" sx={{ mt: 2 }}>{notice}</Alert>}
          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </CardContent>
      </Card>

      {result && (
        <>
          {result.source !== "stored" && (
            <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
              {analyzedSnapshotDate ? `Analysis as of ${formatDate(analyzedSnapshotDate)}, shown` : "Analysis shown"} on this
              page only. Nothing in ERPNext was changed: customer segments, Mautic and campaigns still use the last
              scoring run.
            </Alert>
          )}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{ mb: 2, flexWrap: "wrap" }}
          >
            <Card sx={{ flex: 1, minWidth: 180 }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">Customers analyzed</Typography>
                <Typography variant="h4" component="p">{formatNumber(result.customers)}</Typography>
              </CardContent>
            </Card>
            <Card sx={{ flex: 1, minWidth: 180 }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">Defined business segments</Typography>
                <Typography variant="h4" component="p">{formatNumber(segments.length)}</Typography>
              </CardContent>
            </Card>
            <Card sx={{ flex: 1, minWidth: 180 }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">Segments with customers</Typography>
                <Typography variant="h4" component="p">{formatNumber(populatedSegmentCount)}</Typography>
              </CardContent>
            </Card>
            <Card sx={{ flex: 1, minWidth: 180 }}>
              <CardContent>
                <Typography variant="body2" color="text.secondary">K-means clusters</Typography>
                <Typography variant="h4" component="p">{formatNumber(result.k)}</Typography>
              </CardContent>
            </Card>
          </Stack>

          <Typography variant="h6" sx={{ mb: 1.5 }}>Segment overview</Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
              gap: 2,
              mb: 2,
            }}
          >
            {segments.map((segment) => (
              <Card key={segment.segment} variant="outlined">
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>{segment.segment}</Typography>
                    <Chip size="small" label={`Priority ${segment.segment_priority}`} />
                  </Stack>
                  <Typography variant="h4" component="p">{formatNumber(segment.customers)}</Typography>
                  <Typography variant="body2" color="text.secondary">{formatNumber(segment.customer_pct, 1)}% of customers</Typography>
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    Avg. recency {formatNumber(segment.avg_recency, 1)} days · Avg. orders {formatNumber(segment.avg_frequency, 1)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Avg. spend {formatNumber(segment.avg_monetary, 2)} · Revenue share {formatNumber(segment.revenue_pct, 1)}%
                  </Typography>
                  {segment.customers === 0 && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      No customers in this segment for the selected snapshot.
                    </Typography>
                  )}
                </CardContent>
              </Card>
            ))}
          </Box>

          <Card>
            <CardContent sx={{ p: 0 }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ p: 2, alignItems: { sm: "center" }, justifyContent: "space-between" }}
              >
                <Box>
                  <Typography variant="h6">Customer assignments</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatNumber(filteredCustomers.length)} customers match the current filters.
                  </Typography>
                </Box>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <TextField
                    size="small"
                    label="Search customers or segments"
                    value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(0); }}
                    sx={{ minWidth: 240 }}
                  />
                  <FormControl size="small" sx={{ minWidth: 200 }}>
                    <InputLabel id="segment-filter-label">Segment</InputLabel>
                    <Select
                      labelId="segment-filter-label"
                      value={segmentFilter}
                      label="Segment"
                      onChange={(event) => { setSegmentFilter(event.target.value); setPage(0); }}
                    >
                      <MenuItem value="all">All segments</MenuItem>
                      {segments.map((segment) => <MenuItem key={segment.segment} value={segment.segment}>{segment.segment}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Stack>
              </Stack>
              <TableContainer component={Paper} elevation={0} sx={{ maxHeight: 560 }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <SortableCell sorter={customerSort} column="customer">ERPNext customer</SortableCell>
                      <SortableCell sorter={customerSort} column="segment">Segment</SortableCell>
                      <SortableCell sorter={customerSort} column="recency" align="right">Recency (days)</SortableCell>
                      <SortableCell sorter={customerSort} column="orders" align="right">Orders</SortableCell>
                      <SortableCell sorter={customerSort} column="monetary" align="right">Monetary</SortableCell>
                      <SortableCell sorter={customerSort} column="cluster" align="right">Cluster</SortableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {customerSort.sorted
                      .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                      .map((customer) => (
                        <TableRow hover key={customer.customer_id}>
                          <TableCell>{customer.customer_id}</TableCell>
                          <TableCell><Chip size="small" variant="outlined" label={customer.segment} /></TableCell>
                          <TableCell align="right">{formatNumber(customer.recency_days)}</TableCell>
                          <TableCell align="right">{formatNumber(customer.frequency)}</TableCell>
                          <TableCell align="right">{formatNumber(customer.monetary, 2)}</TableCell>
                          <TableCell align="right">{formatNumber(customer.cluster_id)}</TableCell>
                        </TableRow>
                      ))}
                    {filteredCustomers.length === 0 && (
                      <TableRow><TableCell colSpan={6} align="center">No customers match these filters.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              <TablePagination
                component="div"
                count={filteredCustomers.length}
                page={page}
                onPageChange={(_, nextPage) => setPage(nextPage)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
                rowsPerPageOptions={[10, 25, 50, 100]}
              />
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
