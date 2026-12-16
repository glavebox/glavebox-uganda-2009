import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type PwaPlatform = "ios" | "android" | "desktop";

const DISMISS_AT_KEY = "gb-install-dismissed-at";
const INSTALLED_KEY = "gb-pwa-installed";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function detectPlatform(): PwaPlatform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  const isIpadTouch =
    typeof document !== "undefined" &&
    /Macintosh/i.test(ua) &&
    "ontouchend" in document;
  if (/iPhone|iPad|iPod/i.test(ua) || isIpadTouch) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

const APP_MODE_KEY = "gb-app-mode";

export const APP_BOOT_SCRIPT = `(function(){try{var q=location.search,s=sessionStorage;if(/[?&]source=pwa\\b/.test(q)){s.setItem("${APP_MODE_KEY}","1");}else if(/[?&]source=site\\b/.test(q)){s.removeItem("${APP_MODE_KEY}");}if(window.matchMedia("(display-mode:standalone)").matches||window.matchMedia("(display-mode:fullscreen)").matches||window.navigator.standalone===true||s.getItem("${APP_MODE_KEY}")==="1"){document.documentElement.classList.add("is-app-standalone");}}catch(e){}})();`;

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const params = new URLSearchParams(window.location.search);
  const src = params.get("source");
  if (src === "pwa") {
    try {
      sessionStorage.setItem(APP_MODE_KEY, "1");
    } catch {
      // ignore
    }
  } else if (src === "site") {
    try {
      sessionStorage.removeItem(APP_MODE_KEY);
    } catch {
      // ignore
    }
  }
  let storedAppMode = false;
  try {
    storedAppMode = sessionStorage.getItem(APP_MODE_KEY) === "1";
  } catch {
    storedAppMode = false;
  }
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    window.matchMedia?.("(display-mode: fullscreen)")?.matches === true ||
    window.matchMedia?.("(display-mode: minimal-ui)")?.matches === true ||
    nav.standalone === true ||
    storedAppMode
  );
}

interface PwaContextValue {
  platform: PwaPlatform;
  isStandalone: boolean;
  isInstalled: boolean;
  canNativePrompt: boolean;
  popupOpen: boolean;
  guideOpen: boolean;
  openInstallDialog: () => void;
  closeInstallDialog: () => void;
  dismissPopup: () => void;
  triggerInstall: () => Promise<boolean>;
}

const PwaContext = createContext<PwaContextValue>({
  platform: "desktop",
  isStandalone: false,
  isInstalled: false,
  canNativePrompt: false,
  popupOpen: false,
  guideOpen: false,
  openInstallDialog: () => {},
  closeInstallDialog: () => {},
  dismissPopup: () => {},
  triggerInstall: async () => false,
});

export function PwaProvider({ children }: { children: ReactNode }) {
  const [platform, setPlatform] = useState<PwaPlatform>("desktop");
  const [isStandalone, setIsStandalone] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<InstallPromptEvent | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const detected = detectPlatform();
    const standalone = detectStandalone();
    const storedInstalled = localStorage.getItem(INSTALLED_KEY) === "1";
    setPlatform(detected);
    setIsStandalone(standalone);
    setIsInstalled(standalone || storedInstalled);
    document.documentElement.classList.toggle("is-app-standalone", standalone);

    if (standalone) {
      localStorage.setItem(INSTALLED_KEY, "1");
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as InstallPromptEvent);
    };

    const onAppInstalled = () => {
      localStorage.setItem(INSTALLED_KEY, "1");
      setIsInstalled(true);
      setDeferredPrompt(null);
      setPopupOpen(false);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
    const onModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setIsStandalone(true);
        setIsInstalled(true);
        document.documentElement.classList.add("is-app-standalone");
        localStorage.setItem(INSTALLED_KEY, "1");
      }
    };
    mediaQuery?.addEventListener?.("change", onModeChange);

    // Show automatic non-intrusive popup on mobile (iOS & Android) or installable browsers after short engagement
    const dismissedAt = Number(localStorage.getItem(DISMISS_AT_KEY) || "0");
    const recentlyDismissed = dismissedAt > 0 && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;
    const bannerDisabled = localStorage.getItem("gb-install-disabled") === "1";
    const isAdminRoute = window.location.pathname.startsWith("/admin");

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!standalone && !storedInstalled && !recentlyDismissed && !bannerDisabled && !isAdminRoute && (detected === "ios" || detected === "android")) {
      timer = setTimeout(() => {
        setPopupOpen(true);
      }, 6500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
      mediaQuery?.removeEventListener?.("change", onModeChange);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const dismissPopup = useCallback(() => {
    localStorage.setItem(DISMISS_AT_KEY, String(Date.now()));
    setPopupOpen(false);
  }, []);

  const closeInstallDialog = useCallback(() => {
    setGuideOpen(false);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          localStorage.setItem(INSTALLED_KEY, "1");
          setIsInstalled(true);
          setPopupOpen(false);
          setGuideOpen(false);
          setDeferredPrompt(null);
          return true;
        }
      } catch {
        // Fallback to manual instructions
      }
    }
    setPopupOpen(false);
    setGuideOpen(true);
    return false;
  }, [deferredPrompt]);

  const openInstallDialog = useCallback(() => {
    if (deferredPrompt) {
      void triggerInstall();
    } else {
      setPopupOpen(false);
      setGuideOpen(true);
    }
  }, [deferredPrompt, triggerInstall]);

  return (
    <PwaContext.Provider
      value={{
        platform,
        isStandalone,
        isInstalled,
        canNativePrompt: Boolean(deferredPrompt),
        popupOpen,
        guideOpen,
        openInstallDialog,
        closeInstallDialog,
        dismissPopup,
        triggerInstall,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
