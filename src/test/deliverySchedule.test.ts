import { describe, expect, it } from "vitest";
import { MEAL_SLOTS, paymentForSchedule, scheduleDate, slotAvailable } from "@/lib/deliverySchedule";
import { appendPreference, HOMESTYLE_PREFERENCES, GATE_DROP_NOTE } from "@/lib/orderPreferences";

describe("delivery schedules", () => {
  const now = new Date("2026-12-10T04:00:00Z");
  it("offers Today and Tomorrow in India", () => {
    expect(scheduleDate("today", now)).toBe("2026-12-10");
    expect(scheduleDate("tomorrow", now)).toBe("2026-12-11");
  });
  it("requires online payment for scheduled meals", () => {
    expect(paymentForSchedule(true, "cod")).toBe("razorpay");
    expect(paymentForSchedule(false, "cod")).toBe("cod");
  });
  it("uses the three exact meal windows", () => {
    expect(MEAL_SLOTS.map((m) => m.label)).toEqual(["Breakfast: 8:00–9:00 AM", "Lunch: 12:30–1:30 PM", "Dinner: 7:30–8:30 PM"]);
  });
  it("does not accept an elapsed meal slot", () => {
    expect(slotAvailable("2026-12-10", "breakfast", now)).toBe(false);
    expect(slotAvailable("2026-12-10", "lunch", now)).toBe(true);
  });
});
describe("homestyle preferences", () => {
  for (const preference of HOMESTYLE_PREFERENCES) {
    it(`appends ${preference} to existing cooking notes once`, () => {
      expect(appendPreference("Please pack carefully", preference)).toBe(`Please pack carefully, ${preference}`);
      expect(appendPreference(preference, preference)).toBe(preference);
    });
  }
  it("gate drop explicitly requires no call", () => {
    expect(GATE_DROP_NOTE).toBe("Leave with PG Security / Office Reception — no call needed");
  });
});