import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { btnPrimary } from "./Empty";

export function ErrorRetryCard({
  title = "Couldn't load this right now",
  message = "Check your internet connection and tap retry.",
  onRetry,
  busy = false,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
  busy?: boolean;
}) {
  return (
    <div className="animate-rise mx-auto flex max-w-md flex-col items-center rounded-3xl border bg-card px-6 py-10 text-center shadow-sm">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-extrabold">{title}</h3>
      <p className="mt-1.5 text-sm text-muted-foreground">{message}</p>
      <button
        type="button"
        disabled={busy}
        onClick={onRetry}
        className={`${btnPrimary} tap-press mt-5 min-h-11`}
      >
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        {busy ? "Retrying…" : "Tap to retry"}
      </button>
    </div>
  );
}

/**
 * Lightweight mobile touch pull-to-refresh wrapper.
 * Activates only when scrolled to the top and pulled downward with touch input.
 */
export function PullToRefresh({
  onRefresh,
  children,
}: {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
}) {
  const startY = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY > 2 || refreshing) {
      startY.current = null;
      return;
    }
    startY.current = e.touches[0]?.clientY ?? null;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current == null || refreshing) return;
    if (window.scrollY > 2) {
      startY.current = null;
      setPull(0);
      return;
    }
    const delta = (e.touches[0]?.clientY ?? startY.current) - startY.current;
    if (delta > 0) {
      setPull(Math.min(72, Math.round(delta * 0.45)));
    } else {
      setPull(0);
    }
  };

  const onTouchEnd = async () => {
    if (startY.current == null) return;
    startY.current = null;
    if (pull >= 48 && !refreshing) {
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setTimeout(() => {
          setRefreshing(false);
          setPull(0);
        }, 280);
      }
    } else {
      setPull(0);
    }
  };

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      {(pull > 12 || refreshing) && (
        <div
          aria-live="polite"
          className="flex items-center justify-center gap-2 overflow-hidden text-xs font-bold text-muted-foreground transition-transform duration-150"
          style={{ height: refreshing ? 40 : Math.max(0, pull * 0.55) }}
        >
          <RefreshCw className={`h-4 w-4 text-brand-red ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Refreshing…" : pull >= 48 ? "Release to refresh" : "Pull to refresh"}</span>
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * Ergonomic mobile bottom sheet (slides up cleanly, centered modal on desktop).
 */
export function MobileBottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button type="button" aria-label={`Close ${title}`} onClick={onClose} className="absolute inset-0" />
      <div className="animate-sheet-up pb-safe relative z-10 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border bg-card p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="tap-press grid h-11 w-11 place-items-center rounded-full hover:bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
