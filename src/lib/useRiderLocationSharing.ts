import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RIDER_FIX_MAX_AGE_MS, RIDER_UPDATE_INTERVAL_MS } from "@/lib/riderTracking";

export function useRiderLocationSharing(orderId: string, active: boolean) {
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSharing(false);
    setError(null);
    if (!active) return;

    if (!navigator.geolocation) {
      setError("GPS is not available on this device. Use a location-enabled device while delivering.");
      return;
    }

    let disposed = false;
    let sending = false;
    let latest: GeolocationPosition | null = null;

    const pushLatest = async () => {
      if (disposed || sending || !latest) return;
      const fixAge = Date.now() - latest.timestamp;
      if (!Number.isFinite(fixAge) || fixAge < -5_000 || fixAge > RIDER_FIX_MAX_AGE_MS) {
        latest = null;
        setSharing(false);
        setError("Waiting for a fresh GPS fix…");
        return;
      }
      sending = true;
      const { latitude, longitude } = latest.coords;
      try {
        const { error: updateError } = await supabase.rpc("update_rider_location", {
          _order_id: orderId,
          _rider_lat: latitude,
          _rider_lng: longitude,
        });
        if (disposed) return;
        if (updateError) {
          setSharing(false);
          setError("Could not update rider location. Check your connection; sharing will retry.");
          return;
        }
        setSharing(true);
        setError(null);
      } catch {
        if (!disposed) {
          setSharing(false);
          setError("Could not update rider location. Check your connection; sharing will retry.");
        }
      } finally {
        sending = false;
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const firstPosition = latest === null;
        latest = position;
        if (firstPosition) void pushLatest();
      },
      (positionError) => {
        if (disposed) return;
        latest = null;
        setSharing(false);
        setError(
          positionError.code === positionError.PERMISSION_DENIED
            ? "Location permission is needed to share your rider position."
            : "GPS is unavailable. Check location services; sharing will retry.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 12_000 },
    );
    const timer = window.setInterval(() => void pushLatest(), RIDER_UPDATE_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(timer);
      navigator.geolocation.clearWatch(watchId);
    };
  }, [active, orderId]);

  return { sharing, error };
}
