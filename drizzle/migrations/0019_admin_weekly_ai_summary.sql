CREATE TABLE public.admin_weekly_summaries (week_start date PRIMARY KEY, status text NOT NULL CHECK(status IN ('generating','complete','failed','unknown')), attempt_id uuid NOT NULL DEFAULT gen_random_uuid(), summary text NOT NULL DEFAULT '', metrics jsonb NOT NULL DEFAULT '{}'::jsonb, model text NOT NULL DEFAULT 'openai/gpt-6-astra', generated_at timestamptz, error_message text, gateway_log_id text);
GRANT SELECT,INSERT,UPDATE ON public.admin_weekly_summaries TO authenticated;
GRANT ALL ON public.admin_weekly_summaries TO service_role;
ALTER TABLE public.admin_weekly_summaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Business admin reads weekly summaries" ON public.admin_weekly_summaries FOR SELECT TO authenticated USING ((select public.is_business_admin()));
CREATE POLICY "Business admin creates weekly summaries" ON public.admin_weekly_summaries FOR INSERT TO authenticated WITH CHECK ((select public.is_business_admin()));
CREATE POLICY "Business admin updates weekly summaries" ON public.admin_weekly_summaries FOR UPDATE TO authenticated USING ((select public.is_business_admin())) WITH CHECK ((select public.is_business_admin()));
CREATE OR REPLACE FUNCTION public.admin_weekly_metrics(_week date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; current_monday date := date_trunc('week', now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
IF NOT public.is_business_admin() THEN RAISE EXCEPTION 'Only the authorized admin can read weekly records' USING ERRCODE='42501'; END IF;
IF _week IS NULL OR extract(isodow FROM _week)<>1 OR _week>current_monday THEN RAISE EXCEPTION 'Choose a current or past Monday'; END IF;
WITH periods AS (SELECT label, start_date, (start_date::timestamp AT TIME ZONE 'Asia/Kolkata') AS starts, ((start_date+7)::timestamp AT TIME ZONE 'Asia/Kolkata') AS ends FROM (VALUES ('current',_week),('previous',_week-7)) v(label,start_date)),
order_totals AS (SELECT p.label, count(o.id) AS total_orders, count(o.id) FILTER(WHERE o.status='Cancelled') AS cancelled_orders, count(o.id) FILTER(WHERE o.status='Delivered') AS delivered_orders, count(DISTINCT o.user_id) FILTER(WHERE o.status<>'Cancelled') AS ordering_customers,
COALESCE(sum(o.item_total) FILTER(WHERE o.status<>'Cancelled'),0) AS gross_order_value,
COALESCE(sum(o.grand_total) FILTER(WHERE o.payment_method='razorpay' AND public.business_order_collected(o.payment_method,o.status,o.payment_status,o.razorpay_order_id,o.razorpay_payment_id)),0) AS online_collected,
COALESCE(sum(o.grand_total) FILTER(WHERE o.payment_method='cod' AND public.business_order_collected(o.payment_method,o.status,o.payment_status,o.razorpay_order_id,o.razorpay_payment_id)),0) AS cod_collected,
COALESCE(sum(o.grand_total) FILTER(WHERE o.status<>'Cancelled' AND o.payment_method='cod' AND NOT public.business_order_collected(o.payment_method,o.status,o.payment_status,o.razorpay_order_id,o.razorpay_payment_id)),0) AS pending_cod,
COALESCE(sum(o.platform_fee) FILTER(WHERE public.business_order_collected(o.payment_method,o.status,o.payment_status,o.razorpay_order_id,o.razorpay_payment_id)),0) AS platform_fees,
COALESCE(sum(o.delivery_fee) FILTER(WHERE public.business_order_collected(o.payment_method,o.status,o.payment_status,o.razorpay_order_id,o.razorpay_payment_id)),0) AS delivery_fees,
COALESCE(sum(o.discount) FILTER(WHERE o.status<>'Cancelled' AND upper(o.coupon_code)='TIFFIN50'),0) AS welcome_discounts
FROM periods p LEFT JOIN public.orders o ON o.created_at>=p.starts AND o.created_at<p.ends AND o.created_at<=now() GROUP BY p.label),
expense_groups AS (SELECT p.label,e.category,sum(e.amount) AS amount,count(*) AS count FROM periods p JOIN public.admin_expenses e ON e.expense_date>=p.start_date AND e.expense_date<p.start_date+7 AND e.expense_date<=(now() AT TIME ZONE 'Asia/Kolkata')::date GROUP BY p.label,e.category),
expense_totals AS (SELECT p.label,COALESCE(sum(e.amount),0) AS total_expenses,COALESCE(sum(e.count),0) AS expense_count,COALESCE(jsonb_object_agg(e.category,e.amount) FILTER(WHERE e.category IS NOT NULL),'{}'::jsonb) AS expense_categories FROM periods p LEFT JOIN expense_groups e ON e.label=p.label GROUP BY p.label)
SELECT jsonb_object_agg(o.label,(to_jsonb(o)-'label')||(to_jsonb(e)-'label')||jsonb_build_object('total_collected',o.online_collected+o.cod_collected,'confirmed_balance',o.online_collected+o.cod_collected-e.total_expenses,'expected_balance',o.online_collected+o.cod_collected+o.pending_cod-e.total_expenses)) INTO result FROM order_totals o JOIN expense_totals e USING(label);
RETURN result||jsonb_build_object('week_start',_week,'week_end',_week+6,'previous_week_start',_week-7,'is_partial',_week=current_monday,'as_of',now(),'timezone','Asia/Kolkata');
END $$;
REVOKE ALL ON FUNCTION public.admin_weekly_metrics(date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.admin_weekly_metrics(date) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.claim_admin_weekly_summary(_week date) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE token uuid;
BEGIN
IF NOT public.is_business_admin() THEN RAISE EXCEPTION 'Only the authorized admin can generate summaries' USING ERRCODE='42501'; END IF;
IF _week IS NULL OR extract(isodow FROM _week)<>1 OR _week>date_trunc('week',now() AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'Choose a current or past Monday'; END IF;
INSERT INTO public.admin_weekly_summaries(week_start,status) VALUES(_week,'generating') ON CONFLICT(week_start) DO UPDATE SET status='generating',attempt_id=gen_random_uuid(),error_message=NULL,gateway_log_id=NULL WHERE admin_weekly_summaries.status IN ('complete','failed') RETURNING attempt_id INTO token;
RETURN token;
END $$;
REVOKE ALL ON FUNCTION public.claim_admin_weekly_summary(date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.claim_admin_weekly_summary(date) TO authenticated,service_role;