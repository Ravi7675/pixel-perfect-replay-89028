import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { LANGUAGES } from "./mealLanguages";

const customerSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  phone: z.string(),
  email: z.string(),
  joined_at: z.string(),
  preferred_language: z.string(),
  order_count: z.number(),
  total_spent: z.number().optional(),
  addresses: z.array(
    z.object({ label: z.string(), area: z.string(), address: z.string(), landmark: z.string() }),
  ),
});
export const customerPageSchema = z.object({
  rows: z.array(customerSchema),
  total: z.number(),
  with_orders: z.number(),
});
export type Customer = z.infer<typeof customerSchema>;

export async function fetchCustomerPage(after: string | null = null) {
  const { data, error } = await supabase.rpc("admin_customer_page", {
    ...(after ? { _after: after } : {}),
    _limit: 50,
  });
  if (error) throw new Error(error.message);
  return customerPageSchema.parse(data);
}

export async function collectCustomers(fetchPage: typeof fetchCustomerPage): Promise<Customer[]> {
  const rows: Customer[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await fetchPage(cursor);
    if (!page.rows.length) return rows;
    const last = page.rows.at(-1)!;
    if (cursor !== null && last.id <= cursor)
      throw new Error("Customer export did not advance. Please retry.");
    rows.push(...page.rows);
    cursor = last.id;
  }
}

export function customerLanguage(code: string) {
  return LANGUAGES.find((language) => language.code === code)?.label ?? (code || "Not selected");
}

/** Quote every cell and neutralize spreadsheet formulas from editable customer fields. */
export function csvCell(value: string | number) {
  const text = String(value);
  const safe = /^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function customersCsv(customers: Customer[]) {
  const headers = [
    "Customer ID",
    "Name",
    "Phone",
    "Email",
    "Order Count",
    "Saved Neighborhoods",
    "Saved Addresses",
    "Preferred Language",
    "Join Date",
  ];
  const rows = customers.map((customer) => [
    customer.id,
    customer.full_name,
    customer.phone,
    customer.email,
    customer.order_count,
    customer.addresses.map((address) => address.area).join("; "),
    customer.addresses
      .map(
        (address) =>
          `${address.label}: ${address.address}${address.landmark ? ` (Landmark: ${address.landmark})` : ""}`,
      )
      .join("; "),
    customerLanguage(customer.preferred_language),
    customer.joined_at,
  ]);
  return (
    "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n"
  );
}

export function downloadCustomers(customers: Customer[]) {
  const url = URL.createObjectURL(
    new Blob([customersCsv(customers)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `tiffinblend-customers-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
