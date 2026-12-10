import { AppBar, Avatar, Box, Breadcrumbs, IconButton, Link, Toolbar, Tooltip, Typography } from "@mui/material";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { describePath } from "../app/routes";

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const place = describePath(useLocation().pathname);
  return (
    <AppBar position="static" elevation={0} color="inherit" sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}>
      <Toolbar sx={{ justifyContent: "space-between", minHeight: { xs: "56px !important", md: "60px !important" }, px: { xs: 2, md: 3 } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
          <Tooltip title="Open navigation">
            <IconButton aria-label="Open navigation" onClick={onMenuClick} sx={{ display: { xs: "inline-flex", md: "none" }, ml: -1 }}>
              <MenuOutlinedIcon />
            </IconButton>
          </Tooltip>
          <Box sx={{ minWidth: 0 }}>
            <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} aria-label="Breadcrumb" sx={{ "& .MuiBreadcrumbs-ol": { flexWrap: "nowrap" } }}>
              <Typography variant="caption" color="text.secondary" sx={{ textTransform: "uppercase", letterSpacing: 0.4 }}>
                {place?.section.title ?? "Unified Platform"}
              </Typography>
              {place && place.tab ? (
                <Link component={RouterLink} to={`/${place.route.path}`} underline="hover" color="text.secondary" variant="caption">
                  {place.route.label}
                </Link>
              ) : null}
            </Breadcrumbs>
            <Typography variant="subtitle1" noWrap sx={{ fontWeight: 650, lineHeight: 1.25 }}>
              {place ? place.tab?.label ?? place.route.label : "Page not found"}
            </Typography>
          </Box>
        </Box>
        <Avatar sx={{ bgcolor: "primary.light", color: "primary.dark", width: 32, height: 32, fontSize: 12, fontWeight: 600 }}>RG</Avatar>
      </Toolbar>
    </AppBar>
  );
}
