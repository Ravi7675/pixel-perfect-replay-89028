import { ADMIN_WHATSAPP } from "@/lib/constants";

export type SupportTopic =
  "delay" | "cancellation" | "offers" | "sick" | "streak" | "buddy" | "fallback";

export const SUPPORT_QUESTIONS: ReadonlyArray<{
  topic: Exclude<SupportTopic, "fallback">;
  label: string;
  question: string;
}> = [
  { topic: "delay", label: "Order delay", question: "My order is delayed by more than 30 minutes" },
  {
    topic: "cancellation",
    label: "Cancellation & refund",
    question: "What is the cancellation and refund policy?",
  },
  {
    topic: "offers",
    label: "Offers & delivery fees",
    question: "How do TIFFIN50 and delivery fees work?",
  },
  { topic: "sick", label: "Sick-Day Care", question: "How does Sick-Day Care work?" },
  { topic: "streak", label: "Tiffin Streak", question: "How does the 5-day Tiffin Streak work?" },
  { topic: "buddy", label: "PG Gate Buddy", question: "How does PG / Tech-Park Gate Buddy work?" },
];

const KEYWORDS: Record<Exclude<SupportTopic, "fallback">, string[]> = {
  delay: [
    "order delay",
    "delayed",
    "delay",
    "late",
    "where is my order",
    "not confirmed",
    "kitchen confirmation",
    "waiting for kitchen",
    "30 mins",
    "30 minutes",
  ],
  cancellation: [
    "cancellation",
    "cancel",
    "refund",
    "money back",
    "2 minute",
    "2-minute",
    "60 minutes",
    "return payment",
    "razorpay",
  ],
  offers: [
    "tiffin50",
    "coupon",
    "promo",
    "discount",
    "offer",
    "delivery fee",
    "free delivery",
    "250",
    "129",
  ],
  sick: [
    "sick-day",
    "sick day",
    "sick",
    "unwell",
    "fever",
    "light meal",
    "khichdi",
    "curd rice",
    "rasam",
    "pongal",
    "zero spice",
  ],
  streak: [
    "tiffin streak",
    "streak",
    "5-day",
    "5 day",
    "friday reward",
    "friday sweet",
    "buttermilk",
    "weekday reward",
  ],
  buddy: [
    "gate buddy",
    "buddy",
    "pg",
    "tech-park",
    "tech park",
    "neighbour",
    "neighbor",
    "share slot",
    "waive fee",
  ],
};

function normalizeSupportQuery(query: string) {
  return query
    .toLowerCase()
    .replace(/[₹]/g, " ")
    .replace(/[^a-z0-9-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchSupportTopic(query: string): SupportTopic {
  const text = ` ${normalizeSupportQuery(query)} `;
  let best: SupportTopic = "fallback";
  let bestScore = 0;
  for (const { topic } of SUPPORT_QUESTIONS) {
    const score = KEYWORDS[topic].reduce((total, keyword) => {
      if (!text.includes(` ${keyword} `) && !text.includes(` ${keyword}s `)) return total;
      return total + (keyword.includes(" ") || keyword.includes("-") ? 3 : 1);
    }, 0);
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best;
}

export function needsHumanSupport(query: string) {
  return /\b(human|agent|whatsapp|complaints?|customer care|customer support|support person|real person|representative)\b/.test(
    normalizeSupportQuery(query),
  );
}

export type SupportContext = { orderId?: string; canCancel?: boolean };
export type SupportAnswer = { topic: SupportTopic; text: string; escalate: boolean };

const CANCELLATION_RULES =
  "**Deliver Now:** cancel within **2 minutes** of placing your order. **Scheduled:** cancel up to **60 minutes before** your delivery slot. The order must still be Placed. If kitchen acceptance is still pending **more than 15 minutes** after ordering, cancellation reopens. After an eligible online-payment refund is processed, Razorpay UPI/card refunds typically take **3–5 business days** to reach the original payment method. COD orders have no online refund.";

export function answerSupportQuestion(query: string, context: SupportContext = {}): SupportAnswer {
  const topic = matchSupportTopic(query);
  const escalate = topic === "fallback" || needsHumanSupport(query);
  if (topic === "delay")
    return {
      topic,
      escalate,
      text: "TiffinBlend flags an order waiting **more than 15 minutes** for kitchen confirmation, which also reopens cancellation. If your order is delayed by **more than 30 minutes**, choose **Still need help -> WhatsApp** below for immediate human support. You can also cancel here while cancellation is available.",
    };
  if (topic === "cancellation")
    return {
      topic,
      escalate,
      text: `${CANCELLATION_RULES}${context.orderId ? (context.canCancel ? "\n\n**Your current order can be cancelled now.** Use the cancellation button below." : "\n\nYour current order's cancellation window is closed, or it has moved beyond Placed status. Contact support if you need help.") : ""}`,
    };
  if (topic === "offers")
    return {
      topic,
      escalate,
      text: "**TIFFIN50** gives **50% off up to ₹60** on your first 2 non-cancelled orders, with a **₹129 minimum item total**. Delivery is **FREE at ₹250+**; below ₹250, the delivery fee is **₹30**. A ₹10 platform fee applies, and Deliver Now COD adds a ₹10 handling fee.",
    };
  if (topic === "sick")
    return {
      topic,
      escalate,
      text: "**Sick-Day Care** shows gentle meals such as Khichdi, Curd Rice, Idli, Rasam and Pongal. It prefills checkout instructions for **zero spice, soft cooked food and a silent gate drop**. It is a food preference filter, not medical advice.",
    };
  if (topic === "streak")
    return {
      topic,
      escalate,
      text: "Your **🔥 X/5 Tiffin Streak** counts one delivered order per consecutive Monday–Friday day. Reach **4 delivered weekdays** to unlock a **₹0 Friday Sweet or Buttermilk** automatically at checkout—no promo code is needed.",
    };
  if (topic === "buddy")
    return {
      topic,
      escalate,
      text: "**PG / Tech-Park Gate Buddy** lets you share a scheduled slot through WhatsApp. After a different signed-in neighbor places an active order for the same exact address, kitchen and window, the joining neighbor gets **₹0 delivery and platform fees** on their new scheduled order. Sharing alone does not waive fees, and the original order stays unchanged.",
    };
  return {
    topic: "fallback",
    escalate,
    text: "I couldn’t match that question confidently. I can help with delayed orders, cancellations and refunds, TIFFIN50, delivery fees, Sick-Day Care, Tiffin Streak or Gate Buddy. You can also talk to human support on WhatsApp below.",
  };
}

export function supportWhatsAppUrl(customerName: string, orderId?: string, query?: string) {
  if (!ADMIN_WHATSAPP) return null;
  const name = customerName.trim() || "Customer";
  const message = [
    `Hello TiffinBlend Support, my name is ${name}.`,
    orderId ? `I need help with Order ID: ${orderId}.` : "I need help with TiffinBlend.",
    ...(query?.trim() ? [`My question: ${query.trim()}`] : []),
  ].join("\n");
  return `https://wa.me/${ADMIN_WHATSAPP.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
