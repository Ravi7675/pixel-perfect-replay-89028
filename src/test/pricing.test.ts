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
  it("TIFFIN50 rejects after two non-cancelled orders", () => {
    expect(computeBill(300, "TIFFIN50", 0).discount).toBe(0);
    expect(computeBill(300, "TIFFIN50", 0).couponError).toBe("TIFFIN50 is valid only on your first 2 orders");
  });
  it("grand total adds it up", () => {
    expect(computeBill(200, "TIFFIN50", 2).grandTotal).toBe(200 - 60 + 30 + 10);
  });
  it("adds a separate ₹10 COD Handling Fee for Deliver Now COD", () => {
    const bill = computeBill(200, null, 2, "cod");
    expect(bill.codHandlingFee).toBe(10);
    expect(bill.platformFee).toBe(10);
    expect(bill.grandTotal).toBe(250);
  });
  it("online payment skips COD fee but retains ₹10 platform fee", () => {
    const bill = computeBill(200, null, 2, "razorpay");
    expect(bill.codHandlingFee).toBe(0);
    expect(bill.platformFee).toBe(10);
    expect(bill.grandTotal).toBe(240);
  });
});
