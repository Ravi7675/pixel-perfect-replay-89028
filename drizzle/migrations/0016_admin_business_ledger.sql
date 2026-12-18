CREATE FUNCTION public.is_business_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND public.has_role(auth.uid(),'admin'::public.app_role) AND EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND lower(email)='ravivarma96890@gmail.com') $$;
REVOKE ALL ON FUNCTION public.is_business_admin() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_business_admin() TO authenticated;
CREATE TABLE public.admin_expenses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), expense_date date NOT NULL DEFAULT current_date, category text NOT NULL CHECK(category IN ('Kitchen Payout','Delivery Rider Payout','Marketing','Domain & Tech','Other')), description text NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 500), amount numeric(12,2) NOT NULL CHECK(amount>0), created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX admin_expenses_creator_date_idx ON public.admin_expenses(created_by,expense_date DESC);
GRANT SELECT,INSERT ON public.admin_expenses TO authenticated;
GRANT ALL ON public.admin_expenses TO service_role;
ALTER TABLE public.admin_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authorized admin reads expenses" ON public.admin_expenses FOR SELECT TO authenticated USING ((SELECT public.is_business_admin()));
CREATE POLICY "authorized admin records expenses" ON public.admin_expenses FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_business_admin()) AND created_by=(SELECT auth.uid()));
CREATE FUNCTION public.admin_business_summary() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.is_business_admin() THEN RAISE EXCEPTION 'Only the authorized TiffinBlend admin can view the business ledger' USING ERRCODE='42501'; END IF;
 WITH live AS (SELECT *, payment_status='paid' AND (payment_method='razorpay' OR (payment_method='cod' AND status='Delivered')) AS collected FROM public.orders WHERE status<>'Cancelled'), totals AS (
 SELECT COALESCE(sum(item_total),0) AS gross_order_value, COALESCE(sum(grand_total) FILTER(WHERE collected AND payment_method='razorpay'),0) AS online_collected, COALESCE(sum(grand_total) FILTER(WHERE collected AND payment_method='cod'),0) AS cod_collected,COALESCE(sum(platform_fee) FILTER(WHERE collected),0) AS platform_fees,COALESCE(sum(delivery_fee) FILTER(WHERE collected),0) AS delivery_fees,COALESCE(sum(cod_handling_fee) FILTER(WHERE collected),0) AS cod_handling_fees,COALESCE(sum(discount) FILTER(WHERE upper(coupon_code)='TIFFIN50'),0) AS welcome_discounts, COALESCE(sum(grand_total) FILTER(WHERE NOT collected),0) AS pending_collection, count(*) FILTER(WHERE status='Delivered') AS delivered_orders FROM live
 ), expenses AS (SELECT COALESCE(sum(amount),0) AS total_expenses, count(*) AS expense_count FROM public.admin_expenses)
 SELECT to_jsonb(totals)||to_jsonb(expenses)||jsonb_build_object('total_collected',online_collected+cod_collected,'net_balance',online_collected+cod_collected-total_expenses,'registered_users',(SELECT count(*) FROM public.profiles),'active_customers',(SELECT count(*) FROM public.profiles p WHERE EXISTS(SELECT 1 FROM live o WHERE o.user_id=p.id))) INTO result FROM totals CROSS JOIN expenses;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_business_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_business_summary() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_customer_page(_after uuid DEFAULT NULL, _limit integer DEFAULT 50) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.is_business_admin() THEN RAISE EXCEPTION 'Only the authorized TiffinBlend admin can view customers' USING ERRCODE='42501'; END IF;
 IF _limit IS NULL OR _limit<1 OR _limit>500 THEN RAISE EXCEPTION 'Invalid customer page size'; END IF;
 WITH page AS (
 SELECT p.id,p.full_name,COALESCE(NULLIF(p.phone,''),NULLIF(u.phone,''),u.raw_user_meta_data->>'phone','') AS phone,COALESCE(u.email,'') AS email,p.created_at AS joined_at,COALESCE(u.raw_user_meta_data->>'preferredLanguage','') AS preferred_language,(SELECT count(*) FROM public.orders o WHERE o.user_id=p.id) AS order_count,
 COALESCE((SELECT sum(grand_total) FROM public.orders o WHERE o.user_id=p.id AND status<>'Cancelled' AND payment_status='paid' AND (payment_method='razorpay' OR(payment_method='cod' AND status='Delivered'))),0) AS total_spent,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('label',d.label,'area',d.area,'address',d.address,'landmark',d.landmark) ORDER BY d.created_at,d.id) FROM public.doorsteps d WHERE d.user_id=p.id),'[]'::jsonb) AS addresses
 FROM public.profiles p LEFT JOIN auth.users u ON u.id=p.id WHERE _after IS NULL OR p.id>_after ORDER BY p.id LIMIT _limit
 ) SELECT jsonb_build_object('rows',COALESCE((SELECT jsonb_agg(to_jsonb(page) ORDER BY id) FROM page),'[]'::jsonb),'total',(SELECT count(*) FROM public.profiles),'with_orders',(SELECT count(*) FROM public.profiles p WHERE EXISTS(SELECT 1 FROM public.orders o WHERE o.user_id=p.id))) INTO result;
 RETURN result;
END $$;
CREATE FUNCTION public.admin_business_orders(_customer uuid DEFAULT NULL,_after uuid DEFAULT NULL,_limit integer DEFAULT 50) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.is_business_admin() THEN RAISE EXCEPTION 'Only the authorized TiffinBlend admin can view order history' USING ERRCODE='42501'; END IF;
 IF _limit IS NULL OR _limit<1 OR _limit>500 THEN RAISE EXCEPTION 'Invalid order page size'; END IF;
 SELECT COALESCE(jsonb_agg(to_jsonb(page) ORDER BY id),'[]'::jsonb) INTO result FROM (SELECT id,user_id,items,created_at,scheduled_date,scheduled_time,payment_method,payment_status,status,grand_total,delivery_address FROM public.orders WHERE (_customer IS NULL OR user_id=_customer) AND (_after IS NULL OR id>_after) ORDER BY id LIMIT _limit) page;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_business_orders(uuid,uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_business_orders(uuid,uuid,integer) TO authenticated;