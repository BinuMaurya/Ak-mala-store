-- Behaviour tests for 20261228_delivery_verification_and_review_guard.sql.
--
-- Run ONLY against a disposable database where the migration has been applied:
--   psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/20261228_delivery_guard.test.sql
-- Never run this against production. The file runs in one transaction and ends with
-- ROLLBACK, so it leaves no data behind. Each failed check raises 'FAIL ...'.

begin;

-- Fixtures: orders that start in non-delivered states. (A delivered order cannot be
-- inserted without verification, which is itself tested below.)
insert into public.orders (id, order_number, customer_name, phone, shipping_address, items, subtotal, discount, delivery_charge, total, payment_method, payment_status, order_status)
values
  ('10000000-0000-4000-8000-000000000001', 'AKM-TESTCONF', 'T', '9000000001', '{}', '[]', 1, 0, 0, 1, 'cod', 'pending', 'confirmed'),
  ('10000000-0000-4000-8000-000000000002', 'AKM-TESTOUT0', 'T', '9000000002', '{}', '[]', 1, 0, 0, 1, 'cod', 'pending', 'out_for_delivery');

do $$
begin
  -- T4: inserting an order already marked delivered, without verification, is refused.
  begin
    insert into public.orders (id, order_number, customer_name, phone, shipping_address, items, subtotal, discount, delivery_charge, total, payment_method, payment_status, order_status)
    values ('10000000-0000-4000-8000-0000000000f1', 'AKM-TESTDIRE', 'T', '1', '{}', '[]', 1, 0, 0, 1, 'cod', 'pending', 'delivered');
    raise exception 'FAIL T4: insert as delivered without verification was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;

  -- T2: confirmed -> delivered without verification is refused.
  begin
    update public.orders set order_status = 'delivered' where order_number = 'AKM-TESTCONF';
    raise exception 'FAIL T2: confirmed -> delivered without verification was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;

  -- T3: out_for_delivery -> delivered without verification is refused.
  begin
    update public.orders set order_status = 'delivered' where order_number = 'AKM-TESTOUT0';
    raise exception 'FAIL T3: out_for_delivery -> delivered without verification was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- T5: the verified transition is allowed (this is what the server's deliver endpoint does).
update public.orders
   set order_status = 'delivered', delivery_verified_at = now()
 where order_number = 'AKM-TESTOUT0';

-- T1: a delivered order can still be edited in fields other than status and verification.
update public.orders set customer_name = 'T renamed' where order_number = 'AKM-TESTOUT0';

do $$
begin
  -- T6: delivered -> shipped by a plain update is refused.
  begin
    update public.orders set order_status = 'shipped' where order_number = 'AKM-TESTOUT0';
    raise exception 'FAIL T6: delivered -> shipped by plain update was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;

  -- T7: clearing delivery_verified_at on a delivered order is refused.
  begin
    update public.orders set delivery_verified_at = null where order_number = 'AKM-TESTOUT0';
    raise exception 'FAIL T7: verification of a delivered order was cleared';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;

  -- T8: a correction with a short reason is refused.
  begin
    perform public.correct_delivered_order(
      '10000000-0000-4000-8000-000000000002'::uuid, 'shipped', 'short', 'owner@example.com');
    raise exception 'FAIL T8: correction with a short reason was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;

  -- T10: a correction cannot move an order to out_for_delivery (that needs a fresh OTP).
  begin
    perform public.correct_delivered_order(
      '10000000-0000-4000-8000-000000000002'::uuid, 'out_for_delivery', 'Reason long enough here', 'owner@example.com');
    raise exception 'FAIL T10: correction to out_for_delivery was allowed';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- T9: an authorised correction succeeds, is audited, and clears verification.
select public.correct_delivered_order(
  '10000000-0000-4000-8000-000000000002'::uuid, 'shipped',
  'Marked delivered by mistake; customer confirmed not received', 'owner@example.com');

do $$
begin
  if (select order_status from public.orders where order_number = 'AKM-TESTOUT0') <> 'shipped' then
    raise exception 'FAIL T9: correction did not change status';
  end if;
  if (select delivery_verified_at from public.orders where order_number = 'AKM-TESTOUT0') is not null then
    raise exception 'FAIL T9: correction did not clear delivery verification';
  end if;
  if not exists (select 1 from public.order_delivery_corrections
                 where order_id = '10000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL T9: correction was not audited';
  end if;

  -- T12: only the service role may execute the correction function; the audit table is not client-readable.
  if has_function_privilege('authenticated', 'public.correct_delivered_order(uuid,text,text,text)', 'EXECUTE') then
    raise exception 'FAIL T12: authenticated can execute correct_delivered_order';
  end if;
  if has_function_privilege('anon', 'public.correct_delivered_order(uuid,text,text,text)', 'EXECUTE') then
    raise exception 'FAIL T12: anon can execute correct_delivered_order';
  end if;
  if not has_function_privilege('service_role', 'public.correct_delivered_order(uuid,text,text,text)', 'EXECUTE') then
    raise exception 'FAIL T12: service_role cannot execute correct_delivered_order';
  end if;
  if has_table_privilege('anon', 'public.order_delivery_corrections', 'SELECT')
     or has_table_privilege('authenticated', 'public.order_delivery_corrections', 'SELECT') then
    raise exception 'FAIL T12: audit table is readable by a client role';
  end if;
  raise notice 'All delivery guard tests passed.';
end $$;

rollback;
