export const formatUGX = (n: number | null | undefined) =>
  "UGX " + Math.round(Number(n ?? 0)).toLocaleString("en-US");

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Order placed",
  pending_review: "Awaiting supplier confirmation",
  awaiting_payment: "Order confirmed",
  confirmed: "Confirmed — awaiting payment",
  payment_confirmed: "Order confirmed",
  paid: "Payment received",
  processing: "Preparing order",
  sourcing: "Preparing order — sourcing items",
  ready_for_dispatch: "Rider assigned",
  picked_up: "Rider picked up order",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  completed: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const ORDER_FLOW = [
  "pending_review",
  "confirmed",
  "paid",
  "processing",
  "sourcing",
  "ready_for_dispatch",
  "out_for_delivery",
  "delivered",
  "completed",
] as const;

export interface EightStageItem {
  key:
    | "order_placed"
    | "awaiting_supplier"
    | "order_confirmed"
    | "preparing_order"
    | "rider_assigned"
    | "rider_picked_up"
    | "out_for_delivery"
    | "delivered";
  step: number;
  label: string;
  hint: string;
}

export const EIGHT_ORDER_STAGES: readonly EightStageItem[] = [
  { key: "order_placed", step: 1, label: "Order placed", hint: "We received your order request" },
  { key: "awaiting_supplier", step: 2, label: "Awaiting supplier confirmation", hint: "Confirming availability & stock" },
  { key: "order_confirmed", step: 3, label: "Order confirmed", hint: "Confirmed and ready for fulfilment" },
  { key: "preparing_order", step: 4, label: "Preparing order", hint: "Items are being packed cleanly" },
  { key: "rider_assigned", step: 5, label: "Rider assigned", hint: "A delivery partner is assigned" },
  { key: "rider_picked_up", step: 6, label: "Rider picked up order", hint: "Rider collected your parcel" },
  { key: "out_for_delivery", step: 7, label: "Out for delivery", hint: "On the way to your address" },
  { key: "delivered", step: 8, label: "Delivered", hint: "Handed over & verified delivered" },
] as const;

export interface EightStageResult {
  cancelled: boolean;
  refunded: boolean;
  activeIndex: number;
  currentStage: EightStageItem | null;
  stages: readonly EightStageItem[];
}

/**
 * Strictly maps verified Supabase order status + optional delivery assignment status
 * to the 8-stage delivery progression. Never reports Delivered unless order status
 * is verified as delivered or completed.
 */
export function mapOrderToEightStages(
  orderStatus: string,
  opts?: { assignmentStatus?: string | null | undefined; hasRider?: boolean | undefined },
): EightStageResult {
  const normalizedOrder = orderStatus.trim().toLowerCase();
  const normalizedAssignment = (opts?.assignmentStatus ?? "").trim().toLowerCase();
  const hasRider = Boolean(opts?.hasRider);

  if (normalizedOrder === "cancelled" || normalizedOrder === "refunded") {
    return {
      cancelled: normalizedOrder === "cancelled",
      refunded: normalizedOrder === "refunded",
      activeIndex: -1,
      currentStage: null,
      stages: EIGHT_ORDER_STAGES,
    };
  }

  let activeIndex = 0;

  if (normalizedOrder === "delivered" || normalizedOrder === "completed") {
    activeIndex = 7;
  } else if (normalizedOrder === "out_for_delivery" || normalizedAssignment === "in_transit") {
    activeIndex = 6;
  } else if (normalizedOrder === "picked_up" || normalizedAssignment === "picked_up") {
    activeIndex = 5;
  } else if (
    normalizedOrder === "ready_for_dispatch" ||
    normalizedAssignment === "assigned" ||
    (hasRider && !["pending", "pending_review"].includes(normalizedOrder))
  ) {
    activeIndex = 4;
  } else if (normalizedOrder === "processing" || normalizedOrder === "sourcing") {
    activeIndex = 3;
  } else if (
    normalizedOrder === "confirmed" ||
    normalizedOrder === "awaiting_payment" ||
    normalizedOrder === "paid" ||
    normalizedOrder === "payment_confirmed"
  ) {
    activeIndex = 2;
  } else if (normalizedOrder === "pending_review") {
    activeIndex = 1;
  } else {
    activeIndex = 0;
  }

  return {
    cancelled: false,
    refunded: false,
    activeIndex,
    currentStage: EIGHT_ORDER_STAGES[activeIndex] ?? EIGHT_ORDER_STAGES[0] ?? null,
    stages: EIGHT_ORDER_STAGES,
  };
}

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
