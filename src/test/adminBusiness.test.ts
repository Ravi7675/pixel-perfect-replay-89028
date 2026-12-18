import { describe, expect, it } from "vitest";
import {
  businessBalances,
  collectPages,
  expenseInput,
  masterCsv,
  orderedItems,
  paymentMode,
  type BusinessReport,
} from "@/lib/adminBusiness";

const report: BusinessReport = {
  generatedAt: "2026-12-18T06:14:00Z",
  summary: {
    gross_order_value: 1000,
    online_collected: 500,
    cod_collected: 100,
    platform_fees: 10,
    delivery_fees: 30,
    cod_handling_fees: 10,
    welcome_discounts: 60,
    pending_collection: 300,
    pending_cod: 300,
    total_expenses: 200.5,
    expense_count: 1,
    total_collected: 600,
    net_balance: 399.5,
    expected_balance: 699.5,
    registered_users: 2,
    active_customers: 1,
    delivered_orders: 1,
  },
  customers: [
    {
      id: "a",
      full_name: 'Ravi, "Foodie"',
      phone: "+911234567890",
      email: "ravi@example.test",
      joined_at: "2026-12-01",
      preferred_language: "en",
      order_count: 2,
      total_spent: 600,
      addresses: [
        { label: "Home", address: "Block A\nGate 2", area: "Whitefield", landmark: "Near Park" },
      ],
    },
    {
      id: "b",
      full_name: "New customer",
      phone: "",
      email: "",
      joined_at: "2026-12-18",
      preferred_language: "",
      order_count: 0,
      total_spent: 0,
      addresses: [],
    },
  ],
  orders: [
    {
      id: "o1",
      user_id: "a",
      items: [{ name: "Idli", qty: 2, price: 50 }],
      created_at: "2026-12-18T05:00:00Z",
      scheduled_date: null,
      scheduled_time: null,
      payment_method: "razorpay",
      payment_status: "paid",
      status: "Delivered",
      grand_total: 100,
      delivery_address: "Home",
    },
    {
      id: "o2",
      user_id: "a",
      items: [{ name: "Dosa", qty: 1, price: 60 }],
      created_at: "2026-12-18T06:00:00Z",
      scheduled_date: null,
      scheduled_time: null,
      payment_method: "cod",
      payment_status: "pending",
      status: "Placed",
      grand_total: 90,
      delivery_address: "Home",
    },
  ],
  expenses: [
    {
      id: "e1",
      expense_date: "2026-12-18",
      category: "Kitchen Payout",
      description: 'Kitchen, "Lunch"',
      amount: 200.5,
      created_at: "2026-12-18T06:00:00Z",
    },
  ],
};
describe("Business ledger and master report", () => {
  it("includes pending COD only in the explicitly expected balance", () =>
    expect(businessBalances(600, 300, 200.5)).toEqual({ confirmed: 399.5, expected: 699.5 }));
  it("keeps negative balances numeric and does not subtract promos or add fees twice", () => {
    expect(businessBalances(100, 0, 150)).toEqual({ confirmed: -50, expected: -50 });
    expect(businessBalances(0, 4230, 0).expected).toBe(4230);
  });
  it("validates positive two-decimal expenses and approved categories", () => {
    expect(
      expenseInput.safeParse({
        expense_date: "2026-12-18",
        category: "Kitchen Payout",
        description: "Lunch payment",
        amount: 200.5,
      }).success,
    ).toBe(true);
    for (const amount of [0, -1, 0.001, NaN])
      expect(
        expenseInput.safeParse({
          expense_date: "2026-12-18",
          category: "Other",
          description: "Test",
          amount,
        }).success,
      ).toBe(false);
    expect(
      expenseInput.safeParse({
        expense_date: "2026-02-31",
        category: "Unknown",
        description: "",
        amount: 1,
      }).success,
    ).toBe(false);
  });
  it("exports exactly three sections with one summary row per customer and all ordered dishes", () => {
    const csv = masterCsv(report);
    for (const title of [
      "Section 1: Financial Summary",
      "Section 2: Customers & Order History",
      "Section 3: Expenses & Partner Payouts Log",
    ])
      expect(csv).toContain(title);
    expect(csv.match(/Ravi, ""Foodie""/g)).toHaveLength(1);
    expect(csv).toContain("Idli × 2 (₹50 each)");
    expect(csv).toContain("Dosa × 1 (₹60 each)");
    expect(csv).toContain("2026-12-18T05:00:00Z");
    expect(csv).toContain("Razorpay");
    expect(csv).toContain("COD");
    expect(csv).toContain("No orders");
    expect(csv).toContain('"Kitchen, ""Lunch"""');
    expect(csv).toContain('"200.5"');
    expect(csv).toContain('"699.5"');
  });
  it("preserves numeric negative balances but neutralizes editable formulas", () => {
    const csv = masterCsv({
      ...report,
      summary: { ...report.summary, net_balance: -100 },
      expenses: [{ ...report.expenses[0]!, description: "=HYPERLINK(1)" }],
    });
    expect(csv).toContain('"-100"');
    expect(csv).toContain('"\'=HYPERLINK(1)"');
  });
  it("keeps exact quantities and both payment modes", () => {
    expect(orderedItems(report.orders[0]!)).toBe("Idli × 2 (₹50 each)");
    expect(paymentMode("razorpay")).toBe("Razorpay");
    expect(paymentMode("cod")).toBe("COD");
  });
  it("exports every short page and rejects incomplete reads", async () => {
    const rows = await collectPages(async (cursor) =>
      cursor === null ? [{ id: "a" }] : cursor === "a" ? [{ id: "b" }] : [],
    );
    expect(rows).toEqual([{ id: "a" }, { id: "b" }]);
    await expect(
      collectPages(async (cursor) => {
        if (cursor) throw new Error("failed page");
        return [{ id: "a" }];
      }),
    ).rejects.toThrow("failed page");
    await expect(collectPages(async () => [{ id: "a" }])).rejects.toThrow("did not advance");
  });
});
