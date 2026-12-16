import { Link } from "@tanstack/react-router";
import { Home, LayoutGrid, ShoppingCart, Tag, User } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-shop";
import { usePwa } from "@/hooks/use-pwa";

export function BottomNav() {
  const { user } = useAuth();
  const { isStandalone } = usePwa();
  const cart = useCart();
  const cartCount = cart.data?.reduce((a, c) => a + c.quantity, 0) ?? 0;
  const items = [
    { to: "/", label: "Home", icon: Home, exact: true },
    { to: "/categories", label: "Categories", icon: LayoutGrid },
    { to: "/deals", label: "Deals", icon: Tag },
    { to: "/cart", label: "Cart", icon: ShoppingCart, count: cartCount },
    { to: user ? "/account" : "/auth", label: "Account", icon: User },
  ] as const;

  return (
    <nav aria-label="Main" className={`pb-safe fixed inset-x-0 bottom-0 z-40 select-none border-t bg-card/95 backdrop-blur ${isStandalone ? "lg:hidden" : "md:hidden"}`}>
      <ul className="grid grid-cols-5">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <li key={it.label}>
              <Link
                to={it.to}
                activeOptions={{ exact: "exact" in it }}
                className="group relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground data-[status=active]:text-brand-red"
              >
                <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand-red opacity-0 group-data-[status=active]:opacity-100" />
                <span className="relative">
                  <Icon className="h-6 w-6" strokeWidth={1.9} />
                  {"count" in it && it.count > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white">{it.count}</span>
                  )}
                </span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
