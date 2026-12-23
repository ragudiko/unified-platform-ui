import { Badge, Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { NavLink, useLocation } from "react-router-dom";
import { NAV_SECTIONS } from "../app/routes";
import { useAuth } from "../app/auth/useAuth";
import { usePendingApprovals } from "../app/approvals/usePendingApprovals";
import { visuallyHidden } from "./a11y/visuallyHidden";

const drawerWidth = 232;
export { drawerWidth };

export default function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const { pathname } = useLocation();
  const { can } = useAuth();
  const { pending, orderPending } = usePendingApprovals();
  const pendingApprovals = pending.length;
  const sections = NAV_SECTIONS
    .map((section) => ({ ...section, items: section.items.filter((item) => can(...item.roles)) }))
    .filter((section) => section.items.length > 0);
  const itemSx = {
    minHeight: 40,
    borderRadius: 1.5,
    mb: 0.5,
    "&.Mui-selected": { bgcolor: "primary.lighter", color: "primary.dark" },
    "&.Mui-selected:hover": { bgcolor: "primary.light" },
  };
  return (
    <Drawer
      variant={isDesktop ? "permanent" : "temporary"}
      open={isDesktop || mobileOpen}
      onClose={onClose}
      sx={{ width: drawerWidth, flexShrink: 0, "& .MuiDrawer-paper": { width: drawerWidth, boxSizing: "border-box", borderRight: 1, borderColor: "divider", bgcolor: "background.paper" } }}
    >
      <Box component="nav" aria-label="Modules" sx={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
      <Box sx={{ px: 2.5, py: 2.25 }}>
        <Typography variant="h6" component="p" color="primary" sx={{ fontWeight: 800, letterSpacing: 0.5 }}>UNIFIED</Typography>
        <Typography variant="caption" color="text.secondary">Commerce &amp; Operations</Typography>
      </Box>
      <Box sx={{ px: 1.5 }}>
        {sections.map((section, index) => (
          <Box key={section.title}>
            <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, mt: index ? 2 : 0, display: "block", fontWeight: 600 }}>
              {section.title}
            </Typography>
            <List disablePadding sx={{ mt: 0.75 }}>
              {section.items.map((item) => {
                const selected = pathname === `/${item.path}` || pathname.startsWith(`/${item.path}/`);
                const badge = item.path === "campaigns" ? pendingApprovals : item.path === "orders" ? orderPending : 0;
                const what = item.path === "orders" ? "order" : "campaign";
                return (
                  <ListItem key={item.path} disablePadding>
                  <ListItemButton
                    component={NavLink}
                    to={`/${item.path}`}
                    selected={selected}
                    aria-current={selected ? "page" : undefined}
                    onClick={onClose}
                    sx={itemSx}
                  >
                    <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}>{item.icon}</ListItemIcon>
                    <ListItemText primary={item.label} slotProps={{ primary: { noWrap: true, variant: "body2", sx: { fontWeight: 500 } } }} />
                    {badge > 0 && (
                      <>
                        <Badge
                          badgeContent={badge}
                          color="warning"
                          aria-hidden
                          title={`${badge} ${what}${badge === 1 ? "" : "s"} waiting for your approval`}
                          sx={{ mr: 1.5 }}
                        />
                        <Box component="span" sx={visuallyHidden}>
                          {`, ${badge} ${what}${badge === 1 ? "" : "s"} waiting for your approval`}
                        </Box>
                      </>
                    )}
                  </ListItemButton>
                  </ListItem>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: "auto", px: 3, py: 2 }}>
        <Typography variant="caption" color="text.secondary">Unified Platform - MVP</Typography>
      </Box>
      </Box>
    </Drawer>
  );
}
