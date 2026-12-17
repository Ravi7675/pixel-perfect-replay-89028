import { describe, expect, it } from "vitest";
import { canReceiveKitchenAlerts, pendingKitchenAlert, fastApprovalUrl } from "@/lib/kitchenAlerts";
import { ADMIN_WHATSAPP } from "@/lib/constants";

describe("kitchen approval alerts", () => {
  it("requires both the authorized email and verified admin role", () => {
    expect(canReceiveKitchenAlerts("ravivarma96890@gmail.com", true)).toBe(true);
    expect(canReceiveKitchenAlerts("RAVIVARMA96890@GMAIL.COM", true)).toBe(true);
    expect(canReceiveKitchenAlerts("ravivarma96890@gmail.com", false)).toBe(false);
    expect(canReceiveKitchenAlerts("partner@example.com", true)).toBe(false);
    expect(canReceiveKitchenAlerts(undefined, true)).toBe(false);
  });
  it("alerts only for a valid new pending registration with its name and area", () => {
    const row = { id: "k1", name: "Amma & Sons", area: "Whitefield", status: "pending" };
    expect(pendingKitchenAlert(row)).toEqual({ id: "k1", message: "New Kitchen Approval Request: Amma & Sons in Whitefield" });
    expect(pendingKitchenAlert({ ...row, status: "approved" })).toBeNull();
    expect(pendingKitchenAlert({ ...row, status: "rejected" })).toBeNull();
    expect(pendingKitchenAlert({ ...row, area: undefined })).toBeNull();
  });
  it("includes the kitchen and neighborhood in the direct WhatsApp request", () => {
    const url = new URL(fastApprovalUrl("+91 90000 00000", "Amma & Sons", "Marathahalli")!);
    expect(url.pathname).toBe("/919000000000");
    expect(url.searchParams.get("text")).toContain("Amma & Sons in Marathahalli");
    expect(url.searchParams.get("text")).toContain("Pending Admin Review");
  });
  it("never makes up a destination when the admin number is missing", () => {
    expect(fastApprovalUrl(null, "Kitchen", "Whitefield")).toBeNull();
    expect(fastApprovalUrl("123", "Kitchen", "Whitefield")).toBeNull();
  });
  it("sends fast-approval requests to the confirmed admin WhatsApp number", () => {
    const url = new URL(fastApprovalUrl(ADMIN_WHATSAPP, "Amma & Sons", "Whitefield")!);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/917204767554");
    expect(url.searchParams.get("text")).toContain("Amma & Sons in Whitefield");
  });
});