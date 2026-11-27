-- Savings accounts and take-outs (0005_saved.sql). Run with `supabase test db`, which
-- uses the local stack. Everything happens inside a transaction that is rolled back,
-- as a made-up user, so nothing is left behind and no real rows are read.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000005a1', 'saved-test-a@example.com');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005a1", "role": "authenticated"}';

insert into public.categories (id, name, kind) values
  ('00000000-0000-4000-8000-0000000005c1', 'Test fund', 'saving'),
  ('00000000-0000-4000-8000-0000000005c2', 'Test pay', 'income');
insert into public.accounts (id, name) values
  ('00000000-0000-4000-8000-0000000005d1', 'Test bank'),
  ('00000000-0000-4000-8000-0000000005d2', 'Test vault');
insert into public.transactions (id, category_id, amount, occurred_on, account_id) values
  ('00000000-0000-4000-8000-0000000005e1', '00000000-0000-4000-8000-0000000005c2', 1000, '2026-11-01', '00000000-0000-4000-8000-0000000005d1'),
  ('00000000-0000-4000-8000-0000000005e2', '00000000-0000-4000-8000-0000000005c1', 500, '2026-11-02', '00000000-0000-4000-8000-0000000005d1');

select is((select is_savings from public.accounts where id = '00000000-0000-4000-8000-0000000005d1'), false,
  'an account is not a savings account unless it is marked as one');
select is((select taken_out from public.transactions where id = '00000000-0000-4000-8000-0000000005e2'), false,
  'a savings entry is money put in unless it says otherwise');

select lives_ok($$update public.accounts set is_savings = true where id = '00000000-0000-4000-8000-0000000005d2'$$,
  'an account can be marked as a savings account');

-- 500 put in, then 200 taken back out in the same month.
insert into public.transactions (id, category_id, amount, occurred_on, account_id, taken_out) values
  ('00000000-0000-4000-8000-0000000005e3', '00000000-0000-4000-8000-0000000005c1', 200, '2026-11-10', '00000000-0000-4000-8000-0000000005d1', true);

select is((select total from public.month_totals where category_id = '00000000-0000-4000-8000-0000000005c1' and month = '2026-11-01'), 300::numeric,
  'the month counts a take-out against what was saved');
select is((select entries from public.month_totals where category_id = '00000000-0000-4000-8000-0000000005c1' and month = '2026-11-01'), 2,
  'a take-out is still an entry');
select is((select net from public.account_totals where account_id = '00000000-0000-4000-8000-0000000005d1'), 1000::numeric,
  'a take-out leaves the account balance alone');

select throws_ok(
  $$insert into public.transactions (category_id, amount, occurred_on, account_id, to_account_id, taken_out)
    values ('00000000-0000-4000-8000-0000000005c1', 50, '2026-11-11', '00000000-0000-4000-8000-0000000005d1', '00000000-0000-4000-8000-0000000005d2', true)$$,
  '23514', null, 'a take-out cannot also move money to another account');

-- An entry tossed before take-outs existed has no taken_out in its kept copy.
select public.toss('entry', '00000000-0000-4000-8000-0000000005e2');
update public.tossed set row = row - 'taken_out' where id = '00000000-0000-4000-8000-0000000005e2';
select public.restore_tossed('00000000-0000-4000-8000-0000000005e2');
select is((select taken_out from public.transactions where id = '00000000-0000-4000-8000-0000000005e2'), false,
  'an entry tossed before take-outs existed comes back as money put in');

select * from finish();
rollback;
