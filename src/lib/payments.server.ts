import { sendGlaveboxEmail } from "./email.server";
import { formatUGX } from "./format";

const FLW_API = "https://api.flutterwave.com/v3";

export function flutterwaveKey() {
  return process.env["FLUTTERWAVE_SECRET_KEY"];
}

export async function flwCreatePayment(body: Record<string, unknown>) {
  const key = flutterwaveKey();
  if (!key) return { ok: false as const, error: "not_configured" };
  const res = await fetch(`${FLW_API}/payments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { status?: string; data?: { link?: string }; message?: string } | null;
  if (!res.ok || json?.status !== "success" || !json.data?.link) {
    console.error("Flutterwave create payment failed", res.status, json?.message);
    return { ok: false as const, error: "provider_error" };
  }
  return { ok: true as const, link: json.data.link };
}

export async function flwVerifyTransaction(id: string | number) {
  const key = flutterwaveKey();
  if (!key) return null;
  const res = await fetch(`${FLW_API}/transactions/${encodeURIComponent(String(id))}/verify`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) return null;
  const json = (await res.json().catch(() => null)) as {
    status?: string;
    data?: { id: number; tx_ref: string; status: string; amount: number; currency: string; payment_type?: string };
  } | null;
  return json?.status === "success" ? (json.data ?? null) : null;
}

/** Marks a payment and its order after the provider confirms the transaction. */
export async function applyVerifiedPayment(txId: string | number) {
  const tx = await flwVerifyTransaction(txId);
  if (!tx) return { ok: false, reason: "unverified" };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: pay } = await supabaseAdmin.from("payments").select("*").eq("tx_ref", tx.tx_ref).maybeSingle();
  if (!pay) return { ok: false, reason: "unknown_ref" };
  const success = tx.status === "successful" && tx.currency === "UGX" && Number(tx.amount) >= pay.amount;
  const status = success ? "paid" : tx.status === "failed" ? "failed" : "pending";
  await supabaseAdmin
    .from("payments")
    .update({ status, provider_tx_id: String(tx.id), method: tx.payment_type ?? "", updated_at: new Date().toISOString() })
    .eq("id", pay.id);

  await supabaseAdmin.from("payment_transactions" as never).insert({
    payment_id: pay.id,
    order_id: pay.order_id,
    provider: "flutterwave",
    provider_reference: String(tx.id),
    tx_ref: tx.tx_ref,
    amount: Number(tx.amount),
    currency: tx.currency,
    payment_channel: tx.payment_type ?? "",
    status,
    raw_payload: tx,
    verified_at: success ? new Date().toISOString() : null,
  } as never);

  const orderUpdate: { payment_status: typeof status; status?: "paid"; customer_message?: string } = { payment_status: status };
  if (success) {
    orderUpdate.status = "paid";
    orderUpdate.customer_message = "Payment received. We're now sourcing your items.";
  }
  await supabaseAdmin.from("orders").update(orderUpdate).eq("id", pay.order_id).in("status", ["confirmed", "paid"]);

  const { data: ord } = await supabaseAdmin
    .from("orders")
    .select("order_number,recipient,total,user_id")
    .eq("id", pay.order_id)
    .maybeSingle();
  if (ord) {
    const { data: prof } = await supabaseAdmin.from("profiles").select("email").eq("id", ord.user_id).maybeSingle();
    if (prof?.email && (status === "paid" || status === "failed")) {
      await sendGlaveboxEmail({
        templateKey: status === "paid" ? "payment_verified" : "payment_failed",
        to: prof.email,
        dedupKey: `pay-${pay.tx_ref}-${status}`,
        data: {
          orderNumber: ord.order_number,
          customerName: ord.recipient,
          total: formatUGX(ord.total),
        },
      });
    }
  }
  return { ok: true, status };
}
