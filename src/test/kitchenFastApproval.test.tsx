import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { KitchenFastApproval } from "@/components/KitchenFastApproval";

afterEach(cleanup);

it("enables the partner WhatsApp link with the confirmed destination and kitchen details", () => {
  render(<KitchenFastApproval name="Amma & Sons" area="Whitefield" />);
  const link = screen.getByRole("link", { name: "Ping Admin on WhatsApp for Fast Approval" });
  const url = new URL(link.getAttribute("href")!);
  expect(url.origin).toBe("https://wa.me");
  expect(url.pathname).toBe("/917204767554");
  expect(url.searchParams.get("text")).toContain("Amma & Sons in Whitefield");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(screen.queryByText(/WhatsApp approval contact is not configured/)).toBeNull();
});