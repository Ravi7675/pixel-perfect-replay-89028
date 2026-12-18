CREATE FUNCTION public.admin_customer_page(_after uuid DEFAULT NULL, _limit integer DEFAULT 50) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=auth.uid() AND lower(email)='ravivarma96890@gmail.com') THEN
 RAISE EXCEPTION 'Only the authorized TiffinBlend admin can view customers' USING ERRCODE='42501';
 END IF;
 IF _limit IS NULL OR _limit < 1 OR _limit > 500 THEN RAISE EXCEPTION 'Invalid customer page size'; END IF;
 WITH page AS (
 SELECT p.id,p.full_name,COALESCE(NULLIF(p.phone,''),NULLIF(u.phone,''),u.raw_user_meta_data->>'phone','') AS phone,COALESCE(u.email,'') AS email,p.created_at AS joined_at,COALESCE(u.raw_user_meta_data->>'preferredLanguage','') AS preferred_language,
 (SELECT count(*) FROM public.orders o WHERE o.user_id=p.id) AS order_count,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('label',d.label,'area',d.area,'address',d.address,'landmark',d.landmark) ORDER BY d.created_at,d.id) FROM public.doorsteps d WHERE d.user_id=p.id),'[]'::jsonb) AS addresses
 FROM public.profiles p LEFT JOIN auth.users u ON u.id=p.id WHERE _after IS NULL OR p.id > _after ORDER BY p.id LIMIT _limit
 ) SELECT jsonb_build_object('rows',COALESCE((SELECT jsonb_agg(to_jsonb(page) ORDER BY id) FROM page),'[]'::jsonb),'total',(SELECT count(*) FROM public.profiles),'with_orders',(SELECT count(*) FROM public.profiles p WHERE EXISTS(SELECT 1 FROM public.orders o WHERE o.user_id=p.id))) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_customer_page(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_customer_page(uuid,integer) TO authenticated;