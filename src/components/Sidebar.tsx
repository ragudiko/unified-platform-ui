
import {
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";

import DashboardIcon from "@mui/icons-material/Dashboard";
import CampaignIcon from "@mui/icons-material/Campaign";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";

type ActiveModule = "campaigns" | "customer-intelligence";

const drawerWidth = 250;

export { drawerWidth };

export default function Sidebar({
  activeModule,
  onSelect,
}: {
  activeModule: ActiveModule;
  onSelect: (module: ActiveModule) => void;
}) {
  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        "& .MuiDrawer-paper": {
          width: drawerWidth,
          boxSizing: "border-box",
          borderRight: "1px solid #E8EDF4",
          backgroundColor: "#FFFFFF",
        },
      }}
    >
      {/* Platform branding */}
      <Box sx={{ px: 3, py: 3 }}>
        <Typography
          variant="h6"
          color="primary"
          sx={{ fontWeight: 800, letterSpacing: 0.5 }}
        >
          UNIFIED
        </Typography>

        <Typography variant="caption" color="text.secondary">
          Commerce & Operations
        </Typography>
      </Box>

      {/* Navigation */}
      <Box sx={{ px: 1.5 }}>
        <Typography
          variant="overline"
          color="text.secondary"
          sx={{ px: 1.5, fontWeight: 600 }}
        >
          WORKSPACE
        </Typography>

        <List disablePadding sx={{ mt: 1 }}>
          <ListItemButton
            sx={{ borderRadius: 2, mb: 0.5 }}
          >
            <ListItemIcon sx={{ minWidth: 38 }}>
              <DashboardIcon />
            </ListItemIcon>
            <ListItemText primary="Dashboard" />
          </ListItemButton>

          <ListItemButton
            selected={activeModule === "campaigns"}
            onClick={() => onSelect("campaigns")}
            sx={{
              borderRadius: 2,
              mb: 0.5,
              "&.Mui-selected": {
                backgroundColor: "#EFF6FF",
                color: "#1D4ED8",
              },
              "&.Mui-selected:hover": {
                backgroundColor: "#DBEAFE",
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}>
              <CampaignIcon />
            </ListItemIcon>
            <ListItemText
              primary="Campaign Operations"
              slotProps={{ primary: { sx: { fontWeight: 600 } } }}
            />
          </ListItemButton>
        </List>

        <Typography
          variant="overline"
          color="text.secondary"
          sx={{ px: 1.5, mt: 3, display: "block", fontWeight: 600 }}
        >
          PLATFORM MODULES
        </Typography>

        <List disablePadding sx={{ mt: 1 }}>
          <ListItemButton disabled sx={{ borderRadius: 2, mb: 0.5 }}>
            <ListItemIcon sx={{ minWidth: 38 }}>
              <Inventory2OutlinedIcon />
            </ListItemIcon>
            <ListItemText primary="Inventory Operations" />
          </ListItemButton>

          <ListItemButton disabled sx={{ borderRadius: 2, mb: 0.5 }}>
            <ListItemIcon sx={{ minWidth: 38 }}>
              <AccountTreeOutlinedIcon />
            </ListItemIcon>
            <ListItemText primary="Integration & Automation" />
          </ListItemButton>

          <ListItemButton
            selected={activeModule === "customer-intelligence"}
            onClick={() => onSelect("customer-intelligence")}
            sx={{
              borderRadius: 2,
              mb: 0.5,
              "&.Mui-selected": { backgroundColor: "#EFF6FF", color: "#1D4ED8" },
              "&.Mui-selected:hover": { backgroundColor: "#DBEAFE" },
            }}
          >
            <ListItemIcon sx={{ minWidth: 38 }}>
              <GroupsOutlinedIcon />
            </ListItemIcon>
            <ListItemText primary="Customer Intelligence" />
          </ListItemButton>
        </List>
      </Box>

      {/* Footer */}
      <Box sx={{ mt: "auto", px: 3, py: 2 }}>
        <Typography variant="caption" color="text.secondary">
          Unified Platform · MVP
        </Typography>
      </Box>
    </Drawer>
  );
}
