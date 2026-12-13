import { Link } from "@tanstack/react-router";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Glavebox home">
      <span className="font-display text-[30px] font-extrabold tracking-[-4px] text-brand-red [text-shadow:2px_2px_0_var(--navy)]">
        G<span className={light ? "text-white" : "text-navy"}>B</span>
      </span>
      <span className="flex flex-col leading-tight">
        <b className={`font-display text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-foreground"}`}>Glavebox</b>
        <small className={`text-[10px] ${light ? "text-white/60" : "text-muted-foreground"}`}>Shop. Discover. More.</small>
      </span>
    </Link>
  );
}
