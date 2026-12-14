import { useEffect } from "react";

// JS local weekdays: Sunday is 0, Monday is 1.
export const WEEKDAY_THEMES = ["coral-marigold", "saffron", "terracotta", "curry-leaf", "turmeric", "jamun", "cinnamon"] as const;

export function themeForDate(date: Date) {
  return WEEKDAY_THEMES[date.getDay()] ?? "saffron";
}

export function millisecondsToNextDay(now: Date) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

export function useDailyTheme() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      document.documentElement.dataset["dayTheme"] = themeForDate(now);
      timer = setTimeout(update, millisecondsToNextDay(now));
    };
    update();
    // Recheck after a suspended tab or a local time-zone change.
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, []);
}