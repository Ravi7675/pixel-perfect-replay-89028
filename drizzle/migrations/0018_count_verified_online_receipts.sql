CREATE FUNCTION public.business_order_collected(_method text,_status text,_payment_status text,_provider_order text,_provider_payment text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT COALESCE(_status<>'Cancelled' AND ((_method='razorpay' AND COALESCE(_payment_status,'')<>'refunded' AND COALESCE(_provider_order,'')<>'' AND COALESCE(_provider_payment,'')<>'') OR (_method='cod' AND _status='Delivered' AND _payment_status='paid')),false) $$;
REVOKE ALL ON FUNCTION public.business_order_collected(text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.business_order_collected(text,text,text,text,text) TO authenticated;
DO $$ DECLARE original text; patched text;
BEGIN
 original:=pg_get_functiondef('public.admin_business_summary()'::regprocedure);
 patched:=replace(original,'payment_status=''paid'' AND (payment_method=''razorpay'' OR (payment_method=''cod'' AND status=''Delivered'')) AS collected','public.business_order_collected(payment_method,status,payment_status,razorpay_order_id,razorpay_payment_id) AS collected');
 IF patched=original THEN RAISE EXCEPTION 'Summary collection predicate not found'; END IF; EXECUTE patched;
 original:=pg_get_functiondef('public.admin_customer_page(uuid,integer)'::regprocedure);
 patched:=replace(original,'status<>''Cancelled'' AND payment_status=''paid'' AND (payment_method=''razorpay'' OR(payment_method=''cod'' AND status=''Delivered''))','public.business_order_collected(payment_method,status,payment_status,razorpay_order_id,razorpay_payment_id)');
 IF patched=original THEN RAISE EXCEPTION 'Customer spending predicate not found'; END IF; EXECUTE patched;
 original:=pg_get_functiondef('public.admin_business_orders(uuid,uuid,integer)'::regprocedure);
 patched:=replace(original,'scheduled_time,payment_method,payment_status,status','scheduled_time,payment_method,CASE WHEN payment_method=''razorpay'' AND public.business_order_collected(payment_method,status,payment_status,razorpay_order_id,razorpay_payment_id) THEN ''paid'' ELSE payment_status END AS payment_status,status');
 IF patched=original THEN RAISE EXCEPTION 'Order history payment projection not found'; END IF; EXECUTE patched;
END $$;