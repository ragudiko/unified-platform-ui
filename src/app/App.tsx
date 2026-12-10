import { useState } from "react";
import { Box, Typography } from "@mui/material";
import Sidebar, { drawerWidth } from "../components/Sidebar";
import Header from "../components/Header";
import CampaignDashboard from "../modules/campaigns/CampaignDashboard";
import CustomerIntelligenceDashboard from "../modules/customer-intelligence/CustomerIntelligenceDashboard";
import InventoryDashboard from "../modules/inventory/InventoryDashboard";
import MigrationDashboard from "../modules/migration/MigrationDashboard";

type ActiveModule = "campaigns" | "customer-intelligence" | "inventory" | "migration";
export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>("inventory");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const selectModule = (module: ActiveModule) => { setActiveModule(module); setMobileNavOpen(false); };
  return <Box sx={{ display: "flex", minHeight: "100vh", backgroundColor: "background.default" }}>
    <Sidebar activeModule={activeModule} onSelect={selectModule} mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
    <Box sx={{ flexGrow: 1, width: { xs: "100%", md: "calc(100% - " + drawerWidth + "px)" }, minWidth: 0, display: "flex", flexDirection: "column" }}>
      <Header onMenuClick={() => setMobileNavOpen(true)} />
      <Box component="main" sx={{ flexGrow: 1, p: { xs: 1.5, sm: 2, lg: 3 }, width: "100%", maxWidth: 1600, mx: "auto" }}>
        {activeModule === "campaigns" ? <CampaignDashboard /> : activeModule === "customer-intelligence" ? <CustomerIntelligenceDashboard /> : activeModule === "inventory" ? <InventoryDashboard /> : <MigrationDashboard />}
      </Box>
      <Box component="footer" sx={{ borderTop: "1px solid #CBD5E1", px: { xs: 2, md: 3 }, py: 1.25, textAlign: "center", backgroundColor: "#F1F5F9" }}>
        <Typography variant="caption" sx={{ color: "#475569", fontWeight: 600, letterSpacing: 0.2 }}>SGG Solutions</Typography>
      </Box>
    </Box>
  </Box>;
}
