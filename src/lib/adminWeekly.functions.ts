import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { savedWeeklySchema, weeklyInput, weeklyMetricsSchema } from "./adminWeekly";

export const getAdminWeeklySummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => weeklyInput.parse(data))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { data: metrics, error } = await context.supabase.rpc("admin_weekly_metrics", {
      _week: data.week,
    });
    if (error) throw new Error("Only the authorized admin can load weekly records.");
    const { data: saved, error: readError } = await context.supabase
      .from("admin_weekly_summaries")
      .select("week_start,status,summary,generated_at,error_message,gateway_log_id,model")
      .eq("week_start", data.week)
      .maybeSingle();
    if (readError) throw new Error("Could not load the saved weekly summary.");
    return {
      metrics: weeklyMetricsSchema.parse(metrics),
      saved: saved ? savedWeeklySchema.parse(saved) : null,
    };
  });

export const generateAdminWeeklySummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => weeklyInput.parse(data))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    // The RPC checks verified email + role before reading records or spending AI credits.
    const { data: raw, error } = await context.supabase.rpc("admin_weekly_metrics", {
      _week: data.week,
    });
    if (error) throw new Error("Only the authorized admin can generate weekly summaries.");
    const metrics = weeklyMetricsSchema.parse(raw);
    const { data: token, error: claimError } = await context.supabase.rpc(
      "claim_admin_weekly_summary",
      { _week: data.week },
    );
    if (claimError) throw new Error("Could not start weekly generation.");
    if (!token)
      return {
        message:
          "A generation is already running or needs its AI request logs checked. No new AI call was made.",
      };
    const { writeWeeklySummary } = await import("./adminWeekly.server");
    const result = await writeWeeklySummary(metrics);
    const { data: saved, error: saveError } = await context.supabase
      .from("admin_weekly_summaries")
      .update({
        status: result.status,
        ...(result.status === "complete"
          ? { summary: result.text, generated_at: new Date().toISOString() }
          : {}),
        metrics,
        error_message: result.error,
        gateway_log_id: result.logId,
      })
      .eq("week_start", data.week)
      .eq("attempt_id", token)
      .select("week_start")
      .single();
    if (saveError || !saved)
      throw new Error(
        "The AI request finished but could not be saved. Refresh and check the AI request logs; do not repeat the generation.",
      );
    return {
      message:
        result.status === "complete"
          ? "Weekly AI summary saved."
          : (result.error ?? "Summary unavailable."),
    };
  });
