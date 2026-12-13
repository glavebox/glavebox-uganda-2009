// Islamic civil dates are estimates, never a Uganda moon-sighting announcement.
export type SeasonId = "advent" | "christmas" | "lent" | "good-friday" | "easter" | "ramadan" | "eid-fitr" | "eid-adha";
export type Season = { id: SeasonId; name: string; greeting: string; detail: string; faith: "christian" | "islamic" };
export const SEASONS: Season[] = [
  { id: "advent", name: "Advent", greeting: "A season of hope and preparation", detail: "Warm wishes to everyone preparing for Christmas.", faith: "christian" },
  { id: "christmas", name: "Christmas", greeting: "Merry Christmas", detail: "Wishing those celebrating peace, joy and time with loved ones.", faith: "christian" },
  { id: "lent", name: "Lent", greeting: "A time for reflection and kindness", detail: "Warm wishes to everyone observing Lent.", faith: "christian" },
  { id: "good-friday", name: "Good Friday", greeting: "A moment of quiet reflection", detail: "With respect for everyone observing Good Friday and Holy Saturday.", faith: "christian" },
  { id: "easter", name: "Easter", greeting: "Happy Easter", detail: "Wishing those celebrating hope, peace and renewal.", faith: "christian" },
  { id: "ramadan", name: "Ramadan", greeting: "Ramadan Mubarak", detail: "Wishing those observing a peaceful month of reflection and generosity.", faith: "islamic" },
  { id: "eid-fitr", name: "Eid al-Fitr", greeting: "Eid Mubarak", detail: "Warm wishes for a joyful Eid al-Fitr with family and community.", faith: "islamic" },
  { id: "eid-adha", name: "Eid al-Adha", greeting: "Eid Mubarak", detail: "Wishing those celebrating peace, generosity and togetherness.", faith: "islamic" },
];

const DAY = 86_400_000;
export function kampalaDay(date: Date): Date {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return new Date(Date.UTC(value("year"), value("month") - 1, value("day")));
}

// Gregorian computus: Easter changes every year, unlike Christmas.
export function westernEaster(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const sum = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(sum / 31) - 1, sum % 31 + 1));
}

export function activeSeasons(now: Date): Season[] {
  const day = kampalaDay(now), year = day.getUTCFullYear(), time = day.getTime();
  const easter = westernEaster(year).getTime();
  const christmas = Date.UTC(year, 11, 25);
  const beforeChristmas = new Date(christmas - DAY);
  const advent = christmas - ((beforeChristmas.getUTCDay() + 1) + 21) * DAY;
  const ids: SeasonId[] = [];
  if (time >= advent && time < christmas) ids.push("advent");
  if (time >= christmas && time <= Date.UTC(year, 11, 31) || time <= Date.UTC(year, 0, 5)) ids.push("christmas");
  if (time >= easter - 46 * DAY && time < easter - 2 * DAY) ids.push("lent");
  if (time >= easter - 2 * DAY && time < easter) ids.push("good-friday");
  // A compact storefront celebration: Easter Sunday through the following Sunday.
  if (time >= easter && time <= easter + 7 * DAY) ids.push("easter");
  const islamic = new Intl.DateTimeFormat("en-u-ca-islamic-civil", { timeZone: "Africa/Kampala", month: "numeric", day: "numeric" }).formatToParts(now);
  const month = Number(islamic.find((p) => p.type === "month")?.value);
  const date = Number(islamic.find((p) => p.type === "day")?.value);
  if (month === 9) ids.push("ramadan");
  if (month === 10 && date <= 3) ids.push("eid-fitr");
  if (month === 12 && date >= 10 && date <= 13) ids.push("eid-adha");
  return ids.flatMap((id) => SEASONS.filter((season) => season.id === id));
}