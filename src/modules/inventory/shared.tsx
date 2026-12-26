import type { ReactNode } from "react";
import { Box, Card, CardContent, Chip, Skeleton, Stack, Typography } from "@mui/material";

type ChipColor = "default" | "success" | "warning" | "error" | "info" | "primary";

const STATUS_COLORS: Record<string, ChipColor> = {
  MATCH: "success",
  SUCCESS: "success",
  SYNCED: "success",
  REPAIRED: "info",
  MISMATCH: "warning",
  SKIPPED: "default",
  RUNNING: "primary",
  FAILED: "error",
};

export function StatusChip({ status, size = "small" }: { status: string; size?: "small" | "medium" }) {
  return <Chip size={size} color={STATUS_COLORS[status] ?? "default"} label={status} variant={status === "SKIPPED" ? "outlined" : "filled"} />;
}

export function StatCard({
  label,
  value,
  hint,
  loading = false,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  loading?: boolean;
  tone?: "success" | "warning" | "error";
}) {
  return (
    <Card sx={{ flex: 1, minWidth: 180 }}>
      <CardContent>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>{label}</Typography>
        {loading ? (
          <Skeleton width={80} height={32} />
        ) : (
          // A div, not a p: the value can be a chip (a div), which a paragraph may not contain.
          <Typography variant="h5" component="div" sx={{ mt: 0.5, color: tone ? `${tone}.main` : "text.primary" }}>
            {value}
          </Typography>
        )}
        {hint && (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
            {hint}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

export function PanelHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <Stack
      direction={{ xs: "column", md: "row" }}
      spacing={1.5}
      sx={{ alignItems: { xs: "stretch", md: "flex-start" }, justifyContent: "space-between", mb: 2 }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h6">{title}</Typography>
        {description && (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5, maxWidth: 760 }}>
            {description}
          </Typography>
        )}
      </Box>
      {actions && <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: "wrap", rowGap: 1 }}>{actions}</Stack>}
    </Stack>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ py: 5, textAlign: "center", color: "text.secondary" }}>
      <Typography variant="body2">{children}</Typography>
    </Box>
  );
}
