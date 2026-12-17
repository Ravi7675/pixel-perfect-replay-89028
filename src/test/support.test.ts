import { describe, expect, it } from "vitest";
import {
  answerSupportQuestion,
  matchSupportTopic,
  needsHumanSupport,
  supportWhatsAppUrl,
  SUPPORT_QUESTIONS,
} from "@/lib/support";

describe("smart support matching", () => {
  it.each([
    ["My order is more than 30 minutes late", "delay"],
    ["Where is my order? It is still not confirmed", "delay"],
    ["Can I cancel and get my money back?", "cancellation"],
    ["How long does a Razorpay refund take?", "cancellation"],
    ["Is there free delivery above ₹250?", "offers"],
    ["Why is my TIFFIN50 coupon not working?", "offers"],
    ["I have a fever and need khichdi", "sick"],
    ["How do I earn the Friday buttermilk streak reward?", "streak"],
    ["Can my PG neighbor share my tech-park slot?", "buddy"],
    ["Tell me a joke", "fallback"],
  ])("matches %s", (query, topic) => {
    expect(matchSupportTopic(query)).toBe(topic);
  });

  it("offers a quick question for every supported topic", () => {
    expect(SUPPORT_QUESTIONS.map(({ topic }) => topic)).toEqual([
      "delay",
      "cancellation",
      "offers",
      "sick",
      "streak",
      "buddy",
    ]);
  });
});

describe("accurate policy answers", () => {
  it("keeps the live 15-minute safeguard and supports orders over 30 minutes", () => {
    const answer = answerSupportQuestion("My order is delayed by more than 30 minutes");
    expect(answer.text).toContain("more than 15 minutes");
    expect(answer.text).toContain("more than 30 minutes");
    expect(answer.text).toContain("cancel here while cancellation is available");
  });
  it("explains both cancellation windows and the refund timeline", () => {
    const answer = answerSupportQuestion("What is your refund and cancellation policy?");
    expect(answer.text).toContain("2 minutes");
    expect(answer.text).toContain("60 minutes before");
    expect(answer.text).toContain("3–5 business days");
    expect(answer.text).toContain("Razorpay UPI/card");
    expect(answer.text).toContain("more than 15 minutes");
    expect(answer.text).toContain("cancellation reopens");
  });
  it("gives the exact coupon and free-delivery thresholds", () => {
    const answer = answerSupportQuestion("What offers and delivery fees do you have?");
    expect(answer.text).toContain("50% off up to ₹60");
    expect(answer.text).toContain("first 2 non-cancelled orders");
    expect(answer.text).toContain("₹129 minimum");
    expect(answer.text).toContain("FREE at ₹250+");
    expect(answer.text).toContain("₹30");
  });
  it("shows an immediate cancellation action only while the order is eligible", () => {
    expect(
      answerSupportQuestion("Can I cancel?", { orderId: "order-1", canCancel: true }).text,
    ).toContain("can be cancelled now");
    expect(
      answerSupportQuestion("Can I cancel?", { orderId: "order-1", canCancel: false }).text,
    ).toContain("cancellation window is closed");
  });
  it("summarizes all three homestyle features", () => {
    expect(answerSupportQuestion("Sick day care").text).toContain("zero spice");
    expect(answerSupportQuestion("Tiffin streak").text).toContain("4 delivered weekdays");
    expect(answerSupportQuestion("Gate buddy").text).toContain("₹0 delivery and platform fees");
  });
});

describe("WhatsApp escalation", () => {
  it("escalates unmatched questions and explicit human-support requests immediately", () => {
    expect(answerSupportQuestion("Tell me a joke").escalate).toBe(true);
    expect(answerSupportQuestion("How does Sick-Day Care work?").escalate).toBe(false);
    expect(needsHumanSupport("I want a human agent")).toBe(true);
    expect(needsHumanSupport("I need to make a complaint")).toBe(true);
    expect(answerSupportQuestion("Can I cancel? Please connect me on WhatsApp").escalate).toBe(true);
  });
  it("prefills the customer name and full active order ID", () => {
    const url = new URL(supportWhatsAppUrl("Ravi Varma", "123e4567-e89b-42d3-a456-426614174000")!);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/917204767554");
    expect(url.searchParams.get("text")).toContain("my name is Ravi Varma");
    expect(url.searchParams.get("text")).toContain(
      "Order ID: 123e4567-e89b-42d3-a456-426614174000",
    );
  });
  it("supports Account chats without inventing an order ID and includes the query", () => {
    const url = new URL(supportWhatsAppUrl("", undefined, "My coupon question")!);
    expect(url.searchParams.get("text")).toContain("my name is Customer");
    expect(url.searchParams.get("text")).not.toContain("Order ID");
    expect(url.searchParams.get("text")).toContain("My question: My coupon question");
  });
});
