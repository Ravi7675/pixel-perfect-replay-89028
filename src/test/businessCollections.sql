-- Read-only regression fixtures for the trusted collection predicate.
SELECT label,
  public.business_order_collected(method,status,payment_status,provider_order,provider_payment) = expected AS passed
FROM (VALUES
  ('Captured online before delivery','razorpay','Placed','pending','order_verified','pay_verified',true),
  ('Captured online while preparing','razorpay','Preparing','pending','order_verified','pay_verified',true),
  ('Cancelled captured payment excluded','razorpay','Cancelled','paid','order_verified','pay_verified',false),
  ('Unverified online excluded','razorpay','Placed','paid','','',false),
  ('Refunded online excluded','razorpay','Delivered','refunded','order_verified','pay_verified',false),
  ('Delivered paid COD collected','cod','Delivered','paid',NULL,NULL,true),
  ('Undelivered COD is expected only','cod','Out for Delivery','paid',NULL,NULL,false),
  ('Unpaid COD excluded from collections','cod','Delivered','pending',NULL,NULL,false)
) AS cases(label,method,status,payment_status,provider_order,provider_payment,expected);