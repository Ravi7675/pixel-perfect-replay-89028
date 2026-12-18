import { describe, expect, it } from "vitest";
import { canReceiveKitchenAlerts } from "@/lib/kitchenAlerts";
import {
  collectCustomers,
  csvCell,
  customersCsv,
  customerLanguage,
  type Customer,
} from "@/lib/adminCustomers";

const customer: Customer = {
  id: "a",
  full_name: 'Ravi, "Foodie"',
  phone: "+917204767554",
  email: "ravi@example.test",
  order_count: 2,
  joined_at: "2026-12-18T06:03:00Z",
  preferred_language: "kn",
  addresses: [
    { label: "Home", area: "Whitefield", address: "Block A\nFlat 2", landmark: "Gate 3" },
  ],
};
describe("Customer directory export", () => {
  it("requires both the authorized admin email and an admin role", () => {
    expect(canReceiveKitchenAlerts("ravivarma96890@gmail.com", true)).toBe(true);
    expect(canReceiveKitchenAlerts("ravivarma96890@gmail.com", false)).toBe(false);
    expect(canReceiveKitchenAlerts("other@example.test", true)).toBe(false);
    expect(canReceiveKitchenAlerts(undefined, true)).toBe(false);
  });
  it("exports contacts, all addresses, order counts, language and join date", () => {
    const csv = customersCsv([
      {
        ...customer,
        addresses: [
          ...customer.addresses,
          { label: "Office", area: "ITPL", address: "Desk 4", landmark: "" },
        ],
      },
    ]);
    expect(csv).toContain('"Ravi, ""Foodie"""');
    expect(csv).toContain('"Whitefield; ITPL"');
    expect(csv).toContain("Home: Block A\nFlat 2 (Landmark: Gate 3); Office: Desk 4");
    expect(csv).toContain('"2"');
    expect(csv).toContain('"ಕನ್ನಡ (Kannada)"');
    expect(csv).toContain(customer.joined_at);
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });
  it("neutralizes spreadsheet formula injection", () => {
    for (const value of ["=HYPERLINK(1)", "+123", "-cmd", "@SUM(1)", "  =cmd", "\tcmd"])
      expect(csvCell(value)).toBe(`"'${value}"`);
    expect(csvCell("Normal name")).toBe('"Normal name"');
  });
  it("continues after short pages so exports are not limited by the API row cap", async () => {
    const cursors: (string | null)[] = [];
    const result = await collectCustomers(async (after) => {
      cursors.push(after ?? null);
      return {
        rows: after === null ? [customer] : after === "a" ? [{ ...customer, id: "b" }] : [],
        total: 2,
        with_orders: 2,
      };
    });
    expect(result.map((row) => row.id)).toEqual(["a", "b"]);
    expect(cursors).toEqual([null, "a", "b"]);
  });
  it("does not offer an incomplete export when a later page fails", async () => {
    await expect(
      collectCustomers(async (after) => {
        if (after) throw new Error("read failed");
        return { rows: [customer], total: 2, with_orders: 1 };
      }),
    ).rejects.toThrow("read failed");
  });
  it("rejects non-advancing pagination", async () => {
    await expect(
      collectCustomers(async () => ({ rows: [customer], total: 1, with_orders: 1 })),
    ).rejects.toThrow("did not advance");
  });
  it("does not invent missing language preferences", () =>
    expect(customerLanguage("")).toBe("Not selected"));
});
