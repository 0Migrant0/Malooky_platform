-- ============================================================
-- MALOOKY — content tree, discounts, consultations, manual payments
-- Runs after 20261001000000_admin_audit.sql.
-- ============================================================

begin;

-- ============ coupons: percent or fixed amount, uses, window, start/pause/stop ============

alter table coupons alter column percent_off drop not null;
alter table coupons drop constraint if exists coupons_percent_off_check;
alter table coupons add column if not exists discount_type text not null default 'percent';
alter table coupons add column if not exists amount_off_cents int;
alter table coupons add column if not exists max_uses int;
alter table coupons add column if not exists used_count int not null default 0;
alter table coupons add column if not exists starts_at timestamptz;
alter table coupons add column if not exists status text not null default 'active';

-- Fresh installs (schema.sql) already dropped `active`; convert only when it exists.
do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'coupons' and column_name = 'active'
  ) then
    update coupons set status = case when active then 'active' else 'paused' end;
  end if;
end $$;
alter table coupons drop column if exists active;

alter table coupons drop constraint if exists coupons_discount_type_check;
alter table coupons add constraint coupons_discount_type_check check (discount_type in ('percent', 'amount'));
alter table coupons drop constraint if exists coupons_status_check;
alter table coupons add constraint coupons_status_check check (status in ('active', 'paused', 'stopped'));
alter table coupons drop constraint if exists coupons_max_uses_check;
alter table coupons add constraint coupons_max_uses_check check (max_uses is null or max_uses > 0);
alter table coupons drop constraint if exists coupons_value_check;
alter table coupons add constraint coupons_value_check check (
  (discount_type = 'percent' and percent_off is not null and percent_off between 1 and 100)
  or (discount_type = 'amount' and amount_off_cents is not null and amount_off_cents > 0)
);

-- One row per submitted order/booking that used a code. Reserved at submission,
-- applied on approval, released when the request is rejected or cancelled.
create table if not exists coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references coupons(code) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  order_kind text not null check (order_kind in ('course', 'package', 'level', 'consultation')),
  order_id uuid not null,
  list_amount_cents int not null,
  discount_cents int not null default 0,
  status text not null default 'reserved' check (status in ('reserved', 'applied', 'released')),
  created_at timestamptz not null default now(),
  unique (code, order_kind, order_id)
);
create index if not exists coupon_redemptions_code_idx on coupon_redemptions (code, status);

-- ============ manual orders: price snapshot + review trail ============

alter table manual_orders add column if not exists list_amount int;
alter table manual_orders add column if not exists discount_cents int not null default 0;
alter table manual_orders add column if not exists coupon_code text references coupons(code) on delete set null;
alter table manual_orders add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table manual_orders add column if not exists reviewed_at timestamptz;

-- ============ consultations: types, dated slots, bookings ============

create table if not exists consultation_types (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text,
  description_ar text,
  description_en text,
  duration_minutes int not null check (duration_minutes between 15 and 240),
  price_cents int not null check (price_cents >= 0),
  is_active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists consultation_slots (
  id uuid primary key default gen_random_uuid(),
  type_id uuid not null references consultation_types(id) on delete cascade,
  starts_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'booked', 'closed')),
  created_at timestamptz not null default now(),
  unique (type_id, starts_at)
);
create index if not exists consultation_slots_open_idx on consultation_slots (status, starts_at);

create table if not exists consultation_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references consultation_slots(id) on delete restrict,
  type_id uuid references consultation_types(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  whatsapp text not null,
  note text,
  list_amount_cents int not null,
  discount_cents int not null default 0,
  amount_cents int not null,
  coupon_code text references coupons(code) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists consultation_bookings_status_idx on consultation_bookings (status, created_at desc);

-- Cancelled bookings keep their row for history but must not keep the slot:
-- only pending/confirmed/completed bookings hold it. The named constraint drop
-- repairs a database created by the earlier version of this migration.
alter table consultation_bookings drop constraint if exists consultation_bookings_slot_id_key;
create unique index if not exists consultation_bookings_active_slot_idx
  on consultation_bookings (slot_id)
  where status in ('pending', 'confirmed', 'completed');

-- ============ coupon helpers ============

-- Quote without reserving: used by the price preview endpoint.
create or replace function public.coupon_quote(p_code text, p_list_cents int)
returns jsonb language plpgsql stable as $$
declare
  c public.coupons%rowtype;
  discount int;
  now_ts timestamptz := now();
begin
  select * into c from public.coupons where code = upper(trim(p_code));
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if c.status = 'stopped' then return jsonb_build_object('ok', false, 'reason', 'stopped'); end if;
  if c.status = 'paused' then return jsonb_build_object('ok', false, 'reason', 'paused'); end if;
  if c.starts_at is not null and now_ts < c.starts_at then return jsonb_build_object('ok', false, 'reason', 'not_started'); end if;
  if c.expires_at is not null and now_ts >= c.expires_at then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then return jsonb_build_object('ok', false, 'reason', 'exhausted'); end if;
  discount := case
    when c.discount_type = 'percent' then floor(p_list_cents * c.percent_off / 100.0)::int
    else c.amount_off_cents
  end;
  discount := greatest(0, least(discount, p_list_cents));
  return jsonb_build_object('ok', true, 'code', c.code, 'discountCents', discount, 'totalCents', p_list_cents - discount);
end;
$$;

-- Reserve atomically: locks the coupon row, re-checks the window/uses, records the redemption.
create or replace function public.reserve_coupon(
  p_code text,
  p_kind text,
  p_order_id uuid,
  p_user_id uuid,
  p_list_cents int
)
returns jsonb language plpgsql volatile as $$
declare
  c public.coupons%rowtype;
  discount int;
  now_ts timestamptz := now();
begin
  select * into c from public.coupons where code = upper(trim(p_code)) for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if c.status = 'stopped' then return jsonb_build_object('ok', false, 'reason', 'stopped'); end if;
  if c.status = 'paused' then return jsonb_build_object('ok', false, 'reason', 'paused'); end if;
  if c.starts_at is not null and now_ts < c.starts_at then return jsonb_build_object('ok', false, 'reason', 'not_started'); end if;
  if c.expires_at is not null and now_ts >= c.expires_at then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then return jsonb_build_object('ok', false, 'reason', 'exhausted'); end if;
  discount := case
    when c.discount_type = 'percent' then floor(p_list_cents * c.percent_off / 100.0)::int
    else c.amount_off_cents
  end;
  discount := greatest(0, least(discount, p_list_cents));
  insert into public.coupon_redemptions (code, user_id, order_kind, order_id, list_amount_cents, discount_cents)
  values (c.code, p_user_id, p_kind, p_order_id, p_list_cents, discount);
  update public.coupons set used_count = used_count + 1 where code = c.code;
  return jsonb_build_object('ok', true, 'code', c.code, 'discountCents', discount, 'totalCents', p_list_cents - discount);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'reason', 'duplicate');
end;
$$;

create or replace function public.release_coupon(p_code text, p_kind text, p_order_id uuid)
returns void language plpgsql volatile as $$
begin
  update public.coupon_redemptions set status = 'released'
   where code = upper(trim(p_code)) and order_kind = p_kind and order_id = p_order_id and status = 'reserved';
  if found then
    update public.coupons set used_count = greatest(0, used_count - 1) where code = upper(trim(p_code));
  end if;
end;
$$;

create or replace function public.apply_coupon(p_code text, p_kind text, p_order_id uuid)
returns void language plpgsql volatile as $$
begin
  update public.coupon_redemptions set status = 'applied'
   where code = upper(trim(p_code)) and order_kind = p_kind and order_id = p_order_id and status = 'reserved';
end;
$$;

-- Coupon helpers are server-only. Postgres grants EXECUTE to PUBLIC on new
-- functions and Supabase also grants it to anon/authenticated, so all three
-- are revoked before the service_role grant.
revoke all on function public.coupon_quote(text, int) from public;
revoke all on function public.reserve_coupon(text, text, uuid, uuid, int) from public;
revoke all on function public.release_coupon(text, text, uuid) from public;
revoke all on function public.apply_coupon(text, text, uuid) from public;
revoke all on function public.coupon_quote(text, int) from anon, authenticated;
revoke all on function public.reserve_coupon(text, text, uuid, uuid, int) from anon, authenticated;
revoke all on function public.release_coupon(text, text, uuid) from anon, authenticated;
revoke all on function public.apply_coupon(text, text, uuid) from anon, authenticated;
grant execute on function public.coupon_quote(text, int) to service_role;
grant execute on function public.reserve_coupon(text, text, uuid, uuid, int) to service_role;
grant execute on function public.release_coupon(text, text, uuid) to service_role;
grant execute on function public.apply_coupon(text, text, uuid) to service_role;

-- ============ RLS ============

alter table coupon_redemptions enable row level security;
alter table consultation_types enable row level security;
alter table consultation_slots enable row level security;
alter table consultation_bookings enable row level security;

drop policy if exists "admin reads coupon redemptions" on coupon_redemptions;
create policy "admin reads coupon redemptions" on coupon_redemptions for select using (public.is_admin());

drop policy if exists "public read active consultation types" on consultation_types;
create policy "public read active consultation types" on consultation_types for select
  using (is_active or public.is_admin());

drop policy if exists "public read open consultation slots" on consultation_slots;
create policy "public read open consultation slots" on consultation_slots for select
  using ((status = 'open' and starts_at > now()) or public.is_admin());

drop policy if exists "own consultation bookings" on consultation_bookings;
create policy "own consultation bookings" on consultation_bookings for select
  using (auth.uid() = user_id or public.is_admin());

-- ============ defaults ============

-- Online card payment is off until an operator re-enables it from the dashboard.
update payment_methods set enabled = false where key = 'stripe';

commit;
