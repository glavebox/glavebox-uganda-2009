import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart, useSetCartQty } from "@/hooks/use-shop";
import { formatUGX } from "@/lib/format";
import { ProductImage } from "@/components/site/ProductImage";
import { Empty, PageTitle, btnPrimary, btnGhost, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your cart — Glavebox" },
      { name: "description", content: "Review the items in your Glavebox cart." },
      { property: "og:title", content: "Your cart — Glavebox" },
      { property: "og:description", content: "Review the items in your Glavebox cart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { user, loading } = useAuth();
  const cart = useCart();
  const setQty = useSetCartQty();
  if (!loading && !user)
    return <Empty icon={<ShoppingCart className="h-7 w-7" />} title="Sign in to see your cart" action={<Link to="/auth" className={btnPrimary}>Sign in or register</Link>}>Your cart is saved to your account so it follows you on every device.</Empty>;
  if (loading || cart.isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;
  const items = cart.data ?? [];
  if (!items.length)
    return <Empty icon={<ShoppingCart className="h-7 w-7" />} title="Your cart is waiting" action={<Link to="/shop" className={btnPrimary}>Start shopping</Link>}>Looks like you haven't added anything yet.</Empty>;
  const subtotal = items.reduce((a, i) => a + (i.products?.price ?? 0) * i.quantity, 0);
  const unavailable = items.some((i) => !i.products || i.products.availability === "out_of_stock");
  return (
    <div>
      <PageTitle title="Shopping cart" sub="Delivery fees and any discounts are added at checkout." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className={`${panel} divide-y p-0 sm:p-0`}>
          {items.map((i) => i.products && (
            <div key={i.product_id} className="animate-rise grid grid-cols-[72px_minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:items-center">
              <ProductImage path={i.products.image_url} alt={i.products.name} className="aspect-square rounded-xl" />
              <div className="min-w-0">
                <Link to="/product/$slug" params={{ slug: i.products.slug }} className="line-clamp-2 font-semibold hover:text-brand-red">{i.products.name}</Link>
                <div className="mt-1 text-sm font-bold text-brand-red">{formatUGX(i.products.price)}</div>
                {i.products.availability === "out_of_stock" && <div className="text-xs text-destructive">No longer available — please remove</div>}
              </div>
              <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1">
                <div className="flex items-center rounded-full border">
                  <button aria-label="Decrease quantity" onClick={() => setQty.mutate({ productId: i.product_id, quantity: i.quantity - 1 })} className="p-2.5"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="w-7 text-center text-sm font-bold">{i.quantity}</span>
                  <button aria-label="Increase quantity" onClick={() => setQty.mutate({ productId: i.product_id, quantity: i.quantity + 1 })} className="p-2.5"><Plus className="h-3.5 w-3.5" /></button>
                </div>
                <button aria-label={`Remove ${i.products.name}`} onClick={() => setQty.mutate({ productId: i.product_id, quantity: 0 })} className="rounded-full p-2.5 text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
        <aside className={`${panel} h-fit lg:sticky lg:top-36`}>
          <h2 className="text-lg font-extrabold">Order summary</h2>
          <div className="mt-4 flex justify-between text-sm"><span>Subtotal</span><b>{formatUGX(subtotal)}</b></div>
          <div className="mt-2 flex justify-between text-sm text-muted-foreground"><span>Delivery</span><span>At checkout</span></div>
          <Link to="/checkout" disabled={unavailable} className={`${btnPrimary} mt-6 w-full ${unavailable ? "pointer-events-none opacity-50" : ""}`}>Continue to checkout</Link>
          <Link to="/shop" className={`${btnGhost} mt-2 w-full`}>Keep shopping</Link>
          <p className="mt-4 text-xs text-muted-foreground">No payment is taken now. We confirm availability and the final price first.</p>
        </aside>
      </div>
    </div>
  );
}
