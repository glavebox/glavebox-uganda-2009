import { useEffect } from "react";
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { usePwa } from "@/hooks/use-pwa";

/** Registers the service worker, supports universal iOS & Android PWA installation, and announces updates. */
export function PwaManager() {
  const {
    platform,
    isInstalled,
    canNativePrompt,
    popupOpen,
    guideOpen,
    dismissPopup,
    closeInstallDialog,
    triggerInstall,
  } = usePwa();

  useEffect(() => {
    const inFrame = window.self !== window.top;
    if ("serviceWorker" in navigator && !inFrame) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          reg.addEventListener("updatefound", () => {
            const sw = reg.installing;
            sw?.addEventListener("statechange", () => {
              if (sw.state === "installed" && navigator.serviceWorker.controller) {
                toast("A new version of Glavebox is ready", {
                  action: {
                    label: "Refresh",
                    onClick: () => {
                      sw.postMessage("SKIP_WAITING");
                      window.location.reload();
                    },
                  },
                  duration: Infinity,
                });
              }
            });
          });
        })
        .catch(() => {});
    }

    const offline = () => toast.warning("You're offline. Browsing saved pages only.");
    const online = () => toast.success("Back online");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);

  if (isInstalled) return null;

  return (
    <>
      {/* Non-intrusive mobile install popup (iOS + Android) */}
      {popupOpen && (
        <div
          role="dialog"
          aria-label="Install Glavebox"
          className="animate-rise fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-xl md:bottom-6 md:left-auto md:right-6 md:w-96"
        >
          <img src="/icons/icon-192.png" alt="Glavebox" width={44} height={44} className="h-11 w-11 rounded-xl border" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Install the Glavebox app</p>
            <p className="text-xs text-muted-foreground">
              {platform === "ios"
                ? "Add to your iPhone or iPad Home Screen for instant access."
                : "Faster shopping, right from your home screen."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void triggerInstall()}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-brand-red px-4 text-sm font-bold text-white"
          >
            <Download className="h-4 w-4" /> Install
          </button>
          <button
            type="button"
            onClick={dismissPopup}
            aria-label="Dismiss"
            className="grid h-11 w-9 shrink-0 place-items-center text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Visual Install Guide Modal (iOS Safari + Android / Desktop fallback) */}
      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Install Glavebox App">
          <div className="animate-rise w-full max-w-md rounded-3xl border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src="/icons/icon-192.png" alt="Glavebox" width={48} height={48} className="h-12 w-12 rounded-2xl border" />
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight">Install Glavebox App</h2>
                  <p className="text-xs text-muted-foreground">Shop · Discover · Grow — right from your home screen</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={closeInstallDialog}
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {platform === "ios" ? (
              <div className="mt-5 space-y-3 rounded-2xl bg-secondary/70 p-4 text-sm">
                <p className="font-bold">How to install on iPhone & iPad (Safari):</p>
                <ol className="space-y-2.5 text-xs leading-relaxed">
                  <li className="flex items-center gap-2.5">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">1</span>
                    <span>
                      Tap the <Share className="mx-0.5 inline h-4 w-4 text-brand-blue" /> <b>Share</b> button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">2</span>
                    <span>
                      Scroll down and tap <PlusSquare className="mx-0.5 inline h-4 w-4 text-brand-blue" /> <b>Add to Home Screen</b>.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">3</span>
                    <span>
                      Tap <b>Add</b> in the top right corner to launch Glavebox like a native app.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-5 space-y-3 rounded-2xl bg-secondary/70 p-4 text-sm">
                <p className="font-bold">
                  {platform === "android" ? "How to install on Android:" : "How to install on your browser:"}
                </p>
                {canNativePrompt ? (
                  <button
                    type="button"
                    onClick={() => void triggerInstall()}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-red px-5 text-sm font-bold text-white"
                  >
                    <Download className="h-4 w-4" /> Install Glavebox Now
                  </button>
                ) : (
                  <ol className="space-y-2.5 text-xs leading-relaxed">
                    <li className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">1</span>
                      <span>
                        Tap your browser menu (<MoreVertical className="inline h-3.5 w-3.5" /> in Chrome or <Smartphone className="inline h-3.5 w-3.5" /> address bar install icon).
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">2</span>
                      <span>
                        Choose <b>Install app</b> or <b>Add to Home screen</b>.
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">3</span>
                      <span>Confirm to add the Glavebox icon to your apps.</span>
                    </li>
                  </ol>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={closeInstallDialog}
              className="mt-4 w-full rounded-full border py-2.5 text-sm font-bold hover:bg-secondary"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
