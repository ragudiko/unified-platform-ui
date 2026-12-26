import { lazy } from "react";

// Each module is its own bundle, loaded the first time it is opened.
export const CampaignDashboard = lazy(() => import("../modules/campaigns/CampaignDashboard"));
export const CustomerIntelligenceDashboard = lazy(() => import("../modules/customer-intelligence/CustomerIntelligenceDashboard"));
export const InventoryDashboard = lazy(() => import("../modules/inventory/InventoryDashboard"));
export const MigrationDashboard = lazy(() => import("../modules/migration/MigrationDashboard"));
export const OrdersDashboard = lazy(() => import("../modules/orders/OrdersDashboard"));
export const OverviewDashboard = lazy(() => import("../modules/overview/OverviewDashboard"));
export const OrderSyncDashboard = lazy(() => import("../modules/order-sync/OrderSyncDashboard"));
