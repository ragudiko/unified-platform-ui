import type { ReactNode } from "react";
import CampaignIcon from "@mui/icons-material/Campaign";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import SyncProblemOutlinedIcon from "@mui/icons-material/SyncProblemOutlined";
import { INVENTORY_TABS } from "../modules/inventory/tabs";
import { ORDER_TABS } from "../modules/orders/tabs";
import { ALL_ROLES, type Role } from "./auth/roles";
import {
  CampaignDashboard,
  CustomerIntelligenceDashboard,
  InventoryDashboard,
  MigrationDashboard,
  OrdersDashboard,
  OrderSyncDashboard,
  OverviewDashboard,
} from "./moduleViews";

export interface ModuleRoute {
  path: string; // first URL segment, e.g. "inventory"
  label: string;
  icon: ReactNode;
  element: ReactNode;
  // Sub-pages addressed as /<path>/<key> (shown in the breadcrumb).
  tabs?: readonly { key: string; label: string }[];
  // A record addressed as /<path>/<id> (e.g. one order), shown in the breadcrumb as the id.
  detail?: boolean;
  // Roles that see the module (Admin always does). Actions inside check their own roles.
  roles: readonly Role[];
}

export interface NavSection {
  title: string;
  items: ModuleRoute[];
}

// Overview first (the landing page), then Inventory: the daily control surface, ERPNext stock is the system of record.
export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Platform modules",
    items: [
      { path: "overview", label: "Overview", icon: <DashboardOutlinedIcon />, element: <OverviewDashboard />, roles: ALL_ROLES },
      { path: "inventory", label: "Inventory Operations", icon: <Inventory2OutlinedIcon />, element: <InventoryDashboard />, tabs: INVENTORY_TABS, roles: ALL_ROLES },
      { path: "orders", label: "Orders", icon: <ReceiptLongOutlinedIcon />, element: <OrdersDashboard />, tabs: ORDER_TABS, detail: true, roles: ALL_ROLES },
      { path: "order-sync", label: "Order Sync", icon: <SyncProblemOutlinedIcon />, element: <OrderSyncDashboard />, roles: ["operations", "viewer"] },
      { path: "customers", label: "Customer Intelligence", icon: <GroupsOutlinedIcon />, element: <CustomerIntelligenceDashboard />, roles: ["marketing", "approver", "viewer"] },
      { path: "migration", label: "Data Migration", icon: <CloudUploadOutlinedIcon />, element: <MigrationDashboard />, roles: ["admin"] },
    ],
  },
  {
    title: "Workspace",
    items: [{ path: "campaigns", label: "Campaign Operations", icon: <CampaignIcon />, element: <CampaignDashboard />, roles: ["marketing", "approver", "viewer"] }],
  },
];

export const MODULE_ROUTES = NAV_SECTIONS.flatMap((section) => section.items);

export const DEFAULT_PATH = "/overview";

export const APP_NAME = "Unified Platform";

/** Section, module and sub-page for a URL path, for the breadcrumb and the page title. */
export function describePath(pathname: string) {
  const [first, second] = pathname.split("/").filter(Boolean);
  for (const section of NAV_SECTIONS) {
    const route = section.items.find((item) => item.path === first);
    if (route) {
      const tab = route.tabs?.find((t) => t.key === second)
        ?? (route.detail && second ? { key: second, label: decodeURIComponent(second) } : undefined);
      return { section, route, tab };
    }
  }
  return null;
}
