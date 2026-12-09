
import {
  AppBar,
  Avatar,
  Box,
  IconButton,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";

import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  return (
    <AppBar
      position="static"
      elevation={0}
      color="inherit"
      sx={{
        borderBottom: "1px solid #E2E8F0",
        backgroundColor: "#FFFFFF",
      }}
    >
      <Toolbar sx={{ justifyContent: "space-between", minHeight: { xs: "56px !important", md: "60px !important" }, px: { xs: 2, md: 3 } }}>
        <StackHeader onMenuClick={onMenuClick} />

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Avatar
            sx={{
              bgcolor: "#DBEAFE",
              color: "#1D4ED8",
              width: 32,
              height: 32,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            RG
          </Avatar>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

function StackHeader({ onMenuClick }: { onMenuClick: () => void }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Tooltip title="Open navigation">
        <IconButton
          aria-label="Open navigation"
          onClick={onMenuClick}
          sx={{ display: { xs: "inline-flex", md: "none" }, ml: -1 }}
        >
          <MenuOutlinedIcon />
        </IconButton>
      </Tooltip>
      <Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 650, lineHeight: 1.25 }}>
          Unified Operations
        </Typography>
        <Typography variant="caption" color="text.secondary">
          ERPNext · Saleor · Mautic
        </Typography>
      </Box>
    </Box>
  );
}
