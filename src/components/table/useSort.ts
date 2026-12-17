import { useCallback, useMemo, useState } from "react";

export type SortDirection = "asc" | "desc";
export type SortValue = string | number | boolean | Date | null | undefined;

export interface SortColumn<T> {
  /** The value the column sorts by (not necessarily what it shows). */
  value: (row: T) => SortValue;
  /** Direction of the first click: "desc" for amounts, counts and dates (largest or newest first). */
  first?: SortDirection;
}

export type SortColumns<T, K extends string> = Record<K, SortColumn<T>>;

export interface SortState<K extends string> {
  key: K;
  direction: SortDirection;
}

export interface Sorter<K extends string> {
  /** The column sorted by, or null for the rows' own order. */
  sort: SortState<K> | null;
  toggle: (key: K) => void;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function normalise(value: SortValue): number | string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  return value;
}

/** Rows sorted by one column; empty values last in both directions; ties keep their order. */
export function sortRows<T, K extends string>(
  rows: readonly T[],
  columns: SortColumns<T, K>,
  sort: SortState<K> | null,
): T[] {
  if (!sort) return [...rows];
  const column = columns[sort.key];
  const sign = sort.direction === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, value: normalise(column.value(row)) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value === b.value) return a.index - b.index;
        return a.value === null ? 1 : -1;
      }
      const order =
        typeof a.value === "number" && typeof b.value === "number"
          ? a.value - b.value
          : collator.compare(String(a.value), String(b.value));
      return sign * order || a.index - b.index;
    })
    .map((entry) => entry.row);
}

/**
 * The sort after clicking `key`: its `first` direction, then the other one, then
 * back to `initial` (null = the rows' own order).
 */
export function nextSort<K extends string>(
  current: SortState<K> | null,
  key: K,
  first: SortDirection = "asc",
  initial: SortState<K> | null = null,
): SortState<K> | null {
  if (!current || current.key !== key) return { key, direction: first };
  if (current.direction === first) return { key, direction: first === "asc" ? "desc" : "asc" };
  return initial && initial.key !== key ? initial : null;
}

interface SortOptions<K extends string> {
  initial?: SortState<K> | null;
  onChange?: () => void;
}

/**
 * The sorted column and its click cycle, without sorting anything: for a table
 * the server sorts and pages. A column's first click sorts in its `first`
 * direction, the second reverses it, the third goes back to `initial` (null =
 * the order the rows came in, e.g. a ranked list). `onChange` runs on every
 * change, e.g. to go back to the first page.
 */
export function useSortState<K extends string>(
  columns: Record<K, { first?: SortDirection }>,
  options: SortOptions<K> = {},
): Sorter<K> & { reset: () => void } {
  const { initial = null, onChange } = options;
  const [sort, setSort] = useState<SortState<K> | null>(initial);

  const toggle = useCallback(
    (key: K) => {
      setSort(nextSort(sort, key, columns[key].first ?? "asc", initial));
      onChange?.();
    },
    [columns, sort, initial, onChange],
  );

  const reset = useCallback(() => setSort(initial), [initial]);
  return { sort, toggle, reset };
}

/** Click-to-sort for a table whose rows are all in the browser (see useSortState). */
export function useSort<T, K extends string>(
  rows: readonly T[],
  columns: SortColumns<T, K>,
  options: SortOptions<K> = {},
): Sorter<K> & { sorted: T[]; reset: () => void } {
  const { sort, toggle, reset } = useSortState(columns, options);
  const sorted = useMemo(() => sortRows(rows, columns, sort), [rows, columns, sort]);
  return { sort, toggle, sorted, reset };
}
