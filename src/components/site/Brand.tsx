import { Link } from "@tanstack/react-router";
import logo from "@/assets/glavebox-brand.webp.asset.json";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Glavebox home">
      <img src={logo.url} alt="Glavebox — Shop. Discover. Grow." width={695} height={490} fetchPriority={light ? "auto" : "high"} loading={light ? "lazy" : "eager"} className="h-[60px] w-[94px] rounded-lg object-contain sm:w-[112px]" />
    </Link>
  );
}
