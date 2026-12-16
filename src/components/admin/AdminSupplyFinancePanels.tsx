import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { zonesQuery } from "@/lib/catalog";
import { formatUGX, PAYMENT_METHOD_LABEL } from "@/lib/format";
import { btnGhost, btnPrimary, inputCls, panel } from "@/components/site/Empty";
import { recordAdminAudit, sendAdminEmailAction } from "@/lib/admin.functions";

const td = "px-3 py-2.5 align-top";
const Skel = () => <div className="h-48 animate-pulse rounded-2xl bg-muted" />;

export function SuppliersPanel() {
  const qc = useQueryClient();
  const auditFn = useServerFn(recordAdminAudit);
  const q = useQuery({
    queryKey: ["admin-suppliers"],
    queryFn: async () =>
      ((await supabase.from("suppliers" as never).select("*").order("created_at", { ascending: false })).data ?? []) as Array<{
        id: string;
        business_name: string;
        contact_name: string;
        email: string;
        phone: string;
        location: string;
        status: string;
        rating: number;
      }>,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-suppliers"] });
    qc.invalidateQueries({ queryKey: ["admin-suppliers-select"] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid h-fit gap-3">
        {q.isLoading ? (
          <Skel />
        ) : !q.data?.length ? (
          <p className={`${panel} text-sm text-muted-foreground`}>No suppliers registered yet.</p>
        ) : (
          q.data.map((s) => (
            <div key={s.id} className={panel}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <b>{s.business_name}</b>
                  <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{s.status}</span>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {s.contact_name} · {s.phone} · {s.email} · {s.location}
                  </div>
                </div>
                <select
                  aria-label={`Status for ${s.business_name}`}
                  value={s.status}
                  onChange={async (e) => {
                    const status = e.target.value;
                    await supabase.from("suppliers" as never).update({ status } as never).eq("id", s.id);
                    await auditFn({ data: { action: "supplier_status", entity: "suppliers", entityId: s.id, summary: `${s.business_name} -> ${status}` } }).catch(() => {});
                    toast.success("Supplier updated");
                    refresh();
                  }}
                  className={`${inputCls} w-36 py-1.5 text-xs`}
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
          ))
        )}
      </div>

      <form
        className={`${panel} grid h-fit gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const { error } = await supabase.from("suppliers" as never).insert({
            business_name: (f["business_name"] ?? "").trim(),
            contact_name: (f["contact_name"] ?? "").trim(),
            phone: (f["phone"] ?? "").trim(),
            email: (f["email"] ?? "").trim(),
            location: (f["location"] ?? "").trim(),
            status: "approved",
          } as never);
          if (error) return void toast.error(error.message);
          await auditFn({ data: { action: "create", entity: "suppliers", summary: `Registered supplier ${f["business_name"]}` } }).catch(() => {});
          toast.success("Supplier registered");
          e.currentTarget.reset();
          refresh();
        }}
      >
        <h2 className="font-extrabold">Register supplier</h2>
        <input name="business_name" required placeholder="Business name" className={inputCls} />
        <input name="contact_name" required placeholder="Contact person" className={inputCls} />
        <input name="phone" required placeholder="Phone number" className={inputCls} />
        <input name="email" type="email" placeholder="Supplier email" className={inputCls} />
        <input name="location" placeholder="Kampala location / market" className={inputCls} />
        <button className={btnPrimary}>Register supplier</button>
      </form>
    </div>
  );
}

export function SupplierApplicationsPanel() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const auditFn = useServerFn(recordAdminAudit);
  const emailFn = useServerFn(sendAdminEmailAction);
  const q = useQuery({
    queryKey: ["admin-sellers"],
    queryFn: async () => (await supabase.from("seller_applications").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const review = async (app: NonNullable<typeof q.data>[number], status: "approved" | "rejected") => {
    const note = status === "rejected" ? (prompt("Reason (shown to the applicant)") ?? "") : "";
    const { error } = await supabase.from("seller_applications").update({ status, review_note: note }).eq("id", app.id);
    if (error) return void toast.error(error.message);

    if (status === "approved") {
      await supabase.from("suppliers" as never).insert({
        user_id: app.user_id,
        business_name: app.business_name,
        contact_name: app.contact_name,
        phone: app.phone,
        email: app.email,
        location: app.location,
        status: "approved",
      } as never);
    }

    if (app.email) {
      emailFn({
        data: {
          templateKey: status === "approved" ? "supplier_approved" : "supplier_rejected",
          to: app.email,
          title: app.business_name,
          message: note,
        },
      }).catch(() => {});
    }

    await auditFn({ data: { action: "supplier_review", entity: "seller_applications", entityId: app.id, summary: `${app.business_name} ${status}` } }).catch(() => {});
    toast.success(status === "approved" ? "Seller approved" : "Application rejected");
    qc.invalidateQueries({ queryKey: ["admin-sellers"] });
    qc.invalidateQueries({ queryKey: ["admin-suppliers"] });
  };

  if (q.isLoading) return <Skel />;
  if (!q.data?.length) return <p className={`${panel} text-sm text-muted-foreground`}>No seller applications yet.</p>;
  return (
    <div className="grid gap-3">
      {q.data.map((a) => (
        <div key={a.id} className={panel}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <b>{a.business_name}</b> <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{a.status}</span>
              <p className="text-sm text-muted-foreground">
                {a.contact_name} · {a.phone} · {a.email} · {a.location}
              </p>
            </div>
            {isAdmin && a.status === "pending" && (
              <div className="flex gap-2">
                <button onClick={() => review(a, "approved")} className={`${btnPrimary} px-4 py-2 text-xs`}>
                  Approve
                </button>
                <button onClick={() => review(a, "rejected")} className={`${btnGhost} px-4 py-2 text-xs`}>
                  Reject
                </button>
              </div>
            )}
            {isAdmin && a.status === "approved" && (
              <button onClick={() => review(a, "rejected")} className="text-xs font-bold text-destructive">
                Revoke seller access
              </button>
            )}
          </div>
          <p className="mt-2 text-sm">
            <b>Sells:</b> {a.categories}
          </p>
          {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
        </div>
      ))}
    </div>
  );
}

export function PaymentsPanel() {
  const qc = useQueryClient();
  const auditFn = useServerFn(recordAdminAudit);
  const q = useQuery({
    queryKey: ["admin-payments-orders"],
    queryFn: async () => (await supabase.from("orders").select("id,order_number,recipient,total,payment_method,payment_status,status,created_at").order("created_at", { ascending: false }).limit(200)).data ?? [],
  });
  const refundsQ = useQuery({
    queryKey: ["admin-refunds"],
    queryFn: async () => ((await supabase.from("refunds" as never).select("*").order("created_at", { ascending: false })).data ?? []) as Array<{ id: string; order_id: string; amount: number; reason: string; status: string; created_at: string }>,
  });

  const reconcileCod = async (orderId: string, orderNumber: string) => {
    const { error } = await supabase.from("orders").update({ payment_status: "paid" }).eq("id", orderId);
    if (error) return void toast.error(error.message);
    await auditFn({ data: { action: "payment_reconcile", entity: "orders", entityId: orderId, summary: `Reconciled COD/Bank order ${orderNumber}` } }).catch(() => {});
    toast.success(`Marked ${orderNumber} paid`);
    qc.invalidateQueries({ queryKey: ["admin-payments-orders"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-full"] });
  };

  return (
    <div className="grid gap-5">
      <div className={panel}>
        <h2 className="mb-1 text-base font-extrabold">Payment Reconciliation</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Online Mobile Money & Card payments confirm automatically only after server-side Flutterwave verification. Cash-on-delivery orders can be reconciled here after rider settlement.
        </p>
        {q.isLoading ? (
          <Skel />
        ) : !q.data?.length ? (
          <p className="text-sm text-muted-foreground">No orders to reconcile yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="bg-secondary text-left text-xs text-muted-foreground">
                <tr>
                  <th className={td}>Order</th>
                  <th className={td}>Method</th>
                  <th className={td}>Amount</th>
                  <th className={td}>Payment Status</th>
                  <th className={td}>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {q.data.map((o) => (
                  <tr key={o.id}>
                    <td className={td}>
                      <b>{o.order_number}</b>
                      <div className="text-xs text-muted-foreground">{o.recipient}</div>
                    </td>
                    <td className={td}>{PAYMENT_METHOD_LABEL[o.payment_method] ?? o.payment_method}</td>
                    <td className={td}>{formatUGX(o.total)}</td>
                    <td className={td}>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{o.payment_status}</span>
                    </td>
                    <td className={td}>
                      {o.payment_method === "cash_on_delivery" && o.payment_status !== "paid" ? (
                        <button onClick={() => reconcileCod(o.id, o.order_number)} className="text-xs font-bold text-brand-blue">
                          Confirm COD received
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Provider verified</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={panel}>
        <h2 className="mb-3 text-base font-extrabold">Refund Requests</h2>
        {!refundsQ.data?.length ? (
          <p className="text-sm text-muted-foreground">No refund requests recorded.</p>
        ) : (
          <div className="divide-y">
            {refundsQ.data.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <b>{formatUGX(r.amount)}</b> · {r.reason}
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{r.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function TransactionsPanel() {
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["admin-transactions"],
    queryFn: async () =>
      ((await supabase.from("payment_transactions" as never).select("*").order("created_at", { ascending: false }).limit(300)).data ?? []) as Array<{
        id: string;
        tx_ref: string;
        provider: string;
        provider_reference: string;
        payment_channel: string;
        amount: number;
        currency: string;
        status: string;
        created_at: string;
      }>,
  });

  const rows = (q.data ?? []).filter((t) => !search.trim() || `${t.tx_ref} ${t.provider_reference} ${t.status}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tx_ref or provider reference…" className={`${inputCls} max-w-xs`} />
        <button
          onClick={() => {
            const csv = [
              ["Tx Ref", "Provider", "Reference", "Channel", "Amount", "Currency", "Status", "Created At"],
              ...rows.map((r) => [r.tx_ref, r.provider, r.provider_reference, r.payment_channel, r.amount, r.currency, r.status, r.created_at]),
            ]
              .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
              .join("\n");
            const blob = new Blob([csv], { type: "text/csv" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "glavebox-transactions.csv";
            a.click();
          }}
          className={`${btnGhost} px-4 py-2 text-xs`}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>
      <div className={`${panel} overflow-x-auto p-0 sm:p-0`}>
        {!rows.length ? (
          <p className="p-5 text-sm text-muted-foreground">No verified gateway transactions recorded yet.</p>
        ) : (
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-secondary text-left text-xs text-muted-foreground">
              <tr>
                <th className={td}>Tx Ref</th>
                <th className={td}>Provider</th>
                <th className={td}>Channel</th>
                <th className={td}>Amount</th>
                <th className={td}>Status</th>
                <th className={td}>Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((tx) => (
                <tr key={tx.id}>
                  <td className={`${td} font-mono text-xs`}>{tx.tx_ref}</td>
                  <td className={td}>{tx.provider}</td>
                  <td className={td}>{tx.payment_channel || "—"}</td>
                  <td className={td}>{formatUGX(tx.amount)}</td>
                  <td className={td}>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{tx.status}</span>
                  </td>
                  <td className={`${td} text-xs text-muted-foreground`}>{new Date(tx.created_at).toLocaleString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function ZonesAndDeliveriesPanel() {
  const qc = useQueryClient();
  const z = useQuery(zonesQuery());
  const assignmentsQ = useQuery({
    queryKey: ["admin-delivery-assignments"],
    queryFn: async () =>
      ((await supabase.from("delivery_assignments" as never).select("*, orders(order_number,recipient,zone_name), delivery_partners(name,phone,method_type)").order("assigned_at", { ascending: false })).data ?? []) as Array<{
        id: string;
        tracking_ref: string;
        status: string;
        method_type: string;
        orders?: { order_number: string; recipient: string; zone_name: string } | null;
        delivery_partners?: { name: string; phone: string } | null;
      }>,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["zones"] });

  return (
    <div className="grid gap-6">
      <div className={panel}>
        <h2 className="mb-3 text-base font-extrabold">Active Delivery Assignments & Tracking</h2>
        {!assignmentsQ.data?.length ? (
          <p className="text-sm text-muted-foreground">Assign a delivery partner from any order in Orders to track dispatches here.</p>
        ) : (
          <div className="divide-y text-sm">
            {assignmentsQ.data.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <b>{a.tracking_ref}</b> · Order {a.orders?.order_number ?? "—"} ({a.orders?.recipient})
                  <div className="text-xs text-muted-foreground">
                    Partner: {a.delivery_partners?.name ?? "Unassigned"} · {a.orders?.zone_name}
                  </div>
                </div>
                <select
                  aria-label={`Delivery status ${a.tracking_ref}`}
                  value={a.status}
                  onChange={async (e) => {
                    await supabase.from("delivery_assignments" as never).update({ status: e.target.value } as never).eq("id", a.id);
                    toast.success("Delivery status updated");
                    qc.invalidateQueries({ queryKey: ["admin-delivery-assignments"] });
                  }}
                  className={`${inputCls} w-36 py-1.5 text-xs`}
                >
                  <option value="assigned">Assigned</option>
                  <option value="picked_up">Picked up</option>
                  <option value="in_transit">In transit</option>
                  <option value="delivered">Delivered</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid h-fit gap-3">
          {!z.data?.length && <p className={`${panel} text-sm text-muted-foreground`}>No delivery areas yet. Customers can't check out until you add at least one.</p>}
          {z.data?.map((zone) => (
            <form
              key={zone.id}
              className={`${panel} grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:items-end`}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
                const { error } = await supabase
                  .from("delivery_zones")
                  .update({
                    name: f["name"] ?? zone.name,
                    fee: Number(f["fee"]) || 0,
                    free_over: f["free_over"] ? Number(f["free_over"]) : null,
                    eta_text: f["eta_text"] ?? "",
                    active: f["active"] === "on",
                  })
                  .eq("id", zone.id);
                if (error) return void toast.error(error.message);
                toast.success("Saved");
                refresh();
              }}
            >
              <label className="grid gap-1 text-xs font-semibold">
                Area
                <input name="name" defaultValue={zone.name} className={inputCls} />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Fee (UGX)
                <input name="fee" type="number" min={0} defaultValue={zone.fee} className={inputCls} />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Free over (optional)
                <input name="free_over" type="number" min={0} defaultValue={zone.free_over ?? ""} className={inputCls} />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Delivery time
                <input name="eta_text" defaultValue={zone.eta_text} className={inputCls} />
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1 text-xs font-semibold">
                  <input type="checkbox" name="active" defaultChecked={zone.active} />
                  Active
                </label>
                <button className={`${btnGhost} px-3 py-2 text-xs`}>Save</button>
                <button
                  type="button"
                  aria-label="Delete area"
                  onClick={async () => {
                    await supabase.from("delivery_zones").delete().eq("id", zone.id);
                    refresh();
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </form>
          ))}
        </div>

        <form
          className={`${panel} grid h-fit gap-3`}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const { error } = await supabase.from("delivery_zones").insert({
              name: f["name"] ?? "",
              region: f["region"] || "Greater Kampala",
              fee: Number(f["fee"]) || 0,
              eta_text: f["eta_text"] || "1–2 days",
            });
            if (error) return void toast.error(error.message);
            toast.success("Delivery area added");
            e.currentTarget.reset();
            refresh();
          }}
        >
          <h2 className="font-extrabold">Add delivery area</h2>
          <input name="name" required placeholder="e.g. Kampala Central" className={inputCls} />
          <input name="region" placeholder="Region (default Greater Kampala)" className={inputCls} />
          <input name="fee" type="number" min={0} required placeholder="Delivery fee (UGX)" className={inputCls} />
          <input name="eta_text" placeholder="Delivery time, e.g. Same day" className={inputCls} />
          <button className={btnPrimary}>Add area</button>
        </form>
      </div>
    </div>
  );
}

export function DeliveryPartnersPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-delivery-partners-all"],
    queryFn: async () =>
      ((await supabase.from("delivery_partners" as never).select("*").order("created_at", { ascending: false })).data ?? []) as Array<{
        id: string;
        name: string;
        phone: string;
        email: string;
        method_type: string;
        vehicle_plate: string;
        active: boolean;
      }>,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-delivery-partners-all"] });
    qc.invalidateQueries({ queryKey: ["admin-delivery-partners"] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {!q.data?.length ? (
          <p className="p-5 text-sm text-muted-foreground">No delivery partners added yet.</p>
        ) : (
          q.data.map((dp) => (
            <div key={dp.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <b>{dp.name}</b> <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{dp.method_type}</span>
                <div className="text-xs text-muted-foreground">
                  {dp.phone} {dp.vehicle_plate ? `· ${dp.vehicle_plate}` : ""}
                </div>
              </div>
              <button
                onClick={async () => {
                  await supabase.from("delivery_partners" as never).update({ active: !dp.active } as never).eq("id", dp.id);
                  refresh();
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold ${dp.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
              >
                {dp.active ? "Active" : "Inactive"}
              </button>
            </div>
          ))
        )}
      </div>

      <form
        className={`${panel} grid h-fit gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const { error } = await supabase.from("delivery_partners" as never).insert({
            name: (f["name"] ?? "").trim(),
            phone: (f["phone"] ?? "").trim(),
            email: (f["email"] ?? "").trim(),
            method_type: f["method_type"] || "boda_boda",
            vehicle_plate: (f["vehicle_plate"] ?? "").trim(),
            active: true,
          } as never);
          if (error) return void toast.error(error.message);
          toast.success("Delivery partner added");
          e.currentTarget.reset();
          refresh();
        }}
      >
        <h2 className="font-extrabold">Add delivery partner</h2>
        <input name="name" required placeholder="Rider or courier name" className={inputCls} />
        <input name="phone" required placeholder="Phone number" className={inputCls} />
        <input name="email" type="email" placeholder="Email (optional)" className={inputCls} />
        <select name="method_type" aria-label="Delivery method" className={inputCls}>
          <option value="boda_boda">Boda boda</option>
          <option value="direct">Direct van/courier</option>
          <option value="third_party">Third-party logistics</option>
        </select>
        <input name="vehicle_plate" placeholder="Number plate / reg (optional)" className={inputCls} />
        <button className={btnPrimary}>Add partner</button>
      </form>
    </div>
  );
}
