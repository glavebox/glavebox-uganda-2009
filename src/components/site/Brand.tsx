import { Link } from "@tanstack/react-router";

/**
 * Official Glavebox artwork. `-light` renditions are for light surfaces, `-dark` for dark ones.
 * `onDark` forces the dark rendition (e.g. footer, hero) regardless of the site theme.
 */
function ThemedImg({ name, w, h, alt, className, eager }: { name: "mark" | "wordmark" | "lockup"; w: number; h: number; alt: string; className: string; eager?: boolean }) {
  const common = { width: w, height: h, decoding: "async" as const, loading: eager ? ("eager" as const) : ("lazy" as const) };
  return (
    <>
      <img src={`/brand/${name}-light.png`} alt={alt} {...common} className={`logo-on-light ${className}`} />
      <img src={`/brand/${name}-dark.png`} alt={alt} {...common} className={`logo-on-dark ${className}`} />
    </>
  );
}

export function Brand({ onDark = false, compact = false }: { onDark?: boolean; compact?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="Glavebox home"
      className={`flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring ${onDark ? "logo-force-dark" : ""}`}
    >
      <ThemedImg name="mark" w={445} h={441} alt="" eager className="h-9 w-9 object-contain sm:h-10 sm:w-10" />
      {!compact && <ThemedImg name="wordmark" w={950} h={161} alt="" eager className="h-5 w-auto object-contain sm:h-6" />}
      <span className="sr-only">Glavebox</span>
    </Link>
  );
}

export function BrandLockup({ onDark = false, className = "h-40 w-auto" }: { onDark?: boolean; className?: string }) {
  return (
    <div className={onDark ? "logo-force-dark" : ""}>
      <ThemedImg name="lockup" w={950} h={661} alt="Glavebox — Shop, Discover, Grow" className={`mx-auto object-contain ${className}`} />
    </div>
  );
}
