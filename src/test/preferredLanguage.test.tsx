import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PreferredLanguageProvider, usePreferredLanguage } from "@/lib/preferredLanguage";
import { mealAlertCopy } from "@/lib/mealLanguages";

const mocks = vi.hoisted(() => ({
  user: { id: "customer-a", user_metadata: {} as Record<string, unknown> } as { id: string; user_metadata: Record<string, unknown> } | null,
  update: vi.fn(), notify: vi.fn(), permission: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ useUser: () => ({ user: mocks.user, ready: true }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { updateUser: mocks.update } } }));

function Consumer() {
  const { language, openPicker } = usePreferredLanguage();
  return <><p>Current language: {language}</p><button onClick={openPicker}>Change language</button></>;
}
function mount() { return render(<PreferredLanguageProvider><Consumer /></PreferredLanguageProvider>); }
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks();
  mocks.user = { id: "customer-a", user_metadata: {} };
  mocks.update.mockResolvedValue({ error: null });
  mocks.permission.mockResolvedValue("granted");
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("Notification", class {
    static permission = "default";
    static requestPermission = mocks.permission;
    constructor(...args: unknown[]) { mocks.notify(...args); }
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("language preference", () => {
  it("asks once after sign-in, saves metadata and lets Account reopen the picker", async () => {
    mount();
    expect(screen.getByRole("dialog")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ (Kannada)" }));
    await screen.findByText("Current language: kn");
    expect(mocks.update).toHaveBeenCalledWith({ data: { preferredLanguage: "kn" } });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Change language" }));
    expect(screen.getByRole("dialog")).toBeVisible();
  });
  it("uses metadata on reload, taking precedence over old browser preferences", () => {
    localStorage.setItem("preferredLanguage", "kn");
    mocks.user!.user_metadata["preferredLanguage"] = "te";
    mount();
    expect(screen.getByText("Current language: te")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("migrates a supported legacy browser preference to the account", async () => {
    localStorage.setItem("preferredLanguage", "ta");
    mount();
    expect(screen.getByText("Current language: ta")).toBeVisible();
    expect(mocks.update).toHaveBeenCalledWith({ data: { preferredLanguage: "ta" } });
    await act(async () => {});
  });
  it("keeps the picker open after a failed save without claiming success", async () => {
    mocks.update.mockResolvedValue({ error: new Error("offline") });
    mount();
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी (Hindi)" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByText("Current language: en")).toBeVisible();
  });
  it("resets to English and hides the picker when signed out", () => {
    mocks.user!.user_metadata["preferredLanguage"] = "hi";
    const view = mount();
    expect(screen.getByText("Current language: hi")).toBeVisible();
    mocks.user = null;
    view.rerender(<PreferredLanguageProvider><Consumer /></PreferredLanguageProvider>);
    expect(screen.getByText("Current language: en")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("requests permission before the account save and welcomes in the chosen language", async () => {
    vi.stubGlobal("Notification", class {
      static permission = "default";
      static requestPermission = () => { mocks.permission(); this.permission = "granted"; return Promise.resolve("granted"); };
      constructor(...args: unknown[]) { mocks.notify(...args); }
    });
    mount();
    fireEvent.click(screen.getByRole("button", { name: "తెలుగు (Telugu)" }));
    expect(mocks.permission).toHaveBeenCalledTimes(1);
    expect(mocks.permission.mock.invocationCallOrder[0]).toBeLessThan(mocks.update.mock.invocationCallOrder[0]!);
    await act(async () => {});
    expect(mocks.notify).toHaveBeenCalledWith(mealAlertCopy.te.welcome, expect.objectContaining({ lang: "te" }));
  });
  it("saves language but sends no welcome if permission is denied", async () => {
    vi.stubGlobal("Notification", class { static permission = "denied"; constructor() { mocks.notify(); } });
    mount();
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी (Hindi)" }));
    await screen.findByText("Current language: hi");
    await act(async () => {});
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.permission).not.toHaveBeenCalled();
  });
  it("sends one localized nudge when a meal window starts, only with permission", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 17, 11, 59, 45));
    mocks.user!.user_metadata = { preferredLanguage: "hi", full_name: "Ravi Varma" };
    vi.stubGlobal("Notification", class { static permission = "granted"; constructor(...args: unknown[]) { mocks.notify(...args); } });
    mount();
    expect(mocks.notify).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(30000); });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.notify).toHaveBeenCalledWith(mealAlertCopy.hi.title, expect.objectContaining({ lang: "hi", body: expect.stringContaining("Ravi") }));
    await act(async () => { vi.advanceTimersByTime(60000); window.dispatchEvent(new Event("focus")); });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });
  it("does not send meal nudges if browser permission is denied", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 17, 11, 59, 45));
    mocks.user!.user_metadata["preferredLanguage"] = "kn";
    vi.stubGlobal("Notification", class { static permission = "denied"; constructor() { mocks.notify(); } });
    mount();
    act(() => { vi.advanceTimersByTime(60000); });
    expect(mocks.notify).not.toHaveBeenCalled();
  });
});