ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS rider_id uuid;

CREATE OR REPLACE FUNCTION public.claim_rider_order(_order_id uuid)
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
    RAISE EXCEPTION 'Only delivery partners can claim rider tracking';
  END IF;

  UPDATE public.orders
  SET rider_id = uid
  WHERE id = _order_id
    AND status = 'Out for Delivery'
    AND (rider_id IS NULL OR rider_id = uid);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This order is unavailable or already claimed by another delivery partner';
  END IF;
END
$$;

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
    AND status = 'Out for Delivery'
    AND rider_id = uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the claimed delivery partner can share location while out for delivery';
  END IF;
END
$$;

REVOKE ALL ON FUNCTION public.claim_rider_order(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_rider_location(uuid, double precision, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_rider_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_rider_location(uuid, double precision, double precision) TO authenticated;