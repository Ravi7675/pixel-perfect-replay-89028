import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const checkoutSchema = z.object({
  _kitchen_id: z.string().uuid(),
  _items: z.array(z.object({ dish_id: z.string().uuid(), qty: z.number().int().min(1).max(50) })).min(1).max(100),
  _coupon: z.string().max(30),
  _doorstep_id: z.string().uuid(),
  _cooking: z.string().max(500),
  _delivery_instr: z.string().max(500),
  _gate_drop: z.boolean(),
  _buddy_order: z.string().uuid().optional(),
  _scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  _scheduled_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export const razorpayStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { paymentReady } = await import("./razorpay.server");
    return { ready: paymentReady() };
  });

export const beginOnlineCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => checkoutSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { paymentReady, razorpay } = await import("./razorpay.server");
    if (!paymentReady()) throw new Error("Razorpay payments are not set up yet");
    const { _scheduled_date, _scheduled_time, _buddy_order, ...checkoutInput } = data;
    const { data: checkoutId, error } = await context.supabase.rpc("prepare_online_checkout_v2", {
      ...checkoutInput,
      ...(_buddy_order !== undefined ? { _buddy_order } : {}),
      ...(_scheduled_date !== undefined ? { _scheduled_date } : {}),
      ...(_scheduled_time !== undefined ? { _scheduled_time } : {}),
    });
    if (error) throw new Error(error.message);
    const { data: attempt, error: readError } = await context.supabase
      .from("payment_checkouts")
      .select("amount")
      .eq("id", checkoutId)
      .eq("user_id", context.userId)
      .single();
    if (readError) throw new Error("Could not prepare checkout");
    const order = await razorpay<{ id: string; amount: number; currency: string }>("orders", {
      amount: attempt.amount,
      currency: "INR",
      receipt: checkoutId,
      notes: { checkoutId },
    });
    if (order.amount !== attempt.amount || order.currency !== "INR") {
      throw new Error("Razorpay returned an unexpected total");
    }
    const { error: saveError } = await context.supabase
      .from("payment_checkouts")
      .update({ razorpay_order_id: order.id })
      .eq("id", checkoutId);
    if (saveError) throw new Error("Could not save checkout. No payment has been taken.");
    const keyId = process.env["RAZORPAY_KEY_ID"] || process.env["VITE_RAZORPAY_KEY_ID"]!;
    return { checkoutId, providerOrderId: order.id, amount: attempt.amount, keyId };
  });

export const confirmOnlineCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ checkoutId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { confirmCheckout } = await import("./razorpay.server");
    return { orderId: await confirmCheckout(data.checkoutId, context.userId, context.supabase) };
  });

export const resumeOnlineCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ checkoutId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attempt, error } = await supabaseAdmin
      .from("payment_checkouts")
      .select("id,amount,razorpay_order_id")
      .eq("id", data.checkoutId)
      .eq("user_id", context.userId)
      .single();
    if (error || !attempt?.razorpay_order_id) throw new Error("Checkout not found");
    const keyId = process.env["RAZORPAY_KEY_ID"] || process.env["VITE_RAZORPAY_KEY_ID"]!;
    return { checkoutId: attempt.id, providerOrderId: attempt.razorpay_order_id, amount: attempt.amount, keyId };
  });
