import { Suspense, useEffect, useState } from "react";
import { Box, Button, LinearProgress, Typography } from "@mui/material";
import { Link as RouterLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Sidebar, { drawerWidth } from "../components/Sidebar";
import Header from "../components/Header";
import { APP_NAME, DEFAULT_PATH, MODULE_ROUTES, describePath } from "./routes";
import { useAuth } from "./auth/useAuth";
import LoginPage from "./auth/LoginPage";
import ConnectionBanner from "../components/feedback/ConnectionBanner";
import { ROLE_LABELS, type Role } from "./auth/roles";
import PendingApprovalsProvider from "./approvals/PendingApprovalsProvider";
import PendingApprovalsNotice from "./approvals/PendingApprovalsNotice";

function NotFound() {
  return (
    <Box sx={{ py: 8, textAlign: "center" }}>
      <Typography variant="h4">Page not found</Typography>
      <Typography sx={{ color: "text.secondary", mt: 1, mb: 3 }}>This address does not match any module.</Typography>
      <Button component={RouterLink} to={DEFAULT_PATH} variant="contained">Go to Inventory Operations</Button>
    </Box>
  );
}

function NoAccess({ label, roles }: { label: string; roles: readonly string[] }) {
  return (
    <Box sx={{ py: 8, textAlign: "center" }}>
      <Typography variant="h4">No access to {label}</Typography>
      <Typography sx={{ color: "text.secondary", mt: 1, mb: 3 }}>
        This module needs one of these ERPNext roles: {roles.join(", ")}. Ask an administrator to add it to your user.
      </Typography>
      <Button component={RouterLink} to={DEFAULT_PATH} variant="contained">Go to Inventory Operations</Button>
    </Box>
  );
}

function Unreachable() {
  return (
    <Box sx={{ py: 12, px: 2, textAlign: "center" }}>
      <Typography variant="h5" component="h1">{APP_NAME} is not reachable</Typography>
      <Typography sx={{ color: "text.secondary", mt: 1 }}>
        The page will continue as soon as the service answers. Check your network connection.
      </Typography>
    </Box>
  );
}

export default function App() {
  const { status } = useAuth();
  let page;
  if (status === "checking") page = <LinearProgress aria-label="Checking your session" />;
  else if (status === "unreachable") page = <Unreachable />;
  else if (status === "signed_out") page = <LoginPage />;
  else page = <Shell />;
  return (
    <>
      <ConnectionBanner />
      {page}
    </>
  );
}

function Shell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { pathname } = useLocation();
  const { can } = useAuth();

  useEffect(() => {
    const place = describePath(pathname);
    const parts = place ? [place.tab?.label, place.route.label] : ["Page not found"];
    document.title = [...parts.filter(Boolean), APP_NAME].join(" · ");
  }, [pathname]);

  return (
    <PendingApprovalsProvider>
    <Box
      component="a"
      href="#main-content"
      sx={{
        position: "absolute", left: 8, top: -64, zIndex: (theme) => theme.zIndex.tooltip + 1,
        px: 2, py: 1, borderRadius: 1, bgcolor: "primary.main", color: "primary.contrastText", fontWeight: 600,
        textDecoration: "none", "&:focus": { top: 8 },
      }}
    >
      Skip to main content
    </Box>
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <Box sx={{ flexGrow: 1, width: { xs: "100%", md: `calc(100% - ${drawerWidth}px)` }, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Header onMenuClick={() => setMobileNavOpen(true)} />
        <Box component="main" id="main-content" tabIndex={-1} sx={{ outline: "none", flexGrow: 1, p: { xs: 1.5, sm: 2, lg: 3 }, width: "100%", maxWidth: 1600, mx: "auto" }}>
          <PendingApprovalsNotice />
          <Suspense fallback={<LinearProgress aria-label="Loading module" />}>
          <Routes>
            <Route path="/" element={<Navigate to={DEFAULT_PATH} replace />} />
            {MODULE_ROUTES.map((route) => (
              <Route
                key={route.path}
                path={route.tabs || route.detail ? `/${route.path}/:tab?` : `/${route.path}`}
                element={can(...route.roles) ? route.element : <NoAccess label={route.label} roles={[...new Set<Role>(["admin", ...route.roles])].map((role) => ROLE_LABELS[role])} />}
              />
            ))}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </Box>
        <Box component="footer" sx={{ borderTop: 1, borderColor: "divider", px: { xs: 2, md: 3 }, py: 1.25, textAlign: "center", bgcolor: "background.subtle" }}>
          <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 600, letterSpacing: 0.2 }}>SGG Solutions</Typography>
        </Box>
      </Box>
    </Box>
    </PendingApprovalsProvider>
  );
}
