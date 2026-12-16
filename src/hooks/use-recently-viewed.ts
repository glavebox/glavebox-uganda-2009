import { useCallback, useEffect, useState } from "react";

const RECENT_KEY = "gb-recently-viewed-v1";
const MAX_RECENT = 8;

function readRecentIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewedProduct(productId: string) {
  if (typeof window === "undefined" || !productId) return;
  try {
    const prev = readRecentIds().filter((id) => id !== productId);
    localStorage.setItem(RECENT_KEY, JSON.stringify([productId, ...prev].slice(0, MAX_RECENT)));
  } catch {
    // ignore storage quota issues
  }
}

export function useRecentlyViewedIds() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    setIds(readRecentIds());
  }, []);

  const refresh = useCallback(() => {
    setIds(readRecentIds());
  }, []);

  return { ids, refresh };
}
