import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { capturedPayment, type ProviderPayment } from "./razorpay";

const RAZORPAY_API = new URL("/v1", "https://api." + "razorpay.com".replace(/^https?:\/\//, "")).toString();

export function paymentReady() {
  return Boolean(process.env["RAZORPAY_KEY_ID"] && process.env["RAZORPAY_KEY_SECRET"]);
}

export async function razorpay<T>(path: string, body?: unknown): Promise<T> {
  if (!paymentReady()) throw new Error("Razorpay payments are not set up yet");
  const auth = Buffer.from(`${process.env["RAZORPAY_KEY_ID"]}:${process.env["RAZORPAY_KEY_SECRET"]}`).toString("base64");
  const response = await fetch(`${RAZORPAY_API}/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Razorpay request failed [${response.status}]`);
    let message = "Razorpay could not complete the request";
    try {
      message = (JSON.parse(detail) as { error?: { description?: string } }).error?.description ?? message;
    } catch { /* non-JSON provider failure */ }
    throw new Error(`${message} (${response.status})`);
  }
  return response.json() as Promise<T>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function confirmCheckout(checkoutId: string, userId?: string, db: any = supabaseAdmin): Promise<string | null> {
  const { data: attempt, error } = await db.from("payment_checkouts").select("*").eq("id", checkoutId).maybeSingle();
  if (error) throw new Error("Could not retrieve your checkout. Please retry confirmation.");
  if (!attempt || (userId && attempt.user_id !== userId)) throw new Error("Checkout not found");
  if (attempt.order_id) return attempt.order_id;
  if (!attempt.razorpay_order_id) return null;
  const id = attempt.razorpay_order_id;
  const providerOrder = await razorpay<{ status: string; amount_paid: number; currency: string }>(`orders/${id}`);
  const payments = await razorpay<{ items: ProviderPayment[] }>(`orders/${id}/payments`);
  let payment = payments.items.find(p => capturedPayment(p, id, attempt.amount));
  if (!payment && providerOrder.status === "attempted") {
    const authorized = payments.items.find(p => p.order_id === id && p.status === "authorized" && p.amount === attempt.amount && p.currency === "INR");
    if (authorized) {
      const captured = await razorpay<ProviderPayment>(`payments/${authorized.id}/capture`, { amount: attempt.amount, currency: "INR" });
      if (capturedPayment(captured, id, attempt.amount)) payment = captured;
    }
  }
  if (!payment) return null;
  const { data: orderId, error: saveError } = await db.rpc("complete_online_checkout", {
    _checkout_id: checkoutId,
    _payment_id: payment.id,
    _amount: attempt.amount,
    _razorpay_order_id: id,
  });
  if (saveError) throw new Error("Payment received, but order confirmation needs a retry. Do not pay again.");
  return orderId;
}
