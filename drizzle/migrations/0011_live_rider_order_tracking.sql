ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS rider_lat double precision,
  ADD COLUMN IF NOT EXISTS rider_lng double precision,
  ADD COLUMN IF NOT EXISTS rider_location_at timestamp with time zone;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_rider_coordinates_valid CHECK (
    (rider_lat IS NULL AND rider_lng IS NULL AND rider_location_at IS NULL)
    OR (
      rider_lat BETWEEN -90 AND 90
      AND rider_lng BETWEEN -180 AND 180
      AND rider_location_at IS NOT NULL
    )
  ) NOT VALID;

CREATE OR REPLACE FUNCTION public.update_rider_location(
  _order_id uuid,
  _rider_lat double precision,
  _rider_lng double precision
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in';
  END IF;

  IF NOT public.has_role(uid, 'delivery') AND NOT public.has_role(uid, 'admin') THEN
    RAISE EXCEPTION 'Only delivery partners can share rider location';
  END IF;

  IF _rider_lat IS NULL OR _rider_lng IS NULL
    OR _rider_lat NOT BETWEEN -90 AND 90
    OR _rider_lng NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'Invalid rider coordinates';
  END IF;

  UPDATE public.orders
  SET rider_lat = _rider_lat,
      rider_lng = _rider_lng,
      rider_location_at = now()
  WHERE id = _order_id
    AND status = 'Out for Delivery';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rider location can only be shared while out for delivery';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION public.update_rider_location(uuid, double precision, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_rider_location(uuid, double precision, double precision) TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
END
$$;