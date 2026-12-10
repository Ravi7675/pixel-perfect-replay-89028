export const MEAL_SLOTS = [
  { id: "breakfast", label: "Breakfast: 8:00–9:00 AM", start: "08:00" },
  { id: "lunch", label: "Lunch: 12:30–1:30 PM", start: "12:30" },
  { id: "dinner", label: "Dinner: 7:30–8:30 PM", start: "19:30" },
] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number]["id"];
export type PaymentMethod = "cod" | "razorpay";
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