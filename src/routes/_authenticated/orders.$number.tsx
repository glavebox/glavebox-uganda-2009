import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatUGX, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { OrderTimeline, StatusBadge } from "@/components/site/OrderTimeline";
import { Empty, btnPrimary, panel } from "@/components/site/Empty";
import { confirmReturnedPayment, startOnlinePayment } from "@/lib/payments.functions";
import { PackageSearch } from "lucide-react";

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
  const order = useQuery({
    queryKey: ["orders", "detail", number],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders")
        .select("*, order_items(*), order_events(*)").eq("order_number", number).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const start = useServerFn(startOnlinePayment);
  const confirm = useServerFn(confirmReturnedPayment);
  const pay = useMutation({
    mutationFn: () => start({ data: { orderNumber: number, origin: window.location.origin } }),
    onSuccess: (r) => { if ("link" in r && r.link) window.location.href = r.link; else toast(r.error ?? "Couldn't start payment"); },
  });
  useEffect(() => {
    if (!search.transaction_id) return;
    confirm({ data: { transactionId: search.transaction_id } }).then((r) => {
      if (r.status === "paid") toast.success("Payment received — thank you!");
      else if (r.status === "failed") toast.error("The payment didn't go through. You can try again.");
      qc.invalidateQueries({ queryKey: ["orders"] });
    });
  }, [search.transaction_id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (order.isLoading) return <div className="h-96 animate-pulse rounded-2xl bg-muted" />;
  const o = order.data;
  if (!o) return <Empty icon={<PackageSearch className="h-7 w-7" />} title="Order not found" action={<Link to="/account" className={btnPrimary}>My orders</Link>}>We couldn't find that order on your account.</Empty>;
  const events = [...o.order_events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const canPay = o.status === "confirmed" && o.payment_status !== "paid" && o.payment_method !== "cash_on_delivery";

  return (
    <div className="animate-rise">
      <Link to="/account" className="text-xs font-bold text-muted-foreground hover:text-foreground">← My orders</Link>
      <div className="mt-2 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Order {o.order_number}</h1>
        <StatusBadge status={o.status} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-5">
          {o.customer_message && <div className="rounded-2xl border border-brand-blue/30 bg-brand-blue/5 p-4 text-sm"><b>Message from Glavebox:</b> {o.customer_message}</div>}
          {canPay && (
            <div className={`${panel} border-brand-red/30`}>
              <h2 className="text-lg font-extrabold">Your order is confirmed</h2>
              <p className="mt-1 text-sm text-muted-foreground">Final total {formatUGX(o.total)}. Pay with {PAYMENT_METHOD_LABEL[o.payment_method]} to continue.</p>
              <button disabled={pay.isPending} onClick={() => pay.mutate()} className={`${btnPrimary} mt-4`}>{pay.isPending ? "Opening payment…" : `Pay ${formatUGX(o.total)}`}</button>
            </div>
          )}
          <section className={panel}>
            <h2 className="mb-3 text-lg font-extrabold">Items</h2>
            <ul className="divide-y">
              {o.order_items.map((i) => <li key={i.id} className="flex justify-between gap-3 py-2.5 text-sm"><span className="min-w-0">{i.quantity} × {i.name}</span><b className="shrink-0">{formatUGX(i.unit_price * i.quantity)}</b></li>)}
            </ul>
            <div className="mt-3 grid gap-1 border-t pt-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatUGX(o.subtotal)}</span></div>
              {o.discount > 0 && <div className="flex justify-between text-success"><span>Discount {o.discount_code}</span><span>−{formatUGX(o.discount)}</span></div>}
              <div className="flex justify-between"><span>Delivery ({o.zone_name})</span><span>{o.delivery_fee ? formatUGX(o.delivery_fee) : "Free"}</span></div>
              <div className="flex justify-between text-base font-extrabold"><span>Total</span><span className="text-brand-red">{formatUGX(o.total)}</span></div>
            </div>
          </section>
          <section className={panel}>
            <h2 className="mb-3 text-lg font-extrabold">Updates</h2>
            <ul className="grid gap-3 text-sm">
              {events.map((e) => <li key={e.id} className="flex gap-3"><span className="w-32 shrink-0 text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span><span>{e.note || "Status updated"}</span></li>)}
            </ul>
          </section>
        </div>
        <aside className="grid h-fit gap-5">
          <section className={panel}><h2 className="mb-4 text-lg font-extrabold">Progress</h2><OrderTimeline status={o.status} /></section>
          <section className={`${panel} text-sm`}>
            <h2 className="mb-2 text-lg font-extrabold">Delivery</h2>
            <p>{o.recipient} · {o.phone}</p>
            <p className="text-muted-foreground">{o.area}, {o.zone_name}</p>
            {o.address_details && <p className="text-muted-foreground">{o.address_details}</p>}
            {o.delivery_person && <p className="mt-2"><b>Rider:</b> {o.delivery_person}</p>}
            <p className="mt-2"><b>Payment:</b> {PAYMENT_METHOD_LABEL[o.payment_method]} · {o.payment_status}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
