import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

describe("notification-only worker", () => {
  it("has no fetch/caching handlers and opens only the app home on notification click", async () => {
    const handlers: Record<string, (event: { notification: { close: () => void }; waitUntil: (promise: Promise<unknown>) => void }) => void> = {};
    const navigate = vi.fn().mockResolvedValue(undefined);
    const focus = vi.fn().mockResolvedValue(undefined);
    const openWindow = vi.fn();
    const close = vi.fn();
    runInNewContext(readFileSync("public/sw.js", "utf8"), {
      URL,
      self: {
        location: { origin: "https://tiffin.example.com" },
        addEventListener: (name: string, handler: typeof handlers[string]) => { handlers[name] = handler; },
        clients: { matchAll: async () => [{ url: "https://tiffin.example.com/account", navigate, focus }], openWindow },
      },
    });
    expect(Object.keys(handlers).sort()).toEqual(["activate", "install", "notificationclick"]);
    let completion: Promise<unknown> = Promise.resolve();
    handlers["notificationclick"]!({ notification: { close }, waitUntil: promise => { completion = promise; } });
    await completion;
    expect(close).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("https://tiffin.example.com/");
    expect(focus).toHaveBeenCalledTimes(1);
    expect(openWindow).not.toHaveBeenCalled();
  });
});