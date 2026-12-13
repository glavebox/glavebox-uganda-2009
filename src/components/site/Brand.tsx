import { Link } from "@tanstack/react-router";
import logo from "@/assets/glavebox-mark.png.asset.json";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={`brand-lockup${light ? " brand-lockup-light" : ""}`} aria-label="Glavebox home">
      <img src={logo.url} alt="" width={839} height={844} fetchPriority={light ? "auto" : "high"} loading={light ? "lazy" : "eager"} className="brand-symbol" />
      <span className="brand-type" aria-hidden="true">
        <span className="brand-name">Glave<span className="brand-name-accent">box</span><sup>™</sup></span>
        <span className="brand-tagline">Shop · Discover · Grow</span>
      </span>
    </Link>
  );
}
