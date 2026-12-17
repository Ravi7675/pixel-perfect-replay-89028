DO $$ DECLARE all_passed boolean; BEGIN
WITH streak_cases(name, days, day, expected) AS (VALUES
 ('four delivered weekdays unlock Friday', ARRAY['2026-12-14','2026-12-15','2026-12-16','2026-12-17']::date[], '2026-12-18'::date,4),
 ('duplicate orders count once', ARRAY['2026-12-14','2026-12-14']::date[], '2026-12-14'::date,1),
 ('missed weekday resets streak', ARRAY['2026-12-14','2026-12-16']::date[], '2026-12-17'::date,0),
 ('Monday resets previous week', ARRAY['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18']::date[], '2026-12-21'::date,0),
 ('five delivered weekdays', ARRAY['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18']::date[], '2026-12-18'::date,5)
), fixture AS (
 SELECT '{"id":"host-order","user_id":"host","kitchen_id":"kitchen","status":"Placed","scheduled_date":"2026-12-18","scheduled_time":"13:00:00","delivery_address":"Home: Sunrise PG, Whitefield"}'::jsonb host,
 '{"user_id":"neighbor","kitchen_id":"kitchen","scheduled_date":"2026-12-18","scheduled_time":"13:00","delivery_address":"Office: Sunrise PG, Whitefield"}'::jsonb request,
 '2026-12-18T06:00:00Z'::timestamptz now
), buddy_cases AS (
 SELECT 'different neighbor at same address and window' name,host,request,now,true expected FROM fixture UNION ALL
 SELECT 'same customer rejected',host,request||'{"user_id":"host"}',now,false FROM fixture UNION ALL
 SELECT 'different address rejected',host,request||'{"delivery_address":"Other PG, Whitefield"}',now,false FROM fixture UNION ALL
 SELECT 'different kitchen rejected',host,request||'{"kitchen_id":"other"}',now,false FROM fixture UNION ALL
 SELECT 'different window rejected',host,request||'{"scheduled_time":"13:30"}',now,false FROM fixture UNION ALL
 SELECT 'cancelled host rejected',host||'{"status":"Cancelled"}',request,now,false FROM fixture UNION ALL
 SELECT 'past window rejected',host,request,'2026-12-18T09:00:00Z',false FROM fixture UNION ALL
 SELECT 'after-midnight same service day accepted',host||'{"scheduled_time":"00:30"}',request||'{"scheduled_time":"00:30"}','2026-12-18T18:00:00Z',true FROM fixture
)
SELECT bool_and(passed) INTO all_passed FROM (SELECT name, public.tiffin_streak_for_days(days,day)=expected passed FROM streak_cases
UNION ALL SELECT name, public.gate_buddy_matches(host,request,now)=expected FROM buddy_cases) checks;
IF all_passed IS DISTINCT FROM true THEN RAISE EXCEPTION 'Homestyle eligibility regression'; END IF; END $$;
