import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-shop";
import { zonesQuery } from "@/lib/catalog";
import { formatUGX, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { notifyOrderEvent } from "@/lib/admin.functions";
import { Empty, PageTitle, btnPrimary, btnGhost, inputCls, panel } from "@/components/site/Empty";
import { ShoppingCart } from "lucide-react";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — Glavebox" }, { name: "robots", content: "noindex" }] }),
  component: Checkout,
});

function Checkout() {
  const { user } = useAuth();
  const cart = useCart();
  const zones = useQuery(zonesQuery());
  const qc = useQueryClient();
  const navigate = useNavigate();
  const notifyOrder = useServerFn(notifyOrderEvent);
  const checkoutKeyRef = useRef<string>(typeof crypto !== "undefined" ? crypto.randomUUID() : `${Date.now()}`);

  const settings = useQuery({
    queryKey: ["storefront-settings-checkout"],
    queryFn: async () => (await supabase.from("storefront_settings").select("*").maybeSingle()).data as Record<string, unknown> | null,
  });

  const addresses = useQuery({
    queryKey: ["addresses", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("addresses").select("*").order("is_default", { ascending: false })).data ?? [],
  });
  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle()).data,
  });
  const [form, setForm] = useState({ recipient: "", phone: "", zone_id: "", area: "", details: "", notes: "", payment: "mobile_money" });
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const enabledPaymentMethods = useMemo(() => {
    const s = settings.data;
    return Object.entries(PAYMENT_METHOD_LABEL).filter(([k]) => {
      if (!s) return true;
      if (k === "mobile_money" && s["mobile_money_enabled"] === false) return false;
      if (k === "airtel_money" && s["airtel_money_enabled"] === false) return false;
      if (k === "card" && s["card_enabled"] === false) return false;
      if (k === "cash_on_delivery" && s["cash_on_delivery_enabled"] === false) return false;
      return true;
    });
  }, [settings.data]);

  useEffect(() => {
    const firstMethod = enabledPaymentMethods[0]?.[0];
    if (firstMethod && !enabledPaymentMethods.some(([k]) => k === form.payment)) {
      setForm((f) => ({ ...f, payment: firstMethod }));
    }
  }, [enabledPaymentMethods, form.payment]);

  useEffect(() => {
    const a = addresses.data?.[0];
    if (a) setForm((f) => ({ ...f, recipient: a.recipient, phone: a.phone, zone_id: a.zone_id ?? "", area: a.area, details: a.details }));
    else if (profile.data) setForm((f) => ({ ...f, recipient: f.recipient || profile.data!.full_name, phone: f.phone || profile.data!.phone }));
  }, [addresses.data, profile.data]);

  const items = cart.data ?? [];
  const subtotal = items.reduce((a, i) => a + (i.products?.price ?? 0) * i.quantity, 0);
  const activeZones = (zones.data ?? []).filter((z) => z.active);
  const zone = activeZones.find((z) => z.id === form.zone_id);
  const fee = useMemo(() => (zone ? (zone.free_over != null && subtotal >= zone.free_over ? 0 : zone.fee) : 0), [zone, subtotal]);
  const total = Math.max(0, subtotal - (discount?.amount ?? 0) + fee);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const applyCode = async () => {
    if (!code.trim()) return;
    const { data, error } = await supabase.rpc("discount_amount", { _code: code, _subtotal: subtotal });
    if (error || data == null) { setDiscount(null); return void toast.error("That code isn't valid for this order"); }
    setDiscount({ code: code.trim().toUpperCase(), amount: data });
    toast.success(`Discount applied: −${formatUGX(data)}`);
  };

  const place = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    let orderNumber: string | null = null;
    let errMsg: string | null = null;

    const baseArgs = {
      _zone_id: form.zone_id,
      _recipient: form.recipient,
      _phone: form.phone,
      _area: form.area,
      _details: form.details,
      _notes: form.notes,
      _code: discount?.code ?? "",
      _payment_method: form.payment,
    };

    const withKey = await supabase.rpc("place_order", { ...baseArgs, _checkout_key: checkoutKeyRef.current } as never);
    if (withKey.error && /_checkout_key|function .*place_order/i.test(withKey.error.message)) {
      const legacy = await supabase.rpc("place_order", baseArgs);
      orderNumber = legacy.data;
      errMsg = legacy.error?.message ?? null;
    } else {
      orderNumber = withKey.data;
      errMsg = withKey.error?.message ?? null;
    }

    setBusy(false);
    if (errMsg || !orderNumber) return void toast.error(errMsg ?? "Unable to place order");
    if (!addresses.data?.length && user) {
      await supabase.from("addresses").insert({ user_id: user.id, recipient: form.recipient, phone: form.phone, zone_id: form.zone_id, area: form.area, details: form.details, is_default: true });
    }
    checkoutKeyRef.current = typeof crypto !== "undefined" ? crypto.randomUUID() : `${Date.now()}`;
    void notifyOrder({ data: { orderNumber, event: "order_placed" } }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["cart"] });
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["addresses"] });
    toast.success("Order placed — we'll confirm it shortly");
    navigate({ to: "/orders/$number", params: { number: orderNumber } });
  };

  if (cart.isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;
  if (!items.length) return <Empty icon={<ShoppingCart className="h-7 w-7" />} title="Your cart is empty" action={<Link to="/shop" className={btnPrimary}>Start shopping</Link>} />;

  return (
    <div>
      <PageTitle title="Checkout" sub="No payment is taken now. We'll confirm availability and the final price, then ask you to pay." />
      <form onSubmit={place} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-5">
          <section className={panel}>
            <h2 className="mb-4 text-lg font-extrabold">Delivery details</h2>
            {!zones.isLoading && activeZones.length === 0 && (
              <p className="mb-4 rounded-xl bg-warning/15 p-3 text-sm">Delivery areas haven't been set up yet, so orders can't be placed right now. Please <Link to="/contact" className="font-semibold underline">contact us</Link>.</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">Recipient name<input required maxLength={120} value={form.recipient} onChange={set("recipient")} className={inputCls} /></label>
              <label className="grid gap-1 text-sm font-semibold">Phone number<input required pattern="\+?[0-9 ]{9,16}" placeholder="07XX XXX XXX" value={form.phone} onChange={set("phone")} className={inputCls} /></label>
              <label className="grid gap-1 text-sm font-semibold">Delivery area
                <select required value={form.zone_id} onChange={set("zone_id")} className={inputCls}>
                  <option value="">Choose your area</option>
                  {activeZones.map((z) => <option key={z.id} value={z.id}>{z.name} — {z.fee ? formatUGX(z.fee) : "Free"} · {z.eta_text}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">Neighbourhood / street<input required maxLength={200} value={form.area} onChange={set("area")} placeholder="e.g. Ntinda, Kiwatule Rd" className={inputCls} /></label>
              <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Directions & landmarks<textarea maxLength={500} rows={2} value={form.details} onChange={set("details")} className={inputCls} /></label>
              <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Order notes (optional)<textarea maxLength={500} rows={2} value={form.notes} onChange={set("notes")} placeholder="Size, colour or anything we should know" className={inputCls} /></label>
            </div>
          </section>
          <section className={panel}>
            <h2 className="mb-1 text-lg font-extrabold">How would you like to pay?</h2>
            <p className="mb-4 text-xs text-muted-foreground">You'll pay after we confirm your order. Nothing is charged now.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {enabledPaymentMethods.map(([k, v]) => (
                <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm font-semibold transition ${form.payment === k ? "border-brand-blue bg-brand-blue/5" : "hover:bg-secondary"}`}>
                  <input type="radio" name="payment" value={k} checked={form.payment === k} onChange={set("payment")} className="accent-[var(--brand-blue)]" />{v}
                </label>
              ))}
            </div>
          </section>
        </div>
        <aside className={`${panel} h-fit lg:sticky lg:top-36`}>
          <h2 className="text-lg font-extrabold">Your order</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {items.map((i) => i.products && <li key={i.product_id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i.quantity} × {i.products.name}</span><b className="shrink-0">{formatUGX(i.products.price * i.quantity)}</b></li>)}
          </ul>
          <div className="mt-4 flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Discount code" aria-label="Discount code" className={inputCls} />
            <button type="button" onClick={applyCode} className={btnGhost}>Apply</button>
          </div>
          <div className="mt-4 grid gap-1.5 border-t pt-4 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatUGX(subtotal)}</span></div>
            {discount && <div className="flex justify-between text-success"><span>Discount ({discount.code})</span><span>−{formatUGX(discount.amount)}</span></div>}
            <div className="flex justify-between"><span>Delivery</span><span>{zone ? (fee ? formatUGX(fee) : "Free") : "Choose area"}</span></div>
            <div className="mt-2 flex justify-between text-base font-extrabold"><span>Estimated total</span><span className="text-brand-red">{formatUGX(total)}</span></div>
          </div>
          <button disabled={busy || activeZones.length === 0} className={`${btnPrimary} mt-5 w-full`}>{busy ? "Placing order…" : "Place order"}</button>
          <p className="mt-3 text-xs text-muted-foreground">We'll contact you to confirm the final price before any payment.</p>
        </aside>
      </form>
    </div>
  );
}
