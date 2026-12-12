import { describe, expect, it } from "vitest";
import { capturedPayment, type ProviderPayment } from "@/lib/razorpay";
const paid: ProviderPayment = { id: "payment-1", order_id: "order-1", status: "captured", amount: 14000, currency: "INR" };
describe("payment-first customer orders", () => {
  it("requires a captured payment for the server-priced INR total", () => expect(capturedPayment(paid, "order-1", 14000)).toBe(true));
  it("does not accept an authorized or failed payment as paid", () => {
    expect(capturedPayment({ ...paid, status: "authorized" }, "order-1", 14000)).toBe(false);
    expect(capturedPayment({ ...paid, status: "failed" }, "order-1", 14000)).toBe(false);
  });
  it("rejects a different order, total, or currency", () => {
    expect(capturedPayment(paid, "order-2", 14000)).toBe(false);
    expect(capturedPayment(paid, "order-1", 13900)).toBe(false);
    expect(capturedPayment({ ...paid, currency: "USD" }, "order-1", 14000)).toBe(false);
  });
});
