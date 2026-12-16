import { Link } from "@tanstack/react-router";
import { Check, Heart, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { formatUGX, AVAILABILITY_LABEL } from "@/lib/format";
import { useAddToCart, useToggleWishlist, useWishlist } from "@/hooks/use-shop";
import { ProductImage } from "./ProductImage";

export type CardProduct = {
  id: string; name: string; slug: string; brand: string; price: number;
  compare_at_price: number | null; image_url: string | null; availability: string; sourcing_days: number;
};

export function ProductCard({ p }: { p: CardProduct }) {
  const add = useAddToCart();
  const toggle = useToggleWishlist();
  const wish = useWishlist();
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 1400);
    return () => clearTimeout(t);
  }, [justAdded]);

  const saved = !!wish.data?.some((w) => w.product_id === p.id);
  const off = p.compare_at_price && p.compare_at_price > p.price
    ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;
  const out = p.availability === "out_of_stock";

  return (
    <article className="group reveal card-lift relative flex min-w-0 flex-col rounded-2xl border bg-card p-2.5 shadow-sm">
      <Link to="/product/$slug" params={{ slug: p.slug }} className="block">
        <ProductImage path={p.image_url} alt={p.name} className="aspect-square rounded-xl" />
      </Link>
      <button
        type="button"
        aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        onClick={() => toggle.mutate({ productId: p.id, saved })}
        className={`tap-press absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-card/95 shadow-sm backdrop-blur transition hover:scale-105 ${saved ? "text-brand-red" : "text-foreground"}`}
      >
        <Heart className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
      </button>
      {off > 0 && <span className="absolute left-3.5 top-3.5 rounded-full bg-brand-red px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-white">-{off}%</span>}
      <div className="flex flex-1 flex-col px-1 pt-2.5">
        {p.brand && <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{p.brand}</span>}
        <Link to="/product/$slug" params={{ slug: p.slug }} className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug hover:text-brand-red">{p.name}</Link>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
          <span className="font-extrabold text-brand-red">{formatUGX(p.price)}</span>
          {off > 0 && <span className="text-[11px] text-muted-foreground line-through">{formatUGX(p.compare_at_price)}</span>}
        </div>
        <span className={`mt-1 text-[11px] ${out ? "text-muted-foreground" : "text-success"}`}>
          ● {AVAILABILITY_LABEL[p.availability]}{p.availability === "on_request" ? ` · ~${p.sourcing_days} days` : ""}
        </span>
        <button
          type="button"
          disabled={out || add.isPending}
          onClick={() => {
            add.mutate(
              { productId: p.id },
              {
                onSuccess: (ok) => {
                  if (ok) setJustAdded(true);
                },
              },
            );
          }}
          className={`tap-press mt-2.5 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${
            justAdded ? "animate-pop bg-success" : "bg-navy hover:bg-brand-red"
          }`}
        >
          {out ? (
            "Unavailable"
          ) : justAdded ? (
            <>
              <Check className="h-3.5 w-3.5" /> Added
            </>
          ) : (
            <>
              <ShoppingBag className="h-3.5 w-3.5" /> Add to cart
            </>
          )}
        </button>
      </div>
    </article>
  );
}

export function ProductGridSkeleton({ n = 10 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="rounded-2xl border bg-card p-2.5">
          <div className="aspect-square animate-pulse rounded-xl bg-muted" />
          <div className="mt-3 h-3 w-3/4 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-10 animate-pulse rounded-xl bg-muted" />
        </div>
      ))}
    </div>
  );
}
