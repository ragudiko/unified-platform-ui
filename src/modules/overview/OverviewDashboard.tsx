import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlineOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Link as RouterLink } from "react-router-dom";
import { chartColors } from "../../app/theme";
import { useAuth } from "../../app/auth/useAuth";
import { ALL_ROLES, type Role } from "../../app/auth/roles";
import { getOverview, type Overview, type OverviewDay, type SystemStatus } from "../../services/overviewService";
import { formatDateTime, formatNumber } from "../inventory/format";

const REFRESH_MS = 60_000;

export default function OverviewDashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    getOverview()
      .then((overview) => { setData(overview); setError(null); })
      .catch(() => setError("Could not load the overview. Try again in a moment."))
      .finally(() => setLoading(false));
  }, []);
  const refresh = () => { setLoading(true); load(); };

  useEffect(() => {
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const down = data?.systems.filter((s) => !s.ok) ?? [];

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 0.5 }}>
        <DashboardOutlinedIcon color="primary" />
        <Typography variant="h4" sx={{ flexGrow: 1 }}>Overview</Typography>
        <Button size="small" startIcon={<RefreshIcon />} onClick={refresh} disabled={loading}>Refresh</Button>
      </Stack>
      <Typography sx={{ color: "text.secondary", mb: 2 }}>
        Whether every system is answering, what needs a person, and the last two weeks of stock and order syncs.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {down.length > 0 && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {down.map((s) => s.name).join(", ")} {down.length === 1 ? "is" : "are"} not answering. Syncs that need {down.length === 1 ? "it" : "them"} fail and are retried.
        </Alert>
      )}

      <SectionTitle>Systems</SectionTitle>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)", lg: "repeat(5, 1fr)" }, mb: 3 }}>
        {data
          ? data.systems.map((system) => <SystemCard key={system.key} system={system} />)
          : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} variant="rounded" height={92} />)}
      </Box>

      <SectionTitle>Needs attention</SectionTitle>
      <AttentionCards data={data} />

      <SectionTitle>Last 14 days</SectionTitle>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" } }}>
        <DailyChart
          title="Stock updates sent to Saleor"
          days={data?.daily}
          synced={(d) => d.stock_synced}
          failed={(d) => d.stock_failed}
          noun="stock levels"
        />
        <DailyChart
          title="Saleor orders created in ERPNext"
          days={data?.daily}
          synced={(d) => d.orders_synced}
          failed={(d) => d.orders_failed}
          noun="orders"
        />
      </Box>
      {data && (
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
          Days in {data.timezone} time. Refreshes every minute.
        </Typography>
      )}
    </Box>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Typography variant="h6" sx={{ mb: 1 }}>{children}</Typography>;
}

function SystemCard({ system }: { system: SystemStatus }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>{system.name}</Typography>
        <Chip
          size="small"
          sx={{ mt: 1 }}
          color={system.ok ? "success" : "error"}
          icon={system.ok ? <CheckCircleOutlineIcon /> : <ErrorOutlineIcon />}
          label={system.ok ? "Up" : "Down"}
        />
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
          {system.ok ? (system.key === "integration" ? "Answering" : `Answered in ${system.ms} ms`) : system.detail}
        </Typography>
      </CardContent>
    </Card>
  );
}

function AttentionCards({ data }: { data: Overview | null }) {
  const { can } = useAuth();
  const a = data?.attention;
  const run = a?.last_reconciliation ?? null;
  const cards: { label: string; value: string; hint: string; bad: boolean; to: string; roles: readonly Role[] }[] = a
    ? [
        {
          label: "Order sync failures",
          value: formatNumber(a.order_sync_failures + a.return_sync_failures),
          hint: a.return_sync_failures ? `${a.return_sync_failures} of them returns` : "Orders, cancellations and returns",
          bad: a.order_sync_failures + a.return_sync_failures > 0,
          to: "/order-sync",
          roles: ["operations", "viewer"],
        },
        {
          label: "Stock update failures (24 h)",
          value: formatNumber(a.stock_failures_24h),
          hint: "ERPNext → Saleor",
          bad: a.stock_failures_24h > 0,
          to: "/inventory/activity",
          roles: ALL_ROLES,
        },
        {
          label: "Last reconciliation",
          value: run ? run.status : "Never run",
          hint: run ? `${formatDateTime(run.finished_at)} · ${formatNumber(run.drift ?? 0)} differences in ${formatNumber(run.checked)} levels` : "Saleor not yet compared with ERPNext",
          bad: !run || !["MATCH", "REPAIRED", "SUCCESS"].includes(run.status),
          to: "/inventory/reconciliation",
          roles: ALL_ROLES,
        },
        {
          label: "Orders awaiting approval",
          value: formatNumber(a.orders_awaiting_approval),
          hint: "High-value Saleor orders",
          bad: a.orders_awaiting_approval > 0,
          to: "/orders/approvals",
          roles: ALL_ROLES,
        },
        {
          label: "Campaigns awaiting approval",
          value: formatNumber(a.campaign_approvals_pending),
          hint: "Requests to publish",
          bad: a.campaign_approvals_pending > 0,
          to: "/campaigns",
          roles: ["marketing", "approver", "viewer"],
        },
      ]
    : [];

  return (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)", lg: "repeat(5, 1fr)" }, mb: 3 }}>
      {!a && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} variant="rounded" height={104} />)}
      {cards.map((card) => {
        const content = (
          <CardContent>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>{card.label}</Typography>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.5 }}>
              {card.bad && <ErrorOutlineIcon fontSize="small" color="warning" aria-hidden />}
              <Typography variant="h5" sx={{ color: card.bad ? "warning.dark" : "text.primary" }}>{card.value}</Typography>
            </Stack>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>{card.hint}</Typography>
          </CardContent>
        );
        return (
          <Card key={card.label}>
            {can(...card.roles) ? <CardActionArea component={RouterLink} to={card.to} sx={{ height: "100%" }}>{content}</CardActionArea> : content}
          </Card>
        );
      })}
    </Box>
  );
}

const CHART_HEIGHT = 140;
const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function DailyChart({ title, days, synced, failed, noun }: {
  title: string;
  days: OverviewDay[] | undefined;
  synced: (day: OverviewDay) => number;
  failed: (day: OverviewDay) => number;
  noun: string;
}) {
  const [asTable, setAsTable] = useState(false);
  const totalSynced = days?.reduce((sum, d) => sum + synced(d), 0) ?? 0;
  const totalFailed = days?.reduce((sum, d) => sum + failed(d), 0) ?? 0;
  const max = Math.max(1, ...(days ?? []).map((d) => synced(d) + failed(d)));

  return (
    <Card>
      <CardContent>
        <Stack direction="row" sx={{ alignItems: "flex-start", justifyContent: "space-between", mb: 1.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{title}</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {days ? `${formatNumber(totalSynced)} synced · ${formatNumber(totalFailed)} failed` : " "}
            </Typography>
          </Box>
          <Button size="small" sx={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setAsTable((v) => !v)} disabled={!days}>{asTable ? "Show chart" : "Show table"}</Button>
        </Stack>

        {!days ? (
          <Skeleton variant="rounded" height={CHART_HEIGHT + 40} />
        ) : asTable ? (
          <Table size="small" aria-label={title}>
            <TableHead>
              <TableRow><TableCell>Day</TableCell><TableCell align="right">Synced</TableCell><TableCell align="right">Failed</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {[...days].reverse().map((d) => (
                <TableRow key={d.date}>
                  <TableCell>{shortDate(d.date)}</TableCell>
                  <TableCell align="right">{formatNumber(synced(d))}</TableCell>
                  <TableCell align="right">{formatNumber(failed(d))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <>
            <Stack direction="row" spacing={2} sx={{ mb: 1 }}>
              <LegendLabel color={chartColors.outcome.synced} label="Synced" />
              <LegendLabel color={chartColors.outcome.failed} label="Failed" />
            </Stack>
            <Box sx={{ position: "relative", pl: 4 }}>
              {/* Axis: the scale's top and zero; recessive. */}
              <Typography variant="caption" sx={{ position: "absolute", left: 0, top: -6, color: "text.secondary" }}>{formatNumber(max)}</Typography>
              <Typography variant="caption" sx={{ position: "absolute", left: 0, top: CHART_HEIGHT - 10, color: "text.secondary" }}>0</Typography>
              <Box sx={{ position: "absolute", left: 32, right: 0, top: 0, borderTop: 1, borderColor: "divider" }} />
              <Box
                role="img"
                aria-label={`${title}, last 14 days: ${days.map((d) => `${shortDate(d.date)} ${synced(d)} synced, ${failed(d)} failed`).join("; ")}`}
                sx={{ display: "flex", alignItems: "flex-end", gap: "6px", height: CHART_HEIGHT, borderBottom: 1, borderColor: "text.secondary" }}
              >
                {days.map((d) => {
                  const ok = synced(d);
                  const bad = failed(d);
                  return (
                    <Tooltip
                      key={d.date}
                      placement="top"
                      describeChild
                      title={`${shortDate(d.date)}: ${formatNumber(ok)} ${noun} synced, ${formatNumber(bad)} failed`}
                    >
                      {/* The whole column is the hover target, taller than the bar. */}
                      <Box sx={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: bad && ok ? "2px" : 0, cursor: "default" }}>
                        {bad > 0 && <Box sx={{ height: `${(bad / max) * 100}%`, minHeight: 3, bgcolor: chartColors.outcome.failed, borderRadius: "4px 4px 0 0" }} />}
                        {ok > 0 && <Box sx={{ height: `${(ok / max) * 100}%`, minHeight: 3, bgcolor: chartColors.outcome.synced, borderRadius: bad ? 0 : "4px 4px 0 0" }} />}
                      </Box>
                    </Tooltip>
                  );
                })}
              </Box>
              <Box sx={{ display: "flex", gap: "6px", mt: 0.5 }}>
                {days.map((d, i) => (
                  <Typography key={d.date} variant="caption" sx={{ flex: 1, textAlign: "center", color: "text.secondary", whiteSpace: "nowrap", overflow: "visible" }}>
                    {/* Every third day, counted back from today, so labels never crowd. */}
                    {(days.length - 1 - i) % 3 === 0 ? (i === days.length - 1 ? "Today" : shortDate(d.date)) : ""}
                  </Typography>
                ))}
              </Box>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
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
