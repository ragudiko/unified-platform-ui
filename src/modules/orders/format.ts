const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,297.00 (order amounts keep their paise). */
export const formatMoney = (value: number | null | undefined) =>
  value === null || value === undefined ? "—" : money.format(value);

export const formatDay = (iso: string | null | undefined) =>
  iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

type ChipColor = "default" | "success" | "warning" | "error" | "info" | "primary";

/** Chip colour for an order status as the list shows it. */
export function statusColor(status: string): ChipColor {
  if (status === "Completed") return "success";
  if (status === "Cancelled" || status === "Closed") return "default";
  if (status.endsWith("(legacy)")) return "default";
  if (status.startsWith("To ")) return "warning";
  return "info";
}

export const SOURCE_LABELS: Record<string, string> = {
  saleor: "Saleor",
  legacy: "Legacy",
  erpnext: "ERPNext",
};
