const numberFormat = new Intl.NumberFormat();

export const formatNumber = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : numberFormat.format(value);

export const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString() : "—";

export const formatSeconds = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : `${value < 10 ? value.toFixed(1) : Math.round(value)} s`;
