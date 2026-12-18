import { useQuery } from "@tanstack/react-query";
import { Download, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  collectCustomers,
  customerLanguage,
  downloadCustomers,
  fetchCustomerPage,
} from "@/lib/adminCustomers";

export function AdminCustomers({
  after,
  onPage,
}: {
  after: string | null;
  onPage: (after: string | null) => void;
}) {
  const directory = useQuery({
    queryKey: ["admin-customers", after],
    queryFn: () => fetchCustomerPage(after),
  });
  // Prepare the complete file before the click, keeping the download synchronous on phones too.
  const exportRows = useQuery({
    queryKey: ["admin-customers-export"],
    queryFn: () => collectCustomers(fetchCustomerPage),
    staleTime: 0,
  });
  const page = directory.data;
  return (
    <section className="space-y-4" aria-label="Customer directory">
      <div className="grid grid-cols-2 gap-3">
        {[
          ["Total Registered Customers", page?.total],
          ["Customers With Orders", page?.with_orders],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-card p-4">
            <Users className="mb-2 size-5 text-primary" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-extrabold">{value ?? "—"}</p>
          </div>
        ))}
      </div>
      <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h2 className="font-bold">Registered Customers</h2>
          <p className="text-xs text-muted-foreground">
            All registered profiles, including partner accounts. Order counts include cancelled
            orders.
          </p>
        </div>
        <Button
          size="sm"
          disabled={!exportRows.data || exportRows.isFetching || exportRows.isError}
          onClick={() => {
            if (exportRows.data) downloadCustomers(exportRows.data);
          }}
        >
          <Download className="size-4" />
          Export Customers CSV
        </Button>
      </div>
      {exportRows.isFetching && (
        <p role="status" className="text-xs text-muted-foreground">
          Preparing the full customer export…
        </p>
      )}
      {exportRows.isError && (
        <div role="alert" className="text-sm text-destructive">
          Couldn’t prepare the full export.{" "}
          <Button variant="outline" size="sm" onClick={() => void exportRows.refetch()}>
            Retry export
          </Button>
        </div>
      )}
      {directory.isPending && <p role="status">Loading customers…</p>}
      {directory.isError && (
        <div role="alert" className="text-sm text-destructive">
          Couldn’t load customers.{" "}
          <Button variant="outline" size="sm" onClick={() => void directory.refetch()}>
            Retry customers
          </Button>
        </div>
      )}
      {page && (
        <>
          {!page.rows.length ? (
            <p className="rounded-2xl border p-6 text-sm text-muted-foreground">
              {after ? "No more customers on this page." : "No registered customers yet."}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <table
                className="w-full min-w-[900px] text-left text-sm"
                aria-label="Registered customers"
              >
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    {[
                      "Customer",
                      "Phone",
                      "Email",
                      "Orders",
                      "Saved neighborhood / address",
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
                      <td className="p-3 font-semibold">
                        {customer.full_name || "Name not provided"}
                      </td>
                      <td className="whitespace-nowrap p-3">{customer.phone || "Not provided"}</td>
                      <td className="max-w-52 break-words p-3">
                        {customer.email || "Not provided"}
                      </td>
                      <td className="p-3">{customer.order_count}</td>
                      <td className="min-w-60 max-w-80 p-3">
                        {customer.addresses.length
                          ? customer.addresses.map((address, index) => (
                              <p key={index} className="mb-2 break-words">
                                <span className="font-medium">
                                  {address.label} · {address.area}
                                </span>
                                <br />
                                {address.address}
                                {address.landmark && (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    · {address.landmark}
                                  </span>
                                )}
                              </p>
                            ))
                          : "No saved address"}
                      </td>
                      <td className="p-3">{customerLanguage(customer.preferred_language)}</td>
                      <td className="whitespace-nowrap p-3">
                        {new Date(customer.joined_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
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
            Up to 50 customers per page. The CSV includes every customer and all saved addresses.
          </p>
        </>
      )}
    </section>
  );
}
