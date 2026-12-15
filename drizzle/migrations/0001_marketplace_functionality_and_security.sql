alter type public.order_status add value if not exists 'processing';
alter type public.order_status add value if not exists 'ready_for_dispatch';

create table public.product_variations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  price_adjustment integer not null default 0,
  stock_qty integer check (stock_qty is null or stock_qty >= 0),
  available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_variations_product_idx on public.product_variations(product_id, sort_order, created_at);
grant select on public.product_variations to anon, authenticated;
grant insert, update, delete on public.product_variations to authenticated;
grant all on public.product_variations to service_role;
alter table public.product_variations enable row level security;
create policy "Public reads published variations" on public.product_variations for select to anon
  using (product_id in (select id from public.products where status = 'published'));
create policy "Signed-in reads permitted variations" on public.product_variations for select to authenticated
  using (product_id in (select id from public.products where status = 'published' or seller_id = (select auth.uid()) or (select public.is_staff((select auth.uid())))));
create policy "Managers and owning sellers add variations" on public.product_variations for insert to authenticated
  with check (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())));
create policy "Managers and owning sellers update variations" on public.product_variations for update to authenticated
  using (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())))
  with check (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())));
create policy "Managers and owning sellers delete variations" on public.product_variations for delete to authenticated
  using (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())));

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null unique,
  alt_text text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images(product_id, sort_order, created_at);
grant select on public.product_images to anon, authenticated;
grant insert, update, delete on public.product_images to authenticated;
grant all on public.product_images to service_role;
alter table public.product_images enable row level security;
create policy "Public reads published gallery entries" on public.product_images for select to anon
  using (product_id in (select id from public.products where status = 'published'));
create policy "Signed-in reads permitted gallery entries" on public.product_images for select to authenticated
  using (product_id in (select id from public.products where status = 'published' or seller_id = (select auth.uid()) or (select public.is_staff((select auth.uid())))));
create policy "Managers and owning sellers add gallery entries" on public.product_images for insert to authenticated
  with check (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())));
create policy "Managers and owning sellers update gallery entries" on public.product_images for update to authenticated
  using (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())))
  with check (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())));
create policy "Managers and owning sellers delete gallery entries" on public.product_images for delete to authenticated
  using (product_id in (select id from public.products where (select public.is_manager((select auth.uid()))) or seller_id = (select auth.uid())));
insert into public.product_images (product_id, path, alt_text, sort_order)
select id, image_url, name, 0 from public.products
where image_url is not null and image_url !~ '^https?://'
on conflict (path) do nothing;

create table public.cart_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  variation_id uuid references public.product_variations(id) on delete cascade,
  quantity integer not null default 1 check (quantity between 1 and 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cart_lines_user_idx on public.cart_lines(user_id, created_at);
create index cart_lines_product_idx on public.cart_lines(product_id);
create index cart_lines_variation_idx on public.cart_lines(variation_id);
create unique index cart_lines_unique_item on public.cart_lines(user_id, product_id, variation_id) nulls not distinct;
grant select, insert, update, delete on public.cart_lines to authenticated;
grant all on public.cart_lines to service_role;
alter table public.cart_lines enable row level security;
create policy "Own upgraded cart read" on public.cart_lines for select to authenticated using (user_id = (select auth.uid()));
create policy "Own upgraded cart insert" on public.cart_lines for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own upgraded cart update" on public.cart_lines for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own upgraded cart delete" on public.cart_lines for delete to authenticated using (user_id = (select auth.uid()));
insert into public.cart_lines (user_id, product_id, quantity, created_at)
select user_id, product_id, quantity, created_at from public.cart_items
on conflict do nothing;
comment on table public.cart_items is 'DEPRECATED: replaced by variation-aware public.cart_lines; retained for published-client compatibility.';

create or replace function public.validate_cart_line()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.products; v public.product_variations;
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  if new.user_id is null then raise exception 'Please sign in to use your cart'; end if;
  select * into p from public.products where id = new.product_id and status = 'published';
  if not found or p.availability = 'out_of_stock' then raise exception 'This product is not available'; end if;
  if p.stock_qty is not null and new.quantity > p.stock_qty then raise exception 'Only % units are available', p.stock_qty; end if;
  if new.variation_id is not null then
    select * into v from public.product_variations where id = new.variation_id and product_id = new.product_id;
    if not found or not v.available then raise exception 'Choose an available product option'; end if;
    if v.stock_qty is not null and new.quantity > v.stock_qty then raise exception 'Only % units of this option are available', v.stock_qty; end if;
  end if;
  return new;
end $$;
create trigger cart_lines_validate before insert or update on public.cart_lines for each row execute function public.validate_cart_line();

create table public.storefront_settings (
  id boolean primary key default true check (id),
  cash_on_delivery_enabled boolean not null default false,
  mobile_money_enabled boolean not null default false,
  airtel_money_enabled boolean not null default false,
  card_enabled boolean not null default false,
  cancellation_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select on public.storefront_settings to anon, authenticated;
grant update on public.storefront_settings to authenticated;
grant all on public.storefront_settings to service_role;
alter table public.storefront_settings enable row level security;
create policy "Anyone reads storefront settings" on public.storefront_settings for select to anon, authenticated using (true);
create policy "Managers update storefront settings" on public.storefront_settings for update to authenticated
  using ((select public.is_manager((select auth.uid())))) with check ((select public.is_manager((select auth.uid()))));
insert into public.storefront_settings (id) values (true);

create table public.promotional_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  body text not null default '',
  cta_label text not null default '',
  cta_path text not null default '/shop' check (cta_path ~ '^/' and cta_path !~ '^//'),
  active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index promotional_banners_visibility_idx on public.promotional_banners(active, sort_order, created_at);
grant select on public.promotional_banners to anon, authenticated;
grant insert, update, delete on public.promotional_banners to authenticated;
grant all on public.promotional_banners to service_role;
alter table public.promotional_banners enable row level security;
create policy "Read current promotional banners" on public.promotional_banners for select to anon using
  (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "Staff read promotional banners" on public.promotional_banners for select to authenticated using
  ((select public.is_staff((select auth.uid()))) or (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())));
create policy "Managers add promotional banners" on public.promotional_banners for insert to authenticated with check ((select public.is_manager((select auth.uid()))));
create policy "Managers update promotional banners" on public.promotional_banners for update to authenticated using ((select public.is_manager((select auth.uid())))) with check ((select public.is_manager((select auth.uid()))));
create policy "Managers delete promotional banners" on public.promotional_banners for delete to authenticated using ((select public.is_manager((select auth.uid()))));

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text not null default '',
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs(created_at desc);
create index admin_audit_logs_actor_idx on public.admin_audit_logs(actor_id, created_at desc);
grant select on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;
alter table public.admin_audit_logs enable row level security;
create policy "Admins read audit history" on public.admin_audit_logs for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.record_admin_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare payload jsonb; record_id text; label text;
begin
  payload := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  record_id := coalesce(payload->>'id', payload->>'product_id', payload->>'user_id', '');
  label := left(coalesce(payload->>'order_number', payload->>'name', payload->>'code', payload->>'title', payload->>'role', ''), 160);
  if tg_table_name = 'orders' then label := left(coalesce(payload->>'order_number','') || ' · ' || coalesce(payload->>'status','') || ' · ' || coalesce(payload->>'payment_status',''), 240); end if;
  insert into public.admin_audit_logs (actor_id, action, entity, entity_id, summary)
  values (auth.uid(), lower(tg_op), tg_table_name, record_id, label);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger audit_products after insert or update or delete on public.products for each row execute function public.record_admin_audit();
create trigger audit_categories after insert or update or delete on public.categories for each row execute function public.record_admin_audit();
create trigger audit_orders after insert or update or delete on public.orders for each row execute function public.record_admin_audit();
create trigger audit_roles after insert or update or delete on public.user_roles for each row execute function public.record_admin_audit();
create trigger audit_sourcing after insert or update or delete on public.product_sourcing for each row execute function public.record_admin_audit();
create trigger audit_zones after insert or update or delete on public.delivery_zones for each row execute function public.record_admin_audit();
create trigger audit_discounts after insert or update or delete on public.discount_codes for each row execute function public.record_admin_audit();
create trigger audit_settings after insert or update or delete on public.storefront_settings for each row execute function public.record_admin_audit();
create trigger audit_banners after insert or update or delete on public.promotional_banners for each row execute function public.record_admin_audit();

alter table public.orders add column checkout_key uuid;
create unique index orders_checkout_key_idx on public.orders(user_id, checkout_key) where checkout_key is not null;
comment on column public.orders.internal_notes is 'Staff only: customer queries must explicitly omit this column.';
alter table public.order_items add column variation_id uuid references public.product_variations(id) on delete set null;
alter table public.order_items add column variation_name text not null default '';
create index order_items_variation_idx on public.order_items(variation_id);

create or replace function public.log_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.user_id := old.user_id;
  new.subtotal := old.subtotal;
  new.order_number := old.order_number;
  new.checkout_key := old.checkout_key;
  new.total := greatest(0, new.subtotal - new.discount + new.delivery_fee);
  if auth.uid() is not null then
    if new.payment_status is distinct from old.payment_status and new.payment_status in ('paid','refunded') then
      if not public.is_manager(auth.uid()) or old.payment_method <> 'cash_on_delivery' then
        raise exception 'Online payment status can only change after provider verification';
      end if;
    end if;
    if new.status = 'paid' and new.payment_status <> 'paid' then raise exception 'Payment must be verified before marking an order paid'; end if;
  end if;
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, status, note) values (new.id, new.status, coalesce(new.customer_message,''));
    if new.status = 'delivered' and new.delivered_at is null then new.delivered_at := now(); end if;
  end if;
  return new;
end $$;

create or replace function public.cancel_own_order(_order_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders; allowed boolean;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select cancellation_enabled into allowed from public.storefront_settings where id = true;
  if not coalesce(allowed, false) then raise exception 'Order cancellation is not available'; end if;
  select * into o from public.orders where id = _order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status <> 'pending_review' then raise exception 'This order has already entered fulfilment and cannot be cancelled here'; end if;
  if o.payment_status in ('paid','refunded') then raise exception 'Contact Glavebox about a paid order'; end if;
  update public.orders set status = 'cancelled', customer_message = 'Cancelled by the customer.' where id = o.id;
  return o.order_number;
end $$;
revoke execute on function public.cancel_own_order(uuid) from public, anon;
grant execute on function public.cancel_own_order(uuid) to authenticated;

create or replace function public.place_order(_zone_id uuid, _recipient text, _phone text, _area text, _details text, _notes text, _code text, _payment_method text, _checkout_key uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  z public.delivery_zones;
  settings public.storefront_settings;
  sub integer;
  disc integer := 0;
  fee integer;
  o public.orders;
  d_kind text;
  d_value integer;
  method_enabled boolean;
begin
  if uid is null then raise exception 'Please sign in to place an order'; end if;
  if _checkout_key is null then raise exception 'Checkout session is missing'; end if;
  select * into o from public.orders where user_id = uid and checkout_key = _checkout_key;
  if found then return o.order_number; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 1701));
  select * into o from public.orders where user_id = uid and checkout_key = _checkout_key;
  if found then return o.order_number; end if;
  if coalesce(trim(_recipient),'') = '' or length(_recipient) > 120 then raise exception 'Enter the recipient name'; end if;
  if coalesce(trim(_phone),'') !~ '^\+?[0-9 ]{9,16}$' then raise exception 'Enter a valid phone number'; end if;
  if coalesce(trim(_area),'') = '' then raise exception 'Enter your neighbourhood or street'; end if;
  select * into settings from public.storefront_settings where id = true;
  method_enabled := case _payment_method
    when 'cash_on_delivery' then settings.cash_on_delivery_enabled
    when 'mobile_money' then settings.mobile_money_enabled
    when 'airtel_money' then settings.airtel_money_enabled
    when 'card' then settings.card_enabled
    else false end;
  if not coalesce(method_enabled, false) then raise exception 'Choose an available payment method'; end if;
  select * into z from public.delivery_zones where id = _zone_id and active;
  if not found then raise exception 'Choose a delivery area we serve'; end if;
  perform 1 from public.cart_lines where user_id = uid for update;
  if not found then raise exception 'Your cart is empty'; end if;
  perform 1 from public.cart_lines c join public.products p on p.id = c.product_id where c.user_id = uid for update of p;
  perform 1 from public.cart_lines c join public.product_variations v on v.id = c.variation_id where c.user_id = uid for update of v;
  if exists (select 1 from public.cart_lines c join public.products p on p.id = c.product_id
             where c.user_id = uid and (p.status <> 'published' or p.availability = 'out_of_stock')) then
    raise exception 'Some items in your cart are no longer available';
  end if;
  if exists (select 1 from public.cart_lines c left join public.product_variations v on v.id = c.variation_id
             where c.user_id = uid and c.variation_id is not null and (v.id is null or v.product_id <> c.product_id or not v.available)) then
    raise exception 'A selected product option is no longer available';
  end if;
  if exists (select 1 from public.cart_lines c join public.products p on p.id = c.product_id
             where c.user_id = uid and p.stock_qty is not null group by c.product_id, p.stock_qty having sum(c.quantity) > p.stock_qty) then
    raise exception 'A cart quantity exceeds the available stock';
  end if;
  if exists (select 1 from public.cart_lines c join public.product_variations v on v.id = c.variation_id
             where c.user_id = uid and v.stock_qty is not null and c.quantity > v.stock_qty) then
    raise exception 'A selected option quantity exceeds the available stock';
  end if;
  select coalesce(sum(greatest(0, p.price + coalesce(v.price_adjustment,0)) * c.quantity),0) into sub
  from public.cart_lines c join public.products p on p.id = c.product_id
  left join public.product_variations v on v.id = c.variation_id where c.user_id = uid;
  if coalesce(trim(_code),'') <> '' then
    update public.discount_codes set uses = uses + 1
    where upper(code) = upper(trim(_code)) and active
      and (expires_at is null or expires_at >= now())
      and (max_uses is null or uses < max_uses) and sub >= min_order
    returning kind, value into d_kind, d_value;
    if not found then raise exception 'That discount code is not valid for this order'; end if;
    disc := case when d_kind = 'percent' then least(sub, (sub * least(d_value,100)) / 100) else least(sub, d_value) end;
  end if;
  fee := case when z.free_over is not null and sub >= z.free_over then 0 else z.fee end;
  insert into public.orders (user_id, checkout_key, subtotal, delivery_fee, discount, total, discount_code, zone_id, zone_name, recipient, phone, area, address_details, customer_notes, payment_method)
  values (uid, _checkout_key, sub, fee, disc, greatest(0, sub - disc + fee), nullif(upper(trim(_code)),''), z.id, z.name, trim(_recipient), trim(_phone), left(trim(_area),200), left(coalesce(_details,''),500), left(coalesce(_notes,''),500), _payment_method)
  returning * into o;
  insert into public.order_items (order_id, product_id, variation_id, variation_name, seller_id, name, image_url, unit_price, quantity)
    select o.id, p.id, v.id, coalesce(v.name,''), p.seller_id, p.name, p.image_url, greatest(0, p.price + coalesce(v.price_adjustment,0)), c.quantity
    from public.cart_lines c join public.products p on p.id = c.product_id
    left join public.product_variations v on v.id = c.variation_id where c.user_id = uid;
  insert into public.order_events (order_id, status, note) values (o.id, 'pending_review', 'Order received. We are confirming availability with our suppliers.');
  delete from public.cart_lines where user_id = uid;
  return o.order_number;
end $$;
revoke execute on function public.place_order(uuid,text,text,text,text,text,text,text,uuid) from public, anon;
grant execute on function public.place_order(uuid,text,text,text,text,text,text,text,uuid) to authenticated;

create or replace function public.place_order(_zone_id uuid, _recipient text, _phone text, _area text, _details text, _notes text, _code text, _payment_method text)
returns text language plpgsql security definer set search_path = public as $$
begin
  insert into public.cart_lines (user_id, product_id, quantity, created_at)
  select auth.uid(), product_id, quantity, created_at from public.cart_items where user_id = auth.uid()
  on conflict do nothing;
  return public.place_order(_zone_id, _recipient, _phone, _area, _details, _notes, _code, _payment_method, gen_random_uuid());
end $$;
revoke execute on function public.place_order(uuid,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.place_order(uuid,text,text,text,text,text,text,text) to authenticated;

create or replace function public.popular_product_ids()
returns table(product_id uuid, units bigint) language sql stable security definer set search_path = public as $$
  select oi.product_id, sum(oi.quantity)::bigint as units
  from public.order_items oi join public.orders o on o.id = oi.order_id
  join public.products p on p.id = oi.product_id
  where o.status in ('delivered','completed') and p.status = 'published' and oi.product_id is not null
  group by oi.product_id order by units desc, oi.product_id limit 50
$$;
revoke execute on function public.popular_product_ids() from public;
grant execute on function public.popular_product_ids() to anon, authenticated;

create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public as $$
declare owner record;
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'admin') then return false; end if;
  select id, email, email_confirmed_at into owner from auth.users where id = auth.uid();
  if owner.id is null or lower(owner.email) <> 'glavebox1@gmail.com' or owner.email_confirmed_at is null then return false; end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;
revoke execute on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

drop policy "Anyone reads product images" on storage.objects;
create policy "Public reads published product images" on storage.objects for select to anon using
  (bucket_id = 'product-images' and (
    exists (select 1 from public.product_images pi join public.products p on p.id = pi.product_id where pi.path = name and p.status = 'published')
    or exists (select 1 from public.products p where p.image_url = name and p.status = 'published')
  ));
create policy "Signed-in reads permitted product images" on storage.objects for select to authenticated using
  (bucket_id = 'product-images' and (
    (select public.is_manager((select auth.uid())))
    or ((storage.foldername(name))[1] = 'products' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or exists (select 1 from public.product_images pi join public.products p on p.id = pi.product_id where pi.path = name and (p.status = 'published' or p.seller_id = (select auth.uid())))
    or exists (select 1 from public.products p where p.image_url = name and (p.status = 'published' or p.seller_id = (select auth.uid())))
  ));
