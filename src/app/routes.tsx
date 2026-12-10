import type { ReactNode } from "react";
import CampaignIcon from "@mui/icons-material/Campaign";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import SyncProblemOutlinedIcon from "@mui/icons-material/SyncProblemOutlined";
import CampaignDashboard from "../modules/campaigns/CampaignDashboard";
import CustomerIntelligenceDashboard from "../modules/customer-intelligence/CustomerIntelligenceDashboard";
import InventoryDashboard from "../modules/inventory/InventoryDashboard";
import { INVENTORY_TABS } from "../modules/inventory/tabs";
import MigrationDashboard from "../modules/migration/MigrationDashboard";
import OrderSyncDashboard from "../modules/order-sync/OrderSyncDashboard";

export interface ModuleRoute {
  path: string; // first URL segment, e.g. "inventory"
  label: string;
  icon: ReactNode;
  element: ReactNode;
  // Sub-pages addressed as /<path>/<key> (shown in the breadcrumb).
  tabs?: readonly { key: string; label: string }[];
}

export interface NavSection {
  title: string;
  items: ModuleRoute[];
}

// Inventory first: it is the daily control surface and ERPNext stock is the system of record.
export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Platform modules",
    items: [
      { path: "inventory", label: "Inventory Operations", icon: <Inventory2OutlinedIcon />, element: <InventoryDashboard />, tabs: INVENTORY_TABS },
      { path: "order-sync", label: "Order Sync", icon: <SyncProblemOutlinedIcon />, element: <OrderSyncDashboard /> },
      { path: "customers", label: "Customer Intelligence", icon: <GroupsOutlinedIcon />, element: <CustomerIntelligenceDashboard /> },
      { path: "migration", label: "Data Migration", icon: <CloudUploadOutlinedIcon />, element: <MigrationDashboard /> },
    ],
  },
  {
    title: "Workspace",
    items: [{ path: "campaigns", label: "Campaign Operations", icon: <CampaignIcon />, element: <CampaignDashboard /> }],
  },
];

export const MODULE_ROUTES = NAV_SECTIONS.flatMap((section) => section.items);

export const DEFAULT_PATH = "/inventory";

export const APP_NAME = "Unified Platform";

/** Section, module and sub-page for a URL path, for the breadcrumb and the page title. */
export function describePath(pathname: string) {
  const [first, second] = pathname.split("/").filter(Boolean);
  for (const section of NAV_SECTIONS) {
    const route = section.items.find((item) => item.path === first);
    if (route) {
      const tab = route.tabs?.find((t) => t.key === second);
      return { section, route, tab };
    }
  }
  return null;
}
