import { describe, expect, it } from "vitest";
import { dishMatches, matchesKitchen, rememberSearch, smileyForDate } from "@/lib/foodSearch";

const idli = { name: "Idli Vada Combo", price: 100, is_veg: true, description: "Steamed idli" };
const chicken = { name: "Chicken Biryani", price: 200, is_veg: false, description: "Spicy" };
describe("food discovery rules", () => {
  it("matches light food for fever to light dishes, not spicy biryani", () => {
    expect(dishMatches(idli, "light food for fever")).toBe(true);
    expect(dishMatches(chicken, "light food for fever")).toBe(false);
  });
  it("enforces dinner under 120 and the strict price boundary", () => {
    expect(dishMatches(idli, "dinner under 120")).toBe(true);
    expect(dishMatches({ ...idli, price: 120 }, "dinner under 120")).toBe(false);
  });
  it("matches less spicy lunch conservatively", () => {
    expect(dishMatches(idli, "less spicy lunch")).toBe(true);
    expect(dishMatches(chicken, "less spicy lunch")).toBe(false);
  });
  it("hides non-veg-only kitchens but includes mixed kitchens in Veg Mode", () => {
    const k = { name: "Kitchen", cuisine: "Indian", dishes: [chicken] };
    expect(matchesKitchen(k, "", true).show).toBe(false);
    expect(matchesKitchen({ ...k, dishes: [idli, chicken] }, "", true).show).toBe(true);
    expect(matchesKitchen({ ...k, dishes: [idli, chicken] }, "Biryani", true).show).toBe(false);
    expect(matchesKitchen(k, "Biryani", false).show).toBe(true);
  });
  it("supports named categories and Under ₹250", () => {
    expect(dishMatches(idli, "South Indian Meals")).toBe(true);
    expect(dishMatches(chicken, "Under ₹250")).toBe(true);
    expect(dishMatches({ ...chicken, price: 250 }, "Under ₹250")).toBe(false);
  });
  it("deduplicates recent searches and caps the list at eight", () => {
    expect(rememberSearch(["paneer", "Pizza"], "Paneer")).toEqual(["Paneer", "Pizza"]);
    expect(rememberSearch(Array.from({ length: 8 }, (_, i) => String(i)), "new")).toHaveLength(8);
  });
  it("maps all seven local weekdays to the requested smileys", () => {
    expect(Array.from({ length: 7 }, (_, day) => smileyForDate(new Date(2026, 11, 13 + day)))).toEqual(["🥳", "😊", "😉", "😄", "🤩", "😎", "🤗"]);
  });
});