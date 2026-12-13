import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { useWishlist } from "@/hooks/use-shop";
import { ProductCard, ProductGridSkeleton } from "@/components/site/ProductCard";
import { Empty, PageTitle, btnPrimary } from "@/components/site/Empty";
import { useReveal } from "@/hooks/use-reveal";

export const Route = createFileRoute("/_authenticated/wishlist")({
  head: () => ({ meta: [{ title: "My wishlist — Glavebox" }, { name: "robots", content: "noindex" }] }),
  component: Wishlist,
});

function Wishlist() {
  const w = useWishlist();
  useReveal(w.data);
  const items = (w.data ?? []).flatMap((x) => (x.products ? [x.products] : []));
  return (
    <div>
      <PageTitle title="My wishlist" sub="Products you've saved for later." />
      {w.isLoading ? <ProductGridSkeleton n={5} /> : items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      ) : (
        <Empty icon={<Heart className="h-7 w-7" />} title="Your wishlist is empty" action={<Link to="/shop" className={btnPrimary}>Explore products</Link>}>Tap the heart on any product to save it here.</Empty>
      )}
    </div>
  );
}
