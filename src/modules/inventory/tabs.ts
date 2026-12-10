// Inventory Operations tabs; each has its own URL (/inventory/<key>).
export const INVENTORY_TABS = [
  { key: "insights", label: "Insights" },
  { key: "activity", label: "Sync activity" },
  { key: "reconciliation", label: "Reconciliation" },
  { key: "warehouses", label: "Warehouse mappings" },
  { key: "full-sync", label: "Full sync" },
] as const;

export type InventoryTabKey = (typeof INVENTORY_TABS)[number]["key"];

export const DEFAULT_INVENTORY_TAB: InventoryTabKey = "insights";

export function isInventoryTab(value: string | undefined): value is InventoryTabKey {
  return INVENTORY_TABS.some((tab) => tab.key === value);
}
