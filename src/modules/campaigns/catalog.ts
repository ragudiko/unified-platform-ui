/** The campaigns defined in the service (app/campaigns/definitions/*.yaml), by code. */
export const campaigns = [
  {
    code: "HIGH_VALUE_AT_RISK",
    name: "High-Value At-Risk Win-back",
    description:
      "Re-engage high-value customers who show signs of reduced purchasing activity.",
    audience: "At-Risk High-Value",
    channel: "Email · Mautic",
  },
  {
    code: "CHAMPIONS_EXCLUSIVE_LAUNCH",
    name: "Champions Exclusive Launch",
    description:
      "Engage Champions and VIP customers with exclusive collection launches and offers.",
    audience: "Champions/VIP",
    channel: "Email · Mautic",
  },
  {
    code: "LOYAL_REGULAR_LAUNCH",
    name: "Loyal/Regular Cross-sell",
    description:
      "Drive repeat purchases through relevant product recommendations and cross-sell campaigns.",
    audience: "Loyal/Regular",
    channel: "Email · Mautic",
  },
];

export function campaignName(code: string): string {
  return campaigns.find((item) => item.code === code)?.name ?? code;
}
