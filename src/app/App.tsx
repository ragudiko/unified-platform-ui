
import { Box } from "@mui/material";

import Sidebar, { drawerWidth } from "../components/Sidebar";
import Header from "../components/Header";
import CampaignDashboard from "../modules/campaigns/CampaignDashboard";

export default function App() {
  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        backgroundColor: "background.default",
      }}
    >
      <Sidebar />

      <Box
        sx={{
          flexGrow: 1,
          width: `calc(100% - ${drawerWidth}px)`,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Header />

        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: { xs: 2, md: 4 },
            width: "100%",
            maxWidth: 1600,
            mx: "auto",
          }}
        >
          <CampaignDashboard />
        </Box>
      </Box>
    </Box>
  );
}
