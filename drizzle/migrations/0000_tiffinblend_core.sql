
CREATE TYPE public.app_role AS ENUM ('admin','delivery');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid()));

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles read" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), COALESCE(NEW.raw_user_meta_data->>'phone', ''));
  IF lower(NEW.email) = 'ravivarma96890@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.kitchens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid,
  name text NOT NULL,
  area text NOT NULL,
  phone text NOT NULL DEFAULT '',
  cuisine text NOT NULL DEFAULT 'North Indian',
  is_pure_veg boolean NOT NULL DEFAULT false,
  fssai_number text NOT NULL DEFAULT '',
  menu_details text NOT NULL DEFAULT '',
  rating numeric(2,1) NOT NULL DEFAULT 4.0,
  prep_time_mins integer NOT NULL DEFAULT 30,
  emoji text NOT NULL DEFAULT '🍛',
  is_open boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kitchens_owner_idx ON public.kitchens(owner_id);
CREATE INDEX kitchens_status_area_idx ON public.kitchens(status, area);
GRANT SELECT ON public.kitchens TO anon;
GRANT SELECT, INSERT, UPDATE ON public.kitchens TO authenticated;
GRANT ALL ON public.kitchens TO service_role;
ALTER TABLE public.kitchens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon read approved" ON public.kitchens FOR SELECT TO anon USING (status = 'approved');
CREATE POLICY "auth read kitchens" ON public.kitchens FOR SELECT TO authenticated USING (status = 'approved' OR owner_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "register kitchen" ON public.kitchens FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()) AND status = 'pending');
CREATE POLICY "owner or admin update" ON public.kitchens FOR UPDATE TO authenticated USING (owner_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.guard_kitchen_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT public.has_role(auth.uid(), 'admin') AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Only admin can change approval status';
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND NOT public.has_role(auth.uid(), 'admin') AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot change owner';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER kitchens_guard BEFORE UPDATE ON public.kitchens FOR EACH ROW EXECUTE FUNCTION public.guard_kitchen_status();

CREATE TABLE public.dishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kitchen_id uuid NOT NULL REFERENCES public.kitchens(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price integer NOT NULL CHECK (price > 0),
  is_veg boolean NOT NULL DEFAULT true,
  in_stock boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dishes_kitchen_idx ON public.dishes(kitchen_id);
GRANT SELECT ON public.dishes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dishes TO authenticated;
GRANT ALL ON public.dishes TO service_role;
ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon read dishes" ON public.dishes FOR SELECT TO anon USING (kitchen_id IN (SELECT id FROM public.kitchens WHERE status='approved'));
CREATE POLICY "auth read dishes" ON public.dishes FOR SELECT TO authenticated USING (kitchen_id IN (SELECT id FROM public.kitchens));
CREATE POLICY "owner insert dishes" ON public.dishes FOR INSERT TO authenticated WITH CHECK (kitchen_id IN (SELECT id FROM public.kitchens WHERE owner_id = (select auth.uid())) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "owner update dishes" ON public.dishes FOR UPDATE TO authenticated USING (kitchen_id IN (SELECT id FROM public.kitchens WHERE owner_id = (select auth.uid())) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "owner delete dishes" ON public.dishes FOR DELETE TO authenticated USING (kitchen_id IN (SELECT id FROM public.kitchens WHERE owner_id = (select auth.uid())) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.doorsteps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL DEFAULT 'Home' CHECK (label IN ('Home','Work/PG','Other')),
  address text NOT NULL,
  landmark text NOT NULL DEFAULT '',
  area text NOT NULL DEFAULT 'Whitefield',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX doorsteps_user_idx ON public.doorsteps(user_id, created_at desc);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doorsteps TO authenticated;
GRANT ALL ON public.doorsteps TO service_role;
ALTER TABLE public.doorsteps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own doorsteps select" ON public.doorsteps FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own doorsteps insert" ON public.doorsteps FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own doorsteps update" ON public.doorsteps FOR UPDATE TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "own doorsteps delete" ON public.doorsteps FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kitchen_id uuid NOT NULL REFERENCES public.kitchens(id),
  items jsonb NOT NULL,
  item_total integer NOT NULL,
  discount integer NOT NULL DEFAULT 0,
  delivery_fee integer NOT NULL,
  platform_fee integer NOT NULL,
  grand_total integer NOT NULL,
  coupon_code text,
  cooking_instructions text NOT NULL DEFAULT '',
  delivery_instructions text NOT NULL DEFAULT '',
  delivery_address text NOT NULL,
  customer_name text NOT NULL DEFAULT '',
  customer_phone text NOT NULL DEFAULT '',
  payment_method text NOT NULL CHECK (payment_method IN ('cod','razorpay')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid')),
  status text NOT NULL DEFAULT 'Placed' CHECK (status IN ('Placed','Preparing','Out for Delivery','Delivered','Cancelled')),
  rating integer CHECK (rating BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_idx ON public.orders(user_id, created_at desc);
CREATE INDEX orders_kitchen_idx ON public.orders(kitchen_id, created_at desc);
CREATE INDEX orders_status_idx ON public.orders(status);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders read" ON public.orders FOR SELECT TO authenticated USING (
  user_id = (select auth.uid())
  OR kitchen_id IN (SELECT id FROM public.kitchens WHERE owner_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'))
  OR (status IN ('Out for Delivery','Delivered') AND (select public.has_role((select auth.uid()), 'delivery')))
);

-- Place order: all pricing computed here
CREATE OR REPLACE FUNCTION public.place_order(
  _kitchen_id uuid, _items jsonb, _coupon text, _doorstep_id uuid,
  _cooking text, _delivery_instr text, _payment_method text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  k public.kitchens;
  d public.doorsteps;
  p public.profiles;
  it jsonb; dish public.dishes; qty int;
  lines jsonb := '[]'::jsonb;
  subtotal int := 0; disc int := 0; dfee int; pfee int := 10;
  delivered_count int; new_id uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
  IF _payment_method <> 'cod' THEN RAISE EXCEPTION 'Online payment is not set up yet'; END IF;
  SELECT * INTO k FROM public.kitchens WHERE id = _kitchen_id;
  IF k.id IS NULL OR k.status <> 'approved' THEN RAISE EXCEPTION 'Kitchen not available'; END IF;
  IF NOT k.is_open THEN RAISE EXCEPTION 'Kitchen is closed right now'; END IF;
  SELECT * INTO d FROM public.doorsteps WHERE id = _doorstep_id AND user_id = uid;
  IF d.id IS NULL THEN RAISE EXCEPTION 'Please choose a delivery address'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = uid;
  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    qty := (it->>'qty')::int;
    IF qty IS NULL OR qty < 1 OR qty > 50 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    SELECT * INTO dish FROM public.dishes WHERE id = (it->>'dish_id')::uuid AND kitchen_id = _kitchen_id;
    IF dish.id IS NULL OR NOT dish.in_stock THEN RAISE EXCEPTION 'An item is out of stock'; END IF;
    subtotal := subtotal + dish.price * qty;
    lines := lines || jsonb_build_object('dish_id', dish.id, 'name', dish.name, 'price', dish.price, 'qty', qty, 'is_veg', dish.is_veg);
  END LOOP;
  IF subtotal = 0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;
  IF _coupon IS NOT NULL AND upper(_coupon) = 'TIFFIN50' THEN
    SELECT count(*) INTO delivered_count FROM public.orders WHERE user_id = uid AND status = 'Delivered';
    IF subtotal < 129 THEN RAISE EXCEPTION 'TIFFIN50 needs a minimum order of ₹129'; END IF;
    IF delivered_count >= 2 THEN RAISE EXCEPTION 'TIFFIN50 is valid only on your first 2 delivered orders'; END IF;
    disc := LEAST(floor(subtotal * 0.5)::int, 60);
  ELSIF _coupon IS NOT NULL AND _coupon <> '' THEN
    RAISE EXCEPTION 'Invalid coupon';
  END IF;
  dfee := CASE WHEN subtotal >= 250 THEN 0 ELSE 30 END;
  INSERT INTO public.orders (user_id, kitchen_id, items, item_total, discount, delivery_fee, platform_fee, grand_total, coupon_code,
    cooking_instructions, delivery_instructions, delivery_address, customer_name, customer_phone, payment_method)
  VALUES (uid, _kitchen_id, lines, subtotal, disc, dfee, pfee, subtotal - disc + dfee + pfee, CASE WHEN disc > 0 THEN 'TIFFIN50' END,
    left(coalesce(_cooking,''),500), left(coalesce(_delivery_instr,''),500),
    d.label || ': ' || d.address || CASE WHEN d.landmark <> '' THEN ' (Near ' || d.landmark || ')' ELSE '' END || ', ' || d.area,
    coalesce(p.full_name,''), coalesce(p.phone,''), _payment_method)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.orders; uid uuid := auth.uid(); is_owner boolean; is_admin boolean;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = _order_id;
  IF o.id IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;
  is_admin := public.has_role(uid, 'admin');
  is_owner := EXISTS (SELECT 1 FROM public.kitchens WHERE id = o.kitchen_id AND owner_id = uid);
  IF _status = 'Cancelled' THEN
    IF o.status <> 'Placed' OR NOT (o.user_id = uid OR is_owner OR is_admin) THEN RAISE EXCEPTION 'Order can no longer be cancelled'; END IF;
  ELSIF _status = 'Preparing' THEN
    IF o.status <> 'Placed' OR NOT (is_owner OR is_admin) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  ELSIF _status = 'Out for Delivery' THEN
    IF o.status <> 'Preparing' OR NOT (is_owner OR is_admin) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  ELSIF _status = 'Delivered' THEN
    IF o.status <> 'Out for Delivery' OR NOT (public.has_role(uid,'delivery') OR is_admin) THEN RAISE EXCEPTION 'Not allowed'; END IF;
    UPDATE public.orders SET payment_status = 'paid' WHERE id = _order_id;
  ELSE RAISE EXCEPTION 'Invalid status'; END IF;
  UPDATE public.orders SET status = _status WHERE id = _order_id;
END $$;

CREATE OR REPLACE FUNCTION public.rate_order(_order_id uuid, _rating int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _rating < 1 OR _rating > 5 THEN RAISE EXCEPTION 'Rating must be 1-5'; END IF;
  UPDATE public.orders SET rating = _rating WHERE id = _order_id AND user_id = auth.uid() AND status = 'Delivered';
  IF NOT FOUND THEN RAISE EXCEPTION 'Only delivered orders can be rated'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.coupon_uses_left()
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(0, 2 - (SELECT count(*)::int FROM public.orders WHERE user_id = auth.uid() AND status='Delivered'))
$$;

CREATE OR REPLACE FUNCTION public.grant_delivery_role(_email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT id INTO target FROM auth.users WHERE lower(email) = lower(_email);
  IF target IS NULL THEN RAISE EXCEPTION 'No account with that email'; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (target, 'delivery') ON CONFLICT DO NOTHING;
END $$;

REVOKE EXECUTE ON FUNCTION public.place_order, public.update_order_status, public.rate_order, public.coupon_uses_left, public.grant_delivery_role FROM public, anon;
GRANT EXECUTE ON FUNCTION public.place_order, public.update_order_status, public.rate_order, public.coupon_uses_left, public.grant_delivery_role TO authenticated;

INSERT INTO public.kitchens (id, name, area, phone, cuisine, is_pure_veg, fssai_number, rating, prep_time_mins, emoji, is_open, status) VALUES
 ('11111111-0000-0000-0000-000000000001','Amma''s Kitchen','Whitefield','+919845011111','South Indian',true,'11221333000101',4.5,25,'🥥',true,'approved'),
 ('11111111-0000-0000-0000-000000000002','Punjabi Rasoi Tiffins','Marathahalli','+919845022222','North Indian',false,'11221333000102',4.2,35,'🫓',true,'approved'),
 ('11111111-0000-0000-0000-000000000003','Andhra Spice Box','ITPL','+919845033333','Andhra',false,'11221333000103',3.9,30,'🌶️',true,'approved'),
 ('11111111-0000-0000-0000-000000000004','Gujju Thali House','Brookefield','+919845044444','Gujarati',true,'11221333000104',4.6,40,'🍱',false,'approved');

INSERT INTO public.dishes (kitchen_id, name, description, price, is_veg) VALUES
 ('11111111-0000-0000-0000-000000000001','Ghee Masala Dosa','Crispy dosa with potato palya, chutney & sambar',90,true),
 ('11111111-0000-0000-0000-000000000001','Idli Vada Combo','2 soft idlis, 1 medu vada, sambar & chutney',70,true),
 ('11111111-0000-0000-0000-000000000001','South Meals Tiffin','Rice, sambar, rasam, palya, curd & papad',140,true),
 ('11111111-0000-0000-0000-000000000001','Bisi Bele Bath','Karnataka-style spiced lentil rice with boondi',110,true),
 ('11111111-0000-0000-0000-000000000002','Rajma Chawal','Homestyle rajma with jeera rice',130,true),
 ('11111111-0000-0000-0000-000000000002','Butter Chicken Thali','Butter chicken, 3 rotis, rice, salad',220,false),
 ('11111111-0000-0000-0000-000000000002','Aloo Paratha (2)','Stuffed parathas with curd & pickle',100,true),
 ('11111111-0000-0000-0000-000000000002','Egg Curry Meal','Dhaba egg curry with rice',150,false),
 ('11111111-0000-0000-0000-000000000003','Chicken Biryani','Spicy Andhra dum biryani with raita',199,false),
 ('11111111-0000-0000-0000-000000000003','Gongura Mutton','Tangy sorrel-leaf mutton curry with rice',260,false),
 ('11111111-0000-0000-0000-000000000003','Pappu Annam','Andhra dal rice with ghee & pickle',99,true),
 ('11111111-0000-0000-0000-000000000004','Mini Gujarati Thali','Dal, kadhi, shaak, 3 rotli, rice, sweet',180,true),
 ('11111111-0000-0000-0000-000000000004','Khaman Dhokla','Soft steamed gram flour cakes',60,true),
 ('11111111-0000-0000-0000-000000000004','Undhiyu with Puri','Mixed winter veg with 4 puris',160,true);
