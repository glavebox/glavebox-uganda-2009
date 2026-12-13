export const formatUGX = (n: number | null | undefined) =>
  "UGX " + Math.round(Number(n ?? 0)).toLocaleString("en-US");

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_review: "Being reviewed",
  confirmed: "Confirmed — awaiting payment",
  paid: "Payment received",
  sourcing: "Sourcing your items",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ORDER_FLOW = [
  "pending_review",
  "confirmed",
  "paid",
  "sourcing",
  "out_for_delivery",
  "delivered",
  "completed",
] as const;

export const AVAILABILITY_LABEL: Record<string, string> = {
  available: "In stock",
  on_request: "Sourced on order",
  out_of_stock: "Out of stock",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  mobile_money: "MTN Mobile Money",
  airtel_money: "Airtel Money",
  card: "Bank card",
  cash_on_delivery: "Pay on delivery",
};

/** Margin shown to managers only. Returns null when cost is unknown. */
export function marginOf(price: number, cost: number | null | undefined) {
  if (cost == null) return null;
  const amount = price - cost;
  return { amount, percent: price > 0 ? Math.round((amount / price) * 1000) / 10 : 0 };
}
