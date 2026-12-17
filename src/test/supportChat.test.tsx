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

it("starts with AI help and turns positive feedback into a gratitude reply", async () => {
  render(<SupportChatDialog open onOpenChange={() => {}} customerName="Ravi Varma" />);
  const dialog = screen.getByRole("dialog", { name: "TiffinBlend AI Help & Support" });
  expect(screen.queryByRole("link", { name: "Talk to Human Support on WhatsApp" })).toBeNull();
  expect(screen.queryByText("Did this help?")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Offers & delivery fees" }));
  await waitFor(() => expect(dialog).toHaveTextContent("50% off up to ₹60"));
  expect(screen.getByText("Did this help?")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Talk to Human Support on WhatsApp" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Yes, thanks!" }));
  expect(screen.getByText("Glad I could help! Enjoy your meal 🍱")).toBeVisible();
  expect(screen.queryByText("Did this help?")).toBeNull();
});

it("reveals order-aware WhatsApp after negative feedback and keeps cancellation available", async () => {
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
  fireEvent.click(screen.getByRole("button", { name: "Offers & delivery fees" }));
  fireEvent.click(await screen.findByRole("button", { name: "Still need help -> WhatsApp" }));
  const whatsapp = screen.getByRole("link", { name: "Talk to Human Support on WhatsApp" });
  const text = new URL(whatsapp.getAttribute("href")!).searchParams.get("text");
  expect(text).toContain("Ravi Varma");
  expect(text).toContain("123e4567-e89b-42d3-a456-426614174000");
  expect(text).toContain("My question: How do TIFFIN50 and delivery fees work?");

  fireEvent.change(screen.getByLabelText("Ask TiffinBlend support"), {
    target: { value: "Can I cancel and get a refund?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send support question" }));
  await waitFor(() => expect(dialog).toHaveTextContent("Your current order can be cancelled now."));
  fireEvent.click(screen.getByRole("button", { name: "Cancel this order" }));
  expect(cancel).toHaveBeenCalledTimes(1);
});

it("immediately escalates unknown and explicit human-support questions", async () => {
  render(<SupportChatDialog open onOpenChange={() => {}} customerName="Customer" />);
  fireEvent.change(screen.getByLabelText("Ask TiffinBlend support"), {
    target: { value: "Something completely different" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send support question" }));
  await waitFor(() => expect(screen.getByText("Did this help?")).toBeVisible());
  expect(screen.getByRole("link", { name: "Talk to Human Support on WhatsApp" })).toBeVisible();

  fireEvent.change(screen.getByLabelText("Ask TiffinBlend support"), {
    target: { value: "I need a human agent for my refund complaint" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send support question" }));
  await waitFor(() =>
    expect(screen.getAllByRole("link", { name: "Talk to Human Support on WhatsApp" })).toHaveLength(2),
  );
});

it("explains delayed cancellation and the 30-minute escalation path", async () => {
  render(<SupportChatDialog open onOpenChange={() => {}} customerName="Customer" />);
  const dialog = screen.getByRole("dialog");
  fireEvent.click(screen.getByRole("button", { name: "Order delay" }));
  await waitFor(() => expect(dialog).toHaveTextContent("more than 15 minutes"));
  expect(dialog).toHaveTextContent("more than 30 minutes");
  expect(dialog).toHaveTextContent("reopens cancellation");
  expect(dialog).toHaveTextContent("Still need help -> WhatsApp");
});
