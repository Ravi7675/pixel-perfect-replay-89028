CREATE OR REPLACE FUNCTION public.update_order_status_v2(_order_id uuid,_status text,_prep_time_mins integer DEFAULT 20) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.orders; uid uuid := auth.uid(); is_owner boolean; is_admin boolean; delivery_at timestamptz;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=_order_id FOR UPDATE;
 IF o.id IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;
 is_admin := public.has_role(uid,'admin');
 is_owner := EXISTS (SELECT 1 FROM public.kitchens WHERE id=o.kitchen_id AND owner_id=uid);
 IF _status='Cancelled' THEN
  IF o.status <> 'Placed' OR NOT (o.user_id=uid OR is_owner OR is_admin) THEN RAISE EXCEPTION 'Order can no longer be cancelled'; END IF;
  IF o.user_id=uid AND NOT (is_owner OR is_admin) AND now() <= o.created_at + interval '15 minutes' THEN
   delivery_at := (o.scheduled_date + coalesce(o.scheduled_time,CASE o.meal_slot WHEN 'breakfast' THEN time '08:00' WHEN 'lunch' THEN time '12:30' WHEN 'dinner' THEN time '19:30' END)) AT TIME ZONE 'Asia/Kolkata';
   IF (o.scheduled_date IS NULL AND now() >= o.created_at + interval '120 seconds') OR (o.scheduled_date IS NOT NULL AND (delivery_at IS NULL OR now() > delivery_at - interval '60 minutes')) THEN RAISE EXCEPTION 'Cancellation window closed; unaccepted orders can be cancelled after 15 minutes'; END IF;
  END IF;
 ELSIF _status='Preparing' THEN
  IF o.status <> 'Placed' OR NOT (is_owner OR is_admin) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _prep_time_mins IS NULL OR _prep_time_mins NOT IN (15,20,30,45) THEN RAISE EXCEPTION 'Choose 15, 20, 30 or 45 minutes'; END IF;
 ELSIF _status='Out for Delivery' THEN
  IF o.status <> 'Preparing' OR NOT (is_owner OR is_admin) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 ELSIF _status='Delivered' THEN
  IF o.status <> 'Out for Delivery' OR NOT (public.has_role(uid,'delivery') OR is_admin) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 ELSE RAISE EXCEPTION 'Invalid status'; END IF;
 UPDATE public.orders SET status=_status, prep_time_mins=CASE WHEN _status='Preparing' THEN _prep_time_mins ELSE prep_time_mins END, preparing_at=CASE WHEN _status='Preparing' THEN now() ELSE preparing_at END, out_for_delivery_at=CASE WHEN _status='Out for Delivery' THEN now() ELSE out_for_delivery_at END, delivered_at=CASE WHEN _status='Delivered' THEN now() ELSE delivered_at END, payment_status=CASE WHEN _status='Delivered' THEN 'paid' ELSE payment_status END WHERE id=_order_id;
END $$;
REVOKE ALL ON FUNCTION public.update_order_status_v2(uuid,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_status_v2(uuid,text,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid,_status text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.update_order_status_v2(_order_id,_status,20) $$;
REVOKE ALL ON FUNCTION public.update_order_status(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_status(uuid,text) TO authenticated;