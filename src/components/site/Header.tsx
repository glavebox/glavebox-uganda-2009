import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Heart, Menu, Search, ShoppingCart, User, X, LayoutDashboard, Store } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart, useWishlist } from "@/hooks/use-shop";
import { Brand } from "./Brand";
import { SeasonalBanner } from "./SeasonalExperience";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/shop", label: "Shop" },
  { to: "/deals", label: "Deals" },
  { to: "/sellers", label: "Sellers" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

export function Header() {
  const { user, isStaff, isSeller } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const cartCount = cart.data?.reduce((a, c) => a + c.quantity, 0) ?? 0;
  const wishCount = wish.data?.length ?? 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ to: "/shop", search: q.trim() ? { q: q.trim() } : {} });
    setOpen(false);
  };

  return (
    <>
      <SeasonalBanner />
      <div className="bg-navy text-xs text-white">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-4 sm:px-6">
          <span className="truncate">Delivering across Greater Kampala · Prices in UGX</span>
          <div className="hidden items-center gap-3 sm:flex">
            <Link to="/track" className="hover:text-white/70">Track order</Link>
            <span className="opacity-30">|</span>
            <Link to="/help" className="hover:text-white/70">Help</Link>
          </div>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:gap-8">
          <Brand />
          <form onSubmit={submit} className="hidden h-11 flex-1 overflow-hidden rounded-full border bg-secondary md:flex" role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, brands and more…" aria-label="Search products" className="min-w-0 flex-1 bg-transparent px-5 text-sm outline-hidden" />
            <button aria-label="Search" className="m-0.5 grid w-12 place-items-center rounded-full bg-navy text-white"><Search className="h-4 w-4" /></button>
          </form>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            {isStaff && (
              <Link to="/admin" className="hidden items-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-xs font-bold lg:flex"><LayoutDashboard className="h-4 w-4" />Admin</Link>
            )}
            {isSeller && (
              <Link to="/seller" className="hidden items-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-xs font-bold lg:flex"><Store className="h-4 w-4" />Seller</Link>
            )}
            <Link to={user ? "/account" : "/auth"} className="flex items-center gap-2 rounded-full p-2 hover:bg-secondary">
              <User className="h-5 w-5" />
              <span className="hidden text-left text-xs font-bold leading-tight xl:block">Account<small className="block font-normal text-muted-foreground">{user ? "My orders" : "Sign in / Register"}</small></span>
            </Link>
            <Link to="/wishlist" aria-label={`Wishlist, ${wishCount} items`} className="relative rounded-full p-2 hover:bg-secondary">
              <Heart className="h-5 w-5" />
              {wishCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white">{wishCount}</span>}
            </Link>
            <Link to="/cart" aria-label={`Cart, ${cartCount} items`} className="relative rounded-full p-2 hover:bg-secondary">
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && <span key={cartCount} className="animate-rise absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white">{cartCount}</span>}
            </Link>
            <button aria-label="Open menu" onClick={() => setOpen(true)} className="rounded-full p-2 hover:bg-secondary md:hidden"><Menu className="h-5 w-5" /></button>
          </div>
        </div>
        <nav className="hidden border-t md:block">
          <div className="mx-auto flex h-12 max-w-[1440px] items-center gap-8 px-6">
            <Link to="/shop" className="rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white">☰ All Categories</Link>
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }} className="relative flex h-12 items-center text-[13px] font-bold transition hover:text-brand-red data-[status=active]:text-brand-red data-[status=active]:after:absolute data-[status=active]:after:inset-x-0 data-[status=active]:after:bottom-0 data-[status=active]:after:h-[3px] data-[status=active]:after:rounded-full data-[status=active]:after:bg-brand-red">
                {n.label}
              </Link>
            ))}
            <Link to="/track" className="ml-auto rounded-full border bg-secondary px-4 py-2 text-xs font-bold">Track your order →</Link>
          </div>
        </nav>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-label="Menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute inset-y-0 right-0 flex w-[86%] max-w-sm flex-col gap-1 overflow-y-auto bg-card p-5">
            <div className="mb-3 flex items-center justify-between"><Brand /><button aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-secondary"><X className="h-5 w-5" /></button></div>
            <form onSubmit={submit} className="mb-3 flex h-11 overflow-hidden rounded-full border bg-secondary" role="search">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" aria-label="Search products" className="min-w-0 flex-1 bg-transparent px-4 text-sm outline-hidden" />
              <button aria-label="Search" className="m-0.5 grid w-11 place-items-center rounded-full bg-navy text-white"><Search className="h-4 w-4" /></button>
            </form>
            {[...NAV, { to: "/track", label: "Track order" } as const, { to: "/help", label: "Help" } as const].map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-bold hover:bg-secondary">{n.label}</Link>
            ))}
            {isStaff && <Link to="/admin" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-bold text-brand-blue hover:bg-secondary">Admin dashboard</Link>}
            {isSeller && <Link to="/seller" onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-bold text-brand-blue hover:bg-secondary">Seller dashboard</Link>}
          </div>
        </div>
      )}
    </>
  );
}
