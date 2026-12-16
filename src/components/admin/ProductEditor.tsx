import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery } from "@/lib/catalog";
import { formatUGX, marginOf, slugify } from "@/lib/format";
import { uploadProductImage } from "@/lib/images";
import { ProductImage } from "@/components/site/ProductImage";
import { btnPrimary, btnGhost, inputCls } from "@/components/site/Empty";
import { useServerFn } from "@tanstack/react-start";
import { recordAdminAudit } from "@/lib/admin.functions";
import type { Database } from "@/integrations/supabase/types";

type Product = Database["public"]["Tables"]["products"]["Row"] & {
  sku?: string | null;
  regular_price?: number | null;
  wholesale_price?: number | null;
  discount_percent?: number | null;
  condition?: string | null;
  supplier_id?: string | null;
};

export function ProductEditor({ product, mode, onDone }: { product?: Product | null; mode: "admin" | "seller"; onDone: () => void }) {
  const qc = useQueryClient();
  const auditFn = useServerFn(recordAdminAudit);
  const cats = useQuery(categoriesQuery());
  const suppliers = useQuery({
    queryKey: ["admin-suppliers-select"],
    enabled: mode === "admin",
    queryFn: async () => ((await supabase.from("suppliers" as never).select("id,business_name").order("business_name")).data ?? []) as Array<{ id: string; business_name: string }>,
  });
  const galleryQ = useQuery({
    queryKey: ["product-gallery", product?.id],
    enabled: !!product?.id,
    queryFn: async () => ((await supabase.from("product_images").select("*").eq("product_id", product!.id).order("sort_order")).data ?? []) as Array<{ id: string; path: string }>,
  });
  const sourcing = useQuery({
    queryKey: ["sourcing", product?.id],
    enabled: mode === "admin" && !!product,
    queryFn: async () => (await supabase.from("product_sourcing").select("*").eq("product_id", product!.id).maybeSingle()).data,
  });

  const [image, setImage] = useState<string | null>(product?.image_url ?? null);
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(product?.price ?? 0);
  const [cost, setCost] = useState<string>("");
  const costVal = cost !== "" ? Number(cost) : (sourcing.data?.supplier_cost ?? product?.wholesale_price ?? null);
  const m = marginOf(price, costVal);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)) as Record<string, string>;
    const name = (f["name"] ?? "").trim();
    if (!name) return void toast.error("Enter a product name");
    const compare = f["compare_at_price"] ? Number(f["compare_at_price"]) : null;
    const wholesale = f["wholesale_price"] ? Math.round(Number(f["wholesale_price"])) : null;
    const sellingPrice = Math.max(0, Math.round(Number(f["price"]) || 0));
    const regularPrice = compare && compare > 0 ? Math.round(compare) : sellingPrice;
    const discountPct = regularPrice > sellingPrice ? Math.round(((regularPrice - sellingPrice) / regularPrice) * 100) : 0;

    const row = {
      name: name.slice(0, 160),
      description: (f["description"] ?? "").slice(0, 5000),
      brand: (f["brand"] ?? "").slice(0, 80),
      category_id: f["category_id"] || null,
      price: sellingPrice,
      compare_at_price: compare && compare > 0 ? Math.round(compare) : null,
      image_url: image,
      availability: (f["availability"] ?? "on_request") as Product["availability"],
      sourcing_days: Math.max(0, Math.min(90, Number(f["sourcing_days"]) || 0)),
      stock_qty: f["stock_qty"] !== "" ? Number(f["stock_qty"]) : null,
      status: (mode === "seller" ? (f["submit"] === "draft" ? "draft" : "pending") : (f["status"] ?? "draft")) as Product["status"],
      ...(mode === "admin"
        ? {
            featured: f["featured"] === "on",
            sku: (f["sku"] ?? "").trim() || null,
            regular_price: regularPrice,
            wholesale_price: wholesale,
            discount_percent: discountPct,
            condition: f["condition"] || "new",
            supplier_id: f["supplier_id"] || null,
          }
        : {}),
    };

    setBusy(true);
    let id = product?.id;
    if (product) {
      const { error } = await supabase.from("products").update(row as never).eq("id", product.id);
      if (error) {
        setBusy(false);
        return void toast.error(error.message);
      }
    } else {
      const { data: u } = await supabase.auth.getUser();
      const slug = `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await supabase
        .from("products")
        .insert({ ...row, slug, ...(mode === "seller" ? { seller_id: u.user?.id ?? null } : {}) } as never)
        .select("id")
        .single();
      if (error) {
        setBusy(false);
        return void toast.error(error.message);
      }
      id = data.id;
    }

    if (id && extraImages.length > 0) {
      for (let i = 0; i < extraImages.length; i++) {
        const path = extraImages[i];
        if (path) {
          await supabase.from("product_images").insert({ product_id: id, path, alt_text: name, sort_order: i + 1 });
        }
      }
    }

    if (mode === "admin" && id) {
      const { error } = await supabase.from("product_sourcing").upsert({
        product_id: id,
        supplier_name: (f["supplier_name"] ?? "").slice(0, 160),
        supplier_ref: (f["supplier_ref"] ?? "").slice(0, 160),
        supplier_cost: f["supplier_cost"] ? Math.round(Number(f["supplier_cost"])) : wholesale,
        notes: (f["supplier_notes"] ?? "").slice(0, 2000),
        updated_at: new Date().toISOString(),
      });
      if (error) toast.error(`Saved product, but supplier details failed: ${error.message}`);
      await auditFn({
        data: {
          action: product ? "update" : "create",
          entity: "products",
          entityId: id,
          summary: `${product ? "Updated" : "Created"} product ${name} (${formatUGX(sellingPrice)})`,
        },
      }).catch(() => {});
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
      <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div>
          <ProductImage path={image} alt="Product image" className="aspect-square rounded-xl border" />
          <label className={`${btnGhost} mt-2 w-full cursor-pointer px-3 py-2 text-xs`}>
            {uploading ? "Uploading…" : image ? "Replace primary" : "Upload primary"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                try {
                  setImage(await uploadProductImage(file));
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Upload failed");
                }
                setUploading(false);
              }}
            />
          </label>
          <label className={`${btnGhost} mt-2 w-full cursor-pointer px-3 py-2 text-xs`}>
            <Plus className="h-3.5 w-3.5" /> Add gallery image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                if (!files.length) return;
                setUploading(true);
                try {
                  const uploaded: string[] = [];
                  for (const file of files) uploaded.push(await uploadProductImage(file));
                  setExtraImages((prev) => [...prev, ...uploaded]);
                  toast.success(`${uploaded.length} gallery image(s) added`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Upload failed");
                }
                setUploading(false);
              }}
            />
          </label>
          {((galleryQ.data?.length ?? 0) > 0 || extraImages.length > 0) && (
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {galleryQ.data?.map((g) => (
                <div key={g.id} className="relative">
                  <ProductImage path={g.path} alt="Gallery" className="aspect-square rounded-lg border" />
                  <button
                    type="button"
                    aria-label="Remove gallery image"
                    onClick={async () => {
                      await supabase.from("product_images").delete().eq("id", g.id);
                      qc.invalidateQueries({ queryKey: ["product-gallery", product?.id] });
                    }}
                    className="absolute right-0.5 top-0.5 rounded-full bg-card/90 p-1 text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {extraImages.map((path, idx) => (
                <ProductImage key={idx} path={path} alt="New gallery" className="aspect-square rounded-lg border" />
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
            Name
            <input name="name" required defaultValue={product?.name} className={inputCls} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Brand
            <input name="brand" defaultValue={product?.brand} className={inputCls} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Category
            <select name="category_id" defaultValue={product?.category_id ?? ""} className={inputCls}>
              <option value="">No category</option>
              {cats.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parent_id ? "— " : ""}
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Selling price (UGX)
            <input name="price" type="number" min={0} required defaultValue={product?.price} onChange={(e) => setPrice(Number(e.target.value) || 0)} className={inputCls} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Regular / was price (optional)
            <input name="compare_at_price" type="number" min={0} defaultValue={product?.compare_at_price ?? product?.regular_price ?? ""} className={inputCls} />
          </label>
          {mode === "admin" && (
            <>
              <label className="grid gap-1 text-sm font-semibold">
                SKU
                <input name="sku" defaultValue={product?.sku ?? ""} placeholder="e.g. GB-EL-104" className={inputCls} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Condition
                <select name="condition" defaultValue={product?.condition ?? "new"} className={inputCls}>
                  <option value="new">New</option>
                  <option value="refurbished">Refurbished</option>
                  <option value="used">Used</option>
                </select>
              </label>
            </>
          )}
        </div>
      </div>

      <label className="grid gap-1 text-sm font-semibold">
        Description
        <textarea name="description" rows={4} defaultValue={product?.description} className={inputCls} />
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">
          Availability
          <select name="availability" defaultValue={product?.availability ?? "on_request"} className={inputCls}>
            <option value="available">In stock</option>
            <option value="on_request">Sourced on order</option>
            <option value="out_of_stock">Out of stock</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Sourcing time (days)
          <input name="sourcing_days" type="number" min={0} max={90} defaultValue={product?.sourcing_days ?? 3} className={inputCls} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Stock quantity
          <input name="stock_qty" type="number" min={0} defaultValue={product?.stock_qty ?? ""} className={inputCls} />
        </label>
      </div>

      {mode === "admin" && (
        <>
          <fieldset className="grid gap-3 rounded-xl border border-dashed border-brand-red/40 bg-brand-red/[0.03] p-4 sm:grid-cols-2">
            <legend className="px-2 text-xs font-bold text-brand-red">Confidential — Supplier & Wholesale Margin</legend>
            <label className="grid gap-1 text-sm font-semibold">
              Registered supplier
              <select name="supplier_id" defaultValue={product?.supplier_id ?? ""} className={inputCls}>
                <option value="">Direct / Unassigned</option>
                {suppliers.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.business_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Wholesale / supplier cost (UGX)
              <input name="wholesale_price" type="number" min={0} defaultValue={product?.wholesale_price ?? sourcing.data?.supplier_cost ?? ""} onChange={(e) => setCost(e.target.value)} className={inputCls} />
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Supplier name (notes)
              <input name="supplier_name" defaultValue={sourcing.data?.supplier_name} key={`sn${sourcing.data?.product_id}`} className={inputCls} />
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Supplier reference
              <input name="supplier_ref" defaultValue={sourcing.data?.supplier_ref} key={`sr${sourcing.data?.product_id}`} className={inputCls} />
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Override sourcing cost (UGX)
              <input name="supplier_cost" type="number" min={0} defaultValue={sourcing.data?.supplier_cost ?? ""} key={`sc${sourcing.data?.product_id}`} onChange={(e) => setCost(e.target.value)} className={inputCls} />
            </label>
            <div className="grid content-end text-sm">
              <span className="text-muted-foreground">Glavebox margin</span>
              <b className={m && m.amount < 0 ? "text-destructive" : ""}>{m ? `${formatUGX(m.amount)} (${m.percent}%)` : "Enter a cost"}</b>
            </div>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
              Supplier notes
              <textarea name="supplier_notes" rows={2} defaultValue={sourcing.data?.notes} key={`no${sourcing.data?.product_id}`} className={inputCls} />
            </label>
          </fieldset>
          <div className="flex flex-wrap items-center gap-4">
            <label className="grid gap-1 text-sm font-semibold">
              Listing status
              <select name="status" defaultValue={product?.status ?? "published"} className={inputCls}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="pending">Pending review</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="mt-5 flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="featured" defaultChecked={product?.featured} />
              Feature on home page
            </label>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        {mode === "seller" ? (
          <>
            <button name="submit" value="pending" disabled={busy || uploading} className={btnPrimary}>
              Submit for review
            </button>
            <button name="submit" value="draft" disabled={busy || uploading} className={btnGhost}>
              Save draft
            </button>
          </>
        ) : (
          <button disabled={busy || uploading} className={btnPrimary}>
            {busy ? "Saving…" : "Save product"}
          </button>
        )}
        <button type="button" onClick={onDone} className={btnGhost}>
          Cancel
        </button>
      </div>
    </form>
  );
}
