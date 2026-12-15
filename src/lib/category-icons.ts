import { Baby, Dumbbell, Gamepad2, Home, Laptop, type LucideIcon, Package, Shirt, ShoppingBasket, Smartphone, Sparkles, Tv, Utensils, Watch, Car, BookOpen, HeartPulse } from "lucide-react";

const MAP: [RegExp, LucideIcon][] = [
  [/phone|mobile|tablet/, Smartphone],
  [/computer|laptop|tech/, Laptop],
  [/electronic|tv|audio/, Tv],
  [/fashion|cloth|apparel|wear/, Shirt],
  [/watch|jewel|accessor/, Watch],
  [/beauty|cosmetic|skin|hair/, Sparkles],
  [/health|pharm|wellness/, HeartPulse],
  [/home|furniture|decor|living/, Home],
  [/kitchen|appliance|cook/, Utensils],
  [/grocer|food|supermarket/, ShoppingBasket],
  [/baby|kid|toy/, Baby],
  [/sport|fitness|outdoor/, Dumbbell],
  [/gam/, Gamepad2],
  [/auto|car|motor/, Car],
  [/book|station|office/, BookOpen],
];

export function categoryIcon(slug: string): LucideIcon {
  const s = slug.toLowerCase();
  return MAP.find(([re]) => re.test(s))?.[1] ?? Package;
}
