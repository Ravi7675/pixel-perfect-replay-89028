import { describe, expect, it } from "vitest";
import { canCancelOrder, cancellationRemaining, etaRemaining, kitchenConfirmationDelayed, kitchenHasAcceptedOrder, PREP_TIMES, type TimedOrder } from "@/lib/orderTiming";

const order: TimedOrder = { status: "Placed", created_at: "2026-12-10T10:00:00Z", scheduled_date: null, scheduled_time: null, meal_slot: null, prep_time_mins: 20, preparing_at: null, out_for_delivery_at: null };
describe("customer cancellation", () => {
  it("allows Deliver Now only before 120 seconds", () => {
    expect(cancellationRemaining(order, new Date("2026-12-10T10:00:01Z"))).toBe(119);
    expect(cancellationRemaining(order, new Date("2026-12-10T10:02:00Z"))).toBe(0);
  });
  it("closes cancellation when preparation starts", () => {
    expect(cancellationRemaining({ ...order, status: "Preparing" }, new Date("2026-12-10T10:00:01Z"))).toBe(0);
    expect(canCancelOrder({ ...order, status: "Preparing" }, new Date("2026-12-10T10:16:01Z"))).toBe(false);
  });
  it("reopens cancellation only after more than 15 minutes without kitchen acceptance", () => {
    expect(canCancelOrder(order, new Date("2026-12-10T10:02:01Z"))).toBe(false);
    expect(canCancelOrder(order, new Date("2026-12-10T10:15:00Z"))).toBe(false);
    expect(canCancelOrder(order, new Date("2026-12-10T10:15:00.001Z"))).toBe(true);
  });
  it("reopens a scheduled order delayed beyond its normal cancellation window", () => {
    const scheduled = { ...order, created_at: "2026-12-10T10:00:00Z", scheduled_date: "2026-12-10", scheduled_time: "11:00:00" };
    expect(cancellationRemaining(scheduled, new Date("2026-12-10T10:16:00Z"))).toBe(0);
    expect(canCancelOrder(scheduled, new Date("2026-12-10T10:16:00Z"))).toBe(true);
  });
  it("closes scheduled cancellation 60 minutes before delivery", () => {
    const scheduled = { ...order, scheduled_date: "2026-12-10", scheduled_time: "19:00:00" };
    expect(cancellationRemaining(scheduled, new Date("2026-12-10T12:29:00Z"))).toBe(60);
    expect(cancellationRemaining(scheduled, new Date("2026-12-10T12:30:01Z"))).toBe(0);
  });
});
describe("kitchen acceptance safeguard", () => {
  it("confirms Step 1 only after kitchen acceptance", () => {
    expect(kitchenHasAcceptedOrder({ status: "Placed" })).toBe(false);
    expect(kitchenHasAcceptedOrder({ status: "Preparing" })).toBe(true);
    expect(kitchenHasAcceptedOrder({ status: "Out for Delivery" })).toBe(true);
    expect(kitchenHasAcceptedOrder({ status: "Delivered" })).toBe(true);
    expect(kitchenHasAcceptedOrder({ status: "Cancelled" })).toBe(false);
  });
  it("flags a Placed order only after more than 15 minutes", () => {
    expect(kitchenConfirmationDelayed(order, new Date("2026-12-10T10:15:00Z"))).toBe(false);
    expect(kitchenConfirmationDelayed(order, new Date("2026-12-10T10:15:00.001Z"))).toBe(true);
  });
  it("stops flagging the order after the kitchen accepts it", () => {
    expect(kitchenConfirmationDelayed({ ...order, status: "Preparing" }, new Date("2026-12-10T10:16:00Z"))).toBe(false);
  });
});
describe("live stage estimates", () => {
  it("defaults to 2 minutes confirmation, 20 preparation and 15 delivery", () => {
    expect(etaRemaining(order, new Date(order.created_at))).toBe(37 * 60);
  });
  it("supports exactly the kitchen's four preparation choices", () => {
    expect([...PREP_TIMES]).toEqual([15, 20, 30, 45]);
  });
  it("updates ETA from the selected preparation time and stage start", () => {
    expect(etaRemaining({ ...order, status: "Preparing", prep_time_mins: 45, preparing_at: "2026-12-10T10:02:00Z" }, new Date("2026-12-10T10:12:00Z"))).toBe(50 * 60);
  });
  it("uses 15 minutes from pickup and finishes at delivery", () => {
    expect(etaRemaining({ ...order, status: "Out for Delivery", out_for_delivery_at: "2026-12-10T10:22:00Z" }, new Date("2026-12-10T10:27:00Z"))).toBe(10 * 60);
    expect(etaRemaining({ ...order, status: "Delivered" }, new Date(order.created_at))).toBe(0);
  });
});