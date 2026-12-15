import { describe, expect, it } from "vitest";
import { firstName, greetingsFor } from "@/lib/greetings";

const at = (day: number, h: number, m: number) => new Date(2026, 11, 13 + day, h, m); // Dec 13 2026 = Sunday

describe("header greetings", () => {
  it("uses first name or Foodie", () => {
    expect(firstName("Ravi Varma")).toBe("Ravi");
    expect(firstName(undefined)).toBe("Foodie");
  });
  it("nudges breakfast from 7:30 to 11 AM", () => {
    expect(greetingsFor(at(1, 7, 30), "Ravi").join()).toMatch(/idli|dosa/i);
    expect(greetingsFor(at(1, 7, 29), "Ravi").join()).not.toMatch(/idli|dosa/i);
  });
  it("shows the Sunday biryani lunch line and weekday thali", () => {
    expect(greetingsFor(at(0, 13, 0), "Ravi")).toContain("Hey Ravi, your Sunday Biryani is waiting!");
    expect(greetingsFor(at(2, 13, 0), "Ravi").join()).toMatch(/thali/);
  });
  it("mentions burgers & pizzas in the evening and comfort dinner at night", () => {
    expect(greetingsFor(at(3, 18, 29), "Ravi").join()).toMatch(/burger.*pizza|pizza.*burger/i);
    expect(greetingsFor(at(3, 22, 29), "Ravi").join()).toMatch(/dinner/i);
  });
});
