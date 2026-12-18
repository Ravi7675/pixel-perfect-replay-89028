import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentIndiaWeek, weeklyInput, weeklyPrompt, type WeeklyMetrics } from "@/lib/adminWeekly";
import { writeWeeklySummary } from "@/lib/adminWeekly.server";
import {
  streamResponse,
  NetworkError,
  PaymentRequiredError,
  type ResponsesEvent,
  type GatewayStream,
} from "@lovable.dev/ai-gateway";

vi.mock("@lovable.dev/ai-gateway", async (original) => ({
  ...(await original<typeof import("@lovable.dev/ai-gateway")>()),
  streamResponse: vi.fn(),
}));
const totals = {
  total_orders: 4,
  cancelled_orders: 1,
  delivered_orders: 1,
  ordering_customers: 2,
  gross_order_value: 1000,
  online_collected: 500,
  cod_collected: 100,
  pending_cod: 300,
  platform_fees: 10,
  delivery_fees: 30,
  welcome_discounts: 60,
  total_expenses: 200.5,
  expense_count: 1,
  expense_categories: { Marketing: 200.5 },
  total_collected: 600,
  confirmed_balance: 399.5,
  expected_balance: 699.5,
};
const metrics: WeeklyMetrics = {
  week_start: "2026-12-14",
  week_end: "2026-12-20",
  previous_week_start: "2026-12-07",
  is_partial: true,
  as_of: "2026-12-18T06:00:00Z",
  timezone: "Asia/Kolkata",
  current: totals,
  previous: totals,
};
beforeEach(() => vi.clearAllMocks());
function mockStream(events: ResponsesEvent[]): GatewayStream<ResponsesEvent> {
  return {
    async *[Symbol.asyncIterator]() {
      yield* events;
    },
    toResponse: () => new Response(),
  };
}
function delta(text: string): ResponsesEvent {
  return {
    type: "response.output_text.delta",
    delta: text,
    content_index: 0,
    item_id: "item",
    output_index: 0,
    sequence_number: 1,
    logprobs: [],
  };
}
const completion: ResponsesEvent = {
  type: "response.completed",
  sequence_number: 3,
  response: {
    id: "response-test",
    object: "response",
    created_at: 0,
    error: null,
    access_programs: null,
    incomplete_details: null,
    instructions: null,
    output: [],
    parallel_tool_calls: false,
    status: "completed",
  },
};
describe("Weekly reporting rules", () => {
  it("starts a new India week at Monday midnight, not UTC midnight", () => {
    expect(currentIndiaWeek(new Date("2026-12-13T18:29:59Z"))).toBe("2026-12-07");
    expect(currentIndiaWeek(new Date("2026-12-13T18:30:00Z"))).toBe("2026-12-14");
  });
  it("validates real Monday dates", () => {
    expect(weeklyInput.safeParse({ week: "2026-12-14" }).success).toBe(true);
    expect(weeklyInput.safeParse({ week: "2026-12-18" }).success).toBe(false);
    expect(weeklyInput.safeParse({ week: "2026-02-30" }).success).toBe(false);
  });
  it("sends only aggregate records, not unexpected private fields", () => {
    const withPrivateFields = {
      ...metrics,
      customers: [{ email: "private@example.test" }],
      description: "private expense",
    };
    const prompt = weeklyPrompt(withPrivateFields);
    expect(prompt).not.toContain("private@example.test");
    expect(prompt).not.toContain("private expense");
    expect(prompt).toContain('"pending_cod":300');
    expect(prompt).toContain('"confirmed_balance":399.5');
    expect(prompt).toContain('"expected_balance":699.5');
  });
  it("keeps pending COD and partial-week comparisons honest", () => {
    const prompt = weeklyPrompt(metrics);
    expect(prompt).toContain("Pending COD is not received money");
    expect(prompt).toContain("never claim like-for-like growth percentages");
    expect(prompt).toContain("NOT a cash-flow-by-payment-date report");
  });
});
describe("Weekly Gateway completion", () => {
  it("consumes the entire stream before declaring a saved narrative complete", async () => {
    vi.mocked(streamResponse).mockResolvedValue(
      mockStream([delta("Orders: "), delta("4 this week."), completion]),
    );
    expect(await writeWeeklySummary(metrics)).toMatchObject({
      status: "complete",
      text: "Orders: 4 this week.",
    });
    expect(streamResponse).toHaveBeenCalledTimes(1);
    expect(streamResponse).toHaveBeenCalledWith(
      expect.objectContaining({ model: "openai/gpt-6-astra" }),
    );
  });
  it("does not replay an unknown billed outcome", async () => {
    vi.mocked(streamResponse).mockRejectedValue(
      new NetworkError("Lost response", { outcome: "unknown", ids: { logId: "test-log" } }),
    );
    expect(await writeWeeklySummary(metrics)).toMatchObject({
      status: "unknown",
      logId: "test-log",
    });
    expect(streamResponse).toHaveBeenCalledTimes(1);
  });
  it("explains missing credits without an application retry", async () => {
    vi.mocked(streamResponse).mockRejectedValue(
      new PaymentRequiredError("No credits", { outcome: "not_started" }),
    );
    expect(await writeWeeklySummary(metrics)).toMatchObject({
      status: "failed",
      error: expect.stringContaining("Add credits"),
    });
    expect(streamResponse).toHaveBeenCalledTimes(1);
  });
  it("treats a stream with no completion as unknown, not success", async () => {
    vi.mocked(streamResponse).mockResolvedValue(mockStream([delta("Partial")]));
    expect(await writeWeeklySummary(metrics)).toMatchObject({ status: "unknown", text: "Partial" });
  });
  it("does not display a refusal as a completed business summary", async () => {
    vi.mocked(streamResponse).mockResolvedValue(
      mockStream([
        {
          type: "response.refusal.delta",
          delta: "Refused",
          content_index: 0,
          item_id: "item",
          output_index: 0,
          sequence_number: 1,
        },
        completion,
      ]),
    );
    expect(await writeWeeklySummary(metrics)).toMatchObject({ status: "failed", text: "" });
  });
});
