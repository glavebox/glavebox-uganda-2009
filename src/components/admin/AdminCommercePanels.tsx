import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery } from "@/lib/catalog";
import { AVAILABILITY_LABEL, formatUGX, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/site/OrderTimeline";
import { ProductImage } from "@/components/site/ProductImage";
import { ProductEditor } from "./ProductEditor";
import { btnGhost, btnPrimary, inputCls, panel } from "@/components/site/Empty";
import { notifyOrderEvent, recordAdminAudit } from "@/lib/admin.functions";
import type { Database } from "@/integrations/supabase/types";

type OrderStatus = Database["public"]["Enums"]["order_status"];
type PayStatus = Database["public"]["Enums"]["payment_status"];
const td = "px-3 py-2.5 align-top";
const Skel = () => <div className="h-48 animate-pulse rounded-2xl bg-muted" />;

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function OrdersPanel() {
  const qc = useQueryClient();
  const notifyFn = useServerFn(notifyOrderEvent);
  const auditFn = useServerFn(recordAdminAudit);
  const [filter, setFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["admin-orders", filter],
    queryFn: async () => {
      let r = supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(300);
      if (filter) r = r.eq("status", filter as OrderStatus);
      return (await r).data ?? [];
    },
  });

  const partners = useQuery({
    queryKey: ["admin-delivery-partners"],
    queryFn: async () => ((await supabase.from("delivery_partners" as never).select("*").eq("active", true)).data ?? []) as Array<{ id: string; name: string; method_type: string }>,
  });

  const rows = (q.data ?? []).filter((o) =>
    !search.trim() ? true : `${o.order_number} ${o.recipient} ${o.phone} ${o.zone_name}`.toLowerCase().includes(search.toLowerCase()),
  );

  const update = async (
    o: Database["public"]["Tables"]["orders"]["Row"],
    patch: Database["public"]["Tables"]["orders"]["Update"],
    partnerId?: string,
  ) => {
    const { error } = await supabase.from("orders").update(patch).eq("id", o.id);
    if (error) return void toast.error(error.message);

    if (partnerId) {
      await supabase.from("delivery_assignments" as never).upsert({
        order_id: o.id,
        partner_id: partnerId,
        tracking_ref: `TRK-${o.order_number}`,
        fee: patch.delivery_fee ?? o.delivery_fee,
        status: patch.status === "out_for_delivery" ? "in_transit" : patch.status === "delivered" ? "delivered" : "assigned",
      } as never);
    }

    await auditFn({
      data: {
        action: "update",
        entity: "orders",
        entityId: o.id,
        summary: `Order ${o.order_number} -> ${patch.status ?? o.status} (payment: ${patch.payment_status ?? o.payment_status})`,
      },
    }).catch(() => {});

    const statusMap: Record<
      string,
      "order_confirmed" | "order_processing" | "order_dispatched" | "order_out_for_delivery" | "order_delivered" | "order_cancelled" | "refund_processed"
    > = {
      confirmed: "order_confirmed",
      processing: "order_processing",
      ready_for_dispatch: "order_dispatched",
      out_for_delivery: "order_out_for_delivery",
      delivered: "order_delivered",
      cancelled: "order_cancelled",
      refunded: "refund_processed",
    };
    const nextStatus = patch.status as string | undefined;
    const mappedEvent = nextStatus ? statusMap[nextStatus] : undefined;
    if (nextStatus && nextStatus !== o.status && mappedEvent) {
      notifyFn({
        data: {
          orderNumber: o.order_number,
          event: mappedEvent,
          ...(patch.customer_message ? { note: patch.customer_message } : {}),
        },
      }).catch(() => {});
    }

    toast.success("Order updated");
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
    qc.invalidateQueries({ queryKey: ["admin-overview-full"] });
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order #, customer, phone, area…" className={`${inputCls} max-w-xs`} />
        <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)} className={`${inputCls} max-w-xs`}>
          <option value="">All statuses</option>
          {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          onClick={() =>
            downloadCsv("glavebox-orders.csv", [
              ["Order #", "Date", "Customer", "Phone", "Zone", "Payment Method", "Payment Status", "Order Status", "Total (UGX)"],
              ...rows.map((o) => [o.order_number, o.created_at, o.recipient, o.phone, o.zone_name, o.payment_method, o.payment_status, o.status, o.total]),
            ])
          }
          className={`${btnGhost} px-4 py-2 text-xs`}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {q.isLoading ? (
        <Skel />
      ) : !rows.length ? (
        <p className={`${panel} text-sm text-muted-foreground`}>No matching orders.</p>
      ) : (
        rows.map((o) => (
          <div key={o.id} className={`${panel} p-0 sm:p-0`}>
            <button onClick={() => setOpenId(openId === o.id ? null : o.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left">
              <div className="min-w-0">
                <b>{o.order_number}</b> <span className="text-xs text-muted-foreground">· {o.recipient} · {o.phone} · {o.zone_name}</span>
                <div className="text-xs text-muted-foreground">
                  {new Date(o.created_at).toLocaleString("en-GB")} · {formatUGX(o.total)} · {PAYMENT_METHOD_LABEL[o.payment_method] ?? o.payment_method} ({o.payment_status})
                </div>
              </div>
              <StatusBadge status={o.status} />
            </button>
            {openId === o.id && (
              <OrderEditor
                o={o}
                partners={partners.data ?? []}
                onSave={(p, partnerId) => update(o, p, partnerId)}
              />
            )}
          </div>
        ))
      )}
    </div>
  );
}

type OrderRow = Database["public"]["Tables"]["orders"]["Row"] & { order_items: Database["public"]["Tables"]["order_items"]["Row"][] };
function OrderEditor({
  o,
  partners,
  onSave,
}: {
  o: OrderRow;
  partners: Array<{ id: string; name: string; method_type: string }>;
  onSave: (p: Database["public"]["Tables"]["orders"]["Update"], partnerId?: string) => void;
}) {
  return (
    <form
      className="grid gap-3 border-t p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        const partner = partners.find((p) => p.id === f["partner_id"]);
        onSave(
          {
            status: f["status"] as OrderStatus,
            payment_status: f["payment_status"] as PayStatus,
            delivery_fee: Math.max(0, Number(f["delivery_fee"]) || 0),
            discount: Math.max(0, Number(f["discount"]) || 0),
            customer_message: (f["customer_message"] ?? "").slice(0, 1000),
            internal_notes: (f["internal_notes"] ?? "").slice(0, 2000),
            delivery_person: (partner ? `${partner.name} (${partner.method_type})` : (f["delivery_person"] ?? "")).slice(0, 120),
            delivery_notes: (f["delivery_notes"] ?? "").slice(0, 1000),
          },
          f["partner_id"] || undefined,
        );
      }}
    >
      <div className="sm:col-span-2">
        <ul className="grid gap-1 text-sm">
          {o.order_items.map((i) => (
            <li key={i.id} className="flex justify-between gap-2">
              <span>{i.quantity} × {i.name}</span>
              <span>{formatUGX(i.unit_price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Address: {o.area} — {o.address_details || "no directions"}
          {o.customer_notes ? ` · Customer notes: ${o.customer_notes}` : ""}
        </p>
      </div>
      <label className="grid gap-1 text-xs font-semibold">
        Order status
        <select name="status" defaultValue={o.status} className={inputCls}>
          {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Payment status
        <select name="payment_status" defaultValue={o.payment_status} className={inputCls}>
          {["unpaid", "pending", "paid", "failed", "refunded"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Assign delivery partner
        <select name="partner_id" defaultValue="" className={inputCls}>
          <option value="">Keep current ({o.delivery_person || "unassigned"})</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.method_type})
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Delivery person (manual override)
        <input name="delivery_person" defaultValue={o.delivery_person} className={inputCls} />
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Delivery fee (UGX)
        <input name="delivery_fee" type="number" min={0} defaultValue={o.delivery_fee} className={inputCls} />
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Discount (UGX)
        <input name="discount" type="number" min={0} defaultValue={o.discount} className={inputCls} />
      </label>
      <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
        Delivery notes
        <input name="delivery_notes" defaultValue={o.delivery_notes} className={inputCls} />
      </label>
      <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
        Message to customer (sent with status email & displayed on tracking)
        <textarea name="customer_message" rows={2} defaultValue={o.customer_message} className={inputCls} />
      </label>
      <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
        Internal notes (staff only)
        <textarea name="internal_notes" rows={2} defaultValue={o.internal_notes} className={inputCls} />
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className={btnPrimary}>Save order</button>
        <button type="button" onClick={() => window.print()} className={btnGhost}>
          <Printer className="h-4 w-4" /> Print summary
        </button>
      </div>
    </form>
  );
}

export function ProductsPanel() {
  const qc = useQueryClient();
  const auditFn = useServerFn(recordAdminAudit);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [statusF, setStatusF] = useState("");
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["admin-products", statusF],
    queryFn: async () => {
      let r = supabase.from("products").select("*, categories(name)").order("created_at", { ascending: false }).limit(300);
      if (statusF) r = r.eq("status", statusF as Database["public"]["Enums"]["listing_status"]);
      return (await r).data ?? [];
    },
  });

  const rows = (q.data ?? []).filter((p) => !search.trim() || `${p.name} ${p.brand}`.toLowerCase().includes(search.toLowerCase()));

  const del = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? Past orders keep their details.`)) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    await auditFn({ data: { action: "delete", entity: "products", entityId: id, summary: `Deleted ${name}` } }).catch(() => {});
    toast("Product deleted");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };

  const setStatus = async (id: string, status: "published" | "rejected" | "draft") => {
    await supabase.from("products").update({ status }).eq("id", id);
    await auditFn({ data: { action: "status_change", entity: "products", entityId: id, summary: `Product ${id} -> ${status}` } }).catch(() => {});
    toast.success(`Listing marked ${status}`);
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };

  if (editing) {
    const p = editing === "new" ? null : q.data?.find((x) => x.id === editing) ?? null;
    return (
      <div className={panel}>
        <h2 className="mb-4 text-lg font-extrabold">{p ? "Edit product" : "New product"}</h2>
        <ProductEditor product={p} mode="admin" onDone={() => setEditing(null)} />
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setEditing("new")} className={btnPrimary}>
          <Plus className="h-4 w-4" /> Add product
        </button>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…" className={`${inputCls} max-w-xs`} />
        <select aria-label="Filter listings" value={statusF} onChange={(e) => setStatusF(e.target.value)} className={`${inputCls} max-w-[200px]`}>
          <option value="">All listings</option>
          <option value="published">Published</option>
          <option value="pending">Pending review</option>
          <option value="draft">Drafts</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {q.isLoading ? (
        <Skel />
      ) : !rows.length ? (
        <p className={`${panel} text-sm text-muted-foreground`}>No products found. Add your first product.</p>
      ) : (
        <div className={`${panel} overflow-x-auto p-0 sm:p-0`}>
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary text-left text-xs text-muted-foreground">
              <tr>
                <th className={td}>Product</th>
                <th className={td}>Price</th>
                <th className={td}>Stock</th>
                <th className={td}>Availability</th>
                <th className={td}>Status</th>
                <th className={td}></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <ProductImage path={p.image_url} alt="" className="h-11 w-11 shrink-0 rounded-lg" />
                      <div className="min-w-0">
                        <b className="line-clamp-1">{p.name}</b>
                        <span className="text-xs text-muted-foreground">
                          {p.categories?.name ?? "—"}
                          {p.seller_id ? " · seller listing" : ""}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className={td}>{formatUGX(p.price)}</td>
                  <td className={td}>{p.stock_qty ?? "—"}</td>
                  <td className={td}>{AVAILABILITY_LABEL[p.availability]}</td>
                  <td className={td}>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">{p.status}</span>
                  </td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    {p.status === "pending" && (
                      <>
                        <button onClick={() => setStatus(p.id, "published")} className="mr-2 text-xs font-bold text-success">
                          Approve
                        </button>
                        <button onClick={() => setStatus(p.id, "rejected")} className="mr-2 text-xs font-bold text-destructive">
                          Reject
                        </button>
                      </>
                    )}
                    {p.status === "published" && (
                      <button onClick={() => setStatus(p.id, "draft")} className="mr-2 text-xs font-bold text-muted-foreground">
                        Unpublish
                      </button>
                    )}
                    <button aria-label={`Edit ${p.name}`} onClick={() => setEditing(p.id)} className="rounded-full p-2 hover:bg-secondary">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button aria-label={`Delete ${p.name}`} onClick={() => del(p.id, p.name)} className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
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
            {cats.data
              .filter((s) => s.parent_id === c.id)
              .map((s) => (
                <div key={s.id} className="ml-8 mt-2">
                  <CatRow c={s} onChange={refresh} />
                </div>
              ))}
          </div>
        ))}
      </div>
      <form
        className={`${panel} grid h-fit gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const name = (f["name"] ?? "").trim();
          const { error } = await supabase.from("categories").insert({
            name,
            slug: slugify(name),
            icon: f["icon"] || "▦",
            parent_id: f["parent_id"] || null,
            sort_order: 100,
          });
          if (error) return void toast.error(error.message);
          toast.success("Category added");
          e.currentTarget.reset();
          refresh();
        }}
      >
        <h2 className="font-extrabold">Add category / subcategory</h2>
        <input name="name" required placeholder="Name" className={inputCls} />
        <input name="icon" placeholder="Icon (emoji)" maxLength={4} className={inputCls} />
        <select name="parent_id" aria-label="Parent category" className={inputCls}>
          <option value="">Top-level category</option>
          {cats.data?.filter((c) => !c.parent_id).map((c) => (
            <option key={c.id} value={c.id}>
              Subcategory of {c.name}
            </option>
          ))}
        </select>
        <button className={btnPrimary}>Add</button>
      </form>
    </div>
  );
}

function CatRow({ c, onChange }: { c: { id: string; name: string; icon: string }; onChange: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xl">{c.icon}</span>
      <b className="flex-1 text-sm">{c.name}</b>
      <button
        className="text-xs font-bold text-brand-blue"
        onClick={async () => {
          const name = prompt("Rename category", c.name)?.trim();
          if (!name) return;
          await supabase.from("categories").update({ name }).eq("id", c.id);
          onChange();
        }}
      >
        Rename
      </button>
      <button
        aria-label={`Delete ${c.name}`}
        className="text-muted-foreground hover:text-destructive"
        onClick={async () => {
          if (!confirm(`Delete ${c.name}? Products in it become uncategorised.`)) return;
          await supabase.from("categories").delete().eq("id", c.id);
          onChange();
        }}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

export function InventoryPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-inventory"],
    queryFn: async () => (await supabase.from("products").select("id,name,brand,stock_qty,availability,price").order("stock_qty", { ascending: true }).limit(300)).data ?? [],
  });
  const updateStock = async (id: string, qty: number, availability: "available" | "on_request" | "out_of_stock") => {
    const { error } = await supabase.from("products").update({ stock_qty: qty, availability }).eq("id", id);
    if (error) return void toast.error(error.message);
    toast.success("Inventory updated");
    qc.invalidateQueries({ queryKey: ["admin-inventory"] });
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };
  if (q.isLoading) return <Skel />;
  return (
    <div className={`${panel} overflow-x-auto p-0 sm:p-0`}>
      {!q.data?.length ? (
        <p className="p-5 text-sm text-muted-foreground">No products in inventory yet.</p>
      ) : (
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-secondary text-left text-xs text-muted-foreground">
            <tr>
              <th className={td}>Product</th>
              <th className={td}>Stock qty</th>
              <th className={td}>Availability</th>
              <th className={td}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {q.data.map((p) => {
              const low = p.stock_qty !== null && p.stock_qty <= 5;
              return (
                <tr key={p.id}>
                  <td className={td}>
                    <b>{p.name}</b>
                    <div className="text-xs text-muted-foreground">{p.brand || "—"}</div>
                  </td>
                  <td className={td}>
                    <input
                      type="number"
                      min={0}
                      defaultValue={p.stock_qty ?? 0}
                      onBlur={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        updateStock(p.id, val, val === 0 ? "out_of_stock" : "available");
                      }}
                      className={`${inputCls} w-24 py-1.5`}
                    />
                  </td>
                  <td className={td}>{AVAILABILITY_LABEL[p.availability]}</td>
                  <td className={td}>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${low ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                      {low ? "Low stock" : "Healthy"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function CustomersPanel() {
  const qc = useQueryClient();
  const auditFn = useServerFn(recordAdminAudit);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["admin-customers"],
    queryFn: async () => (await supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(500)).data ?? [],
  });
  const ordersQ = useQuery({
    queryKey: ["admin-customer-orders", selectedId],
    enabled: !!selectedId,
    queryFn: async () => (await supabase.from("orders").select("id,order_number,total,status,created_at").eq("user_id", selectedId!).order("created_at", { ascending: false })).data ?? [],
  });

  const rows = (q.data ?? []).filter((c) => !search.trim() || `${c.full_name} ${c.email} ${c.phone}`.toLowerCase().includes(search.toLowerCase()));
  const toggleSuspend = async (id: string, currentStatus: string) => {
    const next = currentStatus === "suspended" ? "active" : "suspended";
    const { error } = await supabase.from("profiles").update({ account_status: next } as never).eq("id", id);
    if (error) return void toast.error(error.message);
    await auditFn({ data: { action: "customer_status", entity: "profiles", entityId: id, summary: `Account ${id} -> ${next}` } }).catch(() => {});
    toast.success(`Account ${next}`);
    qc.invalidateQueries({ queryKey: ["admin-customers"] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customers by name, email, or phone…" className={`${inputCls} max-w-sm`} />
        <div className={`${panel} divide-y p-0 sm:p-0`}>
          {!rows.length ? (
            <p className="p-5 text-sm text-muted-foreground">No registered customers yet.</p>
          ) : (
            rows.map((c) => {
              const status = String((c as Record<string, unknown>)["account_status"] ?? "active");
              return (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <button onClick={() => setSelectedId(c.id)} className="min-w-0 flex-1 text-left">
                    <b className="block truncate">{c.full_name || "Unnamed customer"}</b>
                    <span className="text-xs text-muted-foreground">{c.email} · {c.phone || "No phone"}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status === "suspended" ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>{status}</span>
                    <button onClick={() => toggleSuspend(c.id, status)} className="text-xs font-bold text-brand-blue">
                      {status === "suspended" ? "Reactivate" : "Suspend"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className={`${panel} h-fit`}>
        <h2 className="mb-3 font-extrabold">Customer order history</h2>
        {!selectedId ? (
          <p className="text-sm text-muted-foreground">Select a customer to view their order history.</p>
        ) : !ordersQ.data?.length ? (
          <p className="text-sm text-muted-foreground">No orders placed by this customer yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {ordersQ.data.map((o) => (
              <li key={o.id} className="flex items-center justify-between py-2">
                <div>
                  <b>{o.order_number}</b>
                  <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("en-GB")}</div>
                </div>
                <div className="text-right">
                  <b className="block">{formatUGX(o.total)}</b>
                  <span className="text-xs text-muted-foreground">{o.status}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
