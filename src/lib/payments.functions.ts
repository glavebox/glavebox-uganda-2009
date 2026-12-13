import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applyVerifiedPayment, flwCreatePayment } from "./payments.server";

export const startOnlinePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderNumber: z.string().min(3).max(40), origin: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: order } = await context.supabase
      .from("orders").select("id,order_number,total,status,payment_status,payment_method,phone,recipient,user_id")
      .eq("order_number", data.orderNumber).maybeSingle();
    if (!order || order.user_id !== context.userId) return { error: "Order not found" };
    if (order.status !== "confirmed") return { error: "This order isn't ready for payment yet. We'll let you know once it's confirmed." };
    if (order.payment_status === "paid") return { error: "This order is already paid." };
    if (order.payment_method === "cash_on_delivery") return { error: "This order is set to pay on delivery." };
    if (!process.env["FLUTTERWAVE_SECRET_KEY"]) return { error: "Online payment isn't switched on yet. Our team will contact you with payment instructions." };

    const tx_ref = `${order.order_number}-${Date.now()}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: insErr } = await supabaseAdmin.from("payments").insert({
      order_id: order.id, tx_ref, amount: order.total, method: order.payment_method, status: "pending",
    });
    if (insErr) { console.error(insErr); return { error: "Couldn't start payment. Please try again." }; }
    const options = order.payment_method === "card" ? "card" : "mobilemoneyuganda";
    const res = await flwCreatePayment({
      tx_ref, amount: order.total, currency: "UGX", payment_options: options,
      redirect_url: `${new URL(data.origin).origin}/orders/${encodeURIComponent(order.order_number)}`,
      customer: { email: (context.claims as { email?: string }).email ?? "", phonenumber: order.phone, name: order.recipient },
      customizations: { title: "Glavebox", description: `Order ${order.order_number}` },
    });
    if (!res.ok) {
      await supabaseAdmin.from("payments").update({ status: "failed" }).eq("tx_ref", tx_ref);
      return { error: "The payment provider couldn't start this payment. Please try again shortly." };
    }
    await supabaseAdmin.from("orders").update({ payment_status: "pending" }).eq("id", order.id);
    return { link: res.link };
  });

/** Called when the customer returns from the payment page; always re-verifies with the provider. */
export const confirmReturnedPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ transactionId: z.string().regex(/^\d{1,20}$/) }).parse(d))
  .handler(async ({ data }) => {
    const r = await applyVerifiedPayment(data.transactionId);
    return { status: r.ok ? (r.status ?? "pending") : "pending" };
  });
