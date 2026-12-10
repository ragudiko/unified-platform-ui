const numberFormat = new Intl.NumberFormat();

export const formatNumber = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : numberFormat.format(value);

export const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString() : "—";

export const formatSeconds = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : `${value < 10 ? value.toFixed(1) : Math.round(value)} s`;

const currencyFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** ₹1,40,66,273 */
export const formatCurrency = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : currencyFormat.format(value);

/** ₹1.41 Cr, ₹7.37 L, ₹45,120 (Indian lakh/crore units). */
export function formatCompactCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${(value / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(value / 1e5).toFixed(2)} L`;
  return currencyFormat.format(value);
}

export const formatPercent = (share: number | null | undefined, digits = 0) =>
  share === null || share === undefined ? "—" : `${(share * 100).toFixed(digits)}%`;

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";
