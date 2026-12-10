ALTER TABLE public.orders ADD COLUMN cod_handling_fee integer NOT NULL DEFAULT 0, ADD COLUMN scheduled_date date, ADD COLUMN meal_slot text, ADD COLUMN gate_drop boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD CONSTRAINT orders_cod_fee_valid CHECK (cod_handling_fee IN (0,10)), ADD CONSTRAINT orders_schedule_valid CHECK ((scheduled_date IS NULL AND meal_slot IS NULL) OR (scheduled_date IS NOT NULL AND meal_slot IN ('breakfast','lunch','dinner') AND payment_method = 'razorpay'));
CREATE OR REPLACE FUNCTION public.place_order_v2(_kitchen_id uuid, _items jsonb, _coupon text, _doorstep_id uuid, _cooking text, _delivery_instr text, _payment_method text, _scheduled_date date DEFAULT NULL, _meal_slot text DEFAULT NULL, _gate_drop boolean DEFAULT false)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); k public.kitchens; d public.doorsteps; p public.profiles; it jsonb; dish public.dishes; qty int; lines jsonb := '[]'::jsonb; subtotal int := 0; disc int := 0; dfee int; pfee int := 10; codfee int; delivered_count int; new_id uuid; today date := (now() AT TIME ZONE 'Asia/Kolkata')::date; slot_time time;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
 IF _payment_method IS NULL OR _payment_method NOT IN ('cod','razorpay') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
 IF _scheduled_date IS NOT NULL THEN
  IF _payment_method = 'cod' THEN RAISE EXCEPTION 'Online Payment required to confirm scheduled meal slots'; END IF;
  IF _scheduled_date NOT IN (today, today + 1) THEN RAISE EXCEPTION 'Choose Today or Tomorrow'; END IF;
  slot_time := CASE _meal_slot WHEN 'breakfast' THEN time '08:00' WHEN 'lunch' THEN time '12:30' WHEN 'dinner' THEN time '19:30' END;
  IF slot_time IS NULL THEN RAISE EXCEPTION 'Choose a valid meal slot'; END IF;
  IF (_scheduled_date + slot_time) AT TIME ZONE 'Asia/Kolkata' <= now() THEN RAISE EXCEPTION 'This meal slot has already started'; END IF;
 ELSIF _meal_slot IS NOT NULL THEN RAISE EXCEPTION 'Choose a delivery date'; END IF;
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
  SELECT count(*) INTO delivered_count FROM public.orders WHERE user_id = uid AND status = 'Delivered';
  IF subtotal < 129 THEN RAISE EXCEPTION 'TIFFIN50 needs a minimum order of ₹129'; END IF;
  IF delivered_count >= 2 THEN RAISE EXCEPTION 'TIFFIN50 is valid only on your first 2 delivered orders'; END IF;
  disc := LEAST(floor(subtotal * 0.5)::int,60);
 ELSIF _coupon IS NOT NULL AND _coupon <> '' THEN RAISE EXCEPTION 'Invalid coupon'; END IF;
 dfee := CASE WHEN subtotal >= 250 THEN 0 ELSE 30 END;
 INSERT INTO public.orders (user_id,kitchen_id,items,item_total,discount,delivery_fee,platform_fee,cod_handling_fee,grand_total,coupon_code,cooking_instructions,delivery_instructions,delivery_address,customer_name,customer_phone,payment_method,scheduled_date,meal_slot,gate_drop)
 VALUES (uid,_kitchen_id,lines,subtotal,disc,dfee,pfee,codfee,subtotal-disc+dfee+pfee+codfee,CASE WHEN disc > 0 THEN 'TIFFIN50' END,left(coalesce(_cooking,''),500),left(coalesce(_delivery_instr,''),500),d.label || ': ' || d.address || CASE WHEN d.landmark <> '' THEN ' (Near ' || d.landmark || ')' ELSE '' END || ', ' || d.area,coalesce(p.full_name,''),coalesce(p.phone,''),_payment_method,_scheduled_date,_meal_slot,coalesce(_gate_drop,false)) RETURNING id INTO new_id;
 RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.place_order_v2(uuid,jsonb,text,uuid,text,text,text,date,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order_v2(uuid,jsonb,text,uuid,text,text,text,date,text,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.place_order(_kitchen_id uuid,_items jsonb,_coupon text,_doorstep_id uuid,_cooking text,_delivery_instr text,_payment_method text) RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ SELECT public.place_order_v2(_kitchen_id,_items,_coupon,_doorstep_id,_cooking,_delivery_instr,_payment_method,NULL,NULL,false) $$;
REVOKE ALL ON FUNCTION public.place_order(uuid,jsonb,text,uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(uuid,jsonb,text,uuid,text,text,text) TO authenticated;