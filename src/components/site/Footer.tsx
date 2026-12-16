import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { usePwa } from "@/hooks/use-pwa";
import { Brand } from "./Brand";
import { ThemeSegmented } from "./ThemeToggle";

export function Footer() {
  const { isStandalone, isInstalled, openInstallDialog } = usePwa();
  if (isStandalone) return null;
  const col = "flex min-h-10 items-center text-sm text-white/65 hover:text-white md:min-h-0 md:mb-2";
  return (
    <footer data-site-only="true" className="mt-16 bg-[oklch(0.12_0.003_285)] text-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Brand onDark />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">Shop, discover and grow with Uganda&apos;s everyday marketplace — fashion, technology, home essentials and more, delivered across Greater Kampala.</p>
          <div className="mt-5">
            <p className="mb-2 text-xs font-semibold text-white/65">Appearance</p>
            <ThemeSegmented />
          </div>
          {!isInstalled && (
            <button
              type="button"
              onClick={openInstallDialog}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5 text-brand-red" /> Download Glavebox App
            </button>
          )}
        </div>
        <div>
          <h2 className="mb-3 font-bold">Shop</h2>
          <Link to="/shop" className={col}>All products</Link>
          <Link to="/categories" className={col}>Categories</Link>
          <Link to="/deals" className={col}>Deals</Link>
          <Link to="/wishlist" className={col}>My wishlist</Link>
        </div>
        <div>
          <h2 className="mb-3 font-bold">Customer care</h2>
          <Link to="/contact" className={col}>Contact us</Link>
          <Link to="/track" className={col}>Track your order</Link>
          <Link to="/help" className={col}>FAQs & help</Link>
          <Link to="/returns" className={col}>Returns policy</Link>
          <Link to="/delivery" className={col}>Delivery information</Link>
        </div>
        <div>
          <h2 className="mb-3 font-bold">Join Glavebox</h2>
          <Link to="/sellers" className={col}>Become a seller</Link>
          <Link to="/account" className={col}>My account</Link>
          <Link to="/about" className={col}>About us</Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-2 px-4 py-5 text-xs text-white/50 sm:px-6">
          <span suppressHydrationWarning>© {new Date().getFullYear()} Glavebox™. All rights reserved.</span>
          <span>Shop · Discover · Grow</span>
        </div>
      </div>
    </footer>
  );
}
