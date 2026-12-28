-- 2026-12-28: delivery and review safeguards (P0).
--
-- Safety properties:
--   * Runs in one transaction: either every change below applies, or none does.
--   * Additive only. No rows are deleted, rewritten or re-statused. Legacy orders keep
--     their status; delivery_verified_at stays NULL for orders delivered before this change.
--   * Stops (and rolls back) if duplicate product reviews already exist. Nothing is deleted.
--
-- Contents:
--   1. Duplicate-review check (runs first, before any schema change).
--   2. Ensure the uniqueness of (order_id, product_id) on product_reviews. The table
--      already declares it in 20261123_reviews.sql, so no second index is created.
--   3. orders.delivery_verified_at, set by the server together with 'delivered'.
--   4. Guard trigger on orders:
--        - a new order cannot start as 'delivered' without delivery_verified_at;
--        - an order cannot move to 'delivered' without delivery_verified_at;
--        - a delivered order cannot change status, or have its verification changed,
--          unless it goes through public.correct_delivered_order() in the same transaction.
--   5. public.order_delivery_corrections: audit log of every authorised correction.
--   6. public.correct_delivered_order(): the only authorised correction path. It is
--      callable by the service role only, requires a reason, and only moves a delivered
--      order back to confirmed / packed / shipped (never to out_for_delivery, which needs a new OTP).
--
-- Rollback (only if needed, and only on a database where this migration has run):
--   drop function if exists public.correct_delivered_order(uuid, text, text, text);
--   drop trigger if exists orders_guard_delivery_state on public.orders;
--   drop function if exists public.guard_order_delivery_state();
--   drop table if exists public.order_delivery_corrections;
--   alter table public.orders drop column if exists delivery_verified_at;

begin;

-- 1. Duplicate-review check first. Fails without changing anything.
do $$
begin
  if exists (
    select 1
    from public.product_reviews
    group by order_id, product_id
    having count(*) > 1
  ) then
    raise exception
      'Duplicate product_reviews rows exist for (order_id, product_id). Resolve them manually; this migration deletes nothing and has made no changes.';
  end if;
end;
$$;

-- 2. Uniqueness of (order_id, product_id). Verify it exists; add the constraint only if
--    neither a unique constraint nor a unique index already covers the pair.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.product_reviews'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) = 'UNIQUE (order_id, product_id)'
  ) and not exists (
    select 1
    from pg_index i
    where i.indrelid = 'public.product_reviews'::regclass
      and i.indisunique
      and i.indnkeyatts = 2
      and pg_get_indexdef(i.indexrelid) like '%(order_id, product_id)%'
  ) then
    alter table public.product_reviews
      add constraint product_reviews_order_id_product_id_key unique (order_id, product_id);
  end if;
end;
$$;

-- 3. Verification timestamp.
alter table public.orders
  add column if not exists delivery_verified_at timestamptz;

-- 4. Guard. Replaces the earlier draft of this migration's trigger, if one was applied.
drop trigger if exists orders_require_verified_delivery on public.orders;
drop function if exists public.require_verified_delivery();
drop trigger if exists orders_guard_delivery_state on public.orders;
drop function if exists public.guard_order_delivery_state();

create or replace function public.guard_order_delivery_state()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_correction_authorised boolean;
begin
  -- Set only inside correct_delivered_order(), for the current transaction.
  v_correction_authorised :=
    coalesce(current_setting('app.delivery_correction_order', true), '') = old.id::text;

  if tg_op = 'INSERT' then
    if new.order_status = 'delivered' and new.delivery_verified_at is null then
      raise exception 'An order can be marked delivered only after delivery OTP verification';
    end if;
    return new;
  end if;

  if old.order_status = 'delivered' then
    if new.order_status <> 'delivered' and not v_correction_authorised then
      raise exception 'A delivered order can be changed only through an authorised delivery correction';
    end if;
    if new.order_status = 'delivered'
       and new.delivery_verified_at is distinct from old.delivery_verified_at
       and not v_correction_authorised then
      raise exception 'The delivery verification of a delivered order cannot be changed';
    end if;
  elsif new.order_status = 'delivered' and new.delivery_verified_at is null then
    raise exception 'An order can be marked delivered only after delivery OTP verification';
  end if;

  return new;
end;
$$;

create trigger orders_guard_delivery_state
  before insert or update on public.orders
  for each row execute function public.guard_order_delivery_state();

-- 5. Audit log of authorised corrections.
create table if not exists public.order_delivery_corrections (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  previous_status text not null,
  new_status text not null check (new_status in ('confirmed', 'packed', 'shipped')),
  reason text not null check (length(trim(reason)) >= 10),
  actor_email text not null,
  created_at timestamptz not null default now()
);

alter table public.order_delivery_corrections enable row level security;
revoke all on public.order_delivery_corrections from anon, authenticated;

-- 6. The only authorised correction path.
create or replace function public.correct_delivered_order(
  p_order_id uuid,
  p_new_status text,
  p_reason text,
  p_actor text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
begin
  if p_new_status not in ('confirmed', 'packed', 'shipped') then
    raise exception 'Invalid correction status';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'A correction reason of at least 10 characters is required';
  end if;
  if p_actor is null or length(trim(p_actor)) = 0 then
    raise exception 'The acting owner must be recorded';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_order.order_status <> 'delivered' then
    raise exception 'Only delivered orders can be corrected this way';
  end if;

  insert into public.order_delivery_corrections (order_id, previous_status, new_status, reason, actor_email)
  values (p_order_id, v_order.order_status, p_new_status, trim(p_reason), trim(p_actor));

  perform set_config('app.delivery_correction_order', p_order_id::text, true);

  update public.orders
     set order_status = p_new_status,
         delivery_verified_at = null
   where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke execute on function public.correct_delivered_order(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.correct_delivered_order(uuid, text, text, text) to service_role;

commit;
