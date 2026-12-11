ALTER TABLE public.orders DROP CONSTRAINT orders_schedule_valid;
ALTER TABLE public.orders ADD CONSTRAINT orders_schedule_valid CHECK ((scheduled_date IS NULL AND meal_slot IS NULL AND scheduled_time IS NULL) OR (scheduled_date IS NOT NULL AND payment_method='razorpay' AND ((meal_slot IN ('breakfast','lunch','dinner') AND scheduled_time IS NULL) OR (meal_slot IS NULL AND scheduled_time IS NOT NULL AND (scheduled_time >= time '07:00' OR scheduled_time <= time '02:30') AND extract(second FROM scheduled_time)=0)))) NOT VALID;
DO $mig$
DECLARE def text;
BEGIN
 def := pg_get_functiondef('public.place_order_v3(uuid,jsonb,text,uuid,text,text,text,date,text,boolean)'::regprocedure);
 def := replace(def, 'IF slot_time NOT BETWEEN time ''07:00'' AND time ''23:00'' OR extract(minute FROM slot_time)::int % 15 <> 0 OR extract(second FROM slot_time) <> 0 THEN RAISE EXCEPTION ''Choose a time from 7:00 AM to 11:00 PM in 15-minute intervals''; END IF;', 'IF NOT (slot_time >= time ''07:00'' OR slot_time <= time ''02:30'') OR extract(minute FROM slot_time)::int % 30 <> 0 OR extract(second FROM slot_time) <> 0 THEN RAISE EXCEPTION ''Choose a 30-minute window from 7:00 AM to 3:00 AM''; END IF;');
 def := replace(def, '(_scheduled_date + slot_time) AT TIME ZONE', '(_scheduled_date + CASE WHEN slot_time < time ''07:00'' THEN 1 ELSE 0 END + slot_time) AT TIME ZONE');
 def := replace(def, 'LEAST(floor(subtotal * 0.5)::int,60)', 'LEAST(round(subtotal * 0.5)::int,60)');
 IF position('% 30' in def) = 0 OR position('round(subtotal' in def) = 0 THEN RAISE EXCEPTION 'place_order_v3 patch failed'; END IF;
 EXECUTE def;
 def := pg_get_functiondef('public.update_order_status_v2(uuid,text,integer)'::regprocedure);
 def := replace(def, 'delivery_at := (o.scheduled_date + coalesce', 'delivery_at := (o.scheduled_date + CASE WHEN o.scheduled_time < time ''07:00'' THEN 1 ELSE 0 END + coalesce');
 IF position('THEN 1 ELSE 0 END + coalesce' in def) = 0 THEN RAISE EXCEPTION 'cancel patch failed'; END IF;
 EXECUTE def;
END $mig$;