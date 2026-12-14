import { renderHook, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { millisecondsToNextDay, themeForDate, useDailyTheme } from "@/lib/dailyTheme";

afterEach(() => {
  vi.useRealTimers();
  delete document.documentElement.dataset["dayTheme"];
});

describe("local weekday theme", () => {
  it.each([
    [13, "coral-marigold"], [14, "saffron"], [15, "terracotta"],
    [16, "curry-leaf"], [17, "turmeric"], [18, "jamun"], [19, "cinnamon"],
  ])("selects the required theme on December %i", (day, theme) => {
    expect(themeForDate(new Date(2026, 11, Number(day), 12))).toBe(theme);
  });

  it("computes the next local midnight", () => {
    expect(millisecondsToNextDay(new Date(2026, 11, 14, 23, 59, 59))).toBe(1000);
  });

  it("automatically switches at midnight and cleans up its timer", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 23, 59, 59));
    const { unmount } = renderHook(() => useDailyTheme());
    expect(document.documentElement.dataset["dayTheme"]).toBe("saffron");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(document.documentElement.dataset["dayTheme"]).toBe("terracotta");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rechecks the local day when returning to the app", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 12));
    const { unmount } = renderHook(() => useDailyTheme());
    vi.setSystemTime(new Date(2026, 11, 18, 12));
    act(() => { window.dispatchEvent(new Event("focus")); });
    expect(document.documentElement.dataset["dayTheme"]).toBe("jamun");
    unmount();
  });
});