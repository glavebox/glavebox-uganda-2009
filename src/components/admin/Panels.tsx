import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { categoriesQuery, zonesQuery } from "@/lib/catalog";
import { formatUGX, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, slugify, AVAILABILITY_LABEL } from "@/lib/format";
import { StatusBadge } from "@/components/site/OrderTimeline";
import { ProductImage } from "@/components/site/ProductImage";
import { ProductEditor } from "./ProductEditor";
import { btnPrimary, btnGhost, inputCls, panel } from "@/components/site/Empty";
import type { Database } from "@/integrations/supabase/types";

type OrderStatus = Database["public"]["Enums"]["order_status"];
type PayStatus = Database["public"]["Enums"]["payment_status"];
const td = "px-3 py-2.5 align-top";
const Skel = () => <div className="h-48 animate-pulse rounded-2xl bg-muted" />;

export function Overview() {
  const { isManager } = useAuth();
  const q = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const [orders, pending, apps, msgs] = await Promise.all([
        supabase.from("orders").select("id,total,status,payment_status,delivery_fee,discount,order_items(product_id,quantity)").neq("status", "cancelled"),
        supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("seller_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("handled", false),
      ]);
      let costs: Record<string, number> = {};
      if (isManager) {
        const { data } = await supabase.from("product_sourcing").select("product_id,supplier_cost");
        costs = Object.fromEntries((data ?? []).map((r) => [r.product_id, r.supplier_cost ?? 0]));
      }
      const all = orders.data ?? [];
      const paid = all.filter((o) => o.payment_status === "paid");
      const revenue = paid.reduce((a, o) => a + o.total, 0);
      const cost = paid.reduce((a, o) => a + o.order_items.reduce((b, i) => b + (costs[i.product_id ?? ""] ?? 0) * i.quantity, 0), 0);
      return {
        revenue, cost, delivery: paid.reduce((a, o) => a + o.delivery_fee, 0),
        toReview: all.filter((o) => o.status === "pending_review").length,
        active: all.filter((o) => !["completed", "delivered"].includes(o.status)).length,
        pendingProducts: pending.count ?? 0, pendingApps: apps.count ?? 0, openMsgs: msgs.count ?? 0,
      };
    },
  });
  if (q.isLoading || !q.data) return <Skel />;
  const d = q.data;
  const cards = [
    { l: "Orders to review", v: d.toReview, tone: "text-brand-red" },
    { l: "Active orders", v: d.active },
    { l: "Listings awaiting approval", v: d.pendingProducts },
    { l: "Seller applications", v: d.pendingApps },
    { l: "Unread messages", v: d.openMsgs },
  ];
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{cards.map((c) => <div key={c.l} className={panel}><div className="text-xs text-muted-foreground">{c.l}</div><div className={`mt-1 text-3xl font-extrabold ${c.tone ?? ""}`}>{c.v}</div></div>)}</div>
      {isManager && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={panel}><div className="text-xs text-muted-foreground">Revenue (paid orders)</div><div className="mt-1 text-2xl font-extrabold">{formatUGX(d.revenue)}</div></div>
          <div className={panel}><div className="text-xs text-muted-foreground">Supplier costs (recorded)</div><div className="mt-1 text-2xl font-extrabold">{formatUGX(d.cost)}</div></div>
          <div className={panel}><div className="text-xs text-muted-foreground">Gross margin (excl. delivery)</div><div className="mt-1 text-2xl font-extrabold text-success">{formatUGX(d.revenue - d.delivery - d.cost)}</div></div>
        </div>
      )}
    </div>
  );
}

export function OrdersPanel() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("");
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["admin-orders", filter],
    queryFn: async () => {
      let r = supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(200);
      if (filter) r = r.eq("status", filter as OrderStatus);
      return (await r).data ?? [];
    },
  });
  const update = async (id: string, patch: Database["public"]["Tables"]["orders"]["Update"]) => {
    const { error } = await supabase.from("orders").update(patch).eq("id", id);
    if (error) return void toast.error(error.message);
    toast.success("Order updated");
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
    qc.invalidateQueries({ queryKey: ["admin-overview"] });
  };
  return (
    <div className="grid gap-3">
      <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className={`${inputCls} max-w-xs`}>
        <option value="">All statuses</option>
        {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {q.isLoading ? <Skel /> : !q.data?.length ? <p className={`${panel} text-sm text-muted-foreground`}>No orders yet.</p> : q.data.map((o) => (
        <div key={o.id} className={`${panel} p-0 sm:p-0`}>
          <button onClick={() => setOpenId(openId === o.id ? null : o.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left">
            <div className="min-w-0"><b>{o.order_number}</b> <span className="text-xs text-muted-foreground">· {o.recipient} · {o.phone} · {o.zone_name}</span>
              <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("en-GB")} · {formatUGX(o.total)} · {PAYMENT_METHOD_LABEL[o.payment_method]} ({o.payment_status})</div></div>
            <StatusBadge status={o.status} />
          </button>
          {openId === o.id && <OrderEditor o={o} onSave={(p) => update(o.id, p)} />}
        </div>
      ))}
    </div>
  );
}

type OrderRow = Database["public"]["Tables"]["orders"]["Row"] & { order_items: Database["public"]["Tables"]["order_items"]["Row"][] };
function OrderEditor({ o, onSave }: { o: OrderRow; onSave: (p: Database["public"]["Tables"]["orders"]["Update"]) => void }) {
  return (
    <form className="grid gap-3 border-t p-4 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      onSave({
        status: f["status"] as OrderStatus, payment_status: f["payment_status"] as PayStatus,
        delivery_fee: Math.max(0, Number(f["delivery_fee"]) || 0), discount: Math.max(0, Number(f["discount"]) || 0),
        customer_message: (f["customer_message"] ?? "").slice(0, 1000), internal_notes: (f["internal_notes"] ?? "").slice(0, 2000),
        delivery_person: (f["delivery_person"] ?? "").slice(0, 120), delivery_notes: (f["delivery_notes"] ?? "").slice(0, 1000),
      });
    }}>
      <div className="sm:col-span-2">
        <ul className="grid gap-1 text-sm">{o.order_items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantity} × {i.name}</span><span>{formatUGX(i.unit_price * i.quantity)}</span></li>)}</ul>
        <p className="mt-2 text-xs text-muted-foreground">Address: {o.area} — {o.address_details || "no directions"}{o.customer_notes ? ` · Customer notes: ${o.customer_notes}` : ""}</p>
      </div>
      <label className="grid gap-1 text-xs font-semibold">Order status<select name="status" defaultValue={o.status} className={inputCls}>{Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="grid gap-1 text-xs font-semibold">Payment status<select name="payment_status" defaultValue={o.payment_status} className={inputCls}>{["unpaid", "pending", "paid", "failed", "refunded"].map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="grid gap-1 text-xs font-semibold">Delivery fee (UGX)<input name="delivery_fee" type="number" min={0} defaultValue={o.delivery_fee} className={inputCls} /></label>
      <label className="grid gap-1 text-xs font-semibold">Discount (UGX)<input name="discount" type="number" min={0} defaultValue={o.discount} className={inputCls} /></label>
      <label className="grid gap-1 text-xs font-semibold">Delivery person<input name="delivery_person" defaultValue={o.delivery_person} className={inputCls} /></label>
      <label className="grid gap-1 text-xs font-semibold">Delivery notes<input name="delivery_notes" defaultValue={o.delivery_notes} className={inputCls} /></label>
      <label className="grid gap-1 text-xs font-semibold sm:col-span-2">Message to customer (shown on their order, logged with status changes)<textarea name="customer_message" rows={2} defaultValue={o.customer_message} placeholder="e.g. Confirmed! Final price includes size 42. Please pay to continue." className={inputCls} /></label>
      <label className="grid gap-1 text-xs font-semibold sm:col-span-2">Internal notes (staff only)<textarea name="internal_notes" rows={2} defaultValue={o.internal_notes} className={inputCls} /></label>
      <button className={`${btnPrimary} justify-self-start`}>Save order</button>
    </form>
  );
}

export function ProductsPanel() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [statusF, setStatusF] = useState("");
  const q = useQuery({
    queryKey: ["admin-products", statusF],
    queryFn: async () => {
      let r = supabase.from("products").select("*, categories(name)").order("created_at", { ascending: false }).limit(300);
      if (statusF) r = r.eq("status", statusF as Database["public"]["Enums"]["listing_status"]);
      return (await r).data ?? [];
    },
  });
  const del = async (id: string) => {
    if (!confirm("Delete this product? Past orders keep their details.")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    toast("Product deleted"); qc.invalidateQueries({ queryKey: ["admin-products"] });
  };
  const setStatus = async (id: string, status: "published" | "rejected") => {
    await supabase.from("products").update({ status }).eq("id", id);
    toast.success(status === "published" ? "Listing approved" : "Listing rejected");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };
  if (editing) {
    const p = editing === "new" ? null : q.data?.find((x) => x.id === editing) ?? null;
    return <div className={panel}><h2 className="mb-4 text-lg font-extrabold">{p ? "Edit product" : "New product"}</h2><ProductEditor product={p} mode="admin" onDone={() => setEditing(null)} /></div>;
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setEditing("new")} className={btnPrimary}><Plus className="h-4 w-4" />Add product</button>
        <select aria-label="Filter listings" value={statusF} onChange={(e) => setStatusF(e.target.value)} className={`${inputCls} max-w-[200px]`}>
          <option value="">All listings</option><option value="published">Published</option><option value="pending">Pending review</option><option value="draft">Drafts</option><option value="rejected">Rejected</option>
        </select>
      </div>
      {q.isLoading ? <Skel /> : !q.data?.length ? <p className={`${panel} text-sm text-muted-foreground`}>No products yet. Add your first one.</p> : (
        <div className={`${panel} overflow-x-auto p-0 sm:p-0`}>
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary text-left text-xs text-muted-foreground"><tr><th className={td}>Product</th><th className={td}>Price</th><th className={td}>Availability</th><th className={td}>Status</th><th className={td}></th></tr></thead>
            <tbody className="divide-y">
              {q.data.map((p) => (
                <tr key={p.id}>
                  <td className={td}><div className="flex items-center gap-3"><ProductImage path={p.image_url} alt="" className="h-11 w-11 shrink-0 rounded-lg" /><div className="min-w-0"><b className="line-clamp-1">{p.name}</b><span className="text-xs text-muted-foreground">{p.categories?.name ?? "—"}{p.seller_id ? " · seller listing" : ""}</span></div></div></td>
                  <td className={td}>{formatUGX(p.price)}</td>
                  <td className={td}>{AVAILABILITY_LABEL[p.availability]}</td>
                  <td className={td}><span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{p.status}</span></td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    {p.status === "pending" && <><button onClick={() => setStatus(p.id, "published")} className="mr-2 text-xs font-bold text-success">Approve</button><button onClick={() => setStatus(p.id, "rejected")} className="mr-2 text-xs font-bold text-destructive">Reject</button></>}
                    <button aria-label={`Edit ${p.name}`} onClick={() => setEditing(p.id)} className="rounded-full p-2 hover:bg-secondary"><Pencil className="h-4 w-4" /></button>
                    <button aria-label={`Delete ${p.name}`} onClick={() => del(p.id)} className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CategoriesPanel() {
  const qc = useQueryClient();
  const cats = useQuery(categoriesQuery());
  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {cats.data?.filter((c) => !c.parent_id).map((c) => (
          <div key={c.id} className="p-4">
            <CatRow c={c} onChange={refresh} />
            {cats.data.filter((s) => s.parent_id === c.id).map((s) => <div key={s.id} className="ml-8 mt-2"><CatRow c={s} onChange={refresh} /></div>)}
          </div>
        ))}
      </div>
      <form className={`${panel} grid h-fit gap-3`} onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        const name = (f["name"] ?? "").trim();
        const { error } = await supabase.from("categories").insert({ name, slug: slugify(name), icon: f["icon"] || "▦", parent_id: f["parent_id"] || null, sort_order: 100 });
        if (error) return void toast.error(error.message);
        toast.success("Category added"); e.currentTarget.reset(); refresh();
      }}>
        <h2 className="font-extrabold">Add category</h2>
        <input name="name" required placeholder="Name" className={inputCls} />
        <input name="icon" placeholder="Icon (emoji)" maxLength={4} className={inputCls} />
        <select name="parent_id" aria-label="Parent category" className={inputCls}><option value="">Top-level category</option>{cats.data?.filter((c) => !c.parent_id).map((c) => <option key={c.id} value={c.id}>Subcategory of {c.name}</option>)}</select>
        <button className={btnPrimary}>Add</button>
      </form>
    </div>
  );
}
function CatRow({ c, onChange }: { c: { id: string; name: string; icon: string }; onChange: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xl">{c.icon}</span><b className="flex-1 text-sm">{c.name}</b>
      <button className="text-xs font-bold text-brand-blue" onClick={async () => {
        const name = prompt("Rename category", c.name)?.trim();
        if (!name) return;
        await supabase.from("categories").update({ name }).eq("id", c.id); onChange();
      }}>Rename</button>
      <button aria-label={`Delete ${c.name}`} className="text-muted-foreground hover:text-destructive" onClick={async () => {
        if (!confirm(`Delete ${c.name}? Products in it become uncategorised.`)) return;
        await supabase.from("categories").delete().eq("id", c.id); onChange();
      }}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

export function ZonesPanel() {
  const qc = useQueryClient();
  const z = useQuery(zonesQuery());
  const refresh = () => qc.invalidateQueries({ queryKey: ["zones"] });
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid h-fit gap-3">
        {!z.data?.length && <p className={`${panel} text-sm text-muted-foreground`}>No delivery areas yet. Customers can't check out until you add at least one.</p>}
        {z.data?.map((zone) => (
          <form key={zone.id} className={`${panel} grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:items-end`} onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const { error } = await supabase.from("delivery_zones").update({ name: f["name"] ?? zone.name, fee: Number(f["fee"]) || 0, free_over: f["free_over"] ? Number(f["free_over"]) : null, eta_text: f["eta_text"] ?? "", active: f["active"] === "on" }).eq("id", zone.id);
            if (error) return void toast.error(error.message);
            toast.success("Saved"); refresh();
          }}>
            <label className="grid gap-1 text-xs font-semibold">Area<input name="name" defaultValue={zone.name} className={inputCls} /></label>
            <label className="grid gap-1 text-xs font-semibold">Fee (UGX)<input name="fee" type="number" min={0} defaultValue={zone.fee} className={inputCls} /></label>
            <label className="grid gap-1 text-xs font-semibold">Free over (optional)<input name="free_over" type="number" min={0} defaultValue={zone.free_over ?? ""} className={inputCls} /></label>
            <label className="grid gap-1 text-xs font-semibold">Delivery time<input name="eta_text" defaultValue={zone.eta_text} className={inputCls} /></label>
            <div className="flex items-center gap-3"><label className="flex items-center gap-1 text-xs font-semibold"><input type="checkbox" name="active" defaultChecked={zone.active} />Active</label><button className={`${btnGhost} px-3 py-2 text-xs`}>Save</button>
              <button type="button" aria-label="Delete area" onClick={async () => { await supabase.from("delivery_zones").delete().eq("id", zone.id); refresh(); }} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div>
          </form>
        ))}
      </div>
      <form className={`${panel} grid h-fit gap-3`} onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        const { error } = await supabase.from("delivery_zones").insert({ name: f["name"] ?? "", region: f["region"] || "Greater Kampala", fee: Number(f["fee"]) || 0, eta_text: f["eta_text"] || "1–2 days" });
        if (error) return void toast.error(error.message);
        toast.success("Delivery area added"); e.currentTarget.reset(); refresh();
      }}>
        <h2 className="font-extrabold">Add delivery area</h2>
        <input name="name" required placeholder="e.g. Kampala Central" className={inputCls} />
        <input name="region" placeholder="Region (default Greater Kampala)" className={inputCls} />
        <input name="fee" type="number" min={0} required placeholder="Delivery fee (UGX)" className={inputCls} />
        <input name="eta_text" placeholder="Delivery time, e.g. Same day" className={inputCls} />
        <button className={btnPrimary}>Add area</button>
      </form>
    </div>
  );
}

export function DiscountsPanel() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-discounts"], queryFn: async () => (await supabase.from("discount_codes").select("*").order("created_at", { ascending: false })).data ?? [] });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-discounts"] });
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {!q.data?.length && <p className="p-5 text-sm text-muted-foreground">No discount codes yet.</p>}
        {q.data?.map((d) => (
          <div key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
            <div className="min-w-0"><b className="font-mono">{d.code}</b> <span className="text-sm">{d.kind === "percent" ? `${d.value}% off` : `${formatUGX(d.value)} off`}</span>
              <div className="text-xs text-muted-foreground">Min order {formatUGX(d.min_order)} · used {d.uses}{d.max_uses ? `/${d.max_uses}` : ""}{d.expires_at ? ` · expires ${new Date(d.expires_at).toLocaleDateString("en-GB")}` : ""}</div></div>
            <div className="flex items-center gap-3">
              <button onClick={async () => { await supabase.from("discount_codes").update({ active: !d.active }).eq("id", d.id); refresh(); }} className={`rounded-full px-3 py-1 text-xs font-bold ${d.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{d.active ? "Active" : "Paused"}</button>
              <button aria-label={`Delete ${d.code}`} onClick={async () => { await supabase.from("discount_codes").delete().eq("id", d.id); refresh(); }} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <form className={`${panel} grid h-fit gap-3`} onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        const { error } = await supabase.from("discount_codes").insert({
          code: (f["code"] ?? "").trim().toUpperCase(), kind: f["kind"] === "fixed" ? "fixed" : "percent", value: Number(f["value"]) || 0,
          min_order: Number(f["min_order"]) || 0, max_uses: f["max_uses"] ? Number(f["max_uses"]) : null,
          expires_at: f["expires_at"] ? new Date(f["expires_at"]).toISOString() : null,
        });
        if (error) return void toast.error(error.message);
        toast.success("Code created"); e.currentTarget.reset(); refresh();
      }}>
        <h2 className="font-extrabold">New discount code</h2>
        <input name="code" required pattern="[A-Za-z0-9_-]{3,30}" placeholder="CODE" className={`${inputCls} uppercase`} />
        <div className="grid grid-cols-2 gap-2">
          <select name="kind" aria-label="Discount type" className={inputCls}><option value="percent">% off</option><option value="fixed">UGX off</option></select>
          <input name="value" type="number" min={1} required placeholder="Amount" className={inputCls} />
        </div>
        <input name="min_order" type="number" min={0} placeholder="Minimum order (UGX)" className={inputCls} />
        <input name="max_uses" type="number" min={1} placeholder="Max uses (optional)" className={inputCls} />
        <label className="grid gap-1 text-xs font-semibold">Expires (optional)<input name="expires_at" type="date" className={inputCls} /></label>
        <button className={btnPrimary}>Create code</button>
      </form>
    </div>
  );
}

export function SellersPanel() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const q = useQuery({ queryKey: ["admin-sellers"], queryFn: async () => (await supabase.from("seller_applications").select("*").order("created_at", { ascending: false })).data ?? [] });
  const review = async (id: string, status: "approved" | "rejected") => {
    const note = status === "rejected" ? prompt("Reason (shown to the applicant)") ?? "" : "";
    const { error } = await supabase.from("seller_applications").update({ status, review_note: note }).eq("id", id);
    if (error) return void toast.error(error.message);
    toast.success(status === "approved" ? "Seller approved" : "Application rejected");
    qc.invalidateQueries({ queryKey: ["admin-sellers"] });
  };
  if (q.isLoading) return <Skel />;
  if (!q.data?.length) return <p className={`${panel} text-sm text-muted-foreground`}>No seller applications yet.</p>;
  return (
    <div className="grid gap-3">
      {q.data.map((a) => (
        <div key={a.id} className={panel}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><b>{a.business_name}</b> <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{a.status}</span>
              <p className="text-sm text-muted-foreground">{a.contact_name} · {a.phone} · {a.email} · {a.location}</p></div>
            {isAdmin && a.status === "pending" && <div className="flex gap-2"><button onClick={() => review(a.id, "approved")} className={`${btnPrimary} px-4 py-2 text-xs`}>Approve</button><button onClick={() => review(a.id, "rejected")} className={`${btnGhost} px-4 py-2 text-xs`}>Reject</button></div>}
            {isAdmin && a.status === "approved" && <button onClick={() => review(a.id, "rejected")} className="text-xs font-bold text-destructive">Revoke seller access</button>}
          </div>
          <p className="mt-2 text-sm"><b>Sells:</b> {a.categories}</p>
          {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
        </div>
      ))}
    </div>
  );
}

export function MessagesPanel() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-messages"], queryFn: async () => (await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200)).data ?? [] });
  if (q.isLoading) return <Skel />;
  if (!q.data?.length) return <p className={`${panel} text-sm text-muted-foreground`}>No messages yet.</p>;
  return (
    <div className="grid gap-3">
      {q.data.map((m) => (
        <div key={m.id} className={`${panel} ${m.handled ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><b>{m.topic}</b> — {m.name} <a href={`mailto:${m.email}`} className="text-sm text-brand-blue">{m.email}</a> {m.phone && <span className="text-sm text-muted-foreground">· {m.phone}</span>}
              <div className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString("en-GB")}</div></div>
            <button onClick={async () => { await supabase.from("contact_messages").update({ handled: !m.handled }).eq("id", m.id); qc.invalidateQueries({ queryKey: ["admin-messages"] }); }} className={`${btnGhost} px-3 py-1.5 text-xs`}>{m.handled ? "Mark unread" : "Mark handled"}</button>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm">{m.message}</p>
        </div>
      ))}
    </div>
  );
}

const ROLE_INFO: Record<string, string> = {
  admin: "Everything, including staff and seller approvals",
  manager: "Products, prices, supplier costs, zones, discounts and orders",
  staff: "Process orders and read messages",
};

export function StaffPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const roles = useQuery({ queryKey: ["admin-roles"], queryFn: async () => (await supabase.from("user_roles").select("*").in("role", ["admin", "manager", "staff"])).data ?? [] });
  const profiles = useQuery({ queryKey: ["admin-profiles"], queryFn: async () => (await supabase.from("profiles").select("id,full_name,email,phone,created_at").order("created_at", { ascending: false }).limit(500)).data ?? [] });
  const [search, setSearch] = useState("");
  const byId = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p]));
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-roles"] });
  const add = async (user_id: string, role: "admin" | "manager" | "staff") => {
    const { error } = await supabase.from("user_roles").insert({ user_id, role });
    if (error) return void toast.error(error.code === "23505" ? "They already have that role" : error.message);
    toast.success("Role granted"); refresh();
  };
  const matches = search.trim() ? (profiles.data ?? []).filter((p) => `${p.email} ${p.full_name} ${p.phone}`.toLowerCase().includes(search.toLowerCase())).slice(0, 8) : [];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={panel}>
        <h2 className="mb-3 font-extrabold">Team</h2>
        <ul className="divide-y">
          {roles.data?.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0"><b className="block truncate">{byId[r.user_id]?.full_name || byId[r.user_id]?.email || r.user_id}</b><span className="text-xs text-muted-foreground">{r.role} — {ROLE_INFO[r.role]}</span></div>
              {r.user_id !== user?.id && <button onClick={async () => { await supabase.from("user_roles").delete().eq("id", r.id); refresh(); toast("Role removed"); }} className="text-xs font-bold text-destructive">Remove</button>}
            </li>
          ))}
        </ul>
      </div>
      <div className={panel}>
        <h2 className="mb-1 font-extrabold">Add a team member</h2>
        <p className="mb-3 text-xs text-muted-foreground">They need a Glavebox account first. Search by email, name or phone.</p>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customers" aria-label="Search customers" className={inputCls} />
        <ul className="mt-3 divide-y">
          {matches.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="min-w-0 truncate">{p.full_name || "—"} · {p.email}</span>
              <span className="flex gap-1">{(["staff", "manager", "admin"] as const).map((r) => <button key={r} onClick={() => add(p.id, r)} className="rounded-full border px-2.5 py-1 text-xs font-bold hover:bg-secondary">+ {r}</button>)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
