import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ShieldCheck, Truck, BadgeCheck, Headphones, PackageSearch, ArrowRight, ShoppingBag, Download, Sparkles, Clock3 } from "lucide-react";
import {
  categoriesQuery,
  productsByIdsQuery,
  productsQuery,
  promotionalBannersQuery,
  recommendedProductsQuery,
} from "@/lib/catalog";
import { ProductCard, ProductGridSkeleton } from "@/components/site/ProductCard";
import { Empty, btnPrimary } from "@/components/site/Empty";
import { ErrorRetryCard, PullToRefresh } from "@/components/site/MobileFeedback";
import { useReveal } from "@/hooks/use-reveal";
import { usePwa } from "@/hooks/use-pwa";
import { useWishlist } from "@/hooks/use-shop";
import { useRecentlyViewedIds } from "@/hooks/use-recently-viewed";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Glavebox — Shop · Discover · Grow" },
      { name: "description", content: "Shop fashion, electronics, home and everyday essentials on Glavebox, delivered across Greater Kampala. Prices in UGX." },
      { property: "og:title", content: "Glavebox — Shop · Discover · Grow" },
      { property: "og:description", content: "Uganda's premium online marketplace, delivering across Greater Kampala." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery()),
  component: Index,
});

const BENEFITS = [
  { icon: BadgeCheck, t: "Verified before you pay", s: "We confirm price & availability" },
  { icon: Truck, t: "Kampala delivery", s: "Fees shown at checkout" },
  { icon: ShieldCheck, t: "Secure payments", s: "Mobile Money & cards" },
  { icon: PackageSearch, t: "Live order tracking", s: "Every step, in your account" },
  { icon: Headphones, t: "Local support", s: "Real people in Kampala" },
];

function Index() {
  const qc = useQueryClient();
  const { data: cats } = useSuspenseQuery(categoriesQuery());
  const top = cats.filter((c) => !c.parent_id);
  const featured = useQuery(productsQuery({ featured: true, limit: 10 }));
  const newest = useQuery(productsQuery({ limit: 10 }));
  const banners = useQuery(promotionalBannersQuery());
  const wish = useWishlist();
  const { ids: recentIds } = useRecentlyViewedIds();
  const recentlyViewed = useQuery(productsByIdsQuery(recentIds));

  const preferredCatIds = Array.from(
    new Set(
      (wish.data ?? [])
        .map((w) => w.products?.category_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );
  const featuredList = featured.data && featured.data.length > 0 ? featured.data : (newest.data ?? []);
  const excludeIds = featuredList.map((p) => p.id);
  const recommended = useQuery(recommendedProductsQuery(preferredCatIds, excludeIds));

  const { isInstalled, openInstallDialog } = usePwa();
  useReveal(featuredList);

  const onRefresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["categories"] }),
      qc.invalidateQueries({ queryKey: ["products"] }),
      qc.invalidateQueries({ queryKey: ["products-recommended"] }),
      qc.invalidateQueries({ queryKey: ["products-by-ids"] }),
      qc.invalidateQueries({ queryKey: ["promotional-banners"] }),
    ]);

  return (
    <PullToRefresh onRefresh={onRefresh}>
      <div>
        <section className="grid gap-3.5 lg:grid-cols-[220px_minmax(0,1fr)_250px]">
          <aside className="hidden rounded-2xl border bg-card p-3 shadow-sm lg:block">
            <h3 className="mx-2 mb-2 mt-1 text-sm font-bold">All Categories</h3>
            {top.map((c) => (
              <Link key={c.id} to="/shop" search={{ cat: c.slug }} className="flex items-center gap-3 rounded-lg px-2 py-2 text-xs font-semibold transition hover:bg-secondary hover:text-brand-red">
                <span className="w-5 text-center text-base">{c.icon}</span><span className="flex-1">{c.name}</span><span className="text-muted-foreground">›</span>
              </Link>
            ))}
          </aside>

          <section className="hero-glow relative flex min-h-[320px] items-center overflow-hidden rounded-2xl px-6 py-9 text-white sm:min-h-[340px] sm:px-11">
            <img aria-hidden src="/brand/mark-dark.png" alt="" width={320} height={320} className="animate-float pointer-events-none absolute -bottom-10 -right-12 h-56 w-56 opacity-25 sm:h-72 sm:w-72 sm:opacity-60 xl:right-[6%] xl:opacity-90" />
            <div className="relative z-10 max-w-lg">
              <div className="animate-rise mb-4 inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-[0.2em]">MARKETPLACE · UGANDA</div>
              <h1 className="animate-rise text-5xl font-extrabold leading-none tracking-[-0.05em] sm:text-6xl [animation-delay:80ms]">Glave<span className="text-brand-red">box</span></h1>
              <p className="animate-rise mt-3 text-xs font-bold tracking-[0.35em] text-white/80 sm:text-sm [animation-delay:160ms]">SHOP <span className="text-brand-red">•</span> DISCOVER <span className="text-brand-red">•</span> GROW</p>
              <p className="animate-rise mt-4 max-w-sm text-sm leading-relaxed text-white/75 text-pretty [animation-delay:240ms]">Quality products at fair prices. Every order is checked with our suppliers before you pay, so what you order is what arrives.</p>
              <div className="animate-rise mt-6 flex flex-wrap items-center gap-3 [animation-delay:320ms]">
                <Link to="/shop" className={`${btnPrimary} tap-press min-h-11`}>Shop now <ArrowRight className="h-4 w-4" /></Link>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={openInstallDialog}
                    className="tap-press inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20"
                  >
                    <Download className="h-4 w-4 text-brand-red" /> Get the app
                  </button>
                )}
              </div>
            </div>
          </section>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
            <div className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-navy-2 to-navy p-5 text-white">
              <h3 className="text-lg font-extrabold">Hot deals</h3>
              <p className="mb-3 mt-1 text-xs text-white/70">Reduced prices on selected items.</p>
              <Link to="/deals" className="tap-press self-start rounded-full bg-white px-4 py-2 text-xs font-extrabold text-navy">See deals</Link>
            </div>
            <div className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-brand-red to-navy p-5 text-white">
              <h3 className="text-lg font-extrabold">Sell on Glavebox</h3>
              <p className="mb-3 mt-1 text-xs text-white/75">Reach customers across Kampala.</p>
              <Link to="/sellers" className="tap-press self-start rounded-full bg-white px-4 py-2 text-xs font-extrabold text-navy">Apply now</Link>
            </div>
          </div>
        </section>

        {/* Live promotional banners from Supabase (when active) */}
        {banners.data && banners.data.length > 0 && (
          <section className="mt-5 grid gap-3 sm:grid-cols-2">
            {banners.data.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-4 shadow-sm">
                <div className="min-w-0">
                  <b className="block truncate text-sm font-extrabold">{b.title}</b>
                  {b.body && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{b.body}</p>}
                </div>
                <Link
                  to={(b.cta_path || "/shop") as "/shop"}
                  className="tap-press shrink-0 rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white"
                >
                  {b.cta_label || "Explore"}
                </Link>
              </div>
            ))}
          </section>
        )}

        <section className="reveal mt-4 grid grid-cols-2 gap-y-4 rounded-2xl border bg-card px-2 py-4 shadow-sm sm:grid-cols-3 lg:grid-cols-5">
          {BENEFITS.map(({ icon: I, t, s }) => (
            <div key={t} className="flex items-center justify-center gap-2.5 px-2 lg:border-r lg:last:border-0">
              <I className="h-6 w-6 shrink-0 text-brand-blue" />
              <div className="min-w-0"><b className="block text-xs">{t}</b><small className="text-[11px] text-muted-foreground">{s}</small></div>
            </div>
          ))}
        </section>

        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-extrabold tracking-tight">Shop by category</h2>
            <Link to="/categories" className="text-xs font-extrabold text-navy-2">View all →</Link>
          </div>
          {/* Fast thumb-friendly horizontal scroller on mobile, responsive grid on larger screens */}
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible sm:px-0 lg:grid-cols-6 xl:grid-cols-11">
            {top.map((c) => (
              <Link
                key={c.id}
                to="/shop"
                search={{ cat: c.slug }}
                className="reveal card-lift tap-press group w-24 shrink-0 rounded-2xl border bg-card p-2.5 text-center shadow-sm sm:w-auto"
              >
                <div className="mb-2 grid h-14 place-items-center rounded-xl bg-gradient-to-br from-secondary to-card text-3xl transition-transform group-hover:-translate-y-1 group-hover:scale-110 sm:h-16">{c.icon}</div>
                <b className="line-clamp-2 text-[11px] leading-tight">{c.name}</b>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-9">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold tracking-tight">
              {featured.data && featured.data.length > 0 ? "Featured on Glavebox" : "New on Glavebox"}
            </h2>
            <Link to="/shop" className="text-xs font-extrabold text-navy-2">Shop all →</Link>
          </div>
          {featured.isLoading && newest.isLoading ? (
            <ProductGridSkeleton />
          ) : featured.isError && newest.isError ? (
            <ErrorRetryCard
              onRetry={() => {
                void featured.refetch();
                void newest.refetch();
              }}
              busy={featured.isFetching || newest.isFetching}
            />
          ) : featuredList.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {featuredList.map((p) => <ProductCard key={p.id} p={p} />)}
            </div>
          ) : (
            <Empty icon={<ShoppingBag className="h-7 w-7" />} title="Our catalogue is coming soon" action={<Link to="/contact" className={btnPrimary}>Ask about a product</Link>}>
              We're adding verified products now. Looking for something specific? Tell us and we'll source it for you.
            </Empty>
          )}
        </section>

        {/* Recommended products (live Supabase catalog) */}
        {recommended.data && recommended.data.length > 0 && (
          <section className="mt-9">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
                <Sparkles className="h-5 w-5 text-brand-red" /> Recommended for you
              </h2>
              <Link to="/shop" className="text-xs font-extrabold text-navy-2">Browse more →</Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {recommended.data.slice(0, 5).map((p) => <ProductCard key={p.id} p={p} />)}
            </div>
          </section>
        )}

        {/* Recently viewed products (live-hydrated from Supabase) */}
        {recentlyViewed.data && recentlyViewed.data.length > 0 && (
          <section className="mt-9">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
                <Clock3 className="h-5 w-5 text-brand-blue" /> Recently viewed
              </h2>
              <Link to="/shop" className="text-xs font-extrabold text-navy-2">All items →</Link>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
              {recentlyViewed.data.slice(0, 5).map((p) => (
                <div key={p.id} className="w-44 shrink-0 sm:w-auto">
                  <ProductCard p={p} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="reveal mt-10 grid gap-6 overflow-hidden rounded-3xl bg-navy p-8 text-white sm:p-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-brand-red">HOW GLAVEBOX WORKS</span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Order with confidence.</h2>
            <p className="mt-3 max-w-md text-sm text-white/70">We source many products on demand from trusted suppliers. That's why we confirm every order before taking payment — no surprises.</p>
          </div>
          <ol className="grid gap-3 text-sm">
            {["Place your order — no payment yet", "We confirm availability, final price & delivery", "You pay by Mobile Money, card or on delivery", "We source, pack and deliver to your door"].map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-xl bg-white/5 p-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-red text-xs font-bold">{i + 1}</span>{s}</li>
            ))}
          </ol>
        </section>
      </div>
    </PullToRefresh>
  );
}
