// Bill rules for TiffinBlend. The database recomputes these when an order is placed.
export const FREE_DELIVERY_MIN = 250;
export const DELIVERY_FEE = 30;
export const PLATFORM_FEE = 10;
export const COD_HANDLING_FEE = 10;
export const COUPON_CODE = "TIFFIN50";
export const COUPON_MIN = 129;
export const COUPON_MAX = 60;

export type Bill = {
  itemTotal: number;
  discount: number;
  deliveryFee: number;
  platformFee: number;
  codHandlingFee: number;
  grandTotal: number;
  couponError: string | null;
  moreForFreeDelivery: number;
};

export function computeBill(itemTotal: number, coupon: string | null, couponUsesLeft: number, paymentMethod: "cod" | "razorpay" = "razorpay"): Bill {
  let discount = 0;
  let couponError: string | null = null;
  if (coupon) {
    if (coupon.toUpperCase() !== COUPON_CODE) couponError = "Invalid coupon";
    else if (itemTotal < COUPON_MIN) couponError = `Add ₹${COUPON_MIN - itemTotal} more to use ${COUPON_CODE}`;
    else if (couponUsesLeft <= 0) couponError = `${COUPON_CODE} is valid only on your first 2 delivered orders`;
    else discount = Math.min(Math.floor(itemTotal * 0.5), COUPON_MAX);
  }
  const deliveryFee = itemTotal >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE;
  const platformFee = itemTotal > 0 ? PLATFORM_FEE : 0;
  const codHandlingFee = itemTotal > 0 && paymentMethod === "cod" ? COD_HANDLING_FEE : 0;
  return {
    itemTotal,
    discount,
    deliveryFee,
    platformFee,
    codHandlingFee,
    grandTotal: itemTotal - discount + deliveryFee + platformFee + codHandlingFee,
    couponError,
    moreForFreeDelivery: Math.max(0, FREE_DELIVERY_MIN - itemTotal),
  };
}

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
