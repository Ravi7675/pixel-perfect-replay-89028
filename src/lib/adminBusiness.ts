import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { collectCustomers, csvCell, fetchCustomerPage, type Customer } from "./adminCustomers";

export const EXPENSE_CATEGORIES = [
  "Kitchen Payout",
  "Delivery Rider Payout",
  "Marketing",
  "Domain & Tech",
  "Other",
] as const;
export const expenseInput = z.object({
  expense_date: z.iso.date(),
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().min(1).max(500),
  amount: z
    .number()
    .positive()
    .max(9999999999.99)
    .refine(
      (n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.00001,
      "Use at most two decimal places",
    ),
});
export const expenseSchema = expenseInput.extend({ id: z.string(), created_at: z.string() });
export type Expense = z.infer<typeof expenseSchema>;
export const summarySchema = z.object({
  gross_order_value: z.number(),
  online_collected: z.number(),
  cod_collected: z.number(),
  platform_fees: z.number(),
  delivery_fees: z.number(),
  cod_handling_fees: z.number(),
  welcome_discounts: z.number(),
  pending_collection: z.number(),
  pending_cod: z.number(),
  total_expenses: z.number(),
  expense_count: z.number(),
  total_collected: z.number(),
  net_balance: z.number(),
  expected_balance: z.number(),
  registered_users: z.number(),
  active_customers: z.number(),
  delivered_orders: z.number(),
});
export type BusinessSummary = z.infer<typeof summarySchema>;
export const historySchema = z.object({
  id: z.string(),
  user_id: z.string(),
  items: z.array(z.object({ name: z.string(), qty: z.number(), price: z.number() })),
  created_at: z.string(),
  scheduled_date: z.string().nullable(),
  scheduled_time: z.string().nullable(),
  payment_method: z.string(),
  payment_status: z.string(),
  status: z.string(),
  grand_total: z.number(),
  delivery_address: z.string(),
});
export type HistoryOrder = z.infer<typeof historySchema>;
export type BusinessReport = {
  summary: BusinessSummary;
  customers: Customer[];
  orders: HistoryOrder[];
  expenses: Expense[];
  generatedAt: string;
};

export function businessBalances(collected: number, pendingCod: number, expenses: number) {
  return {
    confirmed: Math.round((collected - expenses) * 100) / 100,
    expected: Math.round((collected + pendingCod - expenses) * 100) / 100,
  };
}
export const paymentMode = (method: string) =>
  method === "cod" ? "COD" : method === "razorpay" ? "Razorpay" : method;
export const orderedItems = (order: HistoryOrder) =>
  order.items.map((item) => `${item.name} × ${item.qty} (₹${item.price} each)`).join("; ");
export const orderDate = (order: HistoryOrder) =>
  new Date(order.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

export async function collectPages<T extends { id: string }>(
  fetchPage: (cursor: string | null) => Promise<T[]>,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null = null;
  for (;;) {
    const rows = await fetchPage(cursor);
    if (!rows.length) return all;
    const last = rows.at(-1)!;
    if (cursor !== null && last.id <= cursor) throw new Error("Report pagination did not advance");
    all.push(...rows);
    cursor = last.id;
  }
}
export async function fetchBusinessSummary() {
  const { data, error } = await supabase.rpc("admin_business_summary");
  if (error) throw new Error(error.message);
  return summarySchema.parse(data);
}
export async function fetchOrderHistory(customer?: string) {
  return collectPages(async (cursor) => {
    const { data, error } = await supabase.rpc("admin_business_orders", {
      ...(customer ? { _customer: customer } : {}),
      ...(cursor ? { _after: cursor } : {}),
      _limit: 100,
    });
    if (error) throw new Error(error.message);
    return z.array(historySchema).parse(data);
  });
}
export async function fetchExpenses() {
  return collectPages(async (cursor) => {
    let query = supabase
      .from("admin_expenses")
      .select("id,expense_date,category,description,amount,created_at")
      .order("id")
      .limit(100);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return z.array(expenseSchema).parse(data);
  });
}
export async function loadBusinessReport(): Promise<BusinessReport> {
  const before = await fetchBusinessSummary();
  const [customers, orders, expenses] = await Promise.all([
    collectCustomers(fetchCustomerPage),
    fetchOrderHistory(),
    fetchExpenses(),
  ]);
  const summary = await fetchBusinessSummary();
  if (
    JSON.stringify(before) !== JSON.stringify(summary) ||
    customers.length !== summary.registered_users ||
    expenses.length !== summary.expense_count ||
    Math.abs(expenses.reduce((sum, expense) => sum + expense.amount, 0) - summary.total_expenses) >
      0.001
  )
    throw new Error("Business records changed while preparing the report. Refresh and try again.");
  return { summary, customers, orders, expenses, generatedAt: new Date().toISOString() };
}

export function masterCsv(report: BusinessReport) {
  const s = report.summary;
  const rows: (string | number)[][] = [
    ["Section 1: Financial Summary"],
    ["Metric", "Amount INR / Value"],
    ["Report generated at", report.generatedAt],
    ["Gross Order Value (items before discounts; excludes fees)", s.gross_order_value],
    ["Razorpay Online Collected", s.online_collected],
    ["COD Collected (confirmed)", s.cod_collected],
    ["Platform Fees Retained (collected; waivers honored)", s.platform_fees],
    ["Delivery Fees Collected", s.delivery_fees],
    ["COD Handling Fees Collected", s.cod_handling_fees],
    ["TIFFIN50 Discounts Given (non-cancelled orders)", s.welcome_discounts],
    ["Total Collected (confirmed)", s.total_collected],
    ["Pending COD (expected, not received)", s.pending_cod],
    ["Total Expenses/Payouts", s.total_expenses],
    ["Net Profit/Balance (expected, includes pending COD)", s.expected_balance],
    ["Confirmed Cash Balance", s.net_balance],
    [],
    ["Section 2: Customers & Order History"],
    [
      "Customer Name",
      "Phone",
      "Email",
      "Saved Address / Area",
      "Total Orders",
      "Total Spent INR (confirmed)",
      "Ordered Items & Dates",
      "Payment Mode",
      "Order ID",
      "Order Status",
      "Order Amount INR",
      "Payment Status",
      "Join Date",
      "Preferred Language",
    ],
  ];
  const byCustomer = new Map<string, HistoryOrder[]>();
  for (const order of report.orders) {
    const entries = byCustomer.get(order.user_id) ?? [];
    entries.push(order);
    byCustomer.set(order.user_id, entries);
  }
  for (const customer of report.customers) {
    const fields = [
      customer.full_name,
      customer.phone,
      customer.email,
      customer.addresses
        .map((a) => `${a.label}: ${a.address}, ${a.area}${a.landmark ? ` (${a.landmark})` : ""}`)
        .join("; "),
      customer.order_count,
      customer.total_spent ?? 0,
    ];
    const history = byCustomer.get(customer.id) ?? [];
    history.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    rows.push([
      ...fields,
      history
        .map(
          (order) =>
            `#${order.id}: ${order.created_at} (IST: ${orderDate(order)}): ${orderedItems(order)}${order.scheduled_date ? `; Scheduled ${order.scheduled_date} ${order.scheduled_time ?? ""}` : ""}`,
        )
        .join("\n") || "No orders",
      history.map((order) => `#${order.id}: ${paymentMode(order.payment_method)}`).join("\n"),
      history.map((order) => order.id).join("\n"),
      history.map((order) => `#${order.id}: ${order.status}`).join("\n"),
      history.map((order) => `#${order.id}: INR ${order.grand_total}`).join("\n"),
      history.map((order) => `#${order.id}: ${order.payment_status}`).join("\n"),
      customer.joined_at,
      customer.preferred_language,
    ]);
  }
  rows.push(
    [],
    ["Section 3: Expenses & Partner Payouts Log"],
    ["Date", "Category", "Description", "Amount INR"],
  );
  for (const expense of [...report.expenses].sort(
    (a, b) => a.expense_date.localeCompare(b.expense_date) || a.id.localeCompare(b.id),
  ))
    rows.push([expense.expense_date, expense.category, expense.description, expense.amount]);
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row.map((value) => (typeof value === "number" ? `"${value}"` : csvCell(value))).join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
export function downloadMasterReport(report: BusinessReport) {
  const url = URL.createObjectURL(
    new Blob([masterCsv(report)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `tiffinblend-business-report-${report.generatedAt.slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
