import { useRef, useState } from "react";
import { PhoneCall } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputProvider,
  PromptInputSubmit,
  PromptInputTextarea,
  usePromptInputController,
} from "@/components/ai-elements/prompt-input";
import {
  answerSupportQuestion,
  SUPPORT_QUESTIONS,
  supportWhatsAppUrl,
  type SupportTopic,
} from "@/lib/support";

type ChatMessage = {
  id: number;
  role: "assistant" | "user";
  text: string;
  topic?: SupportTopic;
  query?: string;
  feedback?: "pending" | "helpful" | "escalated";
  escalated?: boolean;
};
type OrderSupport = { id: string; canCancel: boolean };

function WhatsAppButton({ url }: { url: string | null }) {
  return (
    <Button
      asChild={Boolean(url)}
      disabled={!url}
      variant="outline"
      size="sm"
      className="h-auto min-h-9 w-full whitespace-normal border-success bg-success py-2 font-bold text-primary-foreground hover:bg-success/90 hover:text-primary-foreground"
    >
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <PhoneCall className="h-4 w-4" /> Talk to Human Support on WhatsApp
        </a>
      ) : (
        <>
          <PhoneCall className="h-4 w-4" /> Talk to Human Support on WhatsApp
        </>
      )}
    </Button>
  );
}

function SupportComposer({ onAsk }: { onAsk: (question: string) => void }) {
  const { textInput } = usePromptInputController();
  return (
    <PromptInput
      className="rounded-xl bg-background"
      onSubmit={({ text }) => {
        if (!text.trim()) return;
        onAsk(text);
        textInput.clear();
      }}
    >
      <PromptInputTextarea
        aria-label="Ask TiffinBlend support"
        placeholder="Ask about an order, refund, offer…"
        className="min-h-14 text-sm"
      />
      <PromptInputFooter className="border-t p-2">
        <span className="mr-auto pl-1 text-xs text-muted-foreground">Instant local answers</span>
        <PromptInputSubmit aria-label="Send support question" disabled={!textInput.value.trim()} />
      </PromptInputFooter>
    </PromptInput>
  );
}

export function SupportChatDialog({
  open,
  onOpenChange,
  customerName,
  order,
  onCancel,
  cancelling = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName: string;
  order?: OrderSupport;
  onCancel?: () => void;
  cancelling?: boolean;
}) {
  const nextId = useRef(1);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: "assistant",
      text: `Hi ${customerName.trim().split(/\s+/)[0] || "there"}! 👋 I’m your TiffinBlend support assistant. Choose a question below or type what you need help with.`,
    },
  ]);
  const ask = (question: string) => {
    const clean = question.trim();
    if (!clean) return;
    const answer = answerSupportQuestion(
      clean,
      order ? { orderId: order.id, canCancel: order.canCancel } : {},
    );
    const userId = nextId.current++;
    const assistantId = nextId.current++;
    setMessages((current) => [
      ...current,
      { id: userId, role: "user", text: clean },
      {
        id: assistantId,
        role: "assistant",
        text: answer.text,
        topic: answer.topic,
        query: clean,
        feedback: "pending",
        escalated: answer.escalate,
      },
    ]);
  };

  const markHelpful = (messageId: number) => {
    const gratitudeId = nextId.current++;
    setMessages((current) => [
      ...current.map((message) =>
        message.id === messageId ? { ...message, feedback: "helpful" as const } : message,
      ),
      { id: gratitudeId, role: "assistant", text: "Glad I could help! Enjoy your meal 🍱" },
    ]);
  };

  const escalate = (messageId: number) => {
    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? { ...message, feedback: "escalated" as const, escalated: true }
          : message,
      ),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88dvh] max-h-[760px] w-[calc(100%-1rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button]:z-10 [&>button]:text-primary-foreground [&>button]:opacity-100">
        <DialogHeader className="daily-primary shrink-0 flex-row items-center gap-3 space-y-0 p-4 pr-12 text-left text-primary-foreground">
          <img src="/favicon.svg" alt="" className="h-11 w-11 shrink-0 rounded-xl shadow-sm" />
          <span className="min-w-0">
            <DialogTitle className="text-base font-extrabold">
              TiffinBlend AI Help &amp; Support
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs text-primary-foreground/90">
              Smart answers now, human help when you need it
            </DialogDescription>
          </span>
        </DialogHeader>

        <div
          className="flex shrink-0 gap-2 overflow-x-auto border-b bg-card px-4 py-3"
          aria-label="Quick support questions"
        >
          {SUPPORT_QUESTIONS.map(({ topic, label, question }) => (
            <Button
              key={topic}
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 rounded-full"
              onClick={() => ask(question)}
            >
              {label}
            </Button>
          ))}
        </div>

        <Conversation className="min-h-0 flex-1" aria-live="polite">
          <ConversationContent className="gap-5 p-4">
            {messages.map((message) => {
              const whatsappUrl =
                message.role === "assistant" && message.query
                  ? supportWhatsAppUrl(customerName, order?.id, message.query)
                  : null;
              return (
                <Message key={message.id} from={message.role} className="max-w-[94%]">
                  <MessageContent
                    className={
                      message.role === "user"
                        ? "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground"
                        : "rounded-2xl border bg-card px-4 py-3"
                    }
                  >
                    {message.role === "assistant" ? (
                      <MessageResponse>{message.text}</MessageResponse>
                    ) : (
                      <p className="whitespace-pre-wrap">{message.text}</p>
                    )}
                    {message.feedback === "pending" && (
                      <div className="mt-3 border-t pt-3">
                        <p className="mb-2 text-xs font-semibold text-muted-foreground">
                          Did this help?
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => markHelpful(message.id)}
                          >
                            Yes, thanks!
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => escalate(message.id)}
                          >
                            Still need help -&gt; WhatsApp
                          </Button>
                        </div>
                      </div>
                    )}
                    {message.escalated && (
                      <div className="mt-3">
                        <WhatsAppButton url={whatsappUrl} />
                      </div>
                    )}
                  </MessageContent>
                  {message.id === messages.at(-1)?.id &&
                    message.role === "assistant" &&
                    (message.topic === "delay" || message.topic === "cancellation") &&
                    order?.canCancel &&
                    onCancel && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="w-fit"
                        disabled={cancelling}
                        onClick={onCancel}
                      >
                        {cancelling ? "Cancelling…" : "Cancel this order"}
                      </Button>
                    )}
                </Message>
              );
            })}
          </ConversationContent>
          <ConversationScrollButton aria-label="Scroll to latest messages" />
        </Conversation>

        <div className="shrink-0 border-t bg-card p-3">
          <PromptInputProvider>
            <SupportComposer onAsk={ask} />
          </PromptInputProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
}
