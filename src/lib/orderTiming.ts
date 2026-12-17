import { slotStart } from "@/lib/deliverySchedule";
import { useEffect, useState } from "react";

export const PREP_TIMES = [15, 20, 30, 45] as const;
export type TimedOrder = {
  status: string; created_at: string; scheduled_date: string | null;
  scheduled_time: string | null; meal_slot: string | null; prep_time_mins: number;
  preparing_at: string | null; out_for_delivery_at: string | null;
};
export function useOrderClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  return now;
}
export const KITCHEN_CONFIRMATION_LIMIT_MS = 15 * 60 * 1000;
export function kitchenConfirmationDelayed(order: Pick<TimedOrder, "status" | "created_at">, now: Date) {
  return order.status === "Placed" && now.getTime() - new Date(order.created_at).getTime() > KITCHEN_CONFIRMATION_LIMIT_MS;
}
export function scheduledInstant(order: Pick<TimedOrder, "scheduled_date" | "scheduled_time" | "meal_slot">) {
  const legacy: Record<string, string> = { breakfast: "08:00", lunch: "12:30", dinner: "19:30" };
  const time = order.scheduled_time ?? legacy[order.meal_slot ?? ""];
  return order.scheduled_date && time ? slotStart(order.scheduled_date, time) : null;
}
export function cancellationRemaining(order: TimedOrder, now: Date) {
  if (order.status !== "Placed") return 0;
  const scheduled = scheduledInstant(order);
  const deadline = scheduled === null ? new Date(order.created_at).getTime() + 120000 : scheduled - 3600000;
  return Math.max(0, Math.ceil((deadline - now.getTime()) / 1000));
}
export function canCancelOrder(order: TimedOrder, now: Date) {
  return cancellationRemaining(order, now) > 0 || kitchenConfirmationDelayed(order, now);
}
export function kitchenHasAcceptedOrder(order: Pick<TimedOrder, "status">) {
  return ["Preparing", "Out for Delivery", "Delivered"].includes(order.status);
}
export function countdown(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}
export function etaRemaining(order: TimedOrder, now: Date) {
  if (order.status === "Delivered" || order.status === "Cancelled") return 0;
  const scheduled = scheduledInstant(order);
  let target = scheduled ?? new Date(order.created_at).getTime() + (2 + order.prep_time_mins + 15) * 60000;
  if (order.status === "Preparing") target = Math.max(scheduled ?? 0, new Date(order.preparing_at ?? order.created_at).getTime() + (order.prep_time_mins + 15) * 60000);
  if (order.status === "Out for Delivery") target = Math.max(scheduled ?? 0, new Date(order.out_for_delivery_at ?? order.created_at).getTime() + 15 * 60000);
  return Math.max(0, Math.ceil((target - now.getTime()) / 1000));
}
export function cancellationClosedMessage(order: Pick<TimedOrder, "status" | "scheduled_date">) {
  if (order.status === "Placed") return order.scheduled_date ? "Scheduled cancellation window closed (Order locked for kitchen prep)" : "2-minute cancellation window closed (Order locked for kitchen prep)";
  return "Kitchen has started preparing your fresh meal — cancellation is closed";
}
