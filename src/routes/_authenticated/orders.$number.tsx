import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Bike,
  Clock,
  Headphones,
  MapPin,
  PackageSearch,
  Phone,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatUGX, mapOrderToEightStages, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { notifyOrderEvent } from "@/lib/admin.functions";
import { getOrderTrackingDetails } from "@/lib/tracking.functions";
import { confirmReturnedPayment, startOnlinePayment } from "@/lib/payments.functions";
import { OrderTimeline, StatusBadge } from "@/components/site/OrderTimeline";
import { DeliveryTrackingMap } from "@/components/site/DeliveryTrackingMap";
import { ErrorRetryCard, MobileBottomSheet, PullToRefresh } from "@/components/site/MobileFeedback";
import { Empty, btnGhost, btnPrimary, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/_authenticated/orders/$number")({
  validateSearch: (s: Record<string, unknown>): { transaction_id?: string } => {
    const t = s["transaction_id"];
    return typeof t === "string" || typeof t === "number" ? { transaction_id: String(t) } : {};
  },
  head: () => ({ meta: [{ title: "Order details — Glavebox" }, { name: "robots", content: "noindex" }] }),
  component: OrderPage,
});

function OrderPage() {
  const { number } = Route.useParams();
  const search = Route.useSearch();
  const qc = useQueryClient();
  const notifyOrder = useServerFn(notifyOrderEvent);
  const fetchTracking = useServerFn(getOrderTrackingDetails);
  const [supportOpen, setSupportOpen] = useState(false);

  const order = useQuery({
    queryKey: ["orders", "detail", number],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*), order_events(*)")
        .eq("order_number", number)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: (q) => {
      const st = q.state.data?.status;
      if (!st || ["delivered", "completed", "cancelled", "refunded"].includes(st)) return false;
      return 25000;
    },
  });

  const tracking = useQuery({
    queryKey: ["orders", "tracking", number],
    enabled: Boolean(order.data),
    queryFn: () => fetchTracking({ data: { orderNumber: number } }),
    refetchInterval: () => {
      const st = order.data?.status;
      if (!st || ["delivered", "completed", "cancelled", "refunded"].includes(st)) return false;
      return 20000;
    },
  });

  const settings = useQuery({
    queryKey: ["storefront-settings-orders"],
    queryFn: async () => (await supabase.from("storefront_settings").select("*").maybeSingle()).data as Record<string, unknown> | null,
  });

  const start = useServerFn(startOnlinePayment);
  const confirm = useServerFn(confirmReturnedPayment);
  const pay = useMutation({
    mutationFn: () => start({ data: { orderNumber: number, origin: window.location.origin } }),
    onSuccess: (r) => {
      if ("link" in r && r.link) window.location.href = r.link;
      else toast(r.error ?? "Couldn't start payment");
    },
  });

  const cancelOrder = useMutation({
    mutationFn: async (orderId: string) => {
      const { error } = await supabase.rpc("cancel_own_order", { _order_id: orderId });
      if (error) throw error;
    },
    onSuccess: () => {
      void notifyOrder({ data: { orderNumber: number, event: "order_cancelled" } }).catch(() => {});
      toast.success("Order cancelled");
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not cancel order"),
  });

  useEffect(() => {
    if (!search.transaction_id) return;
    confirm({ data: { transactionId: search.transaction_id } }).then((r) => {
      if (r.status === "paid") toast.success("Payment received — thank you!");
      else if (r.status === "failed") toast.error("The payment didn't go through. You can try again.");
      qc.invalidateQueries({ queryKey: ["orders"] });
    });
  }, [search.transaction_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshOrder = async () => {
    await Promise.all([order.refetch(), tracking.refetch()]);
  };

  if (order.isLoading) {
    return (
      <div className="grid gap-4">
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (order.isError) {
    return (
      <ErrorRetryCard
        title="Couldn't load order tracking"
        message="Check your connection and retry to fetch the latest status."
        onRetry={() => void refreshOrder()}
        busy={order.isFetching || tracking.isFetching}
      />
    );
  }

  const o = order.data;
  if (!o) {
    return (
      <Empty icon={<PackageSearch className="h-7 w-7" />} title="Order not found" action={<Link to="/account" className={`${btnPrimary} min-h-11`}>My orders</Link>}>
        We couldn't find that order on your account.
      </Empty>
    );
  }

  const track = tracking.data;
  const rider = track?.rider ?? (o.delivery_person ? { name: o.delivery_person, phone: null, vehiclePlate: null, methodType: null } : null);
  const eightStage = mapOrderToEightStages(o.status, {
    assignmentStatus: track?.assignmentStatus,
    hasRider: Boolean(rider?.name),
  });

  const combinedUpdates = [
    ...o.order_events.map((e) => ({
      id: `oe-${e.id}`,
      created_at: e.created_at,
      note: e.note || "Order status updated",
    })),
    ...(track?.trackingEvents ?? []).map((e) => ({
      id: `te-${e.id}`,
      created_at: e.created_at,
      note: e.note || e.status || "Delivery update",
    })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const canPay = o.status === "confirmed" && o.payment_status !== "paid" && o.payment_method !== "cash_on_delivery";
  const canCancel = o.status === "pending_review" && settings.data?.["cancellation_enabled"] !== false;

  return (
    <PullToRefresh onRefresh={refreshOrder}>
      <div className="animate-rise">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/account" className="inline-flex min-h-11 items-center text-xs font-bold text-muted-foreground hover:text-foreground">
            ← My orders
          </Link>
          <button
            type="button"
            onClick={() => void refreshOrder()}
            className="tap-press inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-card px-3.5 text-xs font-bold hover:bg-secondary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${order.isFetching || tracking.isFetching ? "animate-spin" : ""}`} />
            Refresh status
          </button>
        </div>

        <div className="mt-1 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Order {o.order_number}</h1>
              <StatusBadge status={o.status} />
            </div>
            {eightStage.currentStage && (
              <p className="mt-1 text-sm text-muted-foreground">
                Stage {eightStage.currentStage.step} of 8 · <span className="font-semibold text-foreground">{eightStage.currentStage.label}</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className={`${btnGhost} tap-press min-h-11`}
            >
              <Headphones className="h-4 w-4" />
              Customer support
            </button>
            {canCancel && (
              <button
                type="button"
                disabled={cancelOrder.isPending}
                onClick={() => cancelOrder.mutate(o.id)}
                className={`${btnGhost} tap-press min-h-11 text-destructive hover:bg-destructive/10`}
              >
                {cancelOrder.isPending ? "Cancelling…" : "Cancel order"}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="grid gap-5">
            {o.customer_message && (
              <div className="rounded-2xl border border-brand-blue/30 bg-brand-blue/5 p-4 text-sm">
                <b>Message from Glavebox:</b> {o.customer_message}
              </div>
            )}

            {canPay && (
              <div className={`${panel} border-brand-red/30`}>
                <h2 className="text-lg font-extrabold">Your order is confirmed</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Final total <span className="tabular-nums font-bold">{formatUGX(o.total)}</span>. Pay with {PAYMENT_METHOD_LABEL[o.payment_method] ?? o.payment_method} to continue.
                </p>
                <button disabled={pay.isPending} onClick={() => pay.mutate()} className={`${btnPrimary} tap-press mt-4 min-h-11`}>
                  {pay.isPending ? "Opening payment…" : `Pay ${formatUGX(o.total)}`}
                </button>
              </div>
            )}

            {(track?.etaText || rider || track?.liveLocation) && (
              <section className={`${panel} grid gap-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold">Live delivery</h2>
                  {track?.etaText && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue/10 px-3 py-1 text-xs font-bold text-brand-blue">
                      <Clock className="h-3.5 w-3.5" />
                      ETA: {track.etaText}
                    </span>
                  )}
                </div>

                {rider && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-secondary/40 p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-red/10 text-brand-red">
                        <Bike className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold">{rider.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {[rider.methodType?.replace(/_/g, " "), rider.vehiclePlate].filter(Boolean).join(" · ") || "Assigned delivery rider"}
                        </p>
                      </div>
                    </div>
                    {rider.phone && (
                      <a
                        href={`tel:${rider.phone.replace(/\s+/g, "")}`}
                        className={`${btnPrimary} tap-press min-h-11`}
                      >
                        <Phone className="h-4 w-4" />
                        Call rider
                      </a>
                    )}
                  </div>
                )}

                <DeliveryTrackingMap
                  lat={track?.liveLocation?.lat}
                  lng={track?.liveLocation?.lng}
                  updatedAt={track?.liveLocation?.updatedAt}
                  areaLabel={`${o.area}, ${o.zone_name}`}
                />
              </section>
            )}

            <section className={panel}>
              <h2 className="mb-3 text-lg font-extrabold">Order details</h2>
              <ul className="divide-y">
                {o.order_items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 tabular-nums">{i.quantity} × {i.name}</span>
                    <b className="shrink-0 tabular-nums">{formatUGX(i.unit_price * i.quantity)}</b>
                  </li>
                ))}
              </ul>
              <div className="mt-3 grid gap-1.5 border-t pt-3 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatUGX(o.subtotal)}</span>
                </div>
                {o.discount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Discount {o.discount_code}</span>
                    <span>−{formatUGX(o.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery fee ({o.zone_name})</span>
                  <span>{o.delivery_fee ? formatUGX(o.delivery_fee) : "Free"}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-extrabold">
                  <span>Total</span>
                  <span className="text-brand-red">{formatUGX(o.total)}</span>
                </div>
              </div>
            </section>

            <section className={panel}>
              <h2 className="mb-3 text-lg font-extrabold">Updates</h2>
              {combinedUpdates.length === 0 ? (
                <p className="text-sm text-muted-foreground">No updates posted yet. Pull down or tap refresh for the latest status.</p>
              ) : (
                <ul className="grid gap-3 text-sm">
                  {combinedUpdates.map((e) => (
                    <li key={e.id} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                      <span className="w-36 shrink-0 text-xs tabular-nums text-muted-foreground">
                        {new Date(e.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                      <span>{e.note}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="grid h-fit gap-5">
            <section className={panel}>
              <h2 className="mb-4 text-lg font-extrabold">Delivery progress</h2>
              <OrderTimeline
                status={o.status}
                assignmentStatus={track?.assignmentStatus}
                hasRider={Boolean(rider?.name)}
              />
            </section>

            <section className={`${panel} text-sm`}>
              <h2 className="mb-3 text-lg font-extrabold">Delivery & payment</h2>
              <div className="grid gap-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
                  <div>
                    <p className="font-semibold">{o.recipient} · {o.phone}</p>
                    <p className="text-muted-foreground">{o.area}, {o.zone_name}</p>
                    {o.address_details && <p className="text-xs text-muted-foreground">{o.address_details}</p>}
                  </div>
                </div>
                {track?.trackingRef && (
                  <p className="text-xs text-muted-foreground">
                    Tracking ref: <span className="font-semibold text-foreground">{track.trackingRef}</span>
                  </p>
                )}
                <p className="border-t pt-2">
                  <b>Payment:</b> {PAYMENT_METHOD_LABEL[o.payment_method] ?? o.payment_method} · <span className="capitalize">{o.payment_status}</span>
                </p>
              </div>
            </section>
          </aside>
        </div>

        <MobileBottomSheet open={supportOpen} onClose={() => setSupportOpen(false)} title={`Support for ${o.order_number}`}>
          <div className="grid gap-3 text-sm">
            <p className="text-muted-foreground">
              Need help with order <b className="text-foreground">{o.order_number}</b>, delivery timing, or an item change?
            </p>
            <Link
              to="/contact"
              onClick={() => setSupportOpen(false)}
              className={`${btnPrimary} tap-press min-h-12 w-full`}
            >
              Message Glavebox support
            </Link>
            <Link
              to="/help"
              onClick={() => setSupportOpen(false)}
              className={`${btnGhost} tap-press min-h-11 w-full`}
            >
              View FAQs & delivery guide
            </Link>
            <Link
              to="/returns"
              onClick={() => setSupportOpen(false)}
              className={`${btnGhost} tap-press min-h-11 w-full`}
            >
              Returns & refund policy
            </Link>
          </div>
        </MobileBottomSheet>
      </div>
    </PullToRefresh>
  );
}
