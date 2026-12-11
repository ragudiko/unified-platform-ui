import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import type { NotSyncedItem } from "../../services/inventoryService";
import { EmptyState } from "./shared";
import { formatNumber } from "./format";
import SortableCell from "../../components/table/SortableCell";
import { useSort, type SortColumns } from "../../components/table/useSort";

const ROWS_PER_PAGE = 10;

const NOT_SYNCED_SORT: SortColumns<NotSyncedItem, "sku" | "reason" | "warehouses" | "sellable"> = {
  sku: { value: (row) => row.item_code },
  reason: { value: (row) => (REASONS[row.reason] ?? REASONS.failed).label },
  warehouses: { value: (row) => row.stock_levels, first: "desc" },
  sellable: { value: (row) => row.sellable_quantity, first: "desc" },
};

const REASONS: Record<string, { label: string; color: "warning" | "error" }> = {
  not_in_saleor: { label: "Not in Saleor", color: "warning" },
  failed: { label: "Error", color: "error" },
};

/** Items a full sync did not write to Saleor, with the reason and the stock involved. */
export default function NotSyncedItemsCard({ items }: { items: NotSyncedItem[] }) {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [copied, setCopied] = useState(false);

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return needle ? items.filter((i) => i.item_code.toLowerCase().includes(needle)) : items;
  }, [items, filter]);
  // Default: the order the sync reported them in (most sellable stock first).
  const sorter = useSort(rows, NOT_SYNCED_SORT, { onChange: () => setPage(0) });

  const copySkus = async () => {
    await navigator.clipboard.writeText(items.map((i) => i.item_code).join("\n"));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card>
      <CardContent>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1.5 }}>
          <Box>
            <Typography variant="h6">Items not synced ({formatNumber(items.length)})</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Saleor stock for these items was not changed. Items with the most sellable stock are listed first.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <TextField size="small" placeholder="Filter by SKU" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }} sx={{ minWidth: 200 }} />
            <Tooltip title={copied ? "Copied" : "Copy every SKU in this list"}>
              <Button variant="outlined" size="small" startIcon={<ContentCopyOutlinedIcon />} onClick={() => void copySkus()}>
                {copied ? "Copied" : "Copy SKUs"}
              </Button>
            </Tooltip>
          </Stack>
        </Stack>
        {rows.length === 0 ? (
          <EmptyState>No items match this filter.</EmptyState>
        ) : (
          <>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <SortableCell sorter={sorter} column="sku">SKU</SortableCell>
                    <SortableCell sorter={sorter} column="reason">Reason</SortableCell>
                    <SortableCell sorter={sorter} column="warehouses" align="right">Warehouses</SortableCell>
                    <SortableCell sorter={sorter} column="sellable" align="right">Sellable units in ERPNext</SortableCell>
                    <TableCell>Details</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sorter.sorted.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE).map((row) => {
                    const reason = REASONS[row.reason] ?? REASONS.failed;
                    return (
                      <TableRow key={row.item_code} hover>
                        <TableCell sx={{ fontFamily: "monospace" }}>{row.item_code}</TableCell>
                        <TableCell><Chip size="small" variant="outlined" color={reason.color} label={reason.label} /></TableCell>
                        <TableCell align="right">{formatNumber(row.stock_levels)}</TableCell>
                        <TableCell align="right">
                          <Box component="span" sx={{ fontWeight: row.sellable_quantity > 0 ? 600 : 400, color: row.sellable_quantity > 0 ? "warning.main" : "text.secondary" }}>
                            {formatNumber(row.sellable_quantity)}
                          </Box>
                        </TableCell>
                        <TableCell sx={{ color: "text.secondary", maxWidth: 420 }}>{row.error}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={rows.length}
              page={page}
              rowsPerPage={ROWS_PER_PAGE}
              rowsPerPageOptions={[ROWS_PER_PAGE]}
              onPageChange={(_, next) => setPage(next)}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
