-- run after the migrations on a throwaway database; any failed assert stops the script
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
update public.members set user_id = '00000000-0000-0000-0000-000000000001' where role = 'husband';

set role authenticated;
set test.uid = '00000000-0000-0000-0000-000000000001';
do $$
declare a uuid; b uuid; n int;
begin
	select id into a from accounts order by name limit 1;
	select id into b from accounts order by name offset 1 limit 1;
	assert (select count(*) from items) > 0, 'member sees items';

	-- balance gaps are worked out by the app; the database only keeps checks and entries
	insert into balance_checks (account_id, date, actual_balance) values (a, '2027-01-05', 900);
	insert into entries (date, budget_month, kind, amount, account_id, before_check) values ('2027-01-05', '2027-01', 'expense', 30, a, true);
	assert (select count(*) from balance_checks) = 1 and (select count(*) from entries where before_check) = 1, 'check and entry saved';
	assert to_regprocedure('public.adjust_balance(uuid,date,bigint,bigint)') is null, 'old gap function gone';

	begin insert into entries (date, budget_month, kind, amount, account_id) values ('2027-01-05', '2027-01', 'transfer', 10, a);
		assert false, 'transfer without destination'; exception when check_violation then null; end;
	begin update items set type = 'fixed' where name = 'Makan Harian';
		insert into entries (date, budget_month, kind, amount, account_id, item_id) select '2027-01-05', '2027-01', 'expense', 1, b, id from items where name = 'Makan Harian';
		update items set type = 'daily' where name = 'Makan Harian';
		assert false, 'used item changed type'; exception when raise_exception then null; end;
	begin update members set user_id = null; assert false, 'login link editable'; exception when insufficient_privilege then null; end;
	begin delete from items; assert false, 'items deletable'; exception when insufficient_privilege then null; end;
end $$;

-- Dana Tahunan and gold (version 1.1)
do $$
declare a uuid; f uuid; lot uuid; n int;
begin
	select id into a from accounts where not is_gold order by name limit 1;
	assert (select count(*) from accounts where is_gold) = 1, 'the migration made one gold account';
	insert into funds (name, target, due_date) values ('Pajak Kendaraan', 3000000, '2027-11-25') returning id into f;
	insert into entries (date, budget_month, kind, amount, account_id, to_account_id, fund_id)
		values ('2027-01-05', '2027-01', 'transfer', 250000, a, (select id from accounts where is_savings and not is_gold limit 1), f);
	begin insert into entries (date, budget_month, kind, amount, account_id, fund_id) values ('2027-01-05', '2027-01', 'income', 1, a, f);
		assert false, 'income cannot belong to a fund'; exception when check_violation then null; end;
	lot := buy_gold('2027-01-06', 1.5, 2400000, a, f, true);
	assert (select e.fund_id from entries e join gold_lots l on l.buy_entry_id = e.id where l.id = lot) = f, 'gold bought for a fund with spending money sets money aside';
	perform sell_gold(lot, '2027-02-01', 2500000, a);
	assert (select sold_for from gold_lots where id = lot) = 2500000, 'gold sold';
	begin perform sell_gold(lot, '2027-02-02', 1, a); assert false, 'sold twice'; exception when raise_exception then null; end;
	select count(*) into n from entries where note like '%emas%';
	assert n = 2, 'buy and sell each saved one transfer';
	lot := buy_gold('2026-03-27', 1.4511, 4000000, null, f, false);
	assert (select buy_entry_id is null from gold_lots where id = lot), 'gold owned before the app moves no money';
	select count(*) into n from entries where note like '%emas%';
	assert n = 2, 'no transfer for old gold';
	insert into fund_allocations (fund_id, date, amount) values (f, '2027-01-05', 500000), (f, '2027-01-06', -100000);
	assert (select sum(amount) from fund_allocations) = 400000, 'allocations saved, negative gives back';
	begin insert into fund_allocations (fund_id, date, amount) values (f, '2027-01-07', 0); assert false, 'zero allocation'; exception when check_violation then null; end;

	-- gold given by the gram: buying for a fund gives the grams; selling takes grams from a fund and gives it the money
	assert (select sum(grams) from fund_allocations) = 1.5 + 1.4511, 'buying for a fund gives it the grams';
	insert into fund_allocations (fund_id, date, grams) values (f, '2027-01-08', -0.5);
	begin insert into fund_allocations (fund_id, date, amount, grams) values (f, '2027-01-08', 1, 1); assert false, 'money and grams in one row'; exception when check_violation then null; end;
	lot := buy_gold('2027-03-01', 2, 3000000, a, null, false);
	assert not exists (select 1 from fund_allocations where lot_id = lot), 'free gold gives no grams';
	perform sell_gold(lot, '2027-04-01', 3200000, a, f, 0.5);
	assert (select grams from fund_allocations where lot_id = lot and grams <> 0) = -0.5, 'sold grams leave the fund';
	assert (select amount from fund_allocations where lot_id = lot and amount <> 0) = 800000, 'the fund keeps the money for its share';
	delete from entries where id = (select buy_entry_id from gold_lots where id = lot);
	assert not exists (select 1 from fund_allocations where lot_id = lot), 'deleting a wrong purchase takes its allocations';

	-- gold per account: a second gold account holds its own purchases; selling moves money out of that account
	declare g2 uuid; begin
		insert into accounts (owner_id, name, is_savings, is_gold) select id, 'Emas Bubu', true, true from members where role = 'wife' returning id into g2;
		lot := buy_gold('2027-05-01', 1, 2000000, a, null, false, g2);
		assert (select account_id from gold_lots where id = lot) = g2, 'purchase held in the chosen gold account';
		assert (select to_account_id from entries where id = (select buy_entry_id from gold_lots where id = lot)) = g2, 'money goes into that gold account';
		perform sell_gold(lot, '2027-06-01', 2100000, a);
		assert (select account_id from entries where id = (select sell_entry_id from gold_lots where id = lot)) = g2, 'money comes out of that gold account';
		begin perform buy_gold('2027-05-01', 1, 1, a, null, false, a); assert false, 'a bank account cannot hold gold'; exception when raise_exception then null; end;
	end;
end $$;

set test.uid = '00000000-0000-0000-0000-000000000002'; -- signed in, not a member
do $$ begin
	assert (select count(*) from entries) = 0 and (select count(*) from accounts) = 0, 'stranger sees data';
	begin insert into scenarios (household_id, name, rows) values (gen_random_uuid(), 'x', '[]');
		assert false, 'stranger wrote'; exception when insufficient_privilege then null; end;
end $$;

set role anon;
do $$ begin
	perform 1 from public.entries; assert false, 'anonymous read';
	exception when insufficient_privilege then null;
end $$;
select public.keep_alive(); -- the keep-alive worker's call works without signing in
reset role;
select 'ALL CHECKS PASSED';
