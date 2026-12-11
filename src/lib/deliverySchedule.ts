export const MEAL_SLOTS = [
  { id: "breakfast", label: "Breakfast: 8:00–9:00 AM", start: "08:00" },
  { id: "lunch", label: "Lunch: 12:30–1:30 PM", start: "12:30" },
  { id: "dinner", label: "Dinner: 7:30–8:30 PM", start: "19:30" },
] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number]["id"];
export type PaymentMethod = "cod" | "razorpay";
// 30-minute windows from 7:00 AM through the 2:30–3:00 AM window; after-midnight windows belong to that day's late night.
export const DELIVERY_TIMES = Array.from({ length: 40 }, (_, i) => {
  const minutes = (420 + i * 30) % 1440;
  return `${Math.floor(minutes / 60).toString().padStart(2, "0")}:${(minutes % 60).toString().padStart(2, "0")}`;
});
export function slotStart(date: string, time: string): number {
  const base = new Date(`${date}T${time.slice(0, 5)}:00+05:30`).getTime();
  return time < "07:00" ? base + 86400000 : base;
}
export function timeAvailable(date: string, time: string, now: Date): boolean {
  return DELIVERY_TIMES.includes(time) && [scheduleDate("today", now), scheduleDate("tomorrow", now)].includes(date) && slotStart(date, time) >= now.getTime() + 45 * 60000;
}
export function formatWindow(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const end = ((h ?? 0) * 60 + (m ?? 0) + 30) % 1440;
  return `${formatDeliveryTime(time)} – ${formatDeliveryTime(`${Math.floor(end / 60).toString().padStart(2, "0")}:${(end % 60).toString().padStart(2, "0")}`)}`;
}
export function formatDeliveryTime(time: string): string {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return `${hour % 12 || 12}:${minutes ?? "00"} ${hour >= 12 ? "PM" : "AM"}`;
}
export function scheduleSummary(date: string, time: string, now: Date): string {
  const day = date === scheduleDate("today", now) ? "Today" : date === scheduleDate("tomorrow", now) ? "Tomorrow" : formatScheduleDate(date);
  return `Scheduled: ${day}, ${formatWindow(time)}`;
}
export function indiaDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function scheduleDate(day: "today" | "tomorrow", now: Date): string {
  const date = indiaDate(now);
  if (day === "today") return date;
  return new Date(new Date(`${date}T00:00:00+05:30`).getTime() + 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
}
export function slotAvailable(date: string, slot: MealSlot, now: Date): boolean {
  const meal = MEAL_SLOTS.find((m) => m.id === slot);
  return Boolean(meal && new Date(`${date}T${meal.start}:00+05:30`).getTime() > now.getTime());
}
export function paymentForSchedule(scheduled: boolean, payment: PaymentMethod): PaymentMethod {
  return scheduled ? "razorpay" : payment;
}
export function formatScheduleDate(date: string): string {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(`${date}T12:00:00+05:30`));
}