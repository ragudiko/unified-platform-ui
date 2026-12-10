import type { ReactNode } from "react";
import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CampaignIcon from "@mui/icons-material/Campaign";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";

type ActiveModule = "campaigns" | "customer-intelligence" | "inventory" | "migration";
const drawerWidth = 232;

// Inventory first: it is the daily control surface and ERPNext stock is the system of record.
const NAV_SECTIONS: { title: string; items: { module: ActiveModule; label: string; icon: ReactNode }[] }[] = [
  {
    title: "PLATFORM MODULES",
    items: [
      { module: "inventory", label: "Inventory Operations", icon: <Inventory2OutlinedIcon /> },
      { module: "customer-intelligence", label: "Customer Intelligence", icon: <GroupsOutlinedIcon /> },
      { module: "migration", label: "Data Migration", icon: <CloudUploadOutlinedIcon /> },
    ],
  },
  {
    title: "WORKSPACE",
    items: [{ module: "campaigns", label: "Campaign Operations", icon: <CampaignIcon /> }],
  },
];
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
      {NAV_SECTIONS.map((section, index) => (
        <Box key={section.title}>
          <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, mt: index ? 2 : 0, display: "block", fontWeight: 600 }}>{section.title}</Typography>
          <List disablePadding sx={{ mt: 0.75 }}>
            {section.items.map((item) => (
              <ListItemButton key={item.module} selected={activeModule === item.module} onClick={() => onSelect(item.module)} sx={sx}>
                <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      ))}
    </Box>
    <Box sx={{ mt: "auto", px: 3, py: 2 }}><Typography variant="caption" color="text.secondary">Unified Platform - MVP</Typography></Box>
  </Drawer>;
}
