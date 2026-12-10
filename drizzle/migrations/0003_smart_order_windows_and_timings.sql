ALTER TABLE public.orders ADD COLUMN scheduled_time time, ADD COLUMN prep_time_mins integer NOT NULL DEFAULT 20, ADD COLUMN preparing_at timestamptz, ADD COLUMN out_for_delivery_at timestamptz, ADD COLUMN delivered_at timestamptz;
ALTER TABLE public.orders ADD CONSTRAINT orders_prep_minutes_valid CHECK (prep_time_mins IN (15,20,30,45));
ALTER TABLE public.orders DROP CONSTRAINT orders_schedule_valid;
ALTER TABLE public.orders ADD CONSTRAINT orders_schedule_valid CHECK ((scheduled_date IS NULL AND meal_slot IS NULL AND scheduled_time IS NULL) OR (scheduled_date IS NOT NULL AND payment_method='razorpay' AND ((meal_slot IN ('breakfast','lunch','dinner') AND scheduled_time IS NULL) OR (meal_slot IS NULL AND scheduled_time IS NOT NULL AND scheduled_time BETWEEN time '07:00' AND time '23:00' AND extract(minute FROM scheduled_time)::int % 15 = 0 AND extract(second FROM scheduled_time)=0))));
UPDATE public.orders SET scheduled_time = CASE meal_slot WHEN 'breakfast' THEN time '08:00' WHEN 'lunch' THEN time '12:30' WHEN 'dinner' THEN time '19:30' END, meal_slot=NULL WHERE scheduled_date IS NOT NULL;
COMMENT ON COLUMN public.orders.meal_slot IS 'DEPRECATED: replaced by scheduled_time; retained for older clients';
CREATE OR REPLACE FUNCTION public.coupon_uses_left() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT GREATEST(0,2-(SELECT count(*)::int FROM public.orders WHERE user_id=auth.uid() AND status <> 'Cancelled')) $$;
DO $migration$ DECLARE def text; BEGIN
 def := pg_get_functiondef('public.place_order_v2(uuid,jsonb,text,uuid,text,text,text,date,text,boolean)'::regprocedure);
 def := replace(def, 'status = ''Delivered''', 'status <> ''Cancelled''');
 def := replace(def, 'TIFFIN50 is valid only on your first 2 delivered orders', 'TIFFIN50 is valid only on your first 2 orders');
 EXECUTE def;
 def := replace(def, 'place_order_v2(', 'place_order_v3(');
 def := replace(def, '_meal_slot', '_scheduled_time');
 def := replace(def, 'slot_time := CASE _scheduled_time WHEN ''breakfast'' THEN time ''08:00'' WHEN ''lunch'' THEN time ''12:30'' WHEN ''dinner'' THEN time ''19:30'' END;', 'slot_time := _scheduled_time::time; IF slot_time NOT BETWEEN time ''07:00'' AND time ''23:00'' OR extract(minute FROM slot_time)::int % 15 <> 0 OR extract(second FROM slot_time) <> 0 THEN RAISE EXCEPTION ''Choose a time from 7:00 AM to 11:00 PM in 15-minute intervals''; END IF;');
 def := replace(def, 'Choose a valid meal slot', 'Choose a delivery time');
 def := replace(def, '<= now() THEN', '< now() + interval ''45 minutes'' THEN');
 def := replace(def, 'This meal slot has already started', 'Choose a delivery time at least 45 minutes from now');
 def := replace(def, 'scheduled_date,meal_slot,gate_drop', 'scheduled_date,scheduled_time,gate_drop');
 def := replace(def, '_payment_method,_scheduled_date,_scheduled_time,coalesce', '_payment_method,_scheduled_date,_scheduled_time::time,coalesce');
 EXECUTE def;
END $migration$;
REVOKE ALL ON FUNCTION public.place_order_v3(uuid,jsonb,text,uuid,text,text,text,date,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order_v3(uuid,jsonb,text,uuid,text,text,text,date,text,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.guard_order_coupon() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text,0));
 IF upper(NEW.coupon_code)='TIFFIN50' AND (SELECT count(*) FROM public.orders WHERE user_id=NEW.user_id AND status <> 'Cancelled') >= 2 THEN RAISE EXCEPTION 'TIFFIN50 is valid only on your first 2 orders'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER guard_order_coupon BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_order_coupon();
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
  IF o.user_id=uid AND NOT (is_owner OR is_admin) THEN
   delivery_at := (o.scheduled_date + coalesce(o.scheduled_time,CASE o.meal_slot WHEN 'breakfast' THEN time '08:00' WHEN 'lunch' THEN time '12:30' WHEN 'dinner' THEN time '19:30' END)) AT TIME ZONE 'Asia/Kolkata';
   IF (o.scheduled_date IS NULL AND now() >= o.created_at + interval '120 seconds') OR (o.scheduled_date IS NOT NULL AND (delivery_at IS NULL OR now() > delivery_at - interval '60 minutes')) THEN RAISE EXCEPTION 'Kitchen has started preparing your fresh meal — cancellation is no longer available'; END IF;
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