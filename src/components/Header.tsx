
import {
  AppBar,
  Avatar,
  Box,
  IconButton,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";

import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";

export default function Header() {
  return (
    <AppBar
      position="static"
      elevation={0}
      color="inherit"
      sx={{
        borderBottom: "1px solid #E8EDF4",
        backgroundColor: "#FFFFFF",
      }}
    >
      <Toolbar sx={{ justifyContent: "space-between", minHeight: 68 }}>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Unified Commerce & Business Operations
          </Typography>

          <Typography variant="caption" color="text.secondary">
            One business. One connected operation. Multiple sales channels.
          </Typography>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Tooltip title="Notifications">
            <IconButton aria-label="Notifications">
              <NotificationsNoneIcon />
            </IconButton>
          </Tooltip>

          <Avatar
            sx={{
              bgcolor: "#DBEAFE",
              color: "#1D4ED8",
              width: 36,
              height: 36,
              fontSize: 14,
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
