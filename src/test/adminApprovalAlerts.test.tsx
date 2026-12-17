import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AdminApprovalAlerts, AdminPendingBadge } from "@/components/AdminApprovalAlerts";

const mocks = vi.hoisted(() => ({
  count: 1, email: "ravivarma96890@gmail.com", isAdmin: true,
  callbacks: [] as { event: string; filter: string; callback: (payload: { new: Record<string, unknown> }) => void }[],
  toast: vi.fn(), notify: vi.fn(), remove: vi.fn(), channel: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  useUser: () => ({ user: { id: "admin-test", email: mocks.email } }),
  useRoles: () => ({ data: { isAdmin: mocks.isAdmin } }),
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: async () => ({ count: mocks.count, error: null }) }) }),
  channel: (...args: unknown[]) => {
    mocks.channel(...args);
    const channel = {
      on: (_type: string, options: { event: string; filter: string }, callback: (payload: { new: Record<string, unknown> }) => void) => {
        mocks.callbacks.push({ ...options, callback }); return channel;
      },
      subscribe: () => channel,
    };
    return channel;
  },
  removeChannel: mocks.remove,
} }));

beforeEach(() => {
  mocks.count = 1; mocks.email = "ravivarma96890@gmail.com"; mocks.isAdmin = true;
  mocks.callbacks.length = 0; vi.clearAllMocks();
  vi.stubGlobal("Notification", class {
    static permission = "granted";
    constructor(...args: unknown[]) { mocks.notify(...args); }
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><AdminApprovalAlerts><AdminPendingBadge /></AdminApprovalAlerts></QueryClientProvider>);
}

describe("admin registration subscription", () => {
  it("notifies once per new kitchen and refreshes the pending count after decisions", async () => {
    const view = mount();
    await screen.findByText("Pending (1)");
    const insert = mocks.callbacks.find(c => c.event === "INSERT");
    expect(insert?.filter).toBe("status=eq.pending");
    const row = { id: "k-new", status: "pending", name: "Amma Kitchen", area: "Whitefield" };
    mocks.count = 2;
    act(() => { insert?.callback({ new: row }); insert?.callback({ new: row }); });
    await screen.findByText("Pending (2)");
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith("New Kitchen Approval Request: Amma Kitchen in Whitefield", { duration: 8000 });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.notify).toHaveBeenCalledWith("New Kitchen Approval Request: Amma Kitchen in Whitefield", { tag: "kitchen-k-new", icon: "/favicon.svg" });
    mocks.count = 1;
    act(() => { mocks.callbacks.find(c => c.filter === "status=eq.approved")?.callback({ new: { ...row, status: "approved" } }); });
    await screen.findByText("Pending (1)");
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });

  it("keeps in-app alerts when browser notifications are denied", async () => {
    vi.stubGlobal("Notification", class { static permission = "denied"; constructor() { mocks.notify(); } });
    mount();
    await screen.findByText("Pending (1)");
    act(() => { mocks.callbacks.find(c => c.event === "INSERT")?.callback({ new: { id: "k2", status: "pending", name: "Kitchen", area: "Marathahalli" } }); });
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(1));
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("does not subscribe or expose counts to a non-admin customer", async () => {
    mocks.isAdmin = false;
    mount();
    await act(async () => {});
    expect(mocks.channel).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });
});