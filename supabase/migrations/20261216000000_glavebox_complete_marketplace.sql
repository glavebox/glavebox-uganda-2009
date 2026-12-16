-- Glavebox Complete Marketplace Migration
-- Extends the base Glavebox schema with normalized relational modules for:
-- Users, RBAC, Products, Suppliers, Orders, Payments, Delivery, Marketing, Email & Auditing.

-- 1. ENUMS (safe extension of existing enums + new enums)
do $$ begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum (
      'super_admin','admin','order_manager','product_manager','supplier_manager',
      'finance_manager','support_manager','delivery_manager','manager','staff','seller'
    );
  end if;
end $$;

alter type public.app_role add value if not exists 'super_admin';
alter type public.app_role add value if not exists 'order_manager';
alter type public.app_role add value if not exists 'product_manager';
alter type public.app_role add value if not exists 'supplier_manager';
alter type public.app_role add value if not exists 'finance_manager';
alter type public.app_role add value if not exists 'support_manager';
alter type public.app_role add value if not exists 'delivery_manager';

alter type public.order_status add value if not exists 'pending';
alter type public.order_status add value if not exists 'awaiting_payment';
alter type public.order_status add value if not exists 'payment_confirmed';
alter type public.order_status add value if not exists 'processing';
alter type public.order_status add value if not exists 'ready_for_dispatch';
alter type public.order_status add value if not exists 'refunded';

do $$ begin
  create type public.account_status_enum as enum ('active','suspended','pending_verification','deactivated');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_condition as enum ('new','refurbished','used');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_method_type as enum ('boda_boda','direct','third_party');
exception when duplicate_object then null; end $$;

-- 2. ROLE PERMISSIONS & RBAC HELPERS
create table if not exists public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  permission text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (role, permission)
);
alter table public.role_permissions enable row level security;

insert into public.role_permissions (role, permission, description) values
  ('super_admin', '*', 'Full platform access including admin management and system settings'),
  ('admin', 'overview.read', 'View analytics overview'),
  ('admin', 'orders.manage', 'Manage all orders'),
  ('admin', 'products.manage', 'Manage products, categories and inventory'),
  ('admin', 'suppliers.manage', 'Manage suppliers and applications'),
  ('admin', 'finance.manage', 'View payments, transactions and reconcile refunds'),
  ('admin', 'delivery.manage', 'Manage delivery partners and assignments'),
  ('admin', 'marketing.manage', 'Manage discounts, promotions and banners'),
  ('admin', 'support.manage', 'Manage customer support tickets and reviews'),
  ('admin', 'customers.manage', 'Manage customer accounts'),
  ('admin', 'team.manage', 'Manage admin users and permissions'),
  ('admin', 'settings.manage', 'Manage website and app settings'),
  ('order_manager', 'overview.read', 'View analytics overview'),
  ('order_manager', 'orders.manage', 'Manage orders and statuses'),
  ('order_manager', 'delivery.manage', 'Assign delivery partners'),
  ('product_manager', 'overview.read', 'View analytics overview'),
  ('product_manager', 'products.manage', 'Manage products, categories and inventory'),
  ('supplier_manager', 'overview.read', 'View analytics overview'),
  ('supplier_manager', 'suppliers.manage', 'Manage suppliers and applications'),
  ('finance_manager', 'overview.read', 'View analytics overview'),
  ('finance_manager', 'finance.manage', 'Inspect payments, reconcile orders and process refunds'),
  ('support_manager', 'overview.read', 'View analytics overview'),
  ('support_manager', 'support.manage', 'Manage tickets, messages and reviews'),
  ('support_manager', 'customers.read', 'View customer profiles and order history'),
  ('delivery_manager', 'overview.read', 'View analytics overview'),
  ('delivery_manager', 'delivery.manage', 'Manage delivery partners and tracking')
on conflict (role, permission) do nothing;

create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id
      and role::text in ('super_admin','admin')
  )
$$;

create or replace function public.has_permission(_user_id uuid, _permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role::text
    where ur.user_id = _user_id
      and (rp.permission = '*' or rp.permission = _permission)
  )
$$;

create policy "Staff read role permissions" on public.role_permissions for select to authenticated
  using (public.is_staff(auth.uid()));
create policy "Super admins manage role permissions" on public.role_permissions for all to authenticated
  using (public.has_role(auth.uid(), 'super_admin')) with check (public.has_role(auth.uid(), 'super_admin'));

-- 3. USER MANAGEMENT EXTENSIONS
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists account_status public.account_status_enum not null default 'active';
alter table public.profiles add column if not exists customer_type text not null default 'retail';
alter table public.profiles add column if not exists default_address_id uuid;

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system',
  currency text not null default 'UGX',
  marketing_emails boolean not null default false,
  order_sms boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.user_preferences enable row level security;
create policy "Own preferences read/write" on public.user_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_info text not null default '',
  ip_address text not null default '',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.user_sessions enable row level security;
create policy "Own sessions or admin read" on public.user_sessions for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

create table if not exists public.account_status_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  previous_status public.account_status_enum not null,
  new_status public.account_status_enum not null,
  reason text not null default '',
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.account_status_history enable row level security;
create policy "Admins manage account status history" on public.account_status_history for all to authenticated
  using (public.is_admin(auth.uid()) or public.has_permission(auth.uid(), 'customers.manage'));

create table if not exists public.customer_support_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  vip_tier text not null default 'standard',
  support_notes text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.customer_support_profiles enable row level security;
create policy "Support staff manage support profiles" on public.customer_support_profiles for all to authenticated
  using (public.has_permission(auth.uid(), 'support.manage') or public.is_admin(auth.uid()));

-- Compatibility aliases for user_addresses / delivery_addresses
create or replace view public.user_addresses as select * from public.addresses;
create or replace view public.product_categories as select * from public.categories where parent_id is null;
create or replace view public.product_subcategories as select * from public.categories where parent_id is not null;
create or replace view public.product_wishlists as select * from public.wishlist_items;

-- 4. SUPPLIER MANAGEMENT
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  business_name text not null,
  contact_name text not null default '',
  email text not null default '',
  phone text not null default '',
  location text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  rating numeric(3,2) not null default 5.00,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists suppliers_status_idx on public.suppliers(status, created_at desc);
alter table public.suppliers enable row level security;
create policy "Managers read/write suppliers" on public.suppliers for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()) or user_id = auth.uid());

create table if not exists public.supplier_contacts (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  name text not null,
  role text not null default '',
  phone text not null default '',
  email text not null default '',
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.supplier_contacts enable row level security;
create policy "Supplier managers read/write contacts" on public.supplier_contacts for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()));

create table if not exists public.supplier_products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  supplier_sku text not null default '',
  wholesale_price integer not null check (wholesale_price >= 0),
  lead_time_days integer not null default 2,
  is_available boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (supplier_id, product_id)
);
alter table public.supplier_products enable row level security;
create policy "Supplier managers read/write supplier products" on public.supplier_products for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()));

create table if not exists public.supplier_price_lists (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  title text not null,
  currency text not null default 'UGX',
  effective_from date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);
alter table public.supplier_price_lists enable row level security;
create policy "Supplier managers read/write price lists" on public.supplier_price_lists for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()));

create table if not exists public.supplier_documents (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  doc_type text not null,
  file_path text not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.supplier_documents enable row level security;
create policy "Supplier managers read/write docs" on public.supplier_documents for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()));

create table if not exists public.supplier_orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null default 'assigned' check (status in ('assigned','confirmed','sourced','cancelled')),
  total_cost integer not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.supplier_orders enable row level security;
create policy "Supplier managers read/write supplier orders" on public.supplier_orders for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()));

create table if not exists public.supplier_performance (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  period_month date not null,
  orders_fulfilled integer not null default 0,
  orders_cancelled integer not null default 0,
  avg_lead_days numeric(5,2) not null default 0,
  on_time_rate numeric(5,2) not null default 100,
  unique (supplier_id, period_month)
);
alter table public.supplier_performance enable row level security;
create policy "Supplier managers read/write performance" on public.supplier_performance for all to authenticated
  using (public.has_permission(auth.uid(), 'suppliers.manage') or public.is_manager(auth.uid()));

-- 5. PRODUCT MANAGEMENT EXTENSIONS
alter table public.products add column if not exists sku text unique;
alter table public.products add column if not exists regular_price integer;
alter table public.products add column if not exists wholesale_price integer;
alter table public.products add column if not exists discount_percent integer not null default 0;
alter table public.products add column if not exists condition public.product_condition not null default 'new';
alter table public.products add column if not exists supplier_id uuid references public.suppliers(id) on delete set null;
alter table public.products add column if not exists low_stock_threshold integer not null default 5;
alter table public.products add column if not exists archived boolean not null default false;

create table if not exists public.product_attributes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  attr_name text not null,
  attr_value text not null
);
alter table public.product_attributes enable row level security;
create policy "Anyone reads published product attributes" on public.product_attributes for select to anon, authenticated using (true);
create policy "Product managers write product attributes" on public.product_attributes for all to authenticated
  using (public.has_permission(auth.uid(), 'products.manage') or public.is_manager(auth.uid()));

create table if not exists public.product_inventory (
  product_id uuid primary key references public.products(id) on delete cascade,
  qty_on_hand integer not null default 0 check (qty_on_hand >= 0),
  qty_reserved integer not null default 0 check (qty_reserved >= 0),
  reorder_level integer not null default 5,
  warehouse_location text not null default 'Kampala Hub',
  updated_at timestamptz not null default now()
);
alter table public.product_inventory enable row level security;
create policy "Staff read inventory" on public.product_inventory for select to authenticated using (public.is_staff(auth.uid()));
create policy "Product managers update inventory" on public.product_inventory for all to authenticated
  using (public.has_permission(auth.uid(), 'products.manage') or public.is_manager(auth.uid()));

create table if not exists public.product_tags (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  tag text not null,
  unique (product_id, tag)
);
alter table public.product_tags enable row level security;
create policy "Public read tags" on public.product_tags for select to anon, authenticated using (true);
create policy "Product managers write tags" on public.product_tags for all to authenticated
  using (public.has_permission(auth.uid(), 'products.manage') or public.is_manager(auth.uid()));

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  title text not null default '',
  body text not null default '',
  status text not null default 'published' check (status in ('pending','published','hidden')),
  created_at timestamptz not null default now()
);
alter table public.product_reviews enable row level security;
create policy "Public reads published reviews" on public.product_reviews for select to anon, authenticated
  using (status = 'published' or user_id = auth.uid() or public.is_staff(auth.uid()));
create policy "Users insert own reviews" on public.product_reviews for insert to authenticated
  with check (user_id = auth.uid());
create policy "Support staff moderate reviews" on public.product_reviews for update to authenticated
  using (public.has_permission(auth.uid(), 'support.manage') or public.is_staff(auth.uid()));

create table if not exists public.product_questions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  question text not null,
  answer text not null default '',
  answered_by uuid references auth.users(id) on delete set null,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.product_questions enable row level security;
create policy "Public reads published questions" on public.product_questions for select to anon, authenticated
  using (published or public.is_staff(auth.uid()));
create policy "Authenticated ask questions" on public.product_questions for insert to authenticated
  with check (user_id = auth.uid());
create policy "Support staff answer questions" on public.product_questions for update to authenticated
  using (public.has_permission(auth.uid(), 'support.manage') or public.is_staff(auth.uid()));

-- 6. CART, PAYMENTS, REFUNDS & DELIVERY
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.carts enable row level security;
create policy "Own cart" on public.carts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments(id) on delete set null,
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  provider_reference text not null default '',
  tx_ref text not null,
  amount integer not null,
  currency text not null default 'UGX',
  payment_channel text not null default '',
  status text not null default 'pending',
  raw_payload jsonb not null default '{}'::jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.payment_transactions enable row level security;
create policy "Own or finance read payment transactions" on public.payment_transactions for select to authenticated
  using (
    order_id in (select id from public.orders where user_id = auth.uid())
    or public.has_permission(auth.uid(), 'finance.manage')
    or public.is_staff(auth.uid())
  );

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  amount integer not null check (amount > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending','approved','processed','rejected')),
  processed_by uuid references auth.users(id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.refunds enable row level security;
create policy "Own or finance read refunds" on public.refunds for select to authenticated
  using (order_id in (select id from public.orders where user_id = auth.uid()) or public.has_permission(auth.uid(), 'finance.manage') or public.is_admin(auth.uid()));
create policy "Finance manage refunds" on public.refunds for all to authenticated
  using (public.has_permission(auth.uid(), 'finance.manage') or public.is_admin(auth.uid()));

create table if not exists public.cancellations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  requested_by uuid references auth.users(id) on delete set null,
  reason text not null default '',
  status text not null default 'approved' check (status in ('requested','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.cancellations enable row level security;
create policy "Own or staff read cancellations" on public.cancellations for select to authenticated
  using (order_id in (select id from public.orders where user_id = auth.uid()) or public.is_staff(auth.uid()));

create table if not exists public.delivery_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null default '',
  method_type public.delivery_method_type not null default 'boda_boda',
  vehicle_plate text not null default '',
  active boolean not null default true,
  current_lat double precision,
  current_lng double precision,
  last_ping_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.delivery_partners enable row level security;
create policy "Staff read/write delivery partners" on public.delivery_partners for all to authenticated
  using (public.has_permission(auth.uid(), 'delivery.manage') or public.is_staff(auth.uid()));

create table if not exists public.delivery_fees (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.delivery_zones(id) on delete cascade,
  method_type public.delivery_method_type not null default 'boda_boda',
  base_fee integer not null default 0 check (base_fee >= 0),
  free_over integer,
  eta_minutes integer not null default 90
);
alter table public.delivery_fees enable row level security;
create policy "Anyone reads delivery fees" on public.delivery_fees for select to anon, authenticated using (true);
create policy "Delivery managers update delivery fees" on public.delivery_fees for all to authenticated
  using (public.has_permission(auth.uid(), 'delivery.manage') or public.is_manager(auth.uid()));

create table if not exists public.delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  partner_id uuid references public.delivery_partners(id) on delete set null,
  method_type public.delivery_method_type not null default 'boda_boda',
  tracking_ref text not null default '',
  fee integer not null default 0,
  status text not null default 'assigned' check (status in ('assigned','picked_up','in_transit','delivered','failed')),
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  delivered_at timestamptz
);
alter table public.delivery_assignments enable row level security;
create policy "Own order or staff read delivery assignments" on public.delivery_assignments for select to authenticated
  using (order_id in (select id from public.orders where user_id = auth.uid()) or public.is_staff(auth.uid()));
create policy "Delivery managers manage assignments" on public.delivery_assignments for all to authenticated
  using (public.has_permission(auth.uid(), 'delivery.manage') or public.is_staff(auth.uid()));

create table if not exists public.delivery_tracking_events (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.delivery_assignments(id) on delete cascade,
  status text not null,
  note text not null default '',
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);
alter table public.delivery_tracking_events enable row level security;
create policy "Own order or staff read tracking" on public.delivery_tracking_events for select to authenticated
  using (
    assignment_id in (select id from public.delivery_assignments where order_id in (select id from public.orders where user_id = auth.uid()))
    or public.is_staff(auth.uid())
  );

-- 7. MARKETING, SUPPORT, NOTIFICATIONS & EMAIL
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  discount_kind text not null default 'percent',
  discount_value integer not null check (discount_value > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.promotions enable row level security;
create policy "Public read active promotions" on public.promotions for select to anon, authenticated using (active or public.is_staff(auth.uid()));
create policy "Marketing manage promotions" on public.promotions for all to authenticated
  using (public.has_permission(auth.uid(), 'marketing.manage') or public.is_manager(auth.uid()));

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  link_path text not null default '/shop',
  active boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
create policy "Public read active announcements" on public.announcements for select to anon, authenticated using (active or public.is_staff(auth.uid()));
create policy "Marketing manage announcements" on public.announcements for all to authenticated
  using (public.has_permission(auth.uid(), 'marketing.manage') or public.is_manager(auth.uid()));

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  subscribed boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
create policy "Anyone subscribes" on public.newsletter_subscribers for insert to anon, authenticated with check (true);
create policy "Staff read subscribers" on public.newsletter_subscribers for select to authenticated using (public.is_staff(auth.uid()));

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  link text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create policy "Own notifications" on public.notifications for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  order_updates boolean not null default true,
  promo_alerts boolean not null default false,
  admin_new_order boolean not null default true,
  admin_low_stock boolean not null default true,
  admin_payment_alerts boolean not null default true,
  admin_security_alerts boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
create policy "Own notification preferences" on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique default ('TKT-' || substr(gen_random_uuid()::text, 1, 8)),
  user_id uuid references auth.users(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  subject text not null,
  message text not null,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.support_tickets enable row level security;
create policy "Own or support read tickets" on public.support_tickets for select to authenticated
  using (user_id = auth.uid() or public.has_permission(auth.uid(), 'support.manage') or public.is_staff(auth.uid()));
create policy "Users create tickets" on public.support_tickets for insert to authenticated
  with check (user_id = auth.uid());
create policy "Support update tickets" on public.support_tickets for update to authenticated
  using (public.has_permission(auth.uid(), 'support.manage') or public.is_staff(auth.uid()));

create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  body text not null,
  severity text not null default 'info' check (severity in ('info','warning','critical')),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.admin_notifications enable row level security;
create policy "Staff read/update admin notifications" on public.admin_notifications for all to authenticated
  using (public.is_staff(auth.uid()));

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.system_settings enable row level security;
create policy "Staff read system settings" on public.system_settings for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins manage system settings" on public.system_settings for all to authenticated
  using (public.is_admin(auth.uid()) or public.has_permission(auth.uid(), 'settings.manage'));

create table if not exists public.email_templates (
  key text primary key,
  name text not null,
  subject text not null,
  description text not null default '',
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.email_templates enable row level security;
create policy "Admins manage email templates" on public.email_templates for all to authenticated
  using (public.is_admin(auth.uid()) or public.has_permission(auth.uid(), 'settings.manage'));

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  template_key text not null,
  recipient text not null,
  subject text not null,
  dedup_key text unique,
  status text not null default 'queued' check (status in ('queued','sent','failed','not_configured')),
  provider text not null default 'smtp',
  provider_message_id text,
  error_message text,
  attempts integer not null default 1,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists email_logs_created_idx on public.email_logs(created_at desc);
alter table public.email_logs enable row level security;
create policy "Admins read/manage email logs" on public.email_logs for all to authenticated
  using (public.is_admin(auth.uid()) or public.has_permission(auth.uid(), 'settings.manage'));

-- Compatibility views for naming conventions
create or replace view public.order_status_history as select * from public.order_events;
create or replace view public.order_payments as select * from public.payments;
create or replace view public.banners as select * from public.promotional_banners;
create or replace view public.admin_activity_logs as select * from public.admin_audit_logs;
create or replace view public.audit_logs as select * from public.admin_audit_logs;
