import { describe, expect, it } from "vitest";
import { greetingsFor } from "@/lib/greetings";
import { LANGUAGES, mealAlertCopy, mealNudgeKey, mealPeriod, parseLanguage } from "@/lib/mealLanguages";

describe("preferred meal language", () => {
  it("accepts only the five supported choices", () => {
    for (const option of LANGUAGES) expect(parseLanguage(option.code)).toBe(option.code);
    expect(parseLanguage("fr")).toBeNull();
    expect(parseLanguage(undefined)).toBeNull();
  });
  it.each(LANGUAGES)("personalizes all meal windows in $code", ({ code }) => {
    for (const hour of [8, 13, 17, 20, 2]) {
      const lines = greetingsFor(new Date(2026, 11, 17, hour), "Ravi", code);
      expect(lines.length).toBeGreaterThan(1);
      expect(lines.every(line => line.includes("Ravi") && !line.includes("{name}"))).toBe(true);
      if (code !== "en") expect(lines[0]).not.toBe(greetingsFor(new Date(2026, 11, 17, hour), "Ravi")[0]);
    }
    expect(mealAlertCopy[code].body).toContain("{name}");
    expect(greetingsFor(new Date(2026, 11, 20, 13), "Ravi", code)).not.toEqual(greetingsFor(new Date(2026, 11, 17, 13), "Ravi", code));
  });
  it("nudges only on entering a meal window, not during repeats or quiet hours", () => {
    const at = (hour: number, minute: number) => new Date(2026, 11, 17, hour, minute);
    expect(mealNudgeKey(at(7, 29), at(7, 30))).toBe("2026-11-17-breakfast");
    expect(mealNudgeKey(at(8, 0), at(8, 1))).toBeNull();
    expect(mealNudgeKey(at(10, 59), at(11, 0))).toBeNull();
    expect(mealPeriod(at(12, 0))).toBe("lunch");
    expect(mealPeriod(new Date(2026, 11, 20, 13))).toBe("sunday");
  });
});