DO $mig$
DECLARE def text;
BEGIN
 def := pg_get_functiondef('public.update_order_status_v2(uuid,text,integer)'::regprocedure);
 def := replace(def, 'delivery_at := (o.scheduled_date + coalesce', 'delivery_at := (o.scheduled_date + CASE WHEN o.scheduled_time < time ''07:00'' THEN 1 ELSE 0 END + coalesce');
 IF position('THEN 1 ELSE 0 END + coalesce' in def) = 0 THEN RAISE EXCEPTION 'late-night cancellation patch failed'; END IF;
 EXECUTE def;
END $mig$;