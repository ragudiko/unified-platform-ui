import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CampaignIcon from "@mui/icons-material/Campaign";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";

type ActiveModule = "campaigns" | "customer-intelligence" | "inventory" | "migration";
const drawerWidth = 232;
export { drawerWidth };
export default function Sidebar({ activeModule, onSelect, mobileOpen, onClose }: {
  activeModule: ActiveModule; onSelect: (module: ActiveModule) => void; mobileOpen: boolean; onClose: () => void;
}) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const sx = { minHeight: 40, borderRadius: 1.5, mb: 0.5, "&.Mui-selected": { bgcolor: "#EFF6FF", color: "#1D4ED8" }, "&.Mui-selected:hover": { bgcolor: "#DBEAFE" } };
  return <Drawer variant={isDesktop ? "permanent" : "temporary"} open={isDesktop || mobileOpen} onClose={onClose}
    sx={{ width: drawerWidth, flexShrink: 0, "& .MuiDrawer-paper": { width: drawerWidth, boxSizing: "border-box", borderRight: "1px solid #E8EDF4", bgcolor: "#FFF" } }}>
    <Box sx={{ px: 2.5, py: 2.25 }}><Typography variant="h6" color="primary" sx={{ fontWeight: 800, letterSpacing: 0.5 }}>UNIFIED</Typography><Typography variant="caption" color="text.secondary">Commerce &amp; Operations</Typography></Box>
    <Box sx={{ px: 1.5 }}>
      <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, fontWeight: 600 }}>WORKSPACE</Typography>
      <List disablePadding sx={{ mt: 0.75 }}><ListItemButton selected={activeModule === "campaigns"} onClick={() => onSelect("campaigns")} sx={sx}><ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><CampaignIcon /></ListItemIcon><ListItemText primary="Campaign Operations" slotProps={{ primary: { sx: { fontWeight: 600 } } }} /></ListItemButton></List>
      <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, mt: 2, display: "block", fontWeight: 600 }}>PLATFORM MODULES</Typography>
      <List disablePadding sx={{ mt: 0.75 }}>
        <ListItemButton selected={activeModule === "inventory"} onClick={() => onSelect("inventory")} sx={sx}><ListItemIcon sx={{ minWidth: 38 }}><Inventory2OutlinedIcon /></ListItemIcon><ListItemText primary="Inventory Operations" /></ListItemButton>
        <ListItemButton selected={activeModule === "customer-intelligence"} onClick={() => onSelect("customer-intelligence")} sx={sx}><ListItemIcon sx={{ minWidth: 38 }}><GroupsOutlinedIcon /></ListItemIcon><ListItemText primary="Customer Intelligence" /></ListItemButton>
        <ListItemButton selected={activeModule === "migration"} onClick={() => onSelect("migration")} sx={sx}><ListItemIcon sx={{ minWidth: 38 }}><CloudUploadOutlinedIcon /></ListItemIcon><ListItemText primary="Data Migration" /></ListItemButton>
      </List>
    </Box>
    <Box sx={{ mt: "auto", px: 3, py: 2 }}><Typography variant="caption" color="text.secondary">Unified Platform - MVP</Typography></Box>
  </Drawer>;
}
