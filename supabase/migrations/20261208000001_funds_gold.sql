-- Version 1.1: Dana Tahunan (sinking funds) and gold. Design: docs/DATABASE.md part 5.
-- Additive only: the version 1 app keeps working on this schema.

create table public.funds (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	name text not null check (name <> ''),
	target bigint not null default 0 check (target >= 0),
	due_date date, -- the bill's date; empty = no date (Umroh, emergency fund)
	monthly bigint check (monthly >= 0), -- fixed set-aside for a fund without a date
	starting bigint not null default 0 check (starting >= 0), -- gathered before the app
	archived boolean not null default false,
	created_at timestamptz not null default now(),
	unique (household_id, id)
);

-- a transfer with a fund sets money aside for it; an expense with a fund pays its bill from it
alter table public.entries add column fund_id uuid;
alter table public.entries add foreign key (household_id, fund_id) references public.funds (household_id, id);
alter table public.entries add check (fund_id is null or kind <> 'income');

-- gold sits in its own account; buying is a transfer into it, selling a transfer out of it
alter table public.accounts add column is_gold boolean not null default false;
create unique index one_gold_account on public.accounts (household_id) where is_gold;
insert into public.accounts (household_id, owner_id, name, is_savings, is_gold)
select h.id, m.id, 'Emas', true, true
from public.households h join public.members m on m.household_id = h.id and m.role = 'husband';

create table public.gold_lots (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	bought_on date not null,
	grams numeric(10, 4) not null check (grams > 0),
	cost bigint not null check (cost > 0),
	fund_id uuid,
	buy_entry_id uuid references public.entries on delete cascade, -- empty: gold owned before the app, no money moved
	sold_on date,
	sold_for bigint check (sold_for > 0),
	sell_entry_id uuid references public.entries on delete set null,
	check ((sold_on is null) = (sold_for is null)),
	foreign key (household_id, fund_id) references public.funds (household_id, id)
);

-- buy and sell as one step each: the money movement and the lot are saved together or not at all.
-- buy_gold without an account records gold owned before the app: the lot only, no money movement
create function public.buy_gold(p_date date, p_grams numeric, p_cost bigint, p_account uuid, p_fund uuid, p_set_aside boolean)
returns uuid language plpgsql set search_path = '' as $$
declare e uuid; lot uuid;
begin
	if p_account is not null then
		insert into public.entries (date, budget_month, kind, amount, account_id, to_account_id, fund_id, note)
		values (p_date, to_char(p_date, 'YYYY-MM'), 'transfer', p_cost,
			p_account, (select id from public.accounts where is_gold and household_id = public.my_household()),
			case when p_set_aside then p_fund end, 'Beli emas ' || p_grams || ' g')
		returning id into e;
	end if;
	insert into public.gold_lots (bought_on, grams, cost, fund_id, buy_entry_id) values (p_date, p_grams, p_cost, p_fund, e)
	returning id into lot;
	return lot;
end $$;

create function public.sell_gold(p_lot uuid, p_date date, p_amount bigint, p_account uuid)
returns void language plpgsql set search_path = '' as $$
declare e uuid; g numeric;
begin
	select grams into g from public.gold_lots where id = p_lot and sold_on is null for update;
	if g is null then raise exception 'lot_not_held'; end if;
	insert into public.entries (date, budget_month, kind, amount, account_id, to_account_id, note)
	values (p_date, to_char(p_date, 'YYYY-MM'), 'transfer', p_amount,
		(select id from public.accounts where is_gold and household_id = public.my_household()), p_account, 'Jual emas ' || g || ' g')
	returning id into e;
	update public.gold_lots set sold_on = p_date, sold_for = p_amount, sell_entry_id = e where id = p_lot;
end $$;

alter table public.funds enable row level security;
alter table public.gold_lots enable row level security;
revoke all on public.funds, public.gold_lots from anon, authenticated;
grant select, insert, update on public.funds to authenticated;
grant select, insert, update, delete on public.gold_lots to authenticated;
create policy own on public.funds for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.gold_lots for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());

revoke execute on function public.buy_gold(date, numeric, bigint, uuid, uuid, boolean), public.sell_gold(uuid, date, bigint, uuid) from public, anon;
grant execute on function public.buy_gold(date, numeric, bigint, uuid, uuid, boolean), public.sell_gold(uuid, date, bigint, uuid) to authenticated;
