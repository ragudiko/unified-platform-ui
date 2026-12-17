import { Stack, Typography } from "@mui/material";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import { useParams } from "react-router-dom";
import OrderList from "./OrderList";
import OrderDetailView from "./OrderDetail";

/** Orders (read-only): every channel's orders, and one order's journey across systems. */
export default function OrdersDashboard() {
  const { tab: name } = useParams();
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
        <ReceiptLongOutlinedIcon color="primary" />
        <Typography variant="h4">{name ? `Order ${name}` : "Orders"}</Typography>
      </Stack>
      {name ? <OrderDetailView name={name} /> : <OrderList />}
    </Stack>
  );
}
