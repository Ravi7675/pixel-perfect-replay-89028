import { describe, expect, it } from "vitest";
import { DELIVERY_TIMES, timeAvailable, paymentForSchedule, scheduleDate } from "@/lib/deliverySchedule";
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
  it("offers 30-minute windows from 7 AM through tonight’s 2:30 AM", () => {
    expect(DELIVERY_TIMES).toHaveLength(40);
    expect(DELIVERY_TIMES[0]).toBe("07:00");
    expect(DELIVERY_TIMES[1]).toBe("07:30");
    expect(DELIVERY_TIMES.at(-1)).toBe("02:30");
  });
  it("requires today's times to be at least 45 minutes ahead", () => {
    expect(timeAvailable("2026-12-10", "10:00", now)).toBe(false);
    expect(timeAvailable("2026-12-10", "10:30", now)).toBe(true);
  });
  it("accepts tomorrow only within the allowed range and interval", () => {
    expect(timeAvailable("2026-12-11", "07:00", now)).toBe(true);
    expect(timeAvailable("2026-12-11", "06:45", now)).toBe(false);
    expect(timeAvailable("2026-12-11", "23:15", now)).toBe(false);
    expect(timeAvailable("2026-12-11", "13:10", now)).toBe(false);
    expect(timeAvailable("2026-12-12", "13:15", now)).toBe(false);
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