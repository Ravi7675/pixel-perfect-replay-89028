import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useOrderRealtime, type OrderTrackingRecord } from "@/lib/useOrderRealtime";

const mocks = vi.hoisted(() => ({
  channel: vi.fn(),
  on: vi.fn(),
  subscribe: vi.fn(),
  removeChannel: vi.fn(),
  update: null as null | ((payload: { new: Record<string, unknown> }) => void),
  status: null as null | ((status: string) => void),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { channel: mocks.channel, removeChannel: mocks.removeChannel },
}));

describe("customer order Realtime tracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.update = null;
    mocks.status = null;
    const channel = { on: mocks.on, subscribe: mocks.subscribe };
    mocks.channel.mockReturnValue(channel);
    mocks.on.mockImplementation((_event: string, _config: object, callback: (payload: { new: Record<string, unknown> }) => void) => {
      mocks.update = callback;
      return channel;
    });
    mocks.subscribe.mockImplementation((callback: (status: string) => void) => {
      mocks.status = callback;
      return channel;
    });
  });

  it("filters to one order, applies rider updates and preserves the kitchen relation", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["order", "order-1"], {
      id: "order-1",
      status: "Preparing",
      rider_lat: null,
      rider_lng: null,
      kitchens: { name: "Amma's Kitchen", phone: "", area: "Whitefield" },
    } as OrderTrackingRecord);

    const { unmount } = renderHook(() => useOrderRealtime("order-1"), {
      wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
    });

    expect(mocks.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "orders", filter: "id=eq.order-1" },
      expect.any(Function),
    );

    act(() => mocks.update?.({ new: { id: "order-1", status: "Out for Delivery", rider_lat: 12.97, rider_lng: 77.75 } }));
    const updated = queryClient.getQueryData<OrderTrackingRecord>(["order", "order-1"]);
    expect(updated?.status).toBe("Out for Delivery");
    expect(updated?.rider_lat).toBe(12.97);
    expect(updated?.kitchens?.name).toBe("Amma's Kitchen");

    unmount();
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
  });

  it("refreshes after a reconnect so missed rider updates are recovered", () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderHook(() => useOrderRealtime("order-1"), {
      wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
    });

    act(() => mocks.status?.("SUBSCRIBED"));
    expect(invalidate).not.toHaveBeenCalled();
    act(() => mocks.status?.("SUBSCRIBED"));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["order", "order-1"] });
  });
});
