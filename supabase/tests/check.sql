-- run after the migrations on a throwaway database; any failed assert stops the script
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
update public.members set user_id = '00000000-0000-0000-0000-000000000001' where role = 'husband';

set role authenticated;
set test.uid = '00000000-0000-0000-0000-000000000001';
do $$
declare a uuid; b uuid; n int;
begin
	select id into a from accounts where name = 'HSBC';
	select id into b from accounts where name = 'BSI';
	assert (select count(*) from items) = 17, 'member sees items';

	perform adjust_balance(a, '2027-01-05', 900, -100);
	assert (select amount from entries where unexplained) = 100, 'gap opened';
	insert into entries (date, budget_month, kind, amount, account_id) values ('2027-01-05', '2027-01', 'expense', 30, a);
	assert (select amount from entries where unexplained) = 70, 'gap shrunk';
	insert into entries (date, budget_month, kind, amount, account_id) values ('2027-01-05', '2027-01', 'expense', 90, a);
	assert not exists (select 1 from entries where unexplained), 'gap closed';
	perform adjust_balance(a, '2027-01-06', 1, -5);
	perform adjust_balance(a, '2027-01-06', 1, 0);
	assert not exists (select 1 from entries where unexplained), 'new check replaces gap';
	assert (select count(*) from balance_checks) = 3, 'checks saved';

	begin insert into entries (date, budget_month, kind, amount, account_id) values ('2027-01-05', '2027-01', 'transfer', 10, a);
		assert false, 'transfer without destination'; exception when check_violation then null; end;
	begin update items set type = 'fixed' where name = 'Makan Harian';
		insert into entries (date, budget_month, kind, amount, account_id, item_id) select '2027-01-05', '2027-01', 'expense', 1, b, id from items where name = 'Makan Harian';
		update items set type = 'daily' where name = 'Makan Harian';
		assert false, 'used item changed type'; exception when raise_exception then null; end;
	begin update members set user_id = null; assert false, 'login link editable'; exception when insufficient_privilege then null; end;
	begin delete from items; assert false, 'items deletable'; exception when insufficient_privilege then null; end;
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
