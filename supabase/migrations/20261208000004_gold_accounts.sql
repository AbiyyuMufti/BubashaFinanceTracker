-- Gold per account (client, 2026-12-08): each spouse has a BSI gold account, maybe physical gold later. A purchase is held
-- in one gold account, since selling it depends on that account. Funds still take grams from the total (fund_allocations).
-- Backward compatible: buy_gold without p_gold uses the household's first gold account, as before.

drop index public.one_gold_account;

alter table public.gold_lots add column account_id uuid;
update public.gold_lots l set account_id = (select a.id from public.accounts a where a.is_gold and a.household_id = l.household_id order by a.name limit 1);
alter table public.gold_lots alter column account_id set not null;
alter table public.gold_lots add foreign key (household_id, account_id) references public.accounts (household_id, id);

drop function public.buy_gold(date, numeric, bigint, uuid, uuid, boolean);
create function public.buy_gold(p_date date, p_grams numeric, p_cost bigint, p_account uuid, p_fund uuid, p_set_aside boolean, p_gold uuid default null)
returns uuid language plpgsql set search_path = '' as $$
declare e uuid; lot uuid; g uuid;
begin
	g := coalesce(p_gold, (select id from public.accounts where is_gold and household_id = public.my_household() order by name limit 1));
	if not exists (select 1 from public.accounts where id = g and is_gold) then raise exception 'not_a_gold_account'; end if;
	if p_account is not null then
		insert into public.entries (date, budget_month, kind, amount, account_id, to_account_id, fund_id, note)
		values (p_date, to_char(p_date, 'YYYY-MM'), 'transfer', p_cost, p_account, g,
			case when p_set_aside then p_fund end, 'Beli emas ' || p_grams || ' g')
		returning id into e;
	end if;
	insert into public.gold_lots (bought_on, grams, cost, fund_id, buy_entry_id, account_id) values (p_date, p_grams, p_cost, p_fund, e, g)
	returning id into lot;
	if p_fund is not null then
		insert into public.fund_allocations (fund_id, date, grams, note, lot_id) values (p_fund, p_date, p_grams, 'Beli emas', lot);
	end if;
	return lot;
end $$;

-- selling moves the money out of the gold account the purchase is held in
create or replace function public.sell_gold(p_lot uuid, p_date date, p_amount bigint, p_account uuid, p_fund uuid default null, p_grams numeric default 0)
returns void language plpgsql set search_path = '' as $$
declare e uuid; g numeric; held uuid; share bigint;
begin
	select grams, account_id into g, held from public.gold_lots where id = p_lot and sold_on is null for update;
	if g is null then raise exception 'lot_not_held'; end if;
	insert into public.entries (date, budget_month, kind, amount, account_id, to_account_id, note)
	values (p_date, to_char(p_date, 'YYYY-MM'), 'transfer', p_amount, held, p_account, 'Jual emas ' || g || ' g')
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

revoke execute on function public.buy_gold(date, numeric, bigint, uuid, uuid, boolean, uuid) from public, anon;
grant execute on function public.buy_gold(date, numeric, bigint, uuid, uuid, boolean, uuid) to authenticated;
