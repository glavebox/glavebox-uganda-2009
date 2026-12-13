import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sparkles, Leaf, Sun } from "lucide-react";
import { activeSeasons, SEASONS, type Season, type SeasonId } from "@/lib/seasons";

type Mode = "automatic" | "standard" | SeasonId;
const SeasonContext = createContext<{ seasons: Season[]; mode: Mode; setMode: (mode: Mode) => void }>({ seasons: [], mode: "automatic", setMode: () => {} });

export function SeasonalProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("automatic");
  const [automatic, setAutomatic] = useState<Season[]>([]);
  useEffect(() => {
    const update = () => setAutomatic(activeSeasons(new Date()));
    update();
    const interval = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", update); };
  }, []);
  const seasons = mode === "automatic" ? automatic : mode === "standard" ? [] : SEASONS.filter((s) => s.id === mode);
  const theme = seasons.length > 1 ? "together" : seasons[0]?.id ?? "standard";
  return <SeasonContext.Provider value={{ seasons, mode, setMode }}><div data-season={theme} className="seasonal-shell min-h-screen">{children}</div></SeasonContext.Provider>;
}

export function SeasonalBanner() {
  const { seasons, mode } = useContext(SeasonContext);
  if (!seasons.length) return null;
  const estimated = seasons.some((s) => s.faith === "islamic");
  return (
    <section aria-label="Seasonal greeting" className="seasonal-banner border-b">
      <div className="mx-auto grid max-w-[1440px] gap-2 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <Sparkles className="h-4 w-4" aria-hidden />
          <span>{seasons.map((s) => s.name).join(" & ")} · {mode === "automatic" ? "Seasonal appearance" : "Design preview"}</span>
        </div>
        <p className="text-sm font-semibold">{seasons.map((s) => s.greeting).join(" · ")}</p>
        {estimated && <p className="text-xs">Calendar estimate only. Uganda’s moon-sighting announcements determine Ramadan and Eid observance dates.</p>}
      </div>
    </section>
  );
}

export function SeasonalHero() {
  const { seasons } = useContext(SeasonContext);
  if (!seasons.length) return null;
  const Icon = seasons.length > 1 ? Sparkles : seasons[0]?.faith === "islamic" ? Moon : seasons[0]?.id === "easter" ? Sun : Leaf;
  return <div className="seasonal-hero-note mt-5 rounded-xl border p-3">
    <div className="flex items-center gap-2 text-xs font-bold"><Icon className="h-4 w-4 shrink-0" aria-hidden />{seasons.map((s) => s.name).join(" & ")}</div>
    <p className="mt-1 text-xs leading-relaxed">{seasons.map((s) => s.detail).join(" ")}</p>
  </div>;
}

export function SeasonalControls() {
  const { mode, setMode } = useContext(SeasonContext);
  return <div className="mt-5 max-w-xs">
    <label htmlFor="seasonal-appearance" className="mb-2 block text-xs font-semibold">Store appearance</label>
    <select id="seasonal-appearance" value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-card-foreground">
      <option value="automatic">Automatic · Kampala calendar</option>
      <option value="standard">Standard Glavebox</option>
      {SEASONS.map((s) => <option key={s.id} value={s.id}>Preview: {s.name}</option>)}
    </select>
    <p className="mt-2 text-xs opacity-75">Changes colours and greetings only, never prices or delivery. Your choice applies to this visit.</p>
  </div>;
}