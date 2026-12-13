import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatUGX } from "@/lib/format";
import { ProductEditor } from "@/components/admin/ProductEditor";
import { ProductImage } from "@/components/site/ProductImage";
import { btnPrimary, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/_authenticated/seller")({
  beforeLoad: async () => {
    const { data: u } = await supabase.auth.getUser();
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user?.id ?? "").eq("role", "seller");
    if (!data?.length) throw redirect({ to: "/sellers" });
  },
  head: () => ({ meta: [{ title: "Seller dashboard — Glavebox" }, { name: "robots", content: "noindex" }] }),
  component: Seller,
});

const STATUS_TEXT: Record<string, string> = { draft: "Draft", pending: "Awaiting Glavebox review", published: "Live", rejected: "Not approved" };

function Seller() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const products = useQuery({ queryKey: ["seller-products", user?.id], queryFn: async () => (await supabase.from("products").select("*").eq("seller_id", user!.id).order("created_at", { ascending: false })).data ?? [] });
  const sales = useQuery({ queryKey: ["seller-sales", user?.id], queryFn: async () => (await supabase.from("order_items").select("id,name,quantity,unit_price,created_at").eq("seller_id", user!.id).order("created_at", { ascending: false })).data ?? [] });
  const earnings = (sales.data ?? []).reduce((a, s) => a + s.unit_price * s.quantity, 0);

  if (editing) {
    const p = editing === "new" ? null : products.data?.find((x) => x.id === editing) ?? null;
    return <div className={panel}><h2 className="mb-1 text-lg font-extrabold">{p ? "Edit listing" : "New listing"}</h2><p className="mb-4 text-xs text-muted-foreground">Every new or edited listing is reviewed by Glavebox before it goes live.</p><ProductEditor product={p} mode="seller" onDone={() => setEditing(null)} /></div>;
  }
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Seller dashboard</h1>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className={panel}><div className="text-xs text-muted-foreground">Live listings</div><div className="text-3xl font-extrabold">{products.data?.filter((p) => p.status === "published").length ?? 0}</div></div>
        <div className={panel}><div className="text-xs text-muted-foreground">Items ordered</div><div className="text-3xl font-extrabold">{sales.data?.reduce((a, s) => a + s.quantity, 0) ?? 0}</div></div>
        <div className={panel}><div className="text-xs text-muted-foreground">Gross sales</div><div className="text-2xl font-extrabold">{formatUGX(earnings)}</div></div>
      </div>
      <div className="mt-6 mb-3 flex items-center justify-between"><h2 className="text-xl font-extrabold">My listings</h2><button onClick={() => setEditing("new")} className={btnPrimary}><Plus className="h-4 w-4" />New listing</button></div>
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {!products.data?.length && <p className="p-5 text-sm text-muted-foreground">No listings yet. Add your first product.</p>}
        {products.data?.map((p) => (
          <div key={p.id} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 p-3">
            <ProductImage path={p.image_url} alt="" className="h-12 w-12 rounded-lg" />
            <div className="min-w-0"><b className="line-clamp-1">{p.name}</b><span className="text-xs text-muted-foreground">{formatUGX(p.price)} · {STATUS_TEXT[p.status]}</span></div>
            <div className="flex">
              {p.status === "published" && <Link to="/product/$slug" params={{ slug: p.slug }} className="p-2 text-xs font-bold text-brand-blue">View</Link>}
              <button aria-label={`Edit ${p.name}`} onClick={() => setEditing(p.id)} className="rounded-full p-2 hover:bg-secondary"><Pencil className="h-4 w-4" /></button>
              {p.status !== "published" && <button aria-label={`Delete ${p.name}`} onClick={async () => { await supabase.from("products").delete().eq("id", p.id); toast("Listing deleted"); qc.invalidateQueries({ queryKey: ["seller-products"] }); }} className="rounded-full p-2 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>}
            </div>
          </div>
        ))}
      </div>
      <h2 className="mt-8 mb-3 text-xl font-extrabold">Orders for my products</h2>
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {!sales.data?.length && <p className="p-5 text-sm text-muted-foreground">No orders yet.</p>}
        {sales.data?.map((s) => <div key={s.id} className="flex justify-between gap-3 p-3 text-sm"><span className="min-w-0 truncate">{s.quantity} × {s.name}</span><span className="shrink-0 text-muted-foreground">{new Date(s.created_at).toLocaleDateString("en-GB")} · {formatUGX(s.unit_price * s.quantity)}</span></div>)}
      </div>
    </div>
  );
}
