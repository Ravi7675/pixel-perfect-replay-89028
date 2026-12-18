import { useQuery } from "@tanstack/react-query";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { fetchOrderHistory, orderedItems, orderDate, paymentMode } from "@/lib/adminBusiness";
import { inr } from "@/lib/pricing";
import type { Customer } from "@/lib/adminCustomers";

export function AdminOrderHistory({
  customer,
  onClose,
}: {
  customer: Customer | null;
  onClose: () => void;
}) {
  const history = useQuery({
    queryKey: ["admin-business-history", customer?.id],
    enabled: !!customer,
    queryFn: () => fetchOrderHistory(customer!.id),
  });
  return (
    <Drawer
      open={!!customer}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent className="max-h-[85dvh]">
        <DrawerHeader>
          <DrawerTitle>Ordered Items — {customer?.full_name || "Customer"}</DrawerTitle>
          <DrawerDescription>
            Exact order records, including cancelled orders. Dates are shown in India time.
          </DrawerDescription>
        </DrawerHeader>
        <div className="space-y-3 overflow-y-auto px-4 pb-4">
          {history.isPending && <p role="status">Loading order history…</p>}
          {history.isError && (
            <p role="alert">
              Couldn’t load history.{" "}
              <Button variant="outline" onClick={() => void history.refetch()}>
                Retry history
              </Button>
            </p>
          )}
          {history.data?.length === 0 && <p>No orders yet.</p>}
          {history.data
            ?.slice()
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .map((order) => (
              <article key={order.id} className="space-y-2 rounded-2xl border p-4 text-sm">
                <p className="font-semibold">
                  #{order.id.slice(0, 8).toUpperCase()} · {order.status}
                </p>
                <p>{orderDate(order)} IST</p>
                <p>{orderedItems(order)}</p>
                <p>
                  {paymentMode(order.payment_method)} · {order.payment_status} ·{" "}
                  {inr(order.grand_total)}
                </p>
                {order.scheduled_date && (
                  <p>
                    Scheduled: {order.scheduled_date} · {order.scheduled_time}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">{order.delivery_address}</p>
              </article>
            ))}
        </div>
        <DrawerClose asChild>
          <Button variant="outline" className="mx-4 mb-4">
            Close history
          </Button>
        </DrawerClose>
      </DrawerContent>
    </Drawer>
  );
}
