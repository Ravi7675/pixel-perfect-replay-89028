CREATE OR REPLACE FUNCTION public.tiffin_streak_for_days(_days date[], _day date) RETURNS integer LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE monday date := _day-(extract(isodow FROM _day)::int-1); i integer; result integer:=0;
BEGIN
FOR i IN 0..4 LOOP
 IF monday+i>_day THEN EXIT; END IF;
 IF NOT coalesce(monday+i=ANY(_days),false) THEN
  IF monday+i<_day THEN RETURN 0; END IF;
  EXIT;
 END IF;
 result:=result+1;
END LOOP;
RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.tiffin_streak_for_days(date[],date) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.tiffin_week_streak(_user uuid,_day date) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.tiffin_streak_for_days(array_agg(DISTINCT coalesce(scheduled_date,(created_at AT TIME ZONE 'Asia/Kolkata')::date)),_day) FROM public.orders WHERE user_id=_user AND status='Delivered' AND coalesce(scheduled_date,(created_at AT TIME ZONE 'Asia/Kolkata')::date) BETWEEN _day-(extract(isodow FROM _day)::int-1) AND _day $$;
CREATE OR REPLACE FUNCTION public.gate_buddy_matches(_host jsonb,_request jsonb,_now timestamptz) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
SELECT coalesce((_host->>'id') IS NOT NULL AND (_host->>'user_id')<> (_request->>'user_id') AND (_host->>'kitchen_id')=(_request->>'kitchen_id') AND (_host->>'status') IN ('Placed','Preparing') AND (_host->>'scheduled_date')=(_request->>'scheduled_date') AND (_host->>'scheduled_time')::time=(_request->>'scheduled_time')::time AND public.buddy_address_key(_host->>'delivery_address')=public.buddy_address_key(_request->>'delivery_address') AND ((_request->>'scheduled_date')::date+CASE WHEN (_request->>'scheduled_time')::time<time '07:00' THEN 1 ELSE 0 END+(_request->>'scheduled_time')::time) AT TIME ZONE 'Asia/Kolkata'>_now,false)
$$;
REVOKE ALL ON FUNCTION public.gate_buddy_matches(jsonb,jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.verify_gate_buddy(_host uuid,_user uuid,_kitchen uuid,_address text,_date date,_time time) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h public.orders;
BEGIN
 SELECT * INTO h FROM public.orders WHERE id=_host FOR SHARE;
 RETURN public.gate_buddy_matches(to_jsonb(h),jsonb_build_object('user_id',_user,'kitchen_id',_kitchen,'delivery_address',_address,'scheduled_date',_date,'scheduled_time',_time),now());
END $$;