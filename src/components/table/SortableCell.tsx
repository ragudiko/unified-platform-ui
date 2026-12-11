import type { ReactNode } from "react";
import { Box, TableCell, TableSortLabel, type TableCellProps } from "@mui/material";
import type { Sorter } from "./useSort";

// Read by screen readers, not shown.
const visuallyHidden = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: 1,
  margin: -1,
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: 1,
} as const;

/** A header cell that sorts its table (see useSort). Screen readers hear the sort state (aria-sort). */
export default function SortableCell<K extends string>({
  sorter,
  column,
  children,
  align,
  ...cellProps
}: { sorter: Sorter<K>; column: K; children: ReactNode } & Omit<TableCellProps, "children" | "sortDirection">) {
  const active = sorter.sort?.key === column;
  const direction = active ? sorter.sort!.direction : "asc";
  return (
    <TableCell align={align} sortDirection={active ? direction : false} {...cellProps}>
      <TableSortLabel
        active={active}
        direction={direction}
        onClick={() => sorter.toggle(column)}
        sx={{
          // Right-aligned (numeric) columns: arrow before the label, so the figures stay aligned.
          flexDirection: align === "right" ? "row-reverse" : undefined,
          // A faint arrow shows the column can be sorted before it is.
          "&:not(.Mui-active) .MuiTableSortLabel-icon": { opacity: 0.25 },
          "&:not(.Mui-active):hover .MuiTableSortLabel-icon": { opacity: 0.6 },
        }}
      >
        {children}
        {active && (
          <Box component="span" sx={visuallyHidden}>
            {direction === "desc" ? "sorted descending" : "sorted ascending"}
          </Box>
        )}
      </TableSortLabel>
    </TableCell>
  );
}
