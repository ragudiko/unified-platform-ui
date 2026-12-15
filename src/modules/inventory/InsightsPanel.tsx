import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  LinearProgress,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import {
  apiErrorMessage,
  getInventoryInsights,
  type InsightItem,
  type InsightLevel,
  type InsightWarehouse,
  type InventoryInsights,
  type StockStatus,
  type WarehouseRole,
} from "../../services/inventoryService";
import { EmptyState, PanelHeader, StatCard } from "./shared";
import { formatCompactCurrency, formatCurrency, formatDate, formatNumber, formatPercent } from "./format";
import { chartColors } from "../../app/theme";
import SortableCell from "../../components/table/SortableCell";
import { useSort, type SortColumns, type Sorter } from "../../components/table/useSort";

// Health colours, in the stacked-bar order (validated: adjacent pairs stay apart for
// colour-blind readers). Dead stock is a deliberate neutral grey. Every segment is
// also named in the legend, so colour never carries the meaning alone.
const STATUS_META: { key: StockStatus; label: string; color: string }[] = [
  { key: "healthy", label: "Healthy", color: chartColors.status.healthy },
  { key: "overstock", label: "Overstock", color: chartColors.status.overstock },
  { key: "low", label: "Low", color: chartColors.status.low },
  { key: "out_of_stock", label: "Out of stock", color: chartColors.status.outOfStock },
  { key: "dead", label: "Dead stock", color: chartColors.status.dead },
];
const STATUS_LABEL = Object.fromEntries(STATUS_META.map((s) => [s.key, s.label])) as Record<StockStatus, string>;

// Stock aging is a magnitude: one hue, light (recent sale) to dark (old).
const AGING_COLORS = chartColors.sequential;
const NEVER_SOLD_COLOR = chartColors.neutral;

const ROLE_LABEL: Record<WarehouseRole, string> = {
  store: "Store",
  distribution: "Distribution",
  sales_only: "Sales only",
};

const WINDOWS = [30, 90, 180, 365];
const DEAD_DAYS = [90, 180, 365];

type ListKey = "replenish" | "dead" | "overstock" | "fast";

// Sorting. The lists keep the service's ranking until a column is clicked.
const WAREHOUSE_SORT: SortColumns<InsightWarehouse, "warehouse" | "value" | "units" | "sold" | "cover" | "dead"> = {
  warehouse: { value: (w) => w.warehouse },
  value: { value: (w) => (w.role === "sales_only" ? null : w.stock_value), first: "desc" },
  units: { value: (w) => (w.role === "sales_only" ? null : w.stock_units), first: "desc" },
  sold: { value: (w) => (w.role === "distribution" ? null : w.units_sold), first: "desc" },
  cover: { value: (w) => w.cover_days },
  dead: { value: (w) => w.dead_value || null, first: "desc" },
};

type LevelColumn =
  | "item" | "warehouse" | "status" | "on_hand" | "reorder" | "sold" | "cover" | "suggested"
  | "last_sale" | "value" | "max" | "excess" | "excess_value";

const STATUS_RANK: Partial<Record<StockStatus, number>> = { out_of_stock: 0, low: 1 };

const LEVEL_SORT: SortColumns<InsightLevel, LevelColumn> = {
  item: { value: (r) => r.item_code },
  warehouse: { value: (r) => r.warehouse },
  status: { value: (r) => STATUS_RANK[r.status] ?? 9 },
  on_hand: { value: (r) => r.actual_qty, first: "desc" },
  reorder: { value: (r) => r.reorder_level, first: "desc" },
  sold: { value: (r) => r.sold_qty, first: "desc" },
  cover: { value: (r) => r.cover_days },
  suggested: { value: (r) => r.suggested_order_qty || null, first: "desc" },
  // Never sold counts as the longest time since a sale.
  last_sale: { value: (r) => (r.last_sale ? r.days_since_last_sale : 1e9), first: "desc" },
  value: { value: (r) => r.stock_value, first: "desc" },
  max: { value: (r) => r.max_stock, first: "desc" },
  excess: { value: (r) => r.excess_qty, first: "desc" },
  excess_value: { value: (r) => r.excess_value ?? 0, first: "desc" },
};

type FastColumn = "item" | "group" | "abc" | "sold" | "revenue" | "on_hand" | "cover";

const FAST_SORT: SortColumns<InsightItem, FastColumn> = {
  item: { value: (r) => r.item_code },
  group: { value: (r) => r.item_group },
  abc: { value: (r) => r.abc },
  sold: { value: (r) => r.units_sold, first: "desc" },
  revenue: { value: (r) => r.revenue, first: "desc" },
  on_hand: { value: (r) => r.stock_units, first: "desc" },
  cover: { value: (r) => r.cover_days },
};

export default function InsightsPanel() {
  const [asOf, setAsOf] = useState<string>("");
  const [windowDays, setWindowDays] = useState(90);
  const [deadDays, setDeadDays] = useState(180);
  const [warehouse, setWarehouse] = useState<string>("");
  const [data, setData] = useState<InventoryInsights | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // The request the shown data belongs to; loading while it differs from the current one.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const requestKey = JSON.stringify([asOf, windowDays, deadDays, warehouse, reloadKey]);
  const loading = loadedKey !== requestKey;
  const sentReloadKey = useRef(0);

  useEffect(() => {
    let cancelled = false;
    // Only the request a Refresh click started bypasses the server cache.
    const refresh = reloadKey !== sentReloadKey.current;
    sentReloadKey.current = reloadKey;
    getInventoryInsights({
      as_of: asOf || undefined,
      window_days: windowDays,
      dead_days: deadDays,
      warehouse: warehouse || undefined,
      refresh: refresh || undefined,
    })
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
        // Show the default date the server chose, so the picker is never blank. That
        // request returns the same cached data, so the reload is instant.
        setAsOf((current) => current || result.as_of);
      })
      .catch((cause: unknown) => { if (!cancelled) setError({ key: requestKey, message: apiErrorMessage(cause) }); })
      .finally(() => { if (!cancelled) setLoadedKey(requestKey); });
    return () => { cancelled = true; };
  }, [asOf, windowDays, deadDays, warehouse, reloadKey, requestKey]);

  const kpis = data?.kpis;
  const outOrLow = (kpis?.status_counts.out_of_stock ?? 0) + (kpis?.status_counts.low ?? 0);
  const stockedWarehouses = useMemo(
    () => (data?.warehouses ?? []).filter((w) => w.role !== "sales_only").map((w) => w.warehouse),
    [data],
  );

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <PanelHeader
            title="Inventory insights"
            description={
              <>
                Stock health and analytics for every item in every warehouse. Stock on hand is current; sales are
                the {data?.window_days ?? windowDays} days up to the selected date
                {data ? ` (${formatDate(data.window_start)} to ${formatDate(data.as_of)})` : ""}.
                The date defaults to the last day with regular sales.
              </>
            }
            actions={
              <>
                <TextField
                  label="Sales up to"
                  type="date"
                  size="small"
                  value={asOf}
                  onChange={(event) => setAsOf(event.target.value)}
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: data?.latest_sale_date ?? undefined } }}
                  sx={{ width: 170 }}
                />
                <TextField select label="Sales window" size="small" value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))} sx={{ width: 130 }}>
                  {WINDOWS.map((days) => <MenuItem key={days} value={days}>{days} days</MenuItem>)}
                </TextField>
                <TextField select label="Dead after" size="small" value={deadDays} onChange={(e) => setDeadDays(Number(e.target.value))} sx={{ width: 175 }}>
                  {DEAD_DAYS.map((days) => <MenuItem key={days} value={days}>{days} days unsold</MenuItem>)}
                </TextField>
                <Tooltip title="Read ERPNext again (results are cached for 5 minutes)">
                  <span>
                    <Button
                      variant="outlined"
                      startIcon={loading ? <CircularProgress size={16} /> : <RefreshOutlinedIcon />}
                      onClick={() => setReloadKey((key) => key + 1)}
                      disabled={loading}
                    >
                      Refresh
                    </Button>
                  </span>
                </Tooltip>
              </>
            }
          />
          {data && data.default_as_of && asOf && asOf !== data.default_as_of && (
            <Alert
              severity="info"
              action={<Button color="inherit" size="small" onClick={() => setAsOf(data.default_as_of ?? "")}>Reset</Button>}
              sx={{ mb: 1 }}
            >
              Showing sales up to {formatDate(asOf)}. The default is {formatDate(data.default_as_of)}.
            </Alert>
          )}
          {data && data.default_as_of && asOf === data.default_as_of && data.latest_sale_date && data.latest_sale_date > data.default_as_of && (
            <Alert severity="info" sx={{ mb: 1 }}>
              Sales up to {formatDate(data.default_as_of)}, the end of the migrated sales history. Orders since then
              (latest {formatDate(data.latest_sale_date)}) do not yet fill a {data.window_days}-day window, so the default
              moves to today once they do. Pick a later date to include them.
            </Alert>
          )}
          {error && error.key === requestKey && <Alert severity="error">{error.message}</Alert>}
          {loading && <LinearProgress sx={{ mt: 1 }} />}
        </CardContent>
      </Card>

      {data && kpis && (
        <>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ flexWrap: "wrap", rowGap: 1.5 }}>
            <StatCard
              label="Stock value"
              value={formatCompactCurrency(kpis.stock_value)}
              hint={`${formatNumber(Math.round(kpis.stock_units))} units · ${formatNumber(kpis.skus_in_stock)} SKUs in stock`}
            />
            <StatCard
              label="Healthy stock levels"
              value={formatPercent(kpis.healthy_share)}
              hint={`${formatNumber(kpis.status_counts.healthy)} of ${formatNumber(kpis.stock_levels)} item × warehouse levels`}
              tone={kpis.healthy_share !== null && kpis.healthy_share < 0.6 ? "warning" : "success"}
            />
            <StatCard
              label="Days of cover"
              value={kpis.days_of_cover === null ? "—" : `${formatNumber(Math.round(kpis.days_of_cover))} days`}
              hint={`Stock ÷ average daily sales over ${data.window_days} days`}
            />
            <StatCard
              label={`Sales, last ${data.window_days} days`}
              value={formatCompactCurrency(kpis.revenue)}
              hint={`${formatNumber(kpis.orders)} orders · ${formatNumber(Math.round(kpis.units_sold))} units`}
            />
            <StatCard
              label="Needs replenishment"
              value={formatNumber(outOrLow)}
              hint={`${formatNumber(kpis.status_counts.out_of_stock)} out of stock · ${formatNumber(kpis.status_counts.low)} low`}
              tone={outOrLow ? "error" : "success"}
            />
            <StatCard
              label="Dead stock"
              value={formatCompactCurrency(kpis.dead_stock_value)}
              hint={`${formatNumber(Math.round(kpis.dead_stock_units))} units unsold for ${data.dead_days}+ days`}
              tone={kpis.dead_stock_value ? "warning" : undefined}
            />
          </Stack>

          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "3fr 2fr" } }}>
            <HealthCard data={data} />
            <AgingCard data={data} />
          </Box>

          <WarehouseTable data={data} onSelect={setWarehouse} selected={warehouse} />

          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" } }}>
            <ChannelCard data={data} />
            <AbcCard data={data} />
          </Box>

          <ListsCard data={data} warehouses={stockedWarehouses} warehouse={warehouse} onWarehouse={setWarehouse} />
        </>
      )}
    </Stack>
  );
}

// ------------------------------------------------------------- health

function HealthCard({ data }: { data: InventoryInsights }) {
  const counts = data.kpis.status_counts;
  const total = data.kpis.stock_levels || 1;
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Inventory health</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Every item in every warehouse that holds stock or should. Out of stock and low use the reorder level and
          lead time from ERPNext Item Reorder; dead means no sale for {data.dead_days} days.
        </Typography>
        <SegmentedBar
          height={14}
          segments={STATUS_META.map((s) => ({
            key: s.key,
            color: s.color,
            value: counts[s.key],
            tooltip: `${s.label}: ${formatNumber(counts[s.key])} levels (${formatPercent(counts[s.key] / total, 1)})`,
          }))}
        />
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(5, 1fr)" }, gap: 1.5, mt: 2 }}>
          {STATUS_META.map((s) => (
            <Box key={s.key}>
              <LegendLabel color={s.color} label={s.label} />
              <Typography variant="h6" component="p" sx={{ lineHeight: 1.3 }}>{formatNumber(counts[s.key])}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{formatPercent(counts[s.key] / total, 1)}</Typography>
            </Box>
          ))}
        </Box>
        {data.kpis.overstock_excess_units > 0 && (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
            Above maximum stock: {formatNumber(Math.round(data.kpis.overstock_excess_units))} units worth{" "}
            {formatCompactCurrency(data.kpis.overstock_excess_value)}.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

// -------------------------------------------------------------- aging

function AgingCard({ data }: { data: InventoryInsights }) {
  const max = Math.max(...data.aging.map((a) => a.value), 1);
  const total = data.aging.reduce((sum, a) => sum + a.value, 0) || 1;
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Stock aging</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Stock value by days since the item last sold in that warehouse (across all stores for the central
          warehouse). All stock was loaded at migration, so receipt dates can&apos;t age it yet.
        </Typography>
        <Stack spacing={1.25}>
          {data.aging.map((bucket, index) => {
            const color = AGING_COLORS[index] ?? NEVER_SOLD_COLOR;
            return (
              <Tooltip
                key={bucket.bucket}
                placement="top"
                describeChild
                title={`${bucket.bucket}: ${formatCurrency(bucket.value)} · ${formatNumber(Math.round(bucket.units))} units · ${formatNumber(bucket.levels)} levels`}
              >
                <Box sx={{ display: "grid", gridTemplateColumns: "110px 1fr 72px", alignItems: "center", gap: 1.5, cursor: "default" }}>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>{bucket.bucket}</Typography>
                  <Box sx={{ height: 12, bgcolor: "action.hover", borderRadius: 1 }}>
                    <Box sx={{ width: `${(bucket.value / max) * 100}%`, minWidth: bucket.value ? 3 : 0, height: "100%", bgcolor: color, borderRadius: 1 }} />
                  </Box>
                  <Typography variant="body2" sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {formatPercent(bucket.value / total)}
                  </Typography>
                </Box>
              </Tooltip>
            );
          })}
        </Stack>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------- warehouses

function WarehouseTable({ data, selected, onSelect }: {
  data: InventoryInsights;
  selected: string;
  onSelect: (warehouse: string) => void;
}) {
  const sorter = useSort(data.warehouses, WAREHOUSE_SORT);
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Warehouses</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
          Select a warehouse to narrow the lists below. Distribution warehouses don&apos;t sell, so they are judged on
          each item&apos;s sales across all stores; sales-only locations (online) hold no stock.
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <SortableCell sorter={sorter} column="warehouse">Warehouse</SortableCell>
                <SortableCell sorter={sorter} column="value" align="right">Stock value</SortableCell>
                <SortableCell sorter={sorter} column="units" align="right">Units</SortableCell>
                <SortableCell sorter={sorter} column="sold" align="right">Sold ({data.window_days} d)</SortableCell>
                <SortableCell sorter={sorter} column="cover" align="right">Days of cover</SortableCell>
                <TableCell sx={{ minWidth: 200 }}>Health</TableCell>
                <SortableCell sorter={sorter} column="dead" align="right">Dead stock</SortableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sorter.sorted.map((w) => {
                const levels = STATUS_META.reduce((sum, s) => sum + w[s.key], 0);
                const selectable = w.role !== "sales_only";
                return (
                  <TableRow
                    key={w.warehouse}
                    hover={selectable}
                    selected={selected === w.warehouse}
                    onClick={selectable ? () => onSelect(selected === w.warehouse ? "" : w.warehouse) : undefined}
                    sx={{ cursor: selectable ? "pointer" : "default" }}
                  >
                    <TableCell>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <span>{w.warehouse}</span>
                        {w.role !== "store" && <Chip size="small" variant="outlined" label={ROLE_LABEL[w.role]} />}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{w.role === "sales_only" ? "—" : formatCompactCurrency(w.stock_value)}</TableCell>
                    <TableCell align="right">{w.role === "sales_only" ? "—" : formatNumber(Math.round(w.stock_units))}</TableCell>
                    <TableCell align="right">{w.role === "distribution" ? "—" : formatNumber(Math.round(w.units_sold))}</TableCell>
                    <TableCell align="right">{w.cover_days === null ? "—" : formatNumber(Math.round(w.cover_days))}</TableCell>
                    <TableCell>
                      {levels ? (
                        <SegmentedBar
                          height={8}
                          segments={STATUS_META.map((s) => ({
                            key: s.key,
                            color: s.color,
                            value: w[s.key],
                            tooltip: `${s.label}: ${formatNumber(w[s.key])} of ${formatNumber(levels)} levels`,
                          }))}
                        />
                      ) : (
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>Not stocked</Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">{w.dead_value ? formatCompactCurrency(w.dead_value) : "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------ channels

const CHANNEL_LABEL: Record<string, string> = { pos: "Store (POS)", online: "Online", marketplace: "Marketplace", phone: "Phone" };

function ChannelCard({ data }: { data: InventoryInsights }) {
  const max = Math.max(...data.channels.map((c) => c.revenue), 1);
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Sales by channel</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Revenue in the last {data.window_days} days.
        </Typography>
        {data.channels.length === 0 ? (
          <EmptyState>No sales in this window.</EmptyState>
        ) : (
          <Stack spacing={1.25}>
            {data.channels.map((c) => (
              <Tooltip
                key={c.channel}
                placement="top"
                describeChild
                title={`${formatCurrency(c.revenue)} · ${formatNumber(c.orders)} orders · ${formatNumber(Math.round(c.units))} units`}
              >
                <Box sx={{ display: "grid", gridTemplateColumns: "110px 1fr 120px", alignItems: "center", gap: 1.5, cursor: "default" }}>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>{CHANNEL_LABEL[c.channel] ?? c.channel}</Typography>
                  <Box sx={{ height: 12, bgcolor: "action.hover", borderRadius: 1 }}>
                    <Box sx={{ width: `${(c.revenue / max) * 100}%`, minWidth: 3, height: "100%", bgcolor: "primary.main", borderRadius: 1 }} />
                  </Box>
                  <Typography variant="body2" sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {formatCompactCurrency(c.revenue)} · {formatPercent(c.revenue_share)}
                  </Typography>
                </Box>
              </Tooltip>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

// ----------------------------------------------------------------- ABC

const ABC_HINT = { A: "Top 80% of revenue", B: "Next 15%", C: "Last 5% and unsold" };

function AbcCard({ data }: { data: InventoryInsights }) {
  const totalStock = data.abc.reduce((sum, a) => sum + a.stock_value, 0) || 1;
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>ABC analysis</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
          Items ranked by revenue in the window. Compare each class&apos;s share of stock value with its share of sales.
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Class</TableCell>
                <TableCell align="right">Items</TableCell>
                <TableCell align="right">Revenue</TableCell>
                <TableCell align="right">Stock value</TableCell>
                <TableCell align="right">Share of stock</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.abc.map((a) => (
                <TableRow key={a.class}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{a.class}</Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{ABC_HINT[a.class]}</Typography>
                  </TableCell>
                  <TableCell align="right">{formatNumber(a.items)}</TableCell>
                  <TableCell align="right">{formatCompactCurrency(a.revenue)}</TableCell>
                  <TableCell align="right">{formatCompactCurrency(a.stock_value)}</TableCell>
                  <TableCell align="right">{formatPercent(a.stock_value / totalStock)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );
}

// --------------------------------------------------------------- lists

const ROWS_PER_PAGE = 10;

function ListsCard({ data, warehouses, warehouse, onWarehouse }: {
  data: InventoryInsights;
  warehouses: string[];
  warehouse: string;
  onWarehouse: (warehouse: string) => void;
}) {
  const [list, setList] = useState<ListKey>("replenish");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);

  const term = filter.trim().toLowerCase();
  const match = (text: string) => !term || text.toLowerCase().includes(term);
  const levelRows = (rows: InsightLevel[]) => rows.filter((r) => match(`${r.item_code} ${r.item_name ?? ""} ${r.warehouse}`));
  const source = { replenish: data.replenish, dead: data.dead_stock, overstock: data.overstock };

  const fastRows = data.fast_movers.filter((r) => match(`${r.item_code} ${r.item_name ?? ""} ${r.item_group ?? ""}`));
  const toFirstPage = () => setPage(0);
  const levelSort = useSort(list === "fast" ? [] : levelRows(source[list].rows), LEVEL_SORT, { onChange: toFirstPage });
  const fastSort = useSort(fastRows, FAST_SORT, { onChange: toFirstPage });
  const rows: (InsightLevel | InsightItem)[] = list === "fast" ? fastSort.sorted : levelSort.sorted;
  const total = list === "fast" ? data.fast_movers.length : source[list].total;
  const shown = list === "fast" ? data.fast_movers.length : source[list].rows.length;

  // Each list has its own columns: back to its own ranking.
  const changeList = (next: ListKey) => { setList(next); setPage(0); levelSort.reset(); };

  return (
    <Card>
      <CardContent>
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}>
          <Tabs value={list} onChange={(_, next: ListKey) => changeList(next)} variant="scrollable" allowScrollButtonsMobile>
            <Tab value="replenish" label={`Replenish (${formatNumber(data.replenish.total)})`} />
            <Tab value="dead" label={`Dead stock (${formatNumber(data.dead_stock.total)})`} />
            <Tab value="overstock" label={`Overstock (${formatNumber(data.overstock.total)})`} />
            <Tab value="fast" label="Fast movers" />
          </Tabs>
          <Stack direction="row" spacing={1}>
            {list !== "fast" && (
              <TextField
                select
                size="small"
                label="Warehouse"
                value={warehouse}
                onChange={(e) => { onWarehouse(e.target.value); setPage(0); }}
                sx={{ width: 240 }}
              >
                <MenuItem value="">All warehouses</MenuItem>
                {warehouses.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
              </TextField>
            )}
            <TextField size="small" label="Search item" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }} sx={{ width: 200 }} />
          </Stack>
        </Stack>

        <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5 }}>
          {LIST_HELP[list](data)}
          {shown < total && ` Showing the first ${formatNumber(shown)} of ${formatNumber(total)}; pick a warehouse to see the rest.`}
        </Typography>

        {rows.length === 0 ? (
          <EmptyState>{term ? "No rows match your search." : `${LIST_EMPTY[list]}${warehouse && list !== "fast" ? " in this warehouse" : ""}.`}</EmptyState>
        ) : (
          <>
            <TableContainer sx={{ mt: 1 }}>
              {list === "fast" ? (
                <FastMoversTable rows={(rows as InsightItem[]).slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)} windowDays={data.window_days} sorter={fastSort} />
              ) : (
                <LevelsTable list={list} rows={(rows as InsightLevel[]).slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)} windowDays={data.window_days} sorter={levelSort} />
              )}
            </TableContainer>
            <TablePagination
              component="div"
              count={rows.length}
              page={page}
              onPageChange={(_, next) => setPage(next)}
              rowsPerPage={ROWS_PER_PAGE}
              rowsPerPageOptions={[ROWS_PER_PAGE]}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

const LIST_EMPTY: Record<ListKey, string> = {
  replenish: "Nothing needs replenishing",
  dead: "No dead stock",
  overstock: "Nothing above its maximum level",
  fast: "No sales in this window",
};

const LIST_HELP: Record<ListKey, (data: InventoryInsights) => string> = {
  replenish: () =>
    "Out of stock first, then the shortest cover. The suggested quantity tops up to the maximum stock level (or the reorder quantity); without reorder settings, 30 days of sales.",
  dead: (data) => `Stock with no sale for ${data.dead_days} days or more, largest value first.`,
  overstock: () => "Stock above the maximum level set in Item Reorder, largest excess value first.",
  fast: (data) => `Items by units sold across all channels in the last ${data.window_days} days.`,
};

function LevelsTable({ list, rows, windowDays, sorter }: {
  list: Exclude<ListKey, "fast">;
  rows: InsightLevel[];
  windowDays: number;
  sorter: Sorter<LevelColumn>;
}) {
  const head = (column: LevelColumn, label: ReactNode, align?: "right") => (
    <SortableCell sorter={sorter} column={column} align={align}>{label}</SortableCell>
  );
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          {head("item", "Item")}
          {head("warehouse", "Warehouse")}
          {list === "replenish" && head("status", "Status")}
          {head("on_hand", "On hand", "right")}
          {list === "replenish" && head("reorder", "Reorder level", "right")}
          {head("sold", <>Sold ({windowDays} d)</>, "right")}
          {list === "replenish" && head("cover", "Days of cover", "right")}
          {list === "replenish" && head("suggested", "Suggested order", "right")}
          {list === "dead" && head("last_sale", "Last sale")}
          {list === "dead" && head("value", "Value", "right")}
          {list === "overstock" && head("max", "Max level", "right")}
          {list === "overstock" && head("excess", "Excess", "right")}
          {list === "overstock" && head("excess_value", "Excess value", "right")}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={`${r.item_code}|${r.warehouse}`}>
            <ItemCell code={r.item_code} name={r.item_name} />
            <TableCell>
              {r.warehouse}
              {r.demand_basis === "network" && (
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>Judged on all-store sales</Typography>
              )}
            </TableCell>
            {list === "replenish" && (
              <TableCell>
                <Chip size="small" label={STATUS_LABEL[r.status]} color={r.status === "out_of_stock" ? "error" : "warning"} variant={r.status === "low" ? "outlined" : "filled"} />
              </TableCell>
            )}
            <TableCell align="right">{formatQty(r.actual_qty)}</TableCell>
            {list === "replenish" && <TableCell align="right">{r.reorder_level === null ? "—" : formatQty(r.reorder_level)}</TableCell>}
            <TableCell align="right">{formatQty(r.sold_qty)}</TableCell>
            {list === "replenish" && <TableCell align="right">{r.cover_days === null ? "—" : formatNumber(Math.round(r.cover_days))}</TableCell>}
            {list === "replenish" && (
              <TableCell align="right" sx={{ fontWeight: 600 }}>{r.suggested_order_qty ? formatNumber(r.suggested_order_qty) : "—"}</TableCell>
            )}
            {list === "dead" && (
              <TableCell>
                {r.last_sale ? `${formatDate(r.last_sale)} (${formatNumber(r.days_since_last_sale)} d ago)` : "Never sold"}
              </TableCell>
            )}
            {list === "dead" && <TableCell align="right">{formatCurrency(r.stock_value)}</TableCell>}
            {list === "overstock" && <TableCell align="right">{r.max_stock === null ? "—" : formatQty(r.max_stock)}</TableCell>}
            {list === "overstock" && <TableCell align="right">{formatQty(r.excess_qty)}</TableCell>}
            {list === "overstock" && <TableCell align="right">{formatCurrency(r.excess_value ?? 0)}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function FastMoversTable({ rows, windowDays, sorter }: { rows: InsightItem[]; windowDays: number; sorter: Sorter<FastColumn> }) {
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <SortableCell sorter={sorter} column="item">Item</SortableCell>
          <SortableCell sorter={sorter} column="group">Group</SortableCell>
          <SortableCell sorter={sorter} column="abc" align="center">ABC</SortableCell>
          <SortableCell sorter={sorter} column="sold" align="right">Sold ({windowDays} d)</SortableCell>
          <SortableCell sorter={sorter} column="revenue" align="right">Revenue</SortableCell>
          <SortableCell sorter={sorter} column="on_hand" align="right">On hand</SortableCell>
          <SortableCell sorter={sorter} column="cover" align="right">Days of cover</SortableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.item_code}>
            <ItemCell code={r.item_code} name={r.item_name} />
            <TableCell>{r.item_group ?? "—"}</TableCell>
            <TableCell align="center"><Chip size="small" variant="outlined" label={r.abc} /></TableCell>
            <TableCell align="right">{formatQty(r.units_sold)}</TableCell>
            <TableCell align="right">{formatCurrency(r.revenue)}</TableCell>
            <TableCell align="right">
              {r.stock_units ? formatQty(r.stock_units) : <Typography component="span" variant="body2" sx={{ color: "error.main", fontWeight: 600 }}>0</Typography>}
            </TableCell>
            <TableCell align="right">{r.cover_days === null ? "—" : formatNumber(Math.round(r.cover_days))}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// ------------------------------------------------------------- pieces

function ItemCell({ code, name }: { code: string; name: string | null }) {
  return (
    <TableCell>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>{code}</Typography>
      {name && name !== code && <Typography variant="caption" sx={{ color: "text.secondary" }}>{name}</Typography>}
    </TableCell>
  );
}

function LegendLabel({ color, label }: { color: string; label: string }) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
      <Box sx={{ width: 10, height: 10, borderRadius: "3px", bgcolor: color, flexShrink: 0 }} />
      <Typography variant="body2" sx={{ color: "text.secondary" }}>{label}</Typography>
    </Stack>
  );
}

function SegmentedBar({ segments, height }: {
  segments: { key: string; color: string; value: number; tooltip: string }[];
  height: number;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const shown = segments.filter((s) => s.value > 0);
  return (
    // Screen readers get the whole bar as one image with every segment in its name.
    <Box role="img" aria-label={shown.map((s) => s.tooltip).join("; ")} sx={{ display: "flex", gap: "2px", height, width: "100%" }}>
      {shown.map((s) => (
        <Tooltip key={s.key} title={s.tooltip} placement="top" describeChild>
          <Box sx={{ flexGrow: s.value / total, flexBasis: 0, minWidth: 3, bgcolor: s.color, borderRadius: "3px" }} />
        </Tooltip>
      ))}
    </Box>
  );
}

const formatQty = (value: number) => formatNumber(Math.round(value * 10) / 10);
