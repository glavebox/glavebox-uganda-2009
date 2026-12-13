import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Heart, Minus, Plus, Truck, BadgeCheck, Clock } from "lucide-react";
import { productQuery } from "@/lib/catalog";
import { formatUGX, AVAILABILITY_LABEL } from "@/lib/format";
import { ProductImage } from "@/components/site/ProductImage";
import { btnPrimary, btnGhost } from "@/components/site/Empty";
import { useAddToCart, useToggleWishlist, useWishlist } from "@/hooks/use-shop";

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!p) throw notFound();
    return { name: p.name, description: p.description };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — Glavebox` },
          { name: "description", content: loaderData.description.slice(0, 155) || `Buy ${loaderData.name} on Glavebox.` },
          { property: "og:title", content: `${loaderData.name} — Glavebox` },
          { property: "og:description", content: loaderData.description.slice(0, 155) || `Buy ${loaderData.name} on Glavebox.` },
          { property: "og:type", content: "product" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Product — Glavebox" }, { name: "robots", content: "noindex" }],
  }),
  component: ProductPage,
  notFoundComponent: () => (
    <div className="py-20 text-center"><h1 className="text-2xl font-extrabold">Product not found</h1><Link to="/shop" className={`${btnPrimary} mt-6`}>Back to shop</Link></div>
  ),
  errorComponent: ({ error }: ErrorComponentProps) => <div className="py-20 text-center">Couldn't load this product. {error instanceof Error ? error.message : ""}</div>,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: p } = useSuspenseQuery(productQuery(slug));
  const [qty, setQty] = useState(1);
  const add = useAddToCart();
  const toggle = useToggleWishlist();
  const wish = useWishlist();
  if (!p) return null;
  const saved = !!wish.data?.some((w) => w.product_id === p.id);
  const out = p.availability === "out_of_stock";
  return (
    <div className="animate-rise">
      <nav className="mb-4 text-xs text-muted-foreground"><Link to="/shop" className="hover:text-foreground">Shop</Link>{p.categories && <> / <Link to="/shop" search={{ cat: p.categories.slug }} className="hover:text-foreground">{p.categories.name}</Link></>} / <span className="text-foreground">{p.name}</span></nav>
      <div className="grid gap-8 rounded-3xl border bg-card p-4 shadow-sm sm:p-8 lg:grid-cols-2">
        <ProductImage path={p.image_url} alt={p.name} eager className="aspect-square rounded-2xl" />
        <div className="flex flex-col">
          <span className={`self-start rounded-full px-3 py-1 text-xs font-bold ${out ? "bg-muted text-muted-foreground" : "bg-success/10 text-success"}`}>● {AVAILABILITY_LABEL[p.availability]}</span>
          {p.brand && <span className="mt-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">{p.brand}</span>}
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{p.name}</h1>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-brand-red">{formatUGX(p.price)}</span>
            {p.compare_at_price && p.compare_at_price > p.price && <span className="text-sm text-muted-foreground line-through">{formatUGX(p.compare_at_price)}</span>}
          </div>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{p.description || "Full details are confirmed when we review your order."}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border">
              <button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="p-3"><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
              <button aria-label="Increase quantity" onClick={() => setQty(Math.min(99, qty + 1))} className="p-3"><Plus className="h-4 w-4" /></button>
            </div>
            <button disabled={out || add.isPending} onClick={() => add.mutate({ productId: p.id, quantity: qty })} className={btnPrimary}>{out ? "Out of stock" : "Add to cart"}</button>
            <button onClick={() => toggle.mutate({ productId: p.id, saved })} className={btnGhost}><Heart className="h-4 w-4" fill={saved ? "currentColor" : "none"} />{saved ? "Saved" : "Save"}</button>
          </div>
          <ul className="mt-8 grid gap-3 border-t pt-6 text-sm">
            <li className="flex gap-3"><BadgeCheck className="h-5 w-5 shrink-0 text-brand-blue" />We confirm availability and final price before you pay.</li>
            {p.availability === "on_request" && <li className="flex gap-3"><Clock className="h-5 w-5 shrink-0 text-brand-blue" />Usually sourced within about {p.sourcing_days} day{p.sourcing_days === 1 ? "" : "s"}.</li>}
            <li className="flex gap-3"><Truck className="h-5 w-5 shrink-0 text-brand-blue" /><span>Delivery fee depends on your area. <Link to="/delivery" className="font-semibold underline">Delivery information</Link></span></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
