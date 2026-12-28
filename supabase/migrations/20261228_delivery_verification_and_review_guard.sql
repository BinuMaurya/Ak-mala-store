-- 2026-12-28: P0 delivery and review safeguards.
-- Additive only: no rows are changed or deleted.
--
-- 1. orders.delivery_verified_at records when the delivery OTP was verified.
--    The server sets it together with order_status = 'delivered'.
-- 2. A trigger refuses to set 'delivered' (on insert or update) unless
--    delivery_verified_at is set. Existing delivered orders are not touched,
--    because the trigger only fires on writes.
-- 3. product_reviews already declares unique (order_id, product_id) in
--    20261123_reviews.sql. This block makes that guarantee explicit on databases
--    where the table was created before the constraint existed. It stops, without
--    deleting anything, if duplicate rows already exist.
--
-- Rollback (only if needed):
--   drop trigger if exists orders_require_verified_delivery on public.orders;
--   drop function if exists public.require_verified_delivery();
--   alter table public.orders drop column if exists delivery_verified_at;

alter table public.orders
  add column if not exists delivery_verified_at timestamptz;

create or replace function public.require_verified_delivery()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.order_status = 'delivered'
     and (tg_op = 'INSERT' or old.order_status is distinct from 'delivered')
     and new.delivery_verified_at is null then
    raise exception 'An order can be marked delivered only after delivery OTP verification';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_require_verified_delivery on public.orders;
create trigger orders_require_verified_delivery
  before insert or update on public.orders
  for each row execute function public.require_verified_delivery();

do $$
begin
  if exists (
    select 1
    from public.product_reviews
    group by order_id, product_id
    having count(*) > 1
  ) then
    raise exception
      'Duplicate product_reviews rows exist for (order_id, product_id). Resolve them manually; this migration deletes nothing.';
  end if;
end;
$$;

create unique index if not exists product_reviews_order_product_key
  on public.product_reviews (order_id, product_id);
