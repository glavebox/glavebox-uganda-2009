import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useEffect, useState } from "react";
import { SearchX, SlidersHorizontal } from "lucide-react";
import { categoriesQuery, productsQuery } from "@/lib/catalog";
import { ProductCard, ProductGridSkeleton } from "@/components/site/ProductCard";
import { Empty, PageTitle, btnGhost, inputCls } from "@/components/site/Empty";
import { ErrorRetryCard, MobileBottomSheet, PullToRefresh } from "@/components/site/MobileFeedback";
import { useReveal } from "@/hooks/use-reveal";

const search = z.object({
  q: z.string().optional(),
  cat: z.string().optional(),
  sort: z.string().optional(),
});

export const Route = createFileRoute("/shop")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Shop all products — Glavebox" },
      { name: "description", content: "Browse fashion, electronics, home, beauty and more on Glavebox. Search, filter and sort in UGX." },
      { property: "og:title", content: "Shop all products — Glavebox" },
      { property: "og:description", content: "Browse the Glavebox catalogue, delivered across Greater Kampala." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery()),
  component: Shop,
});

const SORT_OPTIONS = [
  { value: "", label: "Featured & newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
] as const;

function Shop() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { data: cats } = useSuspenseQuery(categoriesQuery());
  const [text, setText] = useState(s.q ?? "");
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => setText(s.q ?? ""), [s.q]);
  useEffect(() => {
    const t = setTimeout(() => {
      if ((s.q ?? "") !== text) navigate({ to: ".", search: (p) => ({ ...p, q: text || undefined }), replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const products = useQuery(productsQuery({ q: s.q, cat: s.cat, sort: s.sort }));
  useReveal(products.data);
  const active = cats.find((c) => c.slug === s.cat);
  const top = cats.filter((c) => !c.parent_id);
  const subs = active ? cats.filter((c) => c.parent_id === (active.parent_id ?? active.id)) : [];

  return (
    <PullToRefresh onRefresh={() => qc.invalidateQueries({ queryKey: ["products"] })}>
      <div>
        <PageTitle title={active ? active.name : s.q ? `Results for “${s.q}”` : "Shop all products"} sub="Prices in UGX. Availability is confirmed with our suppliers before you pay." />
        <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
          <Link to="." search={(p) => ({ ...p, cat: undefined })} className={`tap-press flex min-h-11 shrink-0 items-center rounded-full border px-4 text-xs font-bold transition ${!s.cat ? "border-navy bg-navy text-white" : "bg-card hover:border-navy/30"}`}>All</Link>
          {top.map((c) => (
            <Link key={c.id} to="." search={(p) => ({ ...p, cat: c.slug })} className={`tap-press flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition ${s.cat === c.slug || active?.parent_id === c.id ? "border-navy bg-navy text-white" : "bg-card hover:border-navy/30"}`}>{c.icon} {c.name}</Link>
          ))}
        </div>
        {subs.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {subs.map((c) => <Link key={c.id} to="." search={(p) => ({ ...p, cat: c.slug })} className={`tap-press rounded-full px-3 py-1.5 text-xs font-semibold ${s.cat === c.slug ? "bg-brand-red text-white" : "bg-secondary"}`}>{c.name}</Link>)}
          </div>
        )}
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] gap-2.5 rounded-2xl border bg-card p-3 shadow-sm sm:grid-cols-[minmax(0,1fr)_220px]">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, brand or description" aria-label="Search products" className={inputCls} />
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="tap-press inline-flex min-h-11 items-center gap-2 rounded-xl border bg-secondary px-3.5 text-xs font-bold sm:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> Sort
          </button>
          <select aria-label="Sort products" value={s.sort ?? ""} onChange={(e) => navigate({ to: ".", search: (p) => ({ ...p, sort: e.target.value || undefined }) })} className={`${inputCls} hidden sm:block`}>
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {products.isLoading ? (
          <ProductGridSkeleton />
        ) : products.isError ? (
          <ErrorRetryCard onRetry={() => void products.refetch()} busy={products.isFetching} />
        ) : products.data && products.data.length > 0 ? (
          <>
            <p className="mb-3 text-xs tabular-nums text-muted-foreground">{products.data.length} product{products.data.length === 1 ? "" : "s"}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{products.data.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          </>
        ) : (
          <Empty icon={<SearchX className="h-7 w-7" />} title="No products found" action={<div className="flex flex-wrap justify-center gap-2"><Link to="/shop" className={btnGhost}>Clear filters</Link><Link to="/contact" className={btnGhost}>Request a product</Link></div>}>
            Try a different search or category — or ask us to source it for you.
          </Empty>
        )}

        <MobileBottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Sort products">
          <div className="grid gap-2">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  navigate({ to: ".", search: (p) => ({ ...p, sort: opt.value || undefined }) });
                  setSheetOpen(false);
                }}
                className={`tap-press flex min-h-12 items-center justify-between rounded-2xl border px-4 text-sm font-bold ${
                  (s.sort ?? "") === opt.value ? "border-brand-red bg-brand-red/5 text-brand-red" : "bg-card"
                }`}
              >
                <span>{opt.label}</span>
                {(s.sort ?? "") === opt.value && <span className="text-xs">Active</span>}
              </button>
            ))}
          </div>
        </MobileBottomSheet>
      </div>
    </PullToRefresh>
  );
}
