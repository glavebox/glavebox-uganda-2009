import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { toast } from "sonner";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const DISMISS_KEY = "gb-install-dismissed";

/** Registers the service worker (production only), offers install, and announces updates. */
export function PwaManager() {
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      if (localStorage.getItem(DISMISS_KEY)) return;
      setInstallEvt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", () => setInstallEvt(null));

    const inFrame = window.self !== window.top;
    if (import.meta.env.PROD && !inFrame && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then((reg) => {
        reg.addEventListener("updatefound", () => {
          const sw = reg.installing;
          sw?.addEventListener("statechange", () => {
            if (sw.state === "installed" && navigator.serviceWorker.controller) {
              toast("A new version of Glavebox is ready", {
                action: { label: "Refresh", onClick: () => { sw.postMessage("SKIP_WAITING"); window.location.reload(); } },
                duration: Infinity,
              });
            }
          });
        });
      }).catch(() => {});
    }

    const offline = () => toast.warning("You're offline. Browsing saved pages only.");
    const online = () => toast.success("Back online");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);

  if (!installEvt) return null;
  const dismiss = () => { localStorage.setItem(DISMISS_KEY, "1"); setInstallEvt(null); };

  return (
    <div role="dialog" aria-label="Install Glavebox" className="animate-rise fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-xl md:bottom-6 md:left-auto md:right-6 md:w-96">
      <img src="/icons/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 rounded-xl border" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Install the Glavebox app</p>
        <p className="text-xs text-muted-foreground">Faster shopping, right from your home screen.</p>
      </div>
      <button
        onClick={async () => { await installEvt.prompt(); await installEvt.userChoice; setInstallEvt(null); }}
        className="flex h-11 items-center gap-1.5 rounded-full bg-brand-red px-4 text-sm font-bold text-white"
      >
        <Download className="h-4 w-4" />Install
      </button>
      <button onClick={dismiss} aria-label="Dismiss" className="grid h-11 w-9 place-items-center text-muted-foreground"><X className="h-4 w-4" /></button>
    </div>
  );
}
