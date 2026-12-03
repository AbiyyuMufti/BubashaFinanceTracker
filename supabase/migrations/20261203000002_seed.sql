-- Starting household: names only, no account numbers or amounts. Logins are linked to members later.
with h as (
	insert into public.households (name, first_month) values ('Bubasha', '2027-01') returning id
), m as (
	insert into public.members (household_id, role, display_name)
	select h.id, v.role, v.name from h, (values ('husband', 'Baba'), ('wife', 'Bubu')) v(role, name)
	returning id, household_id, role
), a as (
	insert into public.accounts (household_id, owner_id, name, is_savings)
	select m.household_id, m.id, v.name, v.savings
	from m join (values ('husband', 'HSBC', false), ('wife', 'BSI', false), ('wife', 'BSI Tabungan', true), ('husband', 'Tunai', false))
		v(role, name, savings) on v.role = m.role
)
insert into public.items (household_id, name, group_name, type, sort_order, is_fallback)
select h.id, v.name, v.grp, v.type, v.n, v.name = 'Lain-lain'
from h, (values
	(1, 'Gaji', 'Pemasukan', 'income'), (2, 'Sampingan', 'Pemasukan', 'income'),
	(3, 'Bensin', 'Pembayaran', 'fixed'), (4, 'Listrik', 'Tagihan', 'fixed'), (5, 'Air', 'Tagihan', 'fixed'),
	(6, 'Paket Data', 'Tagihan', 'fixed'), (7, 'Zakat', 'Tagihan', 'fixed'),
	(8, 'Tabungan Kontrakan', 'Tabungan', 'fixed'),
	(9, 'Uang Pribadi Suami', 'Personal', 'fixed'), (10, 'Uang Pribadi Istri', 'Personal', 'fixed'),
	(11, 'Makan Harian', 'Kebutuhan Harian', 'daily'), (12, 'Belanja', 'Kebutuhan Harian', 'daily'),
	(13, 'Keperluan Rumah', 'Kebutuhan Harian', 'daily'), (14, 'Lain-lain', 'Kebutuhan Harian', 'daily'),
	(15, 'Jajan', 'Pleasure', 'daily'), (16, 'Makan Diluar', 'Pleasure', 'daily'), (17, 'Jalan-jalan', 'Pleasure', 'daily')
) v(n, name, grp, type);
