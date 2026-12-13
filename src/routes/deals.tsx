import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame } from "lucide-react";
import { productsQuery } from "@/lib/catalog";
import { ProductCard, ProductGridSkeleton } from "@/components/site/ProductCard";
import { Empty, PageTitle, btnPrimary } from "@/components/site/Empty";
import { useReveal } from "@/hooks/use-reveal";

export const Route = createFileRoute("/deals")({
  head: () => ({
    meta: [
      { title: "Hot deals — Glavebox" },
      { name: "description", content: "Reduced prices on selected products at Glavebox, Uganda." },
      { property: "og:title", content: "Hot deals — Glavebox" },
      { property: "og:description", content: "Reduced prices on selected products at Glavebox." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Deals,
});

function Deals() {
  const q = useQuery(productsQuery({ deals: true, sort: "price_asc" }));
  useReveal(q.data);
  return (
    <div>
      <PageTitle title="Hot deals" sub="Products currently priced below their usual price." />
      {q.isLoading ? <ProductGridSkeleton /> : q.data?.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{q.data.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      ) : (
        <Empty icon={<Flame className="h-7 w-7" />} title="No deals right now" action={<Link to="/shop" className={btnPrimary}>Browse the shop</Link>}>New offers appear here as soon as they go live.</Empty>
      )}
    </div>
  );
}
