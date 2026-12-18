import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { weeklyPrompt, type WeeklyMetrics } from "./adminWeekly";

export async function writeWeeklySummary(metrics: WeeklyMetrics) {
  let text = "";
  let completed = false;
  let refused = false;
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      reasoning: { effort: "low" },
      input: weeklyPrompt(metrics),
    });
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      if (event.type === "response.refusal.delta") refused = true;
      if (event.type === "response.completed") completed = true;
    }
    if (refused)
      return {
        status: "failed" as const,
        text: "",
        error: "AI could not summarize these records. No automatic retry was made.",
        logId: null,
      };
    if (!completed || !text.trim())
      return {
        status: "unknown" as const,
        text,
        error:
          "The AI response did not finish. Check the AI request logs before another generation.",
        logId: null,
      };
    return { status: "complete" as const, text: text.trim(), error: null, logId: null };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Weekly summary Gateway failure", error.toJSON());
      const message =
        error.code === "payment_required"
          ? "AI credits are required to generate this summary. Add credits before trying again."
          : error.code === "permission_denied"
            ? "Workspace AI access is blocked. An admin must restore access before trying again."
            : error.code === "rate_limited"
              ? "AI is busy. Wait before starting another generation."
              : "AI could not finish the summary. No automatic retry was made.";
      return {
        status: error.outcome === "unknown" ? ("unknown" as const) : ("failed" as const),
        text,
        error:
          error.outcome === "unknown"
            ? `${message} Check the AI request logs before another generation.`
            : message,
        logId: error.ids?.logId ?? null,
      };
    }
    console.error("Weekly summary application failure");
    return {
      status: "unknown" as const,
      text,
      error: "The summary could not finish. Check the AI request logs before another generation.",
      logId: null,
    };
  }
}
