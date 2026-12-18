import { useState } from "react";
import { AppBar, Avatar, Box, Breadcrumbs, Divider, IconButton, Link, ListItemIcon, Menu, MenuItem, Toolbar, Tooltip, Typography } from "@mui/material";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { describePath } from "../app/routes";
import { useAuth } from "../app/auth/useAuth";
import { ROLE_NAMES } from "../app/auth/roles";
import MessagesMenu from "./MessagesMenu";
import AssistantPanel from "./AssistantPanel";
import { visuallyHidden } from "./a11y/visuallyHidden";

/** "Meera Marketing (test)" -> "MM": first letters of the first and last words that start with a letter. */
function initials(name: string): string {
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter((word) => /^\p{L}/u.test(word));
  if (words.length === 0) return "?";
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase();
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!user) return null;
  return (
    <>
      <Tooltip title={`${user.full_name} · account`} describeChild>
        <IconButton onClick={(event) => setAnchor(event.currentTarget)} aria-haspopup="menu" sx={{ p: 0.5 }}>
          <Box component="span" sx={visuallyHidden}>{`Account: ${user.full_name}`}</Box>
          <Avatar aria-hidden sx={{ bgcolor: "primary.light", color: "primary.dark", width: 32, height: 32, fontSize: 12, fontWeight: 600 }}>
            {initials(user.full_name)}
          </Avatar>
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <Box sx={{ px: 2, py: 1, maxWidth: 280 }}>
          <Typography variant="subtitle2" component="p" noWrap>{user.full_name}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">{user.user}</Typography>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
            {user.roles.map((role) => ROLE_NAMES[role]).join(" · ")}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={() => { setAnchor(null); void logout(); }}>
          <ListItemIcon><LogoutOutlinedIcon fontSize="small" /></ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>
    </>
  );
}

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
            <Typography variant="subtitle1" component="p" noWrap sx={{ fontWeight: 650, lineHeight: 1.25 }}>
              {place ? place.tab?.label ?? place.route.label : "Page not found"}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center" }}>
          <AssistantPanel />
          <MessagesMenu />
          <UserMenu />
        </Box>
      </Toolbar>
    </AppBar>
  );
}
