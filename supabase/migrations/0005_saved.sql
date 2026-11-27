-- Savings accounts and taking money back out of savings.
-- Run once, after 0004_tossed.sql. It only adds things: no existing row is changed,
-- and every entry already logged keeps counting exactly as it did.

-- A savings account: everything it holds counts as saved, none of it as free to spend.
alter table public.accounts
  add column is_savings boolean not null default false;

-- Savings entries only: money taken back out of savings. The amount stays positive,
-- like every other entry; this says which way it went. A take-out frees money in the
-- account it is logged on, so it cannot also move money to another account.
-- (savedByAccount in src/lib/money.ts adds up what is saved where.)
alter table public.transactions
  add column taken_out boolean not null default false,
  add constraint transactions_take_out_stays check (not taken_out or to_account_id is null);

-- One row per month per category, as before, with take-outs counted against the
-- month's savings. A month with more taken out than put in has a total below zero.
create or replace view public.month_totals
with (security_invoker = true) as
select
  t.user_id,
  date_trunc('month', t.occurred_on)::date as month,
  t.category_id,
  c.kind,
  sum(case when t.taken_out then -t.amount else t.amount end) as total,
  count(*)::int as entries
from public.transactions t
join public.categories c on c.id = t.category_id
group by 1, 2, 3, 4;

-- account_totals needs no change: a take-out stays in its account, like savings that
-- were never moved, so it adds nothing to the balance.

-- Entries tossed before this migration have no taken_out in their kept copy. Restoring
-- one now fills it in as false instead of failing.
create or replace function public.restore_tossed(target uuid) returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  kept public.tossed;
begin
  delete from public.tossed
  where id = target and tossed_at >= now() - interval '30 days'
  returning * into kept;

  if kept.id is null then
    raise exception using errcode = 'P0002', message = 'That is no longer kept.';
  end if;

  if kept.kind = 'entry' then
    insert into public.transactions
    select * from jsonb_populate_record(null::public.transactions, '{"taken_out": false}'::jsonb || kept.row);
  else
    insert into public.transfers select * from jsonb_populate_record(null::public.transfers, kept.row);
  end if;
  return kept.kind;
end;
$$;
