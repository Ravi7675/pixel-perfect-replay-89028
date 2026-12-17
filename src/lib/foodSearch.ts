export const ROLLING_SEARCHES = ["Paneer", "Biryani", "Pizza", "Burger", "Homestyle Thali"];
export const WEEKDAY_SMILEYS = ["🥳", "😊", "😉", "😄", "🤩", "😎", "🤗"];
export function smileyForDate(date: Date) { return WEEKDAY_SMILEYS[date.getDay()] ?? "😊"; }

export const SICK_DAY_NOTE = "Sick-Day Care: Zero spice, soft cooked, leave silently at gate";
export function normalizeFood(text: string) {
  return text.toLowerCase().replace(/\bbiriyani\b/g, "biryani").replace(/\bidly\b/g, "idli").replace(/\bdosai\b/g, "dosa").replace(/[^a-z0-9₹.]+/g, " ").trim();
}
export function sickDayDish(dish: { name: string }) {
  return /\b(khichdi|curd rice|idli|rasam|pongal)\b/.test(normalizeFood(dish.name));
}
export interface SearchDish { name: string; price: number; is_veg: boolean; description?: string | null }
export function cravingIntent(query: string) {
  const text = normalizeFood(query);
  const amount = /(?:under|below|less than)\s*(?:₹|rs\.?\s*)?(\d+)/.exec(text);
  const light = /\b(light|fever|unwell|comfort|less spicy|mild)\b/.test(text);
  const smart = Boolean(amount || light || /\b(lunch|dinner|breakfast)\b/.test(text));
  const cleaned = text.replace(/(?:under|below|less than)\s*(?:₹|rs\.?\s*)?\d+/g, "")
    .replace(/\b(light|food|for|fever|unwell|comfort|less spicy|mild|lunch|dinner|breakfast|homestyle|home-style|some|want|i|a|please|and)\b/g, " ").trim();
  return { text, maxPrice: amount?.[1] ? Number(amount[1]) : null, light, smart, cleaned };
}

export function dishMatches(dish: SearchDish, query: string) {
  const intent = cravingIntent(query);
  if (intent.maxPrice !== null && dish.price >= intent.maxPrice) return false;
  const text = normalizeFood(`${dish.name} ${dish.description ?? ""}`);
  if (intent.light && (!/\b(idli|khichdi|dal|pappu|curd|steamed|rice|chawal)\b/.test(text) || /\b(spicy|chilli|mutton|biryani)\b/.test(text))) return false;
  if (!intent.cleaned) return true;
  if (intent.cleaned === "south indian meals") return /south|idli|dosa|vada|bisi|pappu|annam/.test(text);
  if (intent.cleaned === "north indian thali") return /thali|rajma|paratha/.test(text);
  if (intent.cleaned === "parotta") return /parotta|paratha/.test(text);
  const words = intent.cleaned.split(/\s+/);
  // A generic Biriyani listing may omit the spoken chicken qualifier, but never match a named alternative meat.
  return words.every((word) => text.includes(word) || (word === "chicken" && text.includes("biryani") && !/\b(mutton|egg|veg|vegetable|prawn|fish)\b/.test(text)));

}

export function matchesKitchen<D extends SearchDish>(kitchen: { name: string; cuisine: string; dishes: D[] }, query: string, vegMode: boolean, sickDay = false) {
  const dishes = kitchen.dishes.filter((d) => (!vegMode || d.is_veg) && (!sickDay || sickDayDish(d)));
  const intent = cravingIntent(query);
  const matchDishes = query.trim() || sickDay ? dishes.filter((d) => dishMatches(d, query)) : [];
  const kitchenMatch = !intent.smart && normalizeFood(`${kitchen.name} ${kitchen.cuisine}`).includes(normalizeFood(query));
  return { matchDishes, show: (!(vegMode || sickDay) || dishes.length > 0) && (!query.trim() || kitchenMatch || matchDishes.length > 0) };
}

export function rememberSearch(previous: string[], query: string) {
  const term = query.trim().slice(0, 100);
  return term ? [term, ...previous.filter((q) => q.toLowerCase() !== term.toLowerCase())].slice(0, 8) : previous;
}