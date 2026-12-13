import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery } from "@/lib/catalog";
import { formatUGX, marginOf, slugify } from "@/lib/format";
import { uploadProductImage } from "@/lib/images";
import { ProductImage } from "@/components/site/ProductImage";
import { btnPrimary, btnGhost, inputCls } from "@/components/site/Empty";
import type { Database } from "@/integrations/supabase/types";

type Product = Database["public"]["Tables"]["products"]["Row"];

export function ProductEditor({ product, mode, onDone }: { product?: Product | null; mode: "admin" | "seller"; onDone: () => void }) {
  const qc = useQueryClient();
  const cats = useQuery(categoriesQuery());
  const sourcing = useQuery({
    queryKey: ["sourcing", product?.id],
    enabled: mode === "admin" && !!product,
    queryFn: async () => (await supabase.from("product_sourcing").select("*").eq("product_id", product!.id).maybeSingle()).data,
  });
  const [image, setImage] = useState<string | null>(product?.image_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(product?.price ?? 0);
  const [cost, setCost] = useState<string>("");
  const costVal = cost !== "" ? Number(cost) : sourcing.data?.supplier_cost ?? null;
  const m = marginOf(price, costVal);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)) as Record<string, string>;
    const name = (f["name"] ?? "").trim();
    if (!name) return void toast.error("Enter a product name");
    const compare = f["compare_at_price"] ? Number(f["compare_at_price"]) : null;
    const row = {
      name: name.slice(0, 160),
      description: (f["description"] ?? "").slice(0, 5000),
      brand: (f["brand"] ?? "").slice(0, 80),
      category_id: f["category_id"] || null,
      price: Math.max(0, Math.round(Number(f["price"]) || 0)),
      compare_at_price: compare && compare > 0 ? Math.round(compare) : null,
      image_url: image,
      availability: (f["availability"] ?? "on_request") as Product["availability"],
      sourcing_days: Math.max(0, Math.min(90, Number(f["sourcing_days"]) || 0)),
      stock_qty: f["stock_qty"] ? Number(f["stock_qty"]) : null,
      status: (mode === "seller" ? (f["submit"] === "draft" ? "draft" : "pending") : (f["status"] ?? "draft")) as Product["status"],
      ...(mode === "admin" ? { featured: f["featured"] === "on" } : {}),
    };
    setBusy(true);
    let id = product?.id;
    if (product) {
      const { error } = await supabase.from("products").update(row).eq("id", product.id);
      if (error) { setBusy(false); return void toast.error(error.message); }
    } else {
      const { data: u } = await supabase.auth.getUser();
      const slug = `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await supabase.from("products").insert({ ...row, slug, ...(mode === "seller" ? { seller_id: u.user?.id ?? null } : {}) }).select("id").single();
      if (error) { setBusy(false); return void toast.error(error.message); }
      id = data.id;
    }
    if (mode === "admin" && id) {
      const { error } = await supabase.from("product_sourcing").upsert({
        product_id: id, supplier_name: (f["supplier_name"] ?? "").slice(0, 160), supplier_ref: (f["supplier_ref"] ?? "").slice(0, 160),
        supplier_cost: f["supplier_cost"] ? Math.round(Number(f["supplier_cost"])) : null, notes: (f["supplier_notes"] ?? "").slice(0, 2000),
        updated_at: new Date().toISOString(),
      });
      if (error) toast.error(`Saved product, but supplier details failed: ${error.message}`);
    }
    setBusy(false);
    toast.success(product ? "Product updated" : mode === "seller" ? "Product submitted for review" : "Product created");
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["seller-products"] });
    qc.invalidateQueries({ queryKey: ["sourcing"] });
    onDone();
  };

  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
        <div>
          <ProductImage path={image} alt="Product image" className="aspect-square rounded-xl border" />
          <label className={`${btnGhost} mt-2 w-full cursor-pointer px-3 py-2 text-xs`}>
            {uploading ? "Uploading…" : image ? "Replace image" : "Upload image"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              try { setImage(await uploadProductImage(file)); } catch (err) { toast.error(err instanceof Error ? err.message : "Upload failed"); }
              setUploading(false);
            }} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Name<input name="name" required defaultValue={product?.name} className={inputCls} /></label>
          <label className="grid gap-1 text-sm font-semibold">Brand<input name="brand" defaultValue={product?.brand} className={inputCls} /></label>
          <label className="grid gap-1 text-sm font-semibold">Category
            <select name="category_id" defaultValue={product?.category_id ?? ""} className={inputCls}>
              <option value="">No category</option>
              {cats.data?.map((c) => <option key={c.id} value={c.id}>{c.parent_id ? "— " : ""}{c.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Selling price (UGX)<input name="price" type="number" min={0} required defaultValue={product?.price} onChange={(e) => setPrice(Number(e.target.value) || 0)} className={inputCls} /></label>
          <label className="grid gap-1 text-sm font-semibold">Was price (optional)<input name="compare_at_price" type="number" min={0} defaultValue={product?.compare_at_price ?? ""} className={inputCls} /></label>
        </div>
      </div>
      <label className="grid gap-1 text-sm font-semibold">Description<textarea name="description" rows={4} defaultValue={product?.description} className={inputCls} /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Availability
          <select name="availability" defaultValue={product?.availability ?? "on_request"} className={inputCls}>
            <option value="available">In stock</option><option value="on_request">Sourced on order</option><option value="out_of_stock">Out of stock</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Sourcing time (days)<input name="sourcing_days" type="number" min={0} max={90} defaultValue={product?.sourcing_days ?? 3} className={inputCls} /></label>
        <label className="grid gap-1 text-sm font-semibold">Stock quantity (optional)<input name="stock_qty" type="number" min={0} defaultValue={product?.stock_qty ?? ""} className={inputCls} /></label>
      </div>
      {mode === "admin" && (
        <>
          <fieldset className="grid gap-3 rounded-xl border border-dashed border-brand-red/40 bg-brand-red/[0.03] p-4 sm:grid-cols-2">
            <legend className="px-2 text-xs font-bold text-brand-red">Confidential — staff only</legend>
            <label className="grid gap-1 text-sm font-semibold">Supplier<input name="supplier_name" defaultValue={sourcing.data?.supplier_name} key={`sn${sourcing.data?.product_id}`} className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Supplier reference<input name="supplier_ref" defaultValue={sourcing.data?.supplier_ref} key={`sr${sourcing.data?.product_id}`} className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Supplier cost (UGX)<input name="supplier_cost" type="number" min={0} defaultValue={sourcing.data?.supplier_cost ?? ""} key={`sc${sourcing.data?.product_id}`} onChange={(e) => setCost(e.target.value)} className={inputCls} /></label>
            <div className="grid content-end text-sm"><span className="text-muted-foreground">Glavebox margin</span><b className={m && m.amount < 0 ? "text-destructive" : ""}>{m ? `${formatUGX(m.amount)} (${m.percent}%)` : "Enter a cost"}</b></div>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Supplier notes<textarea name="supplier_notes" rows={2} defaultValue={sourcing.data?.notes} key={`no${sourcing.data?.product_id}`} className={inputCls} /></label>
          </fieldset>
          <div className="flex flex-wrap items-center gap-4">
            <label className="grid gap-1 text-sm font-semibold">Listing status
              <select name="status" defaultValue={product?.status ?? "published"} className={inputCls}>
                <option value="published">Published</option><option value="draft">Draft</option><option value="pending">Pending review</option><option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="mt-5 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="featured" defaultChecked={product?.featured} />Feature on home page</label>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {mode === "seller" ? (
          <>
            <button name="submit" value="pending" disabled={busy || uploading} className={btnPrimary}>Submit for review</button>
            <button name="submit" value="draft" disabled={busy || uploading} className={btnGhost}>Save draft</button>
          </>
        ) : <button disabled={busy || uploading} className={btnPrimary}>{busy ? "Saving…" : "Save product"}</button>}
        <button type="button" onClick={onDone} className={btnGhost}>Cancel</button>
      </div>
    </form>
  );
}
