
create type public.app_role as enum ('admin','manager','staff','seller');
create type public.product_availability as enum ('available','on_request','out_of_stock');
create type public.listing_status as enum ('draft','pending','published','rejected');
create type public.order_status as enum ('pending_review','confirmed','paid','sourcing','out_for_delivery','delivered','completed','cancelled');
create type public.payment_status as enum ('unpaid','pending','paid','failed','refunded');
create type public.application_status as enum ('pending','approved','rejected');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','manager','staff'))
$$;
create or replace function public.is_manager(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','manager'))
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_staff(uuid) from public, anon;
revoke execute on function public.is_manager(uuid) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.is_staff(uuid) to authenticated, service_role;
grant execute on function public.is_manager(uuid) to authenticated, service_role;

create policy "Read own roles or admin reads all" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins add roles" on public.user_roles for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins remove roles" on public.user_roles for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'admin') then return false; end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;
revoke execute on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'admin')
$$;
grant execute on function public.admin_exists() to anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Own profile or staff read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.raw_user_meta_data->>'phone',''), coalesce(new.email,''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  icon text not null default '▦',
  parent_id uuid references public.categories(id) on delete set null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index categories_parent_idx on public.categories(parent_id);
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "Anyone reads categories" on public.categories for select to anon, authenticated using (true);
create policy "Managers insert categories" on public.categories for insert to authenticated with check ((select public.is_manager((select auth.uid()))));
create policy "Managers update categories" on public.categories for update to authenticated using ((select public.is_manager((select auth.uid()))));
create policy "Managers delete categories" on public.categories for delete to authenticated using ((select public.is_manager((select auth.uid()))));

insert into public.categories (name, slug, icon, sort_order) values
 ('Fashion & Clothing','fashion-clothing','👕',1),('Shoes & Footwear','shoes-footwear','👟',2),('Electronics','electronics','📱',3),
 ('Accessories','accessories','🎧',4),('Bags & Luggage','bags-luggage','🎒',5),('Beauty & Personal Care','beauty-personal-care','🧴',6),
 ('Home & Living','home-living','🪴',7),('Sports & Fitness','sports-fitness','🏀',8),('Books & Stationery','books-stationery','📚',9),
 ('Groceries & Food','groceries-food','🛍️',10),('Baby & Children','baby-children','🧸',11);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  brand text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  price integer not null check (price >= 0),
  compare_at_price integer check (compare_at_price is null or compare_at_price >= 0),
  image_url text,
  availability public.product_availability not null default 'on_request',
  sourcing_days int not null default 3,
  stock_qty int,
  status public.listing_status not null default 'draft',
  featured boolean not null default false,
  seller_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_status_idx on public.products(status, created_at desc);
create index products_seller_idx on public.products(seller_id);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "Public reads published products" on public.products for select to anon using (status = 'published');
create policy "Signed-in read products" on public.products for select to authenticated
  using (status = 'published' or seller_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Managers or sellers insert products" on public.products for insert to authenticated
  with check ((select public.is_manager((select auth.uid())))
    or ((select public.has_role((select auth.uid()), 'seller')) and seller_id = (select auth.uid()) and status in ('draft','pending')));
create policy "Managers or owning seller update products" on public.products for update to authenticated
  using ((select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid()));
create policy "Managers or owning seller delete products" on public.products for delete to authenticated
  using ((select public.is_manager((select auth.uid()))) or (seller_id = (select auth.uid()) and status <> 'published'));

create or replace function public.guard_seller_product()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null and not public.is_manager(auth.uid()) then
    new.seller_id := auth.uid();
    if tg_op = 'UPDATE' then new.featured := old.featured; else new.featured := false; end if;
    if new.status <> 'draft' then new.status := 'pending'; end if;
  end if;
  return new;
end $$;
create trigger products_guard before insert or update on public.products for each row execute function public.guard_seller_product();

create table public.product_sourcing (
  product_id uuid primary key references public.products(id) on delete cascade,
  supplier_name text not null default '',
  supplier_ref text not null default '',
  supplier_cost integer check (supplier_cost is null or supplier_cost >= 0),
  notes text not null default '',
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.product_sourcing to authenticated;
grant all on public.product_sourcing to service_role;
alter table public.product_sourcing enable row level security;
create policy "Managers read sourcing" on public.product_sourcing for select to authenticated using ((select public.is_manager((select auth.uid()))));
create policy "Managers insert sourcing" on public.product_sourcing for insert to authenticated with check ((select public.is_manager((select auth.uid()))));
create policy "Managers update sourcing" on public.product_sourcing for update to authenticated using ((select public.is_manager((select auth.uid()))));
create policy "Managers delete sourcing" on public.product_sourcing for delete to authenticated using ((select public.is_manager((select auth.uid()))));

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region text not null default 'Greater Kampala',
  fee integer not null default 0 check (fee >= 0),
  free_over integer,
  eta_text text not null default '1–2 days',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.delivery_zones to anon, authenticated;
grant insert, update, delete on public.delivery_zones to authenticated;
grant all on public.delivery_zones to service_role;
alter table public.delivery_zones enable row level security;
create policy "Anyone reads zones" on public.delivery_zones for select to anon, authenticated using (true);
create policy "Managers insert zones" on public.delivery_zones for insert to authenticated with check ((select public.is_manager((select auth.uid()))));
create policy "Managers update zones" on public.delivery_zones for update to authenticated using ((select public.is_manager((select auth.uid()))));
create policy "Managers delete zones" on public.delivery_zones for delete to authenticated using ((select public.is_manager((select auth.uid()))));

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  label text not null default 'Home',
  recipient text not null,
  phone text not null,
  zone_id uuid references public.delivery_zones(id) on delete set null,
  area text not null default '',
  details text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses(user_id, created_at desc);
create index addresses_zone_idx on public.addresses(zone_id);
grant select, insert, update, delete on public.addresses to authenticated;
grant all on public.addresses to service_role;
alter table public.addresses enable row level security;
create policy "Own addresses read" on public.addresses for select to authenticated using (user_id = (select auth.uid()));
create policy "Own addresses insert" on public.addresses for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own addresses update" on public.addresses for update to authenticated using (user_id = (select auth.uid()));
create policy "Own addresses delete" on public.addresses for delete to authenticated using (user_id = (select auth.uid()));

create table public.wishlist_items (
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlist_product_idx on public.wishlist_items(product_id);
create table public.cart_items (
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity int not null default 1 check (quantity between 1 and 99),
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index cart_product_idx on public.cart_items(product_id);
grant select, insert, update, delete on public.wishlist_items, public.cart_items to authenticated;
grant all on public.wishlist_items, public.cart_items to service_role;
alter table public.wishlist_items enable row level security;
alter table public.cart_items enable row level security;
create policy "Own wishlist read" on public.wishlist_items for select to authenticated using (user_id = (select auth.uid()));
create policy "Own wishlist insert" on public.wishlist_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own wishlist delete" on public.wishlist_items for delete to authenticated using (user_id = (select auth.uid()));
create policy "Own cart read" on public.cart_items for select to authenticated using (user_id = (select auth.uid()));
create policy "Own cart insert" on public.cart_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own cart update" on public.cart_items for update to authenticated using (user_id = (select auth.uid()));
create policy "Own cart delete" on public.cart_items for delete to authenticated using (user_id = (select auth.uid()));

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null default 'percent' check (kind in ('percent','fixed')),
  value integer not null check (value > 0),
  min_order integer not null default 0,
  max_uses integer,
  uses integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.discount_codes to authenticated;
grant all on public.discount_codes to service_role;
alter table public.discount_codes enable row level security;
create policy "Managers read codes" on public.discount_codes for select to authenticated using ((select public.is_manager((select auth.uid()))));
create policy "Managers insert codes" on public.discount_codes for insert to authenticated with check ((select public.is_manager((select auth.uid()))));
create policy "Managers update codes" on public.discount_codes for update to authenticated using ((select public.is_manager((select auth.uid()))));
create policy "Managers delete codes" on public.discount_codes for delete to authenticated using ((select public.is_manager((select auth.uid()))));

create or replace function public.discount_amount(_code text, _subtotal integer)
returns integer language plpgsql stable security definer set search_path = public as $$
declare d public.discount_codes;
begin
  select * into d from public.discount_codes where upper(code) = upper(trim(_code)) and active;
  if not found then return null; end if;
  if d.expires_at is not null and d.expires_at < now() then return null; end if;
  if d.max_uses is not null and d.uses >= d.max_uses then return null; end if;
  if _subtotal < d.min_order then return null; end if;
  if d.kind = 'percent' then return least(_subtotal, (_subtotal * least(d.value,100)) / 100); end if;
  return least(_subtotal, d.value);
end $$;
revoke execute on function public.discount_amount(text, integer) from public, anon;
grant execute on function public.discount_amount(text, integer) to authenticated;

create sequence public.order_number_seq start 1001;
grant usage on sequence public.order_number_seq to authenticated, service_role;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('GB-' || to_char(now(),'YYYY') || '-' || nextval('public.order_number_seq')),
  user_id uuid not null,
  status public.order_status not null default 'pending_review',
  payment_status public.payment_status not null default 'unpaid',
  payment_method text not null default 'mobile_money',
  subtotal integer not null,
  delivery_fee integer not null default 0,
  discount integer not null default 0,
  total integer not null,
  discount_code text,
  zone_id uuid references public.delivery_zones(id) on delete set null,
  zone_name text not null default '',
  recipient text not null,
  phone text not null,
  area text not null default '',
  address_details text not null default '',
  customer_notes text not null default '',
  customer_message text not null default '',
  internal_notes text not null default '',
  delivery_person text not null default '',
  delivery_notes text not null default '',
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders(user_id, created_at desc);
create index orders_status_idx on public.orders(status, created_at desc);
create index orders_zone_idx on public.orders(zone_id);
grant select, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Own or staff read orders" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Staff update orders" on public.orders for update to authenticated using ((select public.is_staff((select auth.uid()))));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  seller_id uuid,
  name text not null,
  image_url text,
  unit_price integer not null,
  quantity integer not null,
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_product_idx on public.order_items(product_id);
create index order_items_seller_idx on public.order_items(seller_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "Read order items" on public.order_items for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid()))
    or seller_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events(order_id, created_at);
grant select on public.order_events to authenticated;
grant all on public.order_events to service_role;
alter table public.order_events enable row level security;
create policy "Read order events" on public.order_events for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff((select auth.uid()))));

create or replace function public.log_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.user_id := old.user_id; new.subtotal := old.subtotal; new.order_number := old.order_number;
  new.total := greatest(0, new.subtotal - new.discount + new.delivery_fee);
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, status, note) values (new.id, new.status, coalesce(new.customer_message,''));
    if new.status = 'delivered' and new.delivered_at is null then new.delivered_at := now(); end if;
  end if;
  return new;
end $$;
create trigger orders_status_log before update on public.orders for each row execute function public.log_order_status();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'flutterwave',
  tx_ref text not null unique,
  provider_tx_id text,
  method text not null default '',
  amount integer not null,
  currency text not null default 'UGX',
  status public.payment_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments(order_id);
grant select on public.payments to authenticated;
grant all on public.payments to service_role;
alter table public.payments enable row level security;
create policy "Read own or staff payments" on public.payments for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff((select auth.uid()))));

create or replace function public.place_order(_zone_id uuid, _recipient text, _phone text, _area text, _details text, _notes text, _code text, _payment_method text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  z public.delivery_zones;
  sub integer;
  disc integer := 0;
  fee integer;
  o public.orders;
begin
  if uid is null then raise exception 'Please sign in to place an order'; end if;
  if coalesce(trim(_recipient),'') = '' or length(_recipient) > 120 then raise exception 'Enter the recipient name'; end if;
  if coalesce(trim(_phone),'') !~ '^\+?[0-9 ]{9,16}$' then raise exception 'Enter a valid phone number'; end if;
  if _payment_method not in ('mobile_money','airtel_money','card','cash_on_delivery') then raise exception 'Choose a payment method'; end if;
  select * into z from public.delivery_zones where id = _zone_id and active;
  if not found then raise exception 'Choose a delivery area we serve'; end if;
  if exists (select 1 from public.cart_items c join public.products p on p.id = c.product_id
             where c.user_id = uid and (p.status <> 'published' or p.availability = 'out_of_stock')) then
    raise exception 'Some items in your cart are no longer available';
  end if;
  select coalesce(sum(p.price * c.quantity),0) into sub from public.cart_items c join public.products p on p.id = c.product_id where c.user_id = uid;
  if sub <= 0 then raise exception 'Your cart is empty'; end if;
  if coalesce(trim(_code),'') <> '' then
    disc := public.discount_amount(_code, sub);
    if disc is null then raise exception 'That discount code is not valid for this order'; end if;
    update public.discount_codes set uses = uses + 1 where upper(code) = upper(trim(_code));
  end if;
  fee := case when z.free_over is not null and sub >= z.free_over then 0 else z.fee end;
  insert into public.orders (user_id, subtotal, delivery_fee, discount, total, discount_code, zone_id, zone_name, recipient, phone, area, address_details, customer_notes, payment_method)
  values (uid, sub, fee, disc, greatest(0, sub - disc + fee), nullif(upper(trim(_code)),''), z.id, z.name, trim(_recipient), trim(_phone), left(coalesce(_area,''),200), left(coalesce(_details,''),500), left(coalesce(_notes,''),500), _payment_method)
  returning * into o;
  insert into public.order_items (order_id, product_id, seller_id, name, image_url, unit_price, quantity)
    select o.id, p.id, p.seller_id, p.name, p.image_url, p.price, c.quantity
    from public.cart_items c join public.products p on p.id = c.product_id where c.user_id = uid;
  insert into public.order_events (order_id, status, note) values (o.id, 'pending_review', 'Order received. We are confirming availability with our suppliers.');
  delete from public.cart_items where user_id = uid;
  return o.order_number;
end $$;
revoke execute on function public.place_order(uuid,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.place_order(uuid,text,text,text,text,text,text,text) to authenticated;

create table public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  business_name text not null,
  contact_name text not null,
  phone text not null,
  email text not null default '',
  location text not null default '',
  categories text not null default '',
  description text not null default '',
  status public.application_status not null default 'pending',
  review_note text not null default '',
  created_at timestamptz not null default now()
);
create index seller_apps_user_idx on public.seller_applications(user_id, created_at desc);
create index seller_apps_status_idx on public.seller_applications(status, created_at desc);
grant select, insert, update on public.seller_applications to authenticated;
grant all on public.seller_applications to service_role;
alter table public.seller_applications enable row level security;
create policy "Own or staff read applications" on public.seller_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Apply as self" on public.seller_applications for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy "Admins review applications" on public.seller_applications for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.on_seller_approved()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status <> 'approved' then
    insert into public.user_roles (user_id, role) values (new.user_id, 'seller') on conflict do nothing;
  elsif new.status <> 'approved' and old.status = 'approved' then
    delete from public.user_roles where user_id = new.user_id and role = 'seller';
  end if;
  return new;
end $$;
create trigger seller_app_approved after update on public.seller_applications for each row execute function public.on_seller_approved();

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null check (length(name) between 1 and 120),
  email text not null check (length(email) between 3 and 200),
  phone text not null default '',
  topic text not null default 'General',
  message text not null check (length(message) between 1 and 3000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create index contact_created_idx on public.contact_messages(created_at desc);
grant insert on public.contact_messages to anon;
grant insert, select, update on public.contact_messages to authenticated;
grant all on public.contact_messages to service_role;
alter table public.contact_messages enable row level security;
create policy "Anyone sends messages" on public.contact_messages for insert to anon with check (handled = false and user_id is null);
create policy "Signed-in send messages" on public.contact_messages for insert to authenticated with check (handled = false and (user_id is null or user_id = (select auth.uid())));
create policy "Staff read messages" on public.contact_messages for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "Staff update messages" on public.contact_messages for update to authenticated using ((select public.is_staff((select auth.uid()))));

create policy "Anyone reads product images" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Managers and sellers upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and ((select public.is_manager((select auth.uid()))) or (select public.has_role((select auth.uid()), 'seller'))));
create policy "Managers delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_manager((select auth.uid()))));
