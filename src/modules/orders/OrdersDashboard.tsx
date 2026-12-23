import { Badge, Button, Stack, Typography } from "@mui/material";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import { Link as RouterLink } from "react-router-dom";
import { usePendingApprovals } from "../../app/approvals/usePendingApprovals";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import { useParams } from "react-router-dom";
import OrderList from "./OrderList";
import OrderDetailView from "./OrderDetail";
import OrderApprovals from "./OrderApprovals";

/** Orders (read-only): every channel's orders, and one order's journey across systems. */
export default function OrdersDashboard() {
  const { tab: name } = useParams();
  const { orderPending } = usePendingApprovals();
  if (name === "approvals") {
    return (
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
          <ReceiptLongOutlinedIcon color="primary" />
          <Typography variant="h4">Order approvals</Typography>
        </Stack>
        <OrderApprovals />
      </Stack>
    );
  }
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
        <ReceiptLongOutlinedIcon color="primary" />
        <Typography variant="h4" sx={{ flexGrow: 1 }}>{name ? `Order ${name}` : "Orders"}</Typography>
        {!name && (
          <Button component={RouterLink} to="/orders/approvals" startIcon={<HowToRegOutlinedIcon />}>
            <Badge badgeContent={orderPending} color="warning" sx={{ "& .MuiBadge-badge": { right: -14 } }}>Approvals</Badge>
          </Button>
        )}
      </Stack>
      {name ? <OrderDetailView name={name} /> : <OrderList />}
    </Stack>
  );
}
