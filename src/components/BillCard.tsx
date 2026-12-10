import { inr, type Bill } from "@/lib/pricing";

export function BillCard({ bill }: { bill: Bill }) {
  const row = "flex justify-between text-sm";
  return (
    <div className="space-y-2 rounded-2xl border bg-card p-4">
      <h3 className="font-bold">Bill Details</h3>
      <div className={row}><span>Item Total</span><span>{inr(bill.itemTotal)}</span></div>
      <div className={`${row} text-success`}><span>Coupon Discount</span><span>−{inr(bill.discount)}</span></div>
      <div className={row}>
        <span>Delivery Fee</span>
        <span>{bill.deliveryFee === 0 ? <b className="text-success">FREE</b> : inr(bill.deliveryFee)}</span>
      </div>
      <div className={row}><span>Platform Fee</span><span>{inr(bill.platformFee)}</span></div>
      <div className={row}><span>COD Handling Fee</span><span>{inr(bill.codHandlingFee)}</span></div>
      <div className="flex justify-between border-t pt-2 font-extrabold"><span>Grand Total</span><span>{inr(bill.grandTotal)}</span></div>
    </div>
  );
}
