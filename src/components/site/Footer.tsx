import { Link } from "@tanstack/react-router";
import { Brand } from "./Brand";
import { SeasonalControls } from "./SeasonalExperience";

export function Footer() {
  const col = "mb-2 block text-sm text-white/65 hover:text-white";
  return (
    <footer className="mt-16 bg-navy text-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Brand light />
          <p className="mt-4 max-w-xs text-sm text-white/65">Your everyday marketplace for fashion, technology, home essentials and more — serving Greater Kampala, growing across Uganda.</p>
          <SeasonalControls />
        </div>
        <div>
          <h4 className="mb-4 font-bold">Shop</h4>
          <Link to="/shop" className={col}>All products</Link>
          <Link to="/deals" className={col}>Deals</Link>
          <Link to="/wishlist" className={col}>My wishlist</Link>
          <Link to="/cart" className={col}>My cart</Link>
        </div>
        <div>
          <h4 className="mb-4 font-bold">Customer care</h4>
          <Link to="/contact" className={col}>Contact us</Link>
          <Link to="/track" className={col}>Track your order</Link>
          <Link to="/help" className={col}>FAQs & help</Link>
          <Link to="/returns" className={col}>Returns policy</Link>
          <Link to="/delivery" className={col}>Delivery information</Link>
        </div>
        <div>
          <h4 className="mb-4 font-bold">Join Glavebox</h4>
          <Link to="/sellers" className={col}>Become a seller</Link>
          <Link to="/account" className={col}>My account</Link>
          <Link to="/about" className={col}>About us</Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-2 px-4 py-5 text-xs text-white/50 sm:px-6">
          <span>© {new Date().getFullYear()} Glavebox. All rights reserved.</span>
          <span>Uganda · UGX</span>
        </div>
      </div>
    </footer>
  );
}
