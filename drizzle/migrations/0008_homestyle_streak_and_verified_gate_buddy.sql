ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS buddy_order_id uuid REFERENCES public.orders(id), ADD COLUMN IF NOT EXISTS friday_reward text;
CREATE INDEX IF NOT EXISTS orders_buddy_order_idx ON public.orders(buddy_order_id);
CREATE OR REPLACE FUNCTION public.tiffin_week_streak(_user uuid, _day date) RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE monday date := _day - (extract(isodow FROM _day)::int-1); i integer; result integer := 0;
BEGIN
 FOR i IN 0..4 LOOP
  IF monday+i > _day THEN EXIT; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.orders WHERE user_id=_user AND status='Delivered' AND coalesce(scheduled_date,(created_at AT TIME ZONE 'Asia/Kolkata')::date)=monday+i) THEN
   IF monday+i < _day THEN RETURN 0; END IF;
   EXIT;
  END IF;
  result := result+1;
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.tiffin_week_streak(uuid,date) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.my_tiffin_streak() RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.tiffin_week_streak(auth.uid(),(now() AT TIME ZONE 'Asia/Kolkata')::date) $$;
REVOKE ALL ON FUNCTION public.my_tiffin_streak() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_tiffin_streak() TO authenticated;
CREATE OR REPLACE FUNCTION public.buddy_address_key(_address text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT regexp_replace(lower(regexp_replace(coalesce(_address,''),'^[^:]*:','')), '[^a-z0-9]', '', 'g') $$;
CREATE OR REPLACE FUNCTION public.verify_gate_buddy(_host uuid, _user uuid, _kitchen uuid, _address text, _date date, _time time) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h public.orders;
BEGIN
 SELECT * INTO h FROM public.orders WHERE id=_host FOR SHARE;
 RETURN h.id IS NOT NULL AND h.user_id<>_user AND h.kitchen_id=_kitchen AND h.status IN ('Placed','Preparing') AND h.scheduled_date IS NOT NULL AND h.scheduled_date=_date AND h.scheduled_time=_time AND public.buddy_address_key(h.delivery_address)=public.buddy_address_key(_address) AND (_date + CASE WHEN _time<time '07:00' THEN 1 ELSE 0 END + _time) AT TIME ZONE 'Asia/Kolkata' > now();
END $$;
REVOKE ALL ON FUNCTION public.verify_gate_buddy(uuid,uuid,uuid,text,date,time) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.gate_buddy_preview(_host uuid, _kitchen uuid, _doorstep uuid, _date date, _time text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.doorsteps;
BEGIN
 IF auth.uid() IS NULL THEN RETURN false; END IF;
 SELECT * INTO d FROM public.doorsteps WHERE id=_doorstep AND user_id=auth.uid();
 IF d.id IS NULL THEN RETURN false; END IF;
 RETURN coalesce(public.verify_gate_buddy(_host,auth.uid(),_kitchen,d.label||': '||d.address||CASE WHEN coalesce(d.landmark,'')<>'' THEN ' (Near '||d.landmark||')' ELSE '' END||', '||d.area,_date,_time::time),false);
END $$;
REVOKE ALL ON FUNCTION public.gate_buddy_preview(uuid,uuid,uuid,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.gate_buddy_preview(uuid,uuid,uuid,date,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.my_friday_reward(_date date) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT auth.uid() IS NOT NULL AND extract(isodow FROM _date)=5 AND public.tiffin_week_streak(auth.uid(),_date)>=4 AND NOT EXISTS(SELECT 1 FROM public.orders WHERE user_id=auth.uid() AND status<>'Cancelled' AND friday_reward IS NOT NULL AND coalesce(scheduled_date,(created_at AT TIME ZONE 'Asia/Kolkata')::date)=_date)
$$;
REVOKE ALL ON FUNCTION public.my_friday_reward(date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_friday_reward(date) TO authenticated;
CREATE OR REPLACE FUNCTION public.assign_friday_reward() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE day date := coalesce(NEW.scheduled_date,(NEW.created_at AT TIME ZONE 'Asia/Kolkata')::date);
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text,0));
 NEW.friday_reward := NULL;
 IF extract(isodow FROM day)=5 AND public.tiffin_week_streak(NEW.user_id,day)>=4 AND NOT EXISTS(SELECT 1 FROM public.orders WHERE user_id=NEW.user_id AND status<>'Cancelled' AND friday_reward IS NOT NULL AND coalesce(scheduled_date,(created_at AT TIME ZONE 'Asia/Kolkata')::date)=day) THEN
  NEW.friday_reward := 'Friday Sweet / Buttermilk · ₹0';
  NEW.cooking_instructions := left(coalesce(NEW.cooking_instructions,''),450)||'; Friday Sweet / Buttermilk reward: ₹0';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_friday_reward() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER assign_friday_reward_before_insert BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.assign_friday_reward();
CREATE OR REPLACE FUNCTION public.place_order_v4(_kitchen_id uuid, _items jsonb, _coupon text, _doorstep_id uuid, _cooking text, _delivery_instr text, _payment_method text, _scheduled_date date DEFAULT NULL::date, _scheduled_time text DEFAULT NULL::text, _gate_drop boolean DEFAULT false, _buddy_order uuid DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); k public.kitchens; d public.doorsteps; p public.profiles; it jsonb; dish public.dishes; qty int; lines jsonb := '[]'::jsonb; subtotal int := 0; disc int := 0; dfee int; pfee int := 10; codfee int; delivered_count int; new_id uuid; today date := (now() AT TIME ZONE 'Asia/Kolkata')::date; slot_time time;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
 IF _payment_method IS NULL OR _payment_method NOT IN ('cod','razorpay') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
 IF _scheduled_date IS NOT NULL THEN
  IF _payment_method = 'cod' THEN RAISE EXCEPTION 'Online Payment required to confirm scheduled meal slots'; END IF;
  IF _scheduled_date NOT IN (today, today + 1) THEN RAISE EXCEPTION 'Choose Today or Tomorrow'; END IF;
  slot_time := _scheduled_time::time; IF NOT (slot_time >= time '07:00' OR slot_time <= time '02:30') OR extract(minute FROM slot_time)::int % 30 <> 0 OR extract(second FROM slot_time) <> 0 THEN RAISE EXCEPTION 'Choose a 30-minute window from 7:00 AM to 3:00 AM'; END IF;
  IF slot_time IS NULL THEN RAISE EXCEPTION 'Choose a delivery time'; END IF;
  IF (_scheduled_date + CASE WHEN slot_time < time '07:00' THEN 1 ELSE 0 END + slot_time) AT TIME ZONE 'Asia/Kolkata' < now() + interval '45 minutes' THEN RAISE EXCEPTION 'Choose a delivery time at least 45 minutes from now'; END IF;
 ELSIF _scheduled_time IS NOT NULL THEN RAISE EXCEPTION 'Choose a delivery date'; END IF;
 IF _payment_method = 'razorpay' THEN RAISE EXCEPTION 'Online payments are not set up yet. Scheduled meals cannot be confirmed until Razorpay is connected.'; END IF;
 codfee := CASE WHEN _payment_method = 'cod' THEN 10 ELSE 0 END;
 SELECT * INTO k FROM public.kitchens WHERE id = _kitchen_id;
 IF k.id IS NULL OR k.status <> 'approved' THEN RAISE EXCEPTION 'Kitchen not available'; END IF;
 IF NOT k.is_open THEN RAISE EXCEPTION 'Kitchen is closed right now'; END IF;
 SELECT * INTO d FROM public.doorsteps WHERE id = _doorstep_id AND user_id = uid;
 IF d.id IS NULL THEN RAISE EXCEPTION 'Please choose a delivery address'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id = uid;
 IF _items IS NULL OR jsonb_typeof(_items) <> 'array' THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
  qty := (it->>'qty')::int;
  IF qty IS NULL OR qty < 1 OR qty > 50 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
  SELECT * INTO dish FROM public.dishes WHERE id = (it->>'dish_id')::uuid AND kitchen_id = _kitchen_id;
  IF dish.id IS NULL OR NOT dish.in_stock THEN RAISE EXCEPTION 'An item is out of stock'; END IF;
  subtotal := subtotal + dish.price * qty;
  lines := lines || jsonb_build_object('dish_id',dish.id,'name',dish.name,'price',dish.price,'qty',qty,'is_veg',dish.is_veg);
 END LOOP;
 IF subtotal = 0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;
 IF _coupon IS NOT NULL AND upper(_coupon) = 'TIFFIN50' THEN
  SELECT count(*) INTO delivered_count FROM public.orders WHERE user_id = uid AND status <> 'Cancelled';
  IF subtotal < 129 THEN RAISE EXCEPTION 'TIFFIN50 needs a minimum order of ₹129'; END IF;
  IF delivered_count >= 2 THEN RAISE EXCEPTION 'TIFFIN50 is valid only on your first 2 orders'; END IF;
  disc := LEAST(round(subtotal * 0.5)::int,60);
 ELSIF _coupon IS NOT NULL AND _coupon <> '' THEN RAISE EXCEPTION 'Invalid coupon'; END IF;
 dfee := CASE WHEN subtotal >= 250 THEN 0 ELSE 30 END;
 IF _buddy_order IS NOT NULL THEN
 IF NOT coalesce(public.verify_gate_buddy(_buddy_order,uid,_kitchen_id,d.label || ': ' || d.address || CASE WHEN d.landmark <> '' THEN ' (Near ' || d.landmark || ')' ELSE '' END || ', ' || d.area,_scheduled_date,_scheduled_time::time),false) THEN RAISE EXCEPTION 'Gate Buddy requires a neighbor order at the same address, kitchen and scheduled window'; END IF;
 dfee:=0; pfee:=0;
 END IF;
 INSERT INTO public.orders (user_id,kitchen_id,items,item_total,discount,delivery_fee,platform_fee,cod_handling_fee,grand_total,coupon_code,cooking_instructions,delivery_instructions,delivery_address,customer_name,customer_phone,payment_method,scheduled_date,scheduled_time,gate_drop,buddy_order_id)
 VALUES (uid,_kitchen_id,lines,subtotal,disc,dfee,pfee,codfee,subtotal-disc+dfee+pfee+codfee,CASE WHEN disc > 0 THEN 'TIFFIN50' END,left(coalesce(_cooking,''),500),left(coalesce(_delivery_instr,''),500),d.label || ': ' || d.address || CASE WHEN d.landmark <> '' THEN ' (Near ' || d.landmark || ')' ELSE '' END || ', ' || d.area,coalesce(p.full_name,''),coalesce(p.phone,''),_payment_method,_scheduled_date,_scheduled_time::time,coalesce(_gate_drop,false),_buddy_order) RETURNING id INTO new_id;
 RETURN new_id;
END $function$;
CREATE OR REPLACE FUNCTION public.prepare_online_checkout_v2(_kitchen_id uuid, _items jsonb, _coupon text, _doorstep_id uuid, _cooking text, _delivery_instr text, _scheduled_date date DEFAULT NULL::date, _scheduled_time text DEFAULT NULL::text, _gate_drop boolean DEFAULT false, _buddy_order uuid DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); k public.kitchens; d public.doorsteps; p public.profiles; it jsonb; dish public.dishes; qty int; lines jsonb := '[]'; subtotal int := 0; disc int := 0; dfee int; pfee int := 10; used int; result uuid; today date := (now() AT TIME ZONE 'Asia/Kolkata')::date; st time;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
IF _scheduled_date IS NOT NULL THEN
 IF _scheduled_date NOT IN (today,today+1) THEN RAISE EXCEPTION 'Choose Today or Tomorrow'; END IF;
 st := _scheduled_time::time;
 IF st IS NULL OR NOT (st >= time '07:00' OR st <= time '02:30') OR extract(minute FROM st)::int % 30 <> 0 OR extract(second FROM st) <> 0 THEN RAISE EXCEPTION 'Choose a valid 30-minute delivery window'; END IF;
 IF (_scheduled_date + CASE WHEN st < time '07:00' THEN 1 ELSE 0 END + st) AT TIME ZONE 'Asia/Kolkata' < now()+interval '45 minutes' THEN RAISE EXCEPTION 'Choose a delivery time at least 45 minutes from now'; END IF;
ELSIF _scheduled_time IS NOT NULL THEN RAISE EXCEPTION 'Choose a delivery date'; END IF;
SELECT * INTO k FROM public.kitchens WHERE id=_kitchen_id;
IF k.id IS NULL OR k.status <> 'approved' OR NOT k.is_open THEN RAISE EXCEPTION 'Kitchen is not available for orders'; END IF;
SELECT * INTO d FROM public.doorsteps WHERE id=_doorstep_id AND user_id=uid;
IF d.id IS NULL THEN RAISE EXCEPTION 'Please choose your delivery address'; END IF;
SELECT * INTO p FROM public.profiles WHERE id=uid;
IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items)>100 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
 qty := (it->>'qty')::int;
 IF qty IS NULL OR qty<1 OR qty>50 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
 SELECT * INTO dish FROM public.dishes WHERE id=(it->>'dish_id')::uuid AND kitchen_id=_kitchen_id;
 IF dish.id IS NULL OR NOT dish.in_stock THEN RAISE EXCEPTION 'An item is out of stock'; END IF;
 subtotal := subtotal + dish.price*qty;
 lines := lines || jsonb_build_object('dish_id',dish.id,'name',dish.name,'price',dish.price,'qty',qty,'is_veg',dish.is_veg);
END LOOP;
IF subtotal<=0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;
IF upper(coalesce(_coupon,''))='TIFFIN50' THEN
 SELECT count(*) INTO used FROM public.orders WHERE user_id=uid AND status<>'Cancelled';
 IF used>=2 THEN RAISE EXCEPTION 'TIFFIN50 is valid only on your first 2 orders'; END IF;
 IF subtotal<129 THEN RAISE EXCEPTION 'TIFFIN50 needs a minimum order of ₹129'; END IF;
 disc := least(round(subtotal*0.5)::int,60);
ELSIF coalesce(_coupon,'')<>'' THEN RAISE EXCEPTION 'Invalid coupon'; END IF;
dfee := CASE WHEN subtotal>=250 THEN 0 ELSE 30 END;
IF _buddy_order IS NOT NULL THEN
 IF NOT coalesce(public.verify_gate_buddy(_buddy_order,uid,_kitchen_id,d.label || ': ' || d.address || CASE WHEN coalesce(d.landmark,'')<>'' THEN ' (Near '||d.landmark||')' ELSE '' END || ', '||d.area,_scheduled_date,st),false) THEN RAISE EXCEPTION 'Gate Buddy requires a neighbor order at the same address, kitchen and scheduled window'; END IF;
 dfee:=0; pfee:=0;
END IF;
INSERT INTO public.payment_checkouts(user_id,amount,snapshot) VALUES(uid,(subtotal-disc+dfee+pfee)*100,jsonb_build_object('user_id',uid,'kitchen_id',_kitchen_id,'items',lines,'item_total',subtotal,'discount',disc,'delivery_fee',dfee,'platform_fee',pfee,'cod_handling_fee',0,'grand_total',subtotal-disc+dfee+pfee,'coupon_code',CASE WHEN disc>0 THEN 'TIFFIN50' END,'cooking_instructions',left(coalesce(_cooking,''),500),'delivery_instructions',left(coalesce(_delivery_instr,''),500),'delivery_address',d.label || ': ' || d.address || CASE WHEN coalesce(d.landmark,'')<>'' THEN ' (Near '||d.landmark||')' ELSE '' END || ', '||d.area,'customer_name',coalesce(p.full_name,''),'customer_phone',coalesce(p.phone,''),'payment_method','razorpay','scheduled_date',_scheduled_date,'scheduled_time',st,'gate_drop',coalesce(_gate_drop,false),'buddy_order_id',_buddy_order)) RETURNING id INTO result;
RETURN result;
END $function$;
CREATE OR REPLACE FUNCTION public.complete_online_checkout(_checkout_id uuid, _payment_id text, _amount integer, _razorpay_order_id text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c public.payment_checkouts; s public.orders; result uuid;
BEGIN
SELECT * INTO c FROM public.payment_checkouts WHERE id=_checkout_id FOR UPDATE;
IF c.id IS NULL OR c.razorpay_order_id IS DISTINCT FROM _razorpay_order_id OR c.amount<>_amount OR coalesce(_payment_id,'')='' THEN RAISE EXCEPTION 'Payment does not match checkout'; END IF;
IF c.order_id IS NOT NULL THEN RETURN c.order_id; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(c.user_id::text,0));
s := jsonb_populate_record(NULL::public.orders,c.snapshot);
INSERT INTO public.orders(user_id,kitchen_id,items,item_total,discount,delivery_fee,platform_fee,cod_handling_fee,grand_total,coupon_code,cooking_instructions,delivery_instructions,delivery_address,customer_name,customer_phone,payment_method,scheduled_date,scheduled_time,gate_drop,razorpay_order_id,razorpay_payment_id,buddy_order_id) VALUES(s.user_id,s.kitchen_id,s.items,s.item_total,s.discount,s.delivery_fee,s.platform_fee,0,s.grand_total,s.coupon_code,s.cooking_instructions,s.delivery_instructions,s.delivery_address,s.customer_name,s.customer_phone,'razorpay',s.scheduled_date,s.scheduled_time,s.gate_drop,c.razorpay_order_id,_payment_id,s.buddy_order_id) RETURNING id INTO result;
UPDATE public.payment_checkouts SET order_id=result WHERE id=c.id;
RETURN result;
END $function$;
REVOKE ALL ON FUNCTION public.place_order_v4(uuid,jsonb,text,uuid,text,text,text,date,text,boolean,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.place_order_v4(uuid,jsonb,text,uuid,text,text,text,date,text,boolean,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.prepare_online_checkout_v2(uuid,jsonb,text,uuid,text,text,date,text,boolean,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.prepare_online_checkout_v2(uuid,jsonb,text,uuid,text,text,date,text,boolean,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.complete_online_checkout(uuid,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_online_checkout(uuid,text,integer,text) TO service_role;
