import { act, renderHook } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { useRiderLocationSharing } from "@/lib/useRiderLocationSharing";
import { RIDER_UPDATE_INTERVAL_MS } from "@/lib/riderTracking";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), watch: vi.fn(), clearWatch: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));

function position(latitude: number, longitude: number, timestamp = Date.now()) {
  return { coords: { latitude, longitude }, timestamp } as GeolocationPosition;
}

describe("delivery partner rider GPS sharing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { watchPosition: mocks.watch, clearWatch: mocks.clearWatch },
    });
  });

  afterEach(() => vi.useRealTimers());

  it("does not request GPS when the order is not out for delivery", () => {
    const { result } = renderHook(() => useRiderLocationSharing("order-1", false));
    expect(mocks.watch).not.toHaveBeenCalled();
    expect(result.current.sharing).toBe(false);
  });

  it("watches GPS, sends the latest coordinates every 10 seconds and cleans up", async () => {
    vi.useFakeTimers();
    mocks.rpc.mockResolvedValue({ error: null });
    let onPosition!: PositionCallback;
    mocks.watch.mockImplementation((success: PositionCallback) => {
      onPosition = success;
      return 42;
    });

    const { result, unmount } = renderHook(() => useRiderLocationSharing("order-1", true));
    expect(mocks.watch).toHaveBeenCalledTimes(1);

    await act(async () => {
      onPosition(position(12.9592, 77.6974));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.rpc).toHaveBeenCalledWith("update_rider_location", {
      _order_id: "order-1",
      _rider_lat: 12.9592,
      _rider_lng: 77.6974,
    });
    expect(result.current.sharing).toBe(true);

    await act(async () => {
      onPosition(position(12.9601, 77.6982));
      await vi.advanceTimersByTimeAsync(RIDER_UPDATE_INTERVAL_MS);
    });
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc).toHaveBeenLastCalledWith("update_rider_location", {
      _order_id: "order-1",
      _rider_lat: 12.9601,
      _rider_lng: 77.6982,
    });

    unmount();
    expect(mocks.clearWatch).toHaveBeenCalledWith(42);
  });

  it("stops stale uploads after a GPS error and resumes only with a fresh fix", async () => {
    vi.useFakeTimers();
    mocks.rpc.mockResolvedValue({ error: null });
    let onPosition!: PositionCallback;
    let onError!: PositionErrorCallback;
    mocks.watch.mockImplementation((success: PositionCallback, failure: PositionErrorCallback) => {
      onPosition = success;
      onError = failure;
      return 9;
    });

    const { result } = renderHook(() => useRiderLocationSharing("order-1", true));
    await act(async () => {
      onPosition(position(12.9592, 77.6974));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);

    act(() => onError({ code: 3, PERMISSION_DENIED: 1 } as GeolocationPositionError));
    mocks.rpc.mockClear();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIDER_UPDATE_INTERVAL_MS);
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(result.current.sharing).toBe(false);

    await act(async () => {
      onPosition(position(12.9601, 77.6982));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(result.current.sharing).toBe(true);
  });

  it("rejects an old fix instead of presenting it as live", async () => {
    mocks.rpc.mockResolvedValue({ error: null });
    let onPosition!: PositionCallback;
    mocks.watch.mockImplementation((success: PositionCallback) => {
      onPosition = success;
      return 11;
    });
    const { result } = renderHook(() => useRiderLocationSharing("order-1", true));

    await act(async () => {
      onPosition(position(12.9592, 77.6974, Date.now() - 31_000));
      await Promise.resolve();
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(result.current.error).toBe("Waiting for a fresh GPS fix…");
  });

  it("shows permission errors and recovers after a successful retry", async () => {
    vi.useFakeTimers();
    let onPosition!: PositionCallback;
    let onError!: PositionErrorCallback;
    mocks.watch.mockImplementation((success: PositionCallback, failure: PositionErrorCallback) => {
      onPosition = success;
      onError = failure;
      return 7;
    });
    mocks.rpc.mockResolvedValue({ error: null });

    const { result } = renderHook(() => useRiderLocationSharing("order-1", true));
    act(() => onError({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
    expect(result.current.sharing).toBe(false);
    expect(result.current.error).toBe("Location permission is needed to share your rider position.");

    mocks.rpc.mockResolvedValueOnce({ error: new Error("offline") });
    await act(async () => {
      onPosition(position(12.9592, 77.6974));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.error).toContain("sharing will retry");

    mocks.rpc.mockResolvedValueOnce({ error: null });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIDER_UPDATE_INTERVAL_MS);
    });
    expect(result.current.sharing).toBe(true);
    expect(result.current.error).toBeNull();
  });
});
