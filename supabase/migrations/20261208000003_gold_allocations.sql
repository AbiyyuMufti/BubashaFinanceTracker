-- Gold given to funds by the gram (client, 2026-12-08): held gold is one pool of grams, and an allocation with grams marks
-- part of it for a fund, as an allocation with an amount marks part of savings. A row is one or the other.
-- Backward compatible: gold_lots.fund_id stays (no longer read by the app) and the old sell_gold call still works.

alter table public.fund_allocations add column grams numeric(10, 4) not null default 0;
-- made when buying or selling this lot: deleting the lot (a wrong entry) takes it along
alter table public.fund_allocations add column lot_id uuid references public.gold_lots on delete cascade;
alter table public.fund_allocations alter column amount set default 0;
alter table public.fund_allocations drop constraint fund_allocations_amount_check;
alter table public.fund_allocations add check ((amount = 0) <> (grams = 0));

-- gold already marked for a fund becomes grams given to it on the purchase day, taken back on the sale day
insert into public.fund_allocations (household_id, fund_id, date, amount, grams, note, member_id, lot_id)
select l.household_id, l.fund_id, l.bought_on, 0, l.grams, 'Emas', m.id, l.id
from public.gold_lots l join public.members m on m.household_id = l.household_id and m.role = 'husband'
where l.fund_id is not null;
insert into public.fund_allocations (household_id, fund_id, date, amount, grams, note, member_id, lot_id)
select l.household_id, l.fund_id, l.sold_on, 0, -l.grams, 'Jual emas', m.id, l.id
from public.gold_lots l join public.members m on m.household_id = l.household_id and m.role = 'husband'
where l.fund_id is not null and l.sold_on is not null;

-- buying for a fund gives the new grams to it
create or replace function public.buy_gold(p_date date, p_grams numeric, p_cost bigint, p_account uuid, p_fund uuid, p_set_aside boolean)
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
	if p_fund is not null then
		insert into public.fund_allocations (fund_id, date, grams, note, lot_id) values (p_fund, p_date, p_grams, 'Beli emas', lot);
	end if;
	return lot;
end $$;

-- p_grams taken from p_fund (when free gold is not enough): the fund gets that share of the money as cash
drop function public.sell_gold(uuid, date, bigint, uuid);
create function public.sell_gold(p_lot uuid, p_date date, p_amount bigint, p_account uuid, p_fund uuid default null, p_grams numeric default 0)
returns void language plpgsql set search_path = '' as $$
declare e uuid; g numeric; share bigint;
begin
	select grams into g from public.gold_lots where id = p_lot and sold_on is null for update;
	if g is null then raise exception 'lot_not_held'; end if;
	insert into public.entries (date, budget_month, kind, amount, account_id, to_account_id, note)
	values (p_date, to_char(p_date, 'YYYY-MM'), 'transfer', p_amount,
		(select id from public.accounts where is_gold and household_id = public.my_household()), p_account, 'Jual emas ' || g || ' g')
	returning id into e;
	update public.gold_lots set sold_on = p_date, sold_for = p_amount, sell_entry_id = e where id = p_lot;
	if p_fund is not null and p_grams > 0 then
		insert into public.fund_allocations (fund_id, date, grams, note, lot_id) values (p_fund, p_date, -least(p_grams, g), 'Jual emas', p_lot);
		share := round(p_amount * least(p_grams, g) / g);
		if share > 0 then
			insert into public.fund_allocations (fund_id, date, amount, note, lot_id) values (p_fund, p_date, share, 'Hasil jual emas', p_lot);
		end if;
	end if;
end $$;

revoke execute on function public.sell_gold(uuid, date, bigint, uuid, uuid, numeric) from public, anon;
grant execute on function public.sell_gold(uuid, date, bigint, uuid, uuid, numeric) to authenticated;
