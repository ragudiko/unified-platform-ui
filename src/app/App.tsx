import { Suspense, useEffect, useState } from "react";
import { Box, Button, LinearProgress, Typography } from "@mui/material";
import { Link as RouterLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Sidebar, { drawerWidth } from "../components/Sidebar";
import Header from "../components/Header";
import { APP_NAME, DEFAULT_PATH, MODULE_ROUTES, describePath } from "./routes";

function NotFound() {
  return (
    <Box sx={{ py: 8, textAlign: "center" }}>
      <Typography variant="h4">Page not found</Typography>
      <Typography sx={{ color: "text.secondary", mt: 1, mb: 3 }}>This address does not match any module.</Typography>
      <Button component={RouterLink} to={DEFAULT_PATH} variant="contained">Go to Inventory Operations</Button>
    </Box>
  );
}

export default function App() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const place = describePath(pathname);
    const parts = place ? [place.tab?.label, place.route.label] : ["Page not found"];
    document.title = [...parts.filter(Boolean), APP_NAME].join(" · ");
  }, [pathname]);

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <Box sx={{ flexGrow: 1, width: { xs: "100%", md: `calc(100% - ${drawerWidth}px)` }, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Header onMenuClick={() => setMobileNavOpen(true)} />
        <Box component="main" sx={{ flexGrow: 1, p: { xs: 1.5, sm: 2, lg: 3 }, width: "100%", maxWidth: 1600, mx: "auto" }}>
          <Suspense fallback={<LinearProgress aria-label="Loading module" />}>
          <Routes>
            <Route path="/" element={<Navigate to={DEFAULT_PATH} replace />} />
            {MODULE_ROUTES.map((route) => (
              <Route key={route.path} path={route.tabs ? `/${route.path}/:tab?` : `/${route.path}`} element={route.element} />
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
  );
}
