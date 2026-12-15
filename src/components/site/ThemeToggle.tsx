import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePref } from "@/hooks/use-theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolved, setPref } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setPref(next)}
      aria-label={`Switch to ${next} theme`}
      className={`grid h-11 w-11 place-items-center rounded-full transition hover:bg-secondary ${className}`}
    >
      {resolved === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

const OPTIONS: { v: ThemePref; label: string; icon: typeof Sun }[] = [
  { v: "light", label: "Light", icon: Sun },
  { v: "dark", label: "Dark", icon: Moon },
  { v: "system", label: "System", icon: Monitor },
];

export function ThemeSegmented() {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full border border-current/15 p-1">
      {OPTIONS.map(({ v, label, icon: I }) => (
        <button
          key={v}
          role="radio"
          aria-checked={pref === v}
          onClick={() => setPref(v)}
          className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${pref === v ? "bg-brand-red text-white" : "opacity-75 hover:opacity-100"}`}
        >
          <I className="h-3.5 w-3.5" />{label}
        </button>
      ))}
    </div>
  );
}
