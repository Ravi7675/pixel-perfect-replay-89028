import { describe, expect, it } from "vitest";
import { computeBill } from "@/lib/pricing";

describe("bill rules", () => {
  it("charges ₹30 delivery below ₹250", () => {
    expect(computeBill(249, null, 2).deliveryFee).toBe(30);
  });
  it("gives free delivery at ₹250 and above", () => {
    expect(computeBill(250, null, 2).deliveryFee).toBe(0);
  });
  it("adds ₹10 platform fee", () => {
    expect(computeBill(200, null, 2).platformFee).toBe(10);
  });
  it("TIFFIN50 gives 50% off capped at ₹60", () => {
    expect(computeBill(140, "TIFFIN50", 2).discount).toBe(60);
    expect(computeBill(130, "tiffin50", 2).discount).toBe(60);
    expect(computeBill(129, "TIFFIN50", 1).discount).toBe(60);
  });
  it("TIFFIN50 needs min ₹129", () => {
    const b = computeBill(128, "TIFFIN50", 2);
    expect(b.discount).toBe(0);
    expect(b.couponError).not.toBeNull();
  });
  it("TIFFIN50 only for first 2 delivered orders", () => {
    expect(computeBill(300, "TIFFIN50", 0).discount).toBe(0);
  });
  it("grand total adds it up", () => {
    expect(computeBill(200, "TIFFIN50", 2).grandTotal).toBe(200 - 60 + 30 + 10);
  });
});
