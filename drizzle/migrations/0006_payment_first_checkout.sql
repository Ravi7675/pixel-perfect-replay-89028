CREATE TABLE public.payment_checkouts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, snapshot jsonb NOT NULL, amount integer NOT NULL CHECK(amount > 0), razorpay_order_id text UNIQUE, order_id uuid REFERENCES public.orders(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX payment_checkouts_user_idx ON public.payment_checkouts(user_id);
CREATE INDEX payment_checkouts_order_idx ON public.payment_checkouts(order_id);
GRANT SELECT ON public.payment_checkouts TO authenticated;
GRANT ALL ON public.payment_checkouts TO service_role;
ALTER TABLE public.payment_checkouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "customers read own checkout attempts" ON public.payment_checkouts FOR SELECT TO authenticated USING (user_id = auth.uid());
ALTER TABLE public.orders ADD COLUMN razorpay_order_id text, ADD COLUMN razorpay_payment_id text;
CREATE UNIQUE INDEX orders_razorpay_order_unique ON public.orders(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
CREATE UNIQUE INDEX orders_razorpay_payment_unique ON public.orders(razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;
CREATE FUNCTION public.prepare_online_checkout(_kitchen_id uuid, _items jsonb, _coupon text, _doorstep_id uuid, _cooking text, _delivery_instr text, _scheduled_date date DEFAULT NULL, _scheduled_time text DEFAULT NULL, _gate_drop boolean DEFAULT false) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); k public.kitchens; d public.doorsteps; p public.profiles; it jsonb; dish public.dishes; qty int; lines jsonb := '[]'; subtotal int := 0; disc int := 0; dfee int; used int; result uuid; today date := (now() AT TIME ZONE 'Asia/Kolkata')::date; st time;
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
INSERT INTO public.payment_checkouts(user_id,amount,snapshot) VALUES(uid,(subtotal-disc+dfee+10)*100,jsonb_build_object('user_id',uid,'kitchen_id',_kitchen_id,'items',lines,'item_total',subtotal,'discount',disc,'delivery_fee',dfee,'platform_fee',10,'cod_handling_fee',0,'grand_total',subtotal-disc+dfee+10,'coupon_code',CASE WHEN disc>0 THEN 'TIFFIN50' END,'cooking_instructions',left(coalesce(_cooking,''),500),'delivery_instructions',left(coalesce(_delivery_instr,''),500),'delivery_address',d.label || ': ' || d.address || CASE WHEN coalesce(d.landmark,'')<>'' THEN ' (Near '||d.landmark||')' ELSE '' END || ', '||d.area,'customer_name',coalesce(p.full_name,''),'customer_phone',coalesce(p.phone,''),'payment_method','razorpay','scheduled_date',_scheduled_date,'scheduled_time',st,'gate_drop',coalesce(_gate_drop,false))) RETURNING id INTO result;
RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.prepare_online_checkout(uuid,jsonb,text,uuid,text,text,date,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.prepare_online_checkout(uuid,jsonb,text,uuid,text,text,date,text,boolean) TO authenticated;
CREATE FUNCTION public.complete_online_checkout(_checkout_id uuid, _payment_id text, _amount integer, _razorpay_order_id text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.payment_checkouts; s public.orders; result uuid;
BEGIN
SELECT * INTO c FROM public.payment_checkouts WHERE id=_checkout_id FOR UPDATE;
IF c.id IS NULL OR c.razorpay_order_id IS DISTINCT FROM _razorpay_order_id OR c.amount<>_amount OR coalesce(_payment_id,'')='' THEN RAISE EXCEPTION 'Payment does not match checkout'; END IF;
IF c.order_id IS NOT NULL THEN RETURN c.order_id; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(c.user_id::text,0));
s := jsonb_populate_record(NULL::public.orders,c.snapshot);
INSERT INTO public.orders(user_id,kitchen_id,items,item_total,discount,delivery_fee,platform_fee,cod_handling_fee,grand_total,coupon_code,cooking_instructions,delivery_instructions,delivery_address,customer_name,customer_phone,payment_method,scheduled_date,scheduled_time,gate_drop,razorpay_order_id,razorpay_payment_id) VALUES(s.user_id,s.kitchen_id,s.items,s.item_total,s.discount,s.delivery_fee,s.platform_fee,0,s.grand_total,s.coupon_code,s.cooking_instructions,s.delivery_instructions,s.delivery_address,s.customer_name,s.customer_phone,'razorpay',s.scheduled_date,s.scheduled_time,s.gate_drop,c.razorpay_order_id,_payment_id) RETURNING id INTO result;
UPDATE public.payment_checkouts SET order_id=result WHERE id=c.id;
RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.complete_online_checkout(uuid,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_online_checkout(uuid,text,integer,text) TO service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.kitchens;