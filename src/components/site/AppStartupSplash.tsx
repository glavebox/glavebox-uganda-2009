import { useEffect, useState } from "react";

const SPLASH_SEEN_KEY = "gb-startup-splash-v1";

/**
 * Fast, non-blocking startup reveal shown once per session on client mount.
 * Respects reduced-motion preferences, never delays SSR/data loading, and dismisses on tap.
 */
export function AppStartupSplash() {
  const [phase, setPhase] = useState<"hidden" | "showing" | "fading">("hidden");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/admin")) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reducedMotion) return;

    try {
      if (sessionStorage.getItem(SPLASH_SEEN_KEY) === "1") return;
      sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      return;
    }

    setPhase("showing");
    const fadeTimer = setTimeout(() => setPhase("fading"), 460);
    const doneTimer = setTimeout(() => setPhase("hidden"), 700);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      role="status"
      aria-label="Opening Glavebox"
      onClick={() => setPhase("hidden")}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-250 ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="animate-splash-pop flex flex-col items-center">
        <div className="relative grid h-20 w-20 place-items-center rounded-3xl border bg-card shadow-lg">
          <img
            src="/brand/mark-light.png"
            alt="Glavebox"
            width={56}
            height={56}
            className="logo-on-light h-14 w-14 object-contain"
          />
          <img
            src="/brand/mark-dark.png"
            alt="Glavebox"
            width={56}
            height={56}
            className="logo-on-dark h-14 w-14 object-contain"
          />
        </div>
        <div className="mt-4 font-display text-2xl font-extrabold tracking-tight text-foreground">
          Glave<span className="text-brand-red">box</span>
        </div>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.26em] text-muted-foreground">
          Shop · Discover · Grow
        </p>
        <div className="mt-5 h-1 w-24 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-full origin-left animate-pulse rounded-full bg-brand-red" />
        </div>
      </div>
    </div>
  );
}
