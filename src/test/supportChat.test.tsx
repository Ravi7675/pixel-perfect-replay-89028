import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SupportChatDialog } from "@/components/SupportChat";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("answers quick and typed questions and keeps order-aware WhatsApp and cancellation actions available", async () => {
  const cancel = vi.fn();
  render(
    <SupportChatDialog
      open
      onOpenChange={() => {}}
      customerName="Ravi Varma"
      order={{ id: "123e4567-e89b-42d3-a456-426614174000", canCancel: true }}
      onCancel={cancel}
    />,
  );
  const dialog = screen.getByRole("dialog", { name: "TiffinBlend AI Help & Support" });
  const whatsapp = screen.getByRole("link", { name: "Talk to Human Support on WhatsApp" });
  expect(new URL(whatsapp.getAttribute("href")!).searchParams.get("text")).toContain("Ravi Varma");
  expect(new URL(whatsapp.getAttribute("href")!).searchParams.get("text")).toContain(
    "123e4567-e89b-42d3-a456-426614174000",
  );

  fireEvent.click(screen.getByRole("button", { name: "Offers & delivery fees" }));
  await waitFor(() => expect(dialog).toHaveTextContent("50% off up to ₹60"));
  expect(dialog).toHaveTextContent("FREE at ₹250+");

  fireEvent.change(screen.getByLabelText("Ask TiffinBlend support"), {
    target: { value: "Can I cancel and get a refund?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send support question" }));
  await waitFor(() => expect(dialog).toHaveTextContent("Your current order can be cancelled now."));
  fireEvent.click(screen.getByRole("button", { name: "Cancel this order" }));
  expect(cancel).toHaveBeenCalledTimes(1);
});

it("explains the live delay safeguard and handles an unknown question without an API", async () => {
  render(<SupportChatDialog open onOpenChange={() => {}} customerName="Customer" />);
  const dialog = screen.getByRole("dialog");
  fireEvent.click(screen.getByRole("button", { name: "Order delay" }));
  await waitFor(() => expect(dialog).toHaveTextContent("more than 15 minutes"));
  expect(dialog).toHaveTextContent("more than 30 minutes");
  fireEvent.change(screen.getByLabelText("Ask TiffinBlend support"), {
    target: { value: "Something completely different" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send support question" }));
  await waitFor(() => expect(dialog).toHaveTextContent("I can help with delayed orders"));
  expect(screen.getByRole("link", { name: "Talk to Human Support on WhatsApp" })).toBeVisible();
});
