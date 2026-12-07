-- Balance gaps are no longer stored: the app works each one out from the newest balance check and the entries
-- before it (src/lib/budget.ts openGaps), so editing an older entry can no longer leave a gap stale.

alter table public.entries add column before_check boolean not null default false;
comment on column public.entries.before_check is
	'Recorded after the balance check of its own day, but it happened before it (Catat on a gap).';

-- Entries that already explained a gap: dated on their account''s newest check day, saved after that check.
with newest as (
	select distinct on (account_id) account_id, date, created_at from public.balance_checks order by account_id, created_at desc
)
update public.entries e set before_check = true
from newest c
where c.account_id in (e.account_id, e.to_account_id) and e.date = c.date and e.created_at > c.created_at and not e.unexplained;

delete from public.entries where unexplained;
drop trigger consume_gap on public.entries;
drop function public.consume_gap();
drop function public.adjust_balance(uuid, date, bigint, bigint);
alter table public.entries drop column unexplained;
