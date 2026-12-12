import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const schema = z.object({ payload: z.object({ payment: z.object({ entity: z.object({ order_id: z.string() }) }).optional(), order: z.object({ entity: z.object({ id: z.string() }) }).optional() }) });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return new Response("Invalid event", { status: 400 });
    const providerId = parsed.data.payload.payment?.entity.order_id ?? parsed.data.payload.order?.entity.id;
    if (!providerId) return new Response("ok");
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin.from("payment_checkouts").select("id").eq("razorpay_order_id", providerId).maybeSingle();
      if (error) throw error;
      if (data) {
        // The public event is only a hint: independently read and verify Razorpay before writing anything.
        const { confirmCheckout } = await import("@/lib/razorpay.server");
        await confirmCheckout(data.id);
      }
      return new Response("ok");
    } catch { return new Response("Please retry", { status: 503 }); }
  } } },
});
