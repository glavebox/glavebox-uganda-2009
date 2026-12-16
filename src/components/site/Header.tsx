import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Heart, LayoutGrid, MapPin, Menu, Search, ShoppingCart, Store, User, X } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart, useWishlist } from "@/hooks/use-shop";
import { usePwa } from "@/hooks/use-pwa";
import { Brand } from "./Brand";
import { ThemeSegmented, ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/shop", label: "Shop" },
  { to: "/deals", label: "Deals" },
  { to: "/sellers", label: "Sellers" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

const badge = "absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white";
const iconBtn = "relative grid h-11 w-11 place-items-center rounded-full transition hover:bg-secondary";

export function Header() {
  const { user, isSeller } = useAuth();
  const { isStandalone, isInstalled, openInstallDialog } = usePwa();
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

  const searchBar = (
    <form onSubmit={submit} role="search" className="flex h-11 flex-1 items-center gap-2 rounded-full border bg-secondary pl-4 pr-1 focus-within:border-brand-red">
      <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        type="search"
        enterKeyHint="search"
        placeholder="Search products, brands…"
        aria-label="Search products"
        className="min-w-0 flex-1 bg-transparent text-base outline-hidden placeholder:text-muted-foreground md:text-sm"
      />
      {q.length > 0 && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setQ("")}
          className="tap-press grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <button className="tap-press hidden h-9 rounded-full bg-brand-red px-5 text-sm font-bold text-white md:block">Search</button>
    </form>
  );

  return (
    <>
      {!isStandalone && (
        <div data-site-only="true" className="hidden bg-ink text-xs text-ink-foreground md:block">
          <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-6">
            <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-brand-red" />Delivering across Greater Kampala · Prices in UGX</span>
            <div className="flex items-center gap-4">
              <Link to="/sellers" className="hover:opacity-70">Sell on Glavebox</Link>
              <Link to="/track" className="hover:opacity-70">Track order</Link>
              <Link to="/help" className="hover:opacity-70">Help</Link>
              {!isInstalled && (
                <button type="button" onClick={openInstallDialog} className="inline-flex items-center gap-1 font-semibold hover:opacity-80">
                  <Download className="h-3.5 w-3.5 text-brand-red" />Install app
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <header className="pt-safe sticky top-0 z-40 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-3 sm:px-6 md:h-[72px] md:gap-6">
          <Brand />
          <div className="hidden flex-1 md:flex">{searchBar}</div>
          <div className="ml-auto flex items-center">
            {isSeller && (
              <Link to="/seller" className="mr-1 hidden items-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-xs font-bold lg:flex"><Store className="h-4 w-4" />Seller</Link>
            )}
            <ThemeToggle />
            <Link to={user ? "/account" : "/auth"} aria-label="Account" className={`${iconBtn} hidden md:grid`}><User className="h-5 w-5" /></Link>
            <Link to="/wishlist" aria-label={`Wishlist, ${wishCount} items`} className={iconBtn}>
              <Heart className="h-5 w-5" />
              {wishCount > 0 && <span className={badge}>{wishCount}</span>}
            </Link>
            <Link to="/cart" aria-label={`Cart, ${cartCount} items`} className={`${iconBtn} hidden md:grid`}>
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && <span key={cartCount} className={`animate-rise ${badge}`}>{cartCount}</span>}
            </Link>
            <button aria-label="Open menu" onClick={() => setOpen(true)} className={`${iconBtn} ${isStandalone ? "lg:hidden" : "md:hidden"}`}><Menu className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="px-3 pb-3 sm:px-6 md:hidden">{searchBar}</div>
        <nav aria-label="Primary" data-site-only="true" className="hidden border-t md:block">
          <div className="mx-auto flex h-12 max-w-[1440px] items-center gap-8 px-6">
            <Link to="/categories" className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white"><LayoutGrid className="h-4 w-4" />All categories</Link>
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }} className="relative flex h-12 items-center text-[13px] font-bold transition hover:text-brand-red data-[status=active]:text-brand-red data-[status=active]:after:absolute data-[status=active]:after:inset-x-0 data-[status=active]:after:bottom-0 data-[status=active]:after:h-[3px] data-[status=active]:after:rounded-full data-[status=active]:after:bg-brand-red">
                {n.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>
      {open && (
        <div className={`fixed inset-0 z-50 ${isStandalone ? "lg:hidden" : "md:hidden"}`} role="dialog" aria-modal="true" aria-label="Menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-ink/60" onClick={() => setOpen(false)} />
          <div className="animate-rise pt-safe pb-safe absolute inset-y-0 right-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-card p-4">
            <div className="mb-4 flex items-center justify-between"><Brand /><button aria-label="Close menu" onClick={() => setOpen(false)} className={iconBtn}><X className="h-5 w-5" /></button></div>
            {[
              ...NAV,
              { to: "/categories", label: "All categories" } as const,
              { to: "/track", label: "Track order" } as const,
              { to: "/help", label: "Help & FAQs" } as const,
              { to: "/delivery", label: "Delivery information" } as const,
              { to: "/returns", label: "Returns policy" } as const,
            ].map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold hover:bg-secondary">{n.label}</Link>
            ))}
            {isSeller && <Link to="/seller" onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-brand-red hover:bg-secondary">Seller dashboard</Link>}
            {!isInstalled && !isStandalone && (
              <button
                type="button"
                onClick={() => { setOpen(false); openInstallDialog(); }}
                className="mt-2 flex min-h-12 items-center gap-2 rounded-xl bg-brand-red/10 px-3 text-left font-bold text-brand-red hover:bg-brand-red/15"
              >
                <Download className="h-4 w-4" /> Install Glavebox App
              </button>
            )}
            <div className="mt-auto border-t pt-4">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Appearance</p>
              <ThemeSegmented />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
