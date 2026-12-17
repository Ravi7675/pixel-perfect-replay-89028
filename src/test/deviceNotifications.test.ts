import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canRegisterNotificationWorker, claimMealSlot, mealSlotStorageKey, requestMealPermission, sendMealNudge, showDeviceNotification } from "@/lib/deviceNotifications";

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("device notification rules", () => {
  it("registers only on published secure top-level pages, never preview or dev", () => {
    const allowed = (host: string) => canRegisterNotificationWorker(host, "https:", false, true);
    expect(allowed("pixel-perfect-replay-89028.lovable.app")).toBe(true);
    expect(allowed("tiffin.example.com")).toBe(true);
    for (const host of ["id-preview--id.lovable.app", "id-preview-6--id.lovable.app", "preview-abc--shop.gpt-eng.com", "project--id-dev.lovable.app", "live--887e9fc8-5fee-484b-90ed-31964d21ee4c.workspace.lovable.app", "x.lovableproject.com", "beta.lovable.dev"]) expect(allowed(host)).toBe(false);
    expect(canRegisterNotificationWorker("tiffin.example.com", "https:", true, true)).toBe(false);
    expect(canRegisterNotificationWorker("tiffin.example.com", "http:", false, true)).toBe(false);
    expect(canRegisterNotificationWorker("tiffin.example.com", "https:", false, false)).toBe(false);
  });
  it.each([
    [7, 29, null], [7, 30, "breakfast"], [10, 59, "breakfast"], [11, 0, null],
    [12, 0, "lunch"], [14, 59, "lunch"], [15, 0, null],
    [16, 0, "snack"], [18, 29, "snack"], [18, 30, null],
    [19, 30, "dinner"], [22, 29, "dinner"], [22, 30, null],
  ] as const)("uses exact slot boundaries at %i:%i", (hour, minute, slot) => {
    expect(mealSlotStorageKey(new Date(2026, 11, 17, hour, minute))).toBe(slot ? `tiffinblend-meal-alert:2026-12-17:${slot}` : null);
  });
  it("shares Sunday biryani with the lunch slot and allows a fresh slot next day", () => {
    expect(mealSlotStorageKey(new Date(2026, 11, 20, 13))).toBe("tiffinblend-meal-alert:2026-12-20:lunch");
    const key = mealSlotStorageKey(new Date(2026, 11, 17, 13))!;
    expect(claimMealSlot(localStorage, key)).toBe(true);
    expect(claimMealSlot(localStorage, key)).toBe(false);
    expect(claimMealSlot(localStorage, mealSlotStorageKey(new Date(2026, 11, 18, 13))!)).toBe(true);
  });
  it("does not send automatic alerts when persistent throttling is blocked", () => {
    expect(claimMealSlot({ getItem: () => { throw new Error("blocked"); }, setItem: vi.fn() }, "slot")).toBe(false);
  });
  it("throttles repeated checks, concurrent calls and language changes in persistent storage", async () => {
    const notify = vi.fn();
    vi.stubGlobal("Notification", class { static permission = "granted"; constructor(...args: unknown[]) { notify(...args); } });
    const date = new Date(2026, 11, 17, 13);
    await Promise.all([sendMealNudge(date, "Ravi", "kn", () => true), sendMealNudge(date, "Ravi", "te", () => true)]);
    await sendMealNudge(date, "Ravi", "hi", () => true);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(mealSlotStorageKey(date)!)).toBe("sent");
  });
  it("does not deliver a queued nudge after sign-out", async () => {
    const notify = vi.fn();
    vi.stubGlobal("Notification", class { static permission = "granted"; constructor() { notify(); } });
    await sendMealNudge(new Date(2026, 11, 17, 13), "Ravi", "hi", () => false);
    expect(notify).not.toHaveBeenCalled();
  });
  it("retries after failed delivery instead of recording a sent alert", async () => {
    vi.stubGlobal("Notification", class { static permission = "granted"; constructor() { throw new Error("not supported"); } });
    const date = new Date(2026, 11, 17, 13);
    expect(await sendMealNudge(date, "Ravi", "hi", () => true)).toBe(false);
    expect(localStorage.getItem(mealSlotStorageKey(date)!)).toBeNull();
  });
  it("requests permission synchronously from the click and handles prompt failures", async () => {
    const request = vi.fn().mockRejectedValue(new Error("blocked"));
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("Notification", { permission: "default", requestPermission: request });
    const promise = requestMealPermission();
    expect(request).toHaveBeenCalledTimes(1);
    expect(await promise).toBe("default");
  });
  it("prefers service-worker showNotification over the constructor on a published page", async () => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("location", { hostname: "pixel-perfect-replay-89028.lovable.app", protocol: "https:" });
    const show = vi.fn().mockResolvedValue(undefined);
    const register = vi.fn().mockResolvedValue({ active: {}, showNotification: show });
    const constructor = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { register } });
    vi.stubGlobal("Notification", class { static permission = "granted"; constructor() { constructor(); } });
    expect(await showDeviceNotification("ನಮಸ್ಕಾರ", { lang: "kn", body: "Ravi" })).toBe(true);
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/", updateViaCache: "none" });
    expect(show).toHaveBeenCalledWith("ನಮಸ್ಕಾರ", { lang: "kn", body: "Ravi" });
    expect(constructor).not.toHaveBeenCalled();
  });
});