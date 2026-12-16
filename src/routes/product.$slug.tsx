import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Heart, Minus, Plus, Truck, BadgeCheck, Clock, Star, MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { productQuery } from "@/lib/catalog";
import { formatUGX, AVAILABILITY_LABEL } from "@/lib/format";
import { ProductImage } from "@/components/site/ProductImage";
import { btnPrimary, btnGhost, inputCls, panel } from "@/components/site/Empty";
import { useAuth } from "@/hooks/use-auth";
import { useAddToCart, useToggleWishlist, useWishlist } from "@/hooks/use-shop";
import { recordRecentlyViewedProduct } from "@/hooks/use-recently-viewed";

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
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: p } = useSuspenseQuery(productQuery(slug));
  const [qty, setQty] = useState(1);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [justAdded, setJustAdded] = useState(false);
  const add = useAddToCart();
  const toggle = useToggleWishlist();
  const wish = useWishlist();

  useEffect(() => {
    if (p?.id) recordRecentlyViewedProduct(p.id);
  }, [p?.id]);

  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 1600);
    return () => clearTimeout(t);
  }, [justAdded]);

  const gallery = useQuery({
    queryKey: ["product-images", p?.id],
    enabled: !!p,
    queryFn: async () =>
      (await supabase.from("product_images").select("id,path,sort_order").eq("product_id", p!.id).order("sort_order")).data ?? [],
  });

  const variations = useQuery({
    queryKey: ["product-variations", p?.id],
    enabled: !!p,
    queryFn: async () =>
      (await supabase.from("product_variations").select("*").eq("product_id", p!.id).eq("available", true).order("sort_order")).data ?? [],
  });

  const reviews = useQuery({
    queryKey: ["product-reviews", p?.id],
    enabled: !!p,
    queryFn: async () =>
      ((await supabase.from("product_reviews" as never).select("*").eq("product_id", p!.id).order("created_at", { ascending: false })).data ?? []) as Array<Record<string, unknown>>,
  });

  const questions = useQuery({
    queryKey: ["product-questions", p?.id],
    enabled: !!p,
    queryFn: async () =>
      ((await supabase.from("product_questions" as never).select("*").eq("product_id", p!.id).order("created_at", { ascending: false })).data ?? []) as Array<Record<string, unknown>>,
  });

  if (!p) return null;
  const saved = !!wish.data?.some((w) => w.product_id === p.id);
  const out = p.availability === "out_of_stock";

  const imagePaths = Array.from(
    new Set([p.image_url, ...(gallery.data?.map((g) => g.path) ?? [])].filter(Boolean)),
  );
  const activeImg = selectedImage && imagePaths.includes(selectedImage) ? selectedImage : (imagePaths[0] ?? p.image_url);
  const activeVar = variations.data?.find((v) => v.id === selectedVariationId) ?? null;
  const displayPrice = p.price + (activeVar?.price_adjustment ?? 0);

  return (
    <div className="animate-rise space-y-6">
      <nav className="text-xs text-muted-foreground"><Link to="/shop" className="hover:text-foreground">Shop</Link>{p.categories && <> / <Link to="/shop" search={{ cat: p.categories.slug }} className="hover:text-foreground">{p.categories.name}</Link></>} / <span className="text-foreground">{p.name}</span></nav>

      <div className="grid gap-8 rounded-3xl border bg-card p-4 shadow-sm sm:p-8 lg:grid-cols-2">
        <div>
          <ProductImage path={activeImg} alt={p.name} eager className="aspect-square rounded-2xl" />
          {imagePaths.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {imagePaths.map((path) => (
                <button
                  type="button"
                  key={path}
                  onClick={() => setSelectedImage(path)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${activeImg === path ? "border-brand-red" : "border-transparent opacity-70 hover:opacity-100"}`}
                >
                  <ProductImage path={path} alt={p.name} className="h-full w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <span className={`self-start rounded-full px-3 py-1 text-xs font-bold ${out ? "bg-muted text-muted-foreground" : "bg-success/10 text-success"}`}>● {AVAILABILITY_LABEL[p.availability]}</span>
          {p.brand && <span className="mt-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">{p.brand}</span>}
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{p.name}</h1>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-brand-red">{formatUGX(displayPrice)}</span>
            {p.compare_at_price && p.compare_at_price > displayPrice && <span className="text-sm text-muted-foreground line-through">{formatUGX(p.compare_at_price)}</span>}
          </div>

          {variations.data && variations.data.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Options</p>
              <div className="flex flex-wrap gap-2">
                {variations.data.map((v) => (
                  <button
                    type="button"
                    key={v.id}
                    onClick={() => setSelectedVariationId(v.id)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      activeVar?.id === v.id ? "border-brand-red bg-brand-red/10 text-brand-red" : "hover:bg-secondary"
                    }`}
                  >
                    {v.name} ({formatUGX(p.price + v.price_adjustment)})
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{p.description || "Full details are confirmed when we review your order."}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex min-h-12 items-center rounded-full border">
              <button type="button" aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="tap-press grid h-11 w-11 place-items-center"><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">{qty}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => setQty(Math.min(99, qty + 1))} className="tap-press grid h-11 w-11 place-items-center"><Plus className="h-4 w-4" /></button>
            </div>
            <button
              type="button"
              disabled={out || add.isPending}
              onClick={() =>
                add.mutate(
                  { productId: p.id, quantity: qty },
                  {
                    onSuccess: (ok) => {
                      if (ok) setJustAdded(true);
                    },
                  },
                )
              }
              className={`${btnPrimary} tap-press min-h-12 flex-1 sm:flex-none ${justAdded ? "animate-pop bg-success hover:brightness-100" : ""}`}
            >
              {out ? "Out of stock" : justAdded ? <><Check className="h-4 w-4" /> Added to cart</> : "Add to cart"}
            </button>
            <button type="button" onClick={() => toggle.mutate({ productId: p.id, saved })} className={`${btnGhost} tap-press min-h-12`}><Heart className="h-4 w-4" fill={saved ? "currentColor" : "none"} />{saved ? "Saved" : "Save"}</button>
          </div>
          <ul className="mt-8 grid gap-3 border-t pt-6 text-sm">
            <li className="flex gap-3"><BadgeCheck className="h-5 w-5 shrink-0 text-brand-blue" />We confirm availability and final price before you pay.</li>
            {p.availability === "on_request" && <li className="flex gap-3"><Clock className="h-5 w-5 shrink-0 text-brand-blue" />Usually sourced within about {p.sourcing_days} day{p.sourcing_days === 1 ? "" : "s"}.</li>}
            <li className="flex gap-3"><Truck className="h-5 w-5 shrink-0 text-brand-blue" /><span>Delivery fee depends on your area. <Link to="/delivery" className="font-semibold underline">Delivery information</Link></span></li>
          </ul>
        </div>
      </div>

      {/* Customer Reviews & Product Q&A */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel}>
          <div className="mb-3 flex items-center gap-2">
            <Star className="h-5 w-5 text-warning" />
            <h2 className="text-lg font-extrabold">Customer reviews ({reviews.data?.length ?? 0})</h2>
          </div>
          <div className="space-y-3">
            {(reviews.data ?? []).map((r) => (
              <div key={String(r["id"])} className="rounded-xl border p-3 text-sm">
                <div className="flex items-center justify-between text-xs">
                  <b>{"★".repeat(Number(r["rating"] ?? 5))}</b>
                  <span className="text-muted-foreground">{new Date(String(r["created_at"])).toLocaleDateString("en-GB")}</span>
                </div>
                {Boolean(r["title"]) && <div className="mt-1 font-bold">{String(r["title"])}</div>}
                <p className="mt-1 text-xs text-muted-foreground">{String(r["comment"] ?? "")}</p>
              </div>
            ))}
            {!reviews.data?.length && <p className="text-xs text-muted-foreground">No reviews yet. Be the first to review this item.</p>}
          </div>
          {user && (
            <form
              className="mt-4 grid gap-2 border-t pt-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reviewText.trim()) return;
                const { error } = await supabase.from("product_reviews" as never).insert({
                  product_id: p.id,
                  user_id: user.id,
                  rating,
                  comment: reviewText.trim(),
                } as never);
                if (error) return void toast.error(error.message);
                setReviewText("");
                toast.success("Review submitted");
                qc.invalidateQueries({ queryKey: ["product-reviews", p.id] });
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span>Rating:</span>
                <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="rounded-lg border bg-background px-2 py-1">
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n === 1 ? "" : "s"}</option>)}
                </select>
              </div>
              <textarea value={reviewText} onChange={(e) => setReviewText(e.target.value)} rows={2} required placeholder="Share your experience with this product…" className={inputCls} />
              <button className={`${btnGhost} justify-self-start`}>Submit review</button>
            </form>
          )}
        </section>

        <section className={panel}>
          <div className="mb-3 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-brand-blue" />
            <h2 className="text-lg font-extrabold">Questions & answers ({questions.data?.length ?? 0})</h2>
          </div>
          <div className="space-y-3">
            {(questions.data ?? []).map((q) => (
              <div key={String(q["id"])} className="rounded-xl border p-3 text-sm">
                <p className="font-semibold">Q: {String(q["question"] ?? "")}</p>
                {q["answer"] ? (
                  <p className="mt-1 text-xs text-muted-foreground">A: {String(q["answer"])}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">Awaiting response from Glavebox team.</p>
                )}
              </div>
            ))}
            {!questions.data?.length && <p className="text-xs text-muted-foreground">Have a question about sizing, compatibility or sourcing? Ask below.</p>}
          </div>
          {user && (
            <form
              className="mt-4 flex gap-2 border-t pt-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!questionText.trim()) return;
                const { error } = await supabase.from("product_questions" as never).insert({
                  product_id: p.id,
                  user_id: user.id,
                  question: questionText.trim(),
                } as never);
                if (error) return void toast.error(error.message);
                setQuestionText("");
                toast.success("Question sent");
                qc.invalidateQueries({ queryKey: ["product-questions", p.id] });
              }}
            >
              <input value={questionText} onChange={(e) => setQuestionText(e.target.value)} required placeholder="Ask a question about this item…" className={inputCls} />
              <button className={btnGhost}>Ask</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
