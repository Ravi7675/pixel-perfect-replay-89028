import { CalendarClock } from "lucide-react";
import { formatScheduleDate, formatDeliveryTime, MEAL_SLOTS } from "@/lib/deliverySchedule";

export function ScheduledBadge({ date, slot, time }: { date: string | null; slot: string | null; time?: string | null }) {
  if (!date || (!slot && !time)) return null;
  const meal = MEAL_SLOTS.find((m) => m.id === slot);
  return (
    <div className="flex items-start gap-2 rounded-md bg-scheduled/10 p-2 text-scheduled">
      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0"><span className="text-xs font-extrabold">SCHEDULED</span><p className="text-xs font-semibold">{formatScheduleDate(date)} · {time ? formatDeliveryTime(time) : meal?.label ?? slot}</p></div>
    </div>
  );
}