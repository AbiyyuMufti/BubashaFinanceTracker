-- Dana Tahunan as labels on savings (client, 2026-12-08): money saved through the Biaya Wajib "Nabung" sits in savings,
-- and an allocation marks part of it for a fund. No money moves; a negative amount gives part back to free savings.

create table public.fund_allocations (
	id uuid primary key default gen_random_uuid(),
	household_id uuid not null default public.my_household() references public.households,
	fund_id uuid not null,
	date date not null,
	amount bigint not null check (amount <> 0),
	note text not null default '',
	member_id uuid not null default public.my_member(),
	created_at timestamptz not null default now(),
	foreign key (household_id, fund_id) references public.funds (household_id, id),
	foreign key (household_id, member_id) references public.members (household_id, id)
);

alter table public.fund_allocations enable row level security;
revoke all on public.fund_allocations from anon, authenticated;
grant select, insert, update, delete on public.fund_allocations to authenticated;
create policy own on public.fund_allocations for all to authenticated
	using (household_id = public.my_household()) with check (household_id = public.my_household());
