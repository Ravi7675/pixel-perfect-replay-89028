import type { Bill } from "@/lib/pricing";
import { DELIVERY_TIMES } from "@/lib/deliverySchedule";
export type BuddyInvite = { orderId: string | null; kitchenId: string; date: string; time: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseBuddyInvite(values: { buddy?: string | undefined; bk?: string | undefined; bd?: string | undefined; bt?: string | undefined }): BuddyInvite | null {
  if ((values.buddy !== undefined && !uuid.test(values.buddy)) || !values.bk || !uuid.test(values.bk) || !values.bd || !/^\d{4}-\d{2}-\d{2}$/.test(values.bd) || !values.bt || !DELIVERY_TIMES.includes(values.bt)) return null;
  return { orderId: values.buddy ?? null, kitchenId: values.bk, date: values.bd, time: values.bt };
}
export function buddyBill(bill: Bill, verified: boolean): Bill {
  return verified ? { ...bill, deliveryFee: 0, platformFee: 0, moreForFreeDelivery: 0, grandTotal: bill.grandTotal - bill.deliveryFee - bill.platformFee } : bill;
}
export function buddyShareUrl(origin: string, kitchenId: string, invite: BuddyInvite | null): string {
  const url = new URL("/", origin);
  if (invite) {
    if (invite.orderId) url.searchParams.set("buddy", invite.orderId);
    url.searchParams.set("bk", invite.kitchenId);
    url.searchParams.set("bd", invite.date);
    url.searchParams.set("bt", invite.time);
  } else url.pathname = `/kitchen/${kitchenId}`;
  return url.toString();
}
