import { useEffect, useState } from "react";
import { millisecondsToNextDay } from "@/lib/dailyTheme";
import { smileyForDate } from "@/lib/foodSearch";

export function WeekdaySmiley() {
  const [smiley, setSmiley] = useState("😊");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      setSmiley(smileyForDate(now));
      timer = setTimeout(update, millisecondsToNextDay(now));
    };
    update();
    window.addEventListener("focus", update);
    return () => { clearTimeout(timer); window.removeEventListener("focus", update); };
  }, []);
  return <span aria-label="Today's friendly smiley" className="ml-2 inline-block">{smiley}</span>;
}