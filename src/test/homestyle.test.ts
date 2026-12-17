import { describe, expect, it } from "vitest";
import { buddyBill, buddyShareUrl, parseBuddyInvite } from "@/lib/homestyle";
import { computeBill } from "@/lib/pricing";
import { appendPreference } from "@/lib/orderPreferences";
import { SICK_DAY_NOTE } from "@/lib/foodSearch";
const orderId = "11111111-0000-0000-0000-000000000001";
const kitchenId = "11111111-0000-0000-0000-000000000002";
describe("homestyle order rules", () => {
  it("prefills care without losing existing cooking preferences", () => {
    expect(appendPreference("Less Oil", SICK_DAY_NOTE)).toBe(`Less Oil, ${SICK_DAY_NOTE}`);
    expect(appendPreference(SICK_DAY_NOTE, SICK_DAY_NOTE)).toBe(SICK_DAY_NOTE);
  });
  it("waives only delivery and platform after verification", () => {
    const bill = computeBill(200, "TIFFIN50", 2, "cod");
    expect(buddyBill(bill, false)).toEqual(bill);
    expect(buddyBill(bill, true)).toMatchObject({ deliveryFee: 0, platformFee: 0, discount: 60, codHandlingFee: 10, grandTotal: 150 });
    expect(bill.grandTotal).toBe(190);
  });
  it("rejects malformed invitation ids and times", () => {
    expect(parseBuddyInvite({ buddy: "bad", bk: kitchenId, bd: "2026-12-18", bt: "13:00" })).toBeNull();
    expect(parseBuddyInvite({ buddy: orderId, bk: kitchenId, bd: "2026-12-18", bt: "13:15" })).toBeNull();
    expect(parseBuddyInvite({ buddy: orderId, bk: kitchenId, bd: "2026-12-18", bt: "13:00" })).toEqual({ orderId, kitchenId, date: "2026-12-18", time: "13:00" });
  });
  it("draft slot links never include a confirmed neighbor order", () => {
    const draft = { orderId: null, kitchenId, date: "2026-12-18", time: "13:00" };
    const url = new URL(buddyShareUrl("https://example.com", kitchenId, draft));
    expect(url.searchParams.has("buddy")).toBe(false);
    expect(parseBuddyInvite(Object.fromEntries(url.searchParams))).toEqual(draft);
  });
  it("shares only kitchen and window ids, never address or contact details", () => {
    const invite = { orderId, kitchenId, date: "2026-12-18", time: "13:00" };
    const url = new URL(buddyShareUrl("https://example.com", kitchenId, invite));
    expect([...url.searchParams.keys()]).toEqual(["buddy", "bk", "bd", "bt"]);
    expect(parseBuddyInvite(Object.fromEntries(url.searchParams))).toEqual(invite);
  });
});
