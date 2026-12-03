-- Version 1 schema. Design and decisions: docs/DATABASE.md

-- Old draft tables (all empty on 2026-12-03). No cascade: fail if anything unexpected depends on them.
drop table if exists public.account_balance_checks, public.accounts, public.budget_periods,
	public.budget_target_revisions, public.budget_targets, public.categories, public.events, public.transactions;
drop function if exists public.set_updated_at();

create table public.households (
	id uuid primary key default gen_random_uuid(),
	name text not null,
	first_month text not null check (first_month ~ '^\d{4}-(0[1-9]|1[0-2])$')
);

create table public.members (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null references public.households,
	user_id uuid unique references auth.users on delete set null,
	role text not null check (role in ('husband', 'wife')),
	display_name text not null check (display_name <> ''),
	unique (household_id, role),
	unique (household_id, id)
);

-- who is signed in. Security definer so the policies can read members without recursing.
create function public.my_household() returns uuid language sql stable security definer set search_path = ''
	as $$ select household_id from public.members where user_id = auth.uid() $$;
create function public.my_member() returns uuid language sql stable security definer set search_path = ''
	as $$ select id from public.members where user_id = auth.uid() $$;

create table public.accounts (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	owner_id uuid not null,
	name text not null check (name <> ''),
	starting_balance bigint not null default 0,
	is_savings boolean not null default false,
	archived boolean not null default false,
	unique (household_id, id),
	foreign key (household_id, owner_id) references public.members (household_id, id)
);

create table public.items (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	name text not null check (name <> ''),
	group_name text not null,
	type text not null check (type in ('fixed', 'daily', 'income')),
	sort_order int not null default 0,
	is_fallback boolean not null default false check (not is_fallback or type = 'daily'),
	archived boolean not null default false,
	unique (household_id, id)
);
create unique index one_fallback_item on public.items (household_id) where is_fallback;

create table public.plan_lines (
	household_id uuid not null default public.my_household() references public.households,
	month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
	item_id uuid not null,
	planned bigint not null default 0 check (planned >= 0),
	completed_at timestamptz,
	released boolean not null default false,
	reserve_account_id uuid,
	primary key (household_id, month, item_id),
	foreign key (household_id, item_id) references public.items (household_id, id),
	foreign key (household_id, reserve_account_id) references public.accounts (household_id, id)
);

create table public.entries (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	date date not null,
	budget_month text not null check (budget_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
	kind text not null check (kind in ('expense', 'income', 'transfer')),
	amount bigint not null check (amount > 0),
	account_id uuid,
	to_account_id uuid,
	item_id uuid,
	add_to_daily boolean not null default false,
	personal boolean not null default false,
	unexplained boolean not null default false,
	note text not null default '',
	member_id uuid not null default public.my_member(),
	created_at timestamptz not null default now(),
	check ((kind = 'transfer') = (to_account_id is not null)),
	check (to_account_id is distinct from account_id),
	check (account_id is not null or (personal and kind <> 'transfer')),
	foreign key (household_id, account_id) references public.accounts (household_id, id),
	foreign key (household_id, to_account_id) references public.accounts (household_id, id),
	foreign key (household_id, item_id) references public.items (household_id, id),
	foreign key (household_id, member_id) references public.members (household_id, id)
);
create index entries_by_date on public.entries (household_id, date desc, created_at desc);

create table public.balance_checks (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	account_id uuid not null,
	date date not null,
	actual_balance bigint not null,
	member_id uuid not null default public.my_member(),
	created_at timestamptz not null default now(),
	foreign key (household_id, account_id) references public.accounts (household_id, id),
	foreign key (household_id, member_id) references public.members (household_id, id)
);

create table public.scenarios (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	name text not null,
	rows jsonb not null check (jsonb_typeof(rows) = 'array'),
	daily bigint check (daily >= 0)
);

-- a used category keeps its type (archive it and add another instead)
create function public.keep_item_type() returns trigger language plpgsql set search_path = '' as $$
begin
	if exists (select 1 from public.entries where item_id = old.id)
		or exists (select 1 from public.plan_lines where item_id = old.id) then
		raise exception 'item_type_locked';
	end if;
	return new;
end $$;
create trigger keep_item_type before update of type on public.items
	for each row when (old.type is distinct from new.type) execute function public.keep_item_type();

-- a new real entry first uses up its account's open gap of the same kind (explainGap in src/lib/budget.ts)
create function public.consume_gap() returns trigger language plpgsql set search_path = '' as $$
declare gap public.entries;
begin
	select * into gap from public.entries
		where household_id = new.household_id and unexplained and account_id = new.account_id and kind = new.kind
		order by created_at desc limit 1 for update;
	if gap.id is null then return new; end if;
	if gap.amount > new.amount then
		update public.entries set amount = amount - new.amount where id = gap.id;
	else
		delete from public.entries where id = gap.id;
	end if;
	return new;
end $$;
create trigger consume_gap before insert on public.entries
	for each row when (not new.unexplained) execute function public.consume_gap();

-- Sesuaikan: replace the account's open gap and save the check, all or nothing.
-- p_gap = bank balance minus app balance, worked out by the app (checkGap).
create function public.adjust_balance(p_account uuid, p_date date, p_actual bigint, p_gap bigint)
returns void language plpgsql set search_path = '' as $$
begin
	delete from public.entries where unexplained and account_id = p_account;
	if p_gap <> 0 then
		insert into public.entries (date, budget_month, kind, amount, account_id, note, unexplained)
		values (p_date, to_char(p_date, 'YYYY-MM'), case when p_gap < 0 then 'expense' else 'income' end,
			abs(p_gap), p_account, 'Selisih saldo', true);
	end if;
	insert into public.balance_checks (account_id, date, actual_balance) values (p_account, p_date, p_actual);
end $$;

-- Security: signed-in members see and change only their own household; anonymous gets nothing.
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.accounts enable row level security;
alter table public.items enable row level security;
alter table public.plan_lines enable row level security;
alter table public.entries enable row level security;
alter table public.balance_checks enable row level security;
alter table public.scenarios enable row level security;

revoke all on public.households, public.members, public.accounts, public.items, public.plan_lines,
	public.entries, public.balance_checks, public.scenarios from anon, authenticated;
grant select on public.households, public.members to authenticated;
grant update (display_name) on public.members to authenticated;
grant select, insert, update on public.accounts, public.items to authenticated;
grant select, insert, update, delete on public.plan_lines, public.entries, public.scenarios to authenticated;
grant select, insert on public.balance_checks to authenticated;

create policy own on public.households for select to authenticated using (id = public.my_household());
create policy own on public.members for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.accounts for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.items for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.plan_lines for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.entries for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.balance_checks for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
create policy own on public.scenarios for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());

revoke execute on function public.my_household(), public.my_member(), public.adjust_balance(uuid, date, bigint, bigint) from public, anon;
grant execute on function public.my_household(), public.my_member(), public.adjust_balance(uuid, date, bigint, bigint) to authenticated;
