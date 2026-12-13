import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ShieldCheck, Truck, BadgeCheck, Headphones, PackageSearch, ArrowRight, ShoppingBag } from "lucide-react";
import { categoriesQuery, productsQuery } from "@/lib/catalog";
import { ProductCard, ProductGridSkeleton } from "@/components/site/ProductCard";
import { Empty, btnPrimary } from "@/components/site/Empty";
import { useAuth } from "@/hooks/use-auth";
import { useReveal } from "@/hooks/use-reveal";
import { SeasonalHero } from "@/components/site/SeasonalExperience";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Glavebox — Shop Smarter. Live Better." },
      { name: "description", content: "Shop fashion, electronics, home and everyday essentials on Glavebox, delivered across Greater Kampala. Prices in UGX." },
      { property: "og:title", content: "Glavebox — Shop Smarter. Live Better." },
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
  const { data: cats } = useSuspenseQuery(categoriesQuery());
  const top = cats.filter((c) => !c.parent_id);
  const featured = useQuery(productsQuery({ limit: 10 }));
  const { isStaff } = useAuth();
  useReveal(featured.data);

  return (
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

        <section className="hero-glow relative flex min-h-[340px] items-center overflow-hidden rounded-2xl px-7 py-10 text-white sm:px-11">
          <div aria-hidden className="animate-ring absolute -top-24 right-[5%] h-[380px] w-[380px] rounded-full border-2 border-brand-blue/50 shadow-[0_0_60px_var(--brand-blue)]" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 right-[6%] select-none font-display text-[240px] font-black leading-none tracking-[-24px] text-white/[0.05]">GB</div>
          <div className="relative z-10 max-w-lg">
            <div className="animate-rise mb-4 inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-wider">♛ PREMIUM MARKETPLACE · UGANDA</div>
            <h1 className="animate-rise text-5xl font-extrabold leading-none tracking-[-0.05em] sm:text-6xl [animation-delay:80ms]">Glave<span className="text-brand-red">box</span></h1>
            <h2 className="animate-rise mt-2 text-xl font-extrabold sm:text-2xl [animation-delay:160ms]">Shop Smarter. Live Better.</h2>
            <p className="animate-rise mt-3 max-w-sm text-sm leading-relaxed text-white/75 [animation-delay:240ms]">Quality products at fair prices. Every order is checked with our suppliers before you pay, so what you order is what arrives.</p>
            <Link to="/shop" className={`${btnPrimary} animate-rise mt-6 [animation-delay:320ms]`}>Shop now <ArrowRight className="h-4 w-4" /></Link>
            <SeasonalHero />
          </div>
          <ShoppingBag aria-hidden className="animate-float pointer-events-none absolute bottom-10 right-[8%] hidden h-24 w-24 text-primary-foreground/30 xl:block" strokeWidth={1.1} />
        </section>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
          <div className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-navy-2 to-navy p-5 text-white">
            <h3 className="text-lg font-extrabold">Hot deals</h3>
            <p className="mb-3 mt-1 text-xs text-white/70">Reduced prices on selected items.</p>
            <Link to="/deals" className="self-start rounded-full bg-white px-4 py-2 text-xs font-extrabold text-navy">See deals</Link>
          </div>
          <div className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-brand-red to-navy p-5 text-white">
            <h3 className="text-lg font-extrabold">Sell on Glavebox</h3>
            <p className="mb-3 mt-1 text-xs text-white/75">Reach customers across Kampala.</p>
            <Link to="/sellers" className="self-start rounded-full bg-white px-4 py-2 text-xs font-extrabold text-navy">Apply now</Link>
          </div>
        </div>
      </section>

      <section className="reveal mt-4 grid grid-cols-2 gap-y-4 rounded-2xl border bg-card px-2 py-4 shadow-sm sm:grid-cols-3 lg:grid-cols-5">
        {BENEFITS.map(({ icon: I, t, s }) => (
          <div key={t} className="flex items-center justify-center gap-2.5 px-2 lg:border-r lg:last:border-0">
            <I className="h-6 w-6 shrink-0 text-brand-blue" />
            <div className="min-w-0"><b className="block text-xs">{t}</b><small className="text-[11px] text-muted-foreground">{s}</small></div>
          </div>
        ))}
      </section>

      <section className="mt-9">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-extrabold tracking-tight">Shop by category</h2><Link to="/shop" className="text-xs font-extrabold text-navy-2">View all →</Link></div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11">
          {top.map((c) => (
            <Link key={c.id} to="/shop" search={{ cat: c.slug }} className="reveal card-lift group rounded-2xl border bg-card p-2.5 text-center shadow-sm">
              <div className="mb-2 grid h-16 place-items-center rounded-xl bg-gradient-to-br from-secondary to-card text-3xl transition-transform group-hover:-translate-y-1 group-hover:scale-110">{c.icon}</div>
              <b className="text-[11px] leading-tight">{c.name}</b>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-extrabold tracking-tight">New on Glavebox</h2><Link to="/shop" className="text-xs font-extrabold text-navy-2">Shop all →</Link></div>
        {featured.isLoading ? <ProductGridSkeleton /> : featured.data && featured.data.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{featured.data.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <Empty icon={<ShoppingBag className="h-7 w-7" />} title="Our catalogue is coming soon" action={isStaff ? <Link to="/admin" search={{ tab: "products" }} className={btnPrimary}>Add your first product</Link> : <Link to="/contact" className={btnPrimary}>Ask about a product</Link>}>
            We're adding verified products now. Looking for something specific? Tell us and we'll source it for you.
          </Empty>
        )}
      </section>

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
  );
}
