import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { customerLanguage, fetchCustomerPage, type Customer } from "@/lib/adminCustomers";
import type { BusinessSummary } from "@/lib/adminBusiness";
import { inr } from "@/lib/pricing";
import { AdminOrderHistory } from "./AdminOrderHistory";

export function AdminCustomers({
  summary,
  after,
  onPage,
}: {
  summary: BusinessSummary;
  after: string | null;
  onPage: (after: string | null) => void;
}) {
  const [selected, setSelected] = useState<Customer | null>(null);
  const directory = useQuery({
    queryKey: ["admin-business", "customers", after],
    queryFn: () => fetchCustomerPage(after),
    refetchInterval: 30000,
  });
  const page = directory.data;
  return (
    <section className="space-y-4" aria-label="Customer directory">
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Total Registered Users", summary.registered_users],
          ["Active Ordering Customers", summary.active_customers],
          ["Total Delivered Orders", summary.delivered_orders],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-card p-3">
            <Users className="mb-2 size-5 text-primary" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>
      <div>
        <h2 className="font-bold">Customers &amp; Order History</h2>
        <p className="text-xs text-muted-foreground">
          All registered profiles, including partner accounts. Active means at least one
          non-cancelled order. Total orders include cancellations; amount spent includes confirmed
          payments on non-cancelled orders only.
        </p>
      </div>
      {directory.isPending && <p role="status">Loading customers…</p>}
      {directory.isError && (
        <p role="alert">
          Couldn’t load customers.{" "}
          <Button variant="outline" size="sm" onClick={() => void directory.refetch()}>
            Retry customers
          </Button>
        </p>
      )}
      {page && (
        <>
          {page.rows.length === 0 ? (
            <p className="rounded-2xl border p-6 text-sm text-muted-foreground">
              {after ? "No more customers on this page." : "No registered customers yet."}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <table
                className="w-full min-w-[1100px] text-left text-sm"
                aria-label="Registered customers"
              >
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    {[
                      "Name",
                      "Phone",
                      "Email",
                      "Saved Address / Area",
                      "Total Orders",
                      "Total Amount Spent ₹",
                      "Ordered Items",
                      "Language",
                      "Joined",
                    ].map((label) => (
                      <th key={label} scope="col" className="p-3 font-semibold">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((customer) => (
                    <tr key={customer.id} className="border-t align-top">
                      <td className="max-w-48 break-words p-3 font-semibold">
                        {customer.full_name || "Name not provided"}
                      </td>
                      <td className="whitespace-nowrap p-3">{customer.phone || "Not provided"}</td>
                      <td className="max-w-52 break-words p-3">
                        {customer.email || "Not provided"}
                      </td>
                      <td className="min-w-60 max-w-80 p-3">
                        {customer.addresses.length
                          ? customer.addresses.map((a, index) => (
                              <p key={index} className="mb-2 break-words">
                                <span className="font-medium">
                                  {a.label} · {a.area}
                                </span>
                                <br />
                                {a.address}
                                {a.landmark && (
                                  <span className="text-muted-foreground"> · {a.landmark}</span>
                                )}
                              </p>
                            ))
                          : "No saved address"}
                      </td>
                      <td className="p-3">{customer.order_count}</td>
                      <td className="whitespace-nowrap p-3">{inr(customer.total_spent ?? 0)}</td>
                      <td className="p-3">
                        <Button variant="outline" size="sm" onClick={() => setSelected(customer)}>
                          View Ordered Items
                        </Button>
                      </td>
                      <td className="p-3">{customerLanguage(customer.preferred_language)}</td>
                      <td className="whitespace-nowrap p-3">
                        {new Date(customer.joined_at).toLocaleDateString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <Button variant="outline" size="sm" disabled={!after} onClick={() => onPage(null)}>
              First page
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!page.rows.length}
              onClick={() => onPage(page.rows.at(-1)!.id)}
            >
              Next page
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Up to 50 customers per page. The master report includes every customer and every order.
          </p>
        </>
      )}
      <AdminOrderHistory customer={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
