-- Go live from December 2026 and use the approved category list (docs/handovers, memory category-review).
-- Safe to replace the old seed items: nothing references them yet (checked before running).
update public.households set first_month = '2026-12';

delete from public.items;
insert into public.items (household_id, name, group_name, type, sort_order, is_fallback)
select h.id, v.name, v.grp, v.type, v.n, v.name = 'Lain-lain'
from public.households h, (values
	(1, 'Gaji', 'Pemasukan', 'income'), (2, 'Sampingan', 'Pemasukan', 'income'),
	(10, 'Tabungan', 'Tabungan', 'fixed'), (11, 'Tabungan Kontrakan', 'Tabungan', 'fixed'), (12, 'Pendidikan Ayesha', 'Tabungan', 'fixed'),
	(13, 'Ganti Tabungan Bulan Lalu', 'Tabungan', 'fixed'),
	(20, 'Zakat', 'Tagihan', 'fixed'), (21, 'ITB', 'Tagihan', 'fixed'), (22, 'IWB', 'Tagihan', 'fixed'), (23, 'Infaq UPA', 'Tagihan', 'fixed'),
	(24, 'Arisan RT', 'Tagihan', 'fixed'), (25, 'Iuran RT', 'Tagihan', 'fixed'), (26, 'Listrik', 'Tagihan', 'fixed'), (27, 'Air', 'Tagihan', 'fixed'),
	(28, 'Paket Data', 'Tagihan', 'fixed'), (29, 'iCloud', 'Tagihan', 'fixed'),
	(30, 'Bensin', 'Pembayaran', 'fixed'), (31, 'Perawatan Kendaraan', 'Pembayaran', 'fixed'), (32, 'UPA', 'Pembayaran', 'fixed'), (33, 'Clothing', 'Pembayaran', 'fixed'),
	(34, 'Transportasi', 'Pembayaran', 'daily'), (35, 'Infaq', 'Pembayaran', 'daily'),
	(40, 'Uang Pribadi Baba', 'Personal', 'fixed'), (41, 'Uang Pribadi Bubu', 'Personal', 'fixed'),
	(50, 'Pasar', 'Kebutuhan Dapur', 'fixed'), (51, 'Galon', 'Kebutuhan Dapur', 'fixed'), (52, 'Gas', 'Kebutuhan Dapur', 'fixed'),
	(60, 'Kebutuhan Ayesha', 'Kebutuhan Harian', 'fixed'), (61, 'Perawatan Diri', 'Kebutuhan Harian', 'fixed'),
	(62, 'Makan Harian', 'Kebutuhan Harian', 'daily'), (63, 'Keperluan Rumah', 'Kebutuhan Harian', 'daily'), (64, 'Kesehatan', 'Kebutuhan Harian', 'daily'),
	(70, 'Makan Diluar', 'Pleasure', 'daily'), (71, 'Jajan', 'Pleasure', 'daily'), (72, 'Jalan-jalan', 'Pleasure', 'daily'),
	(73, 'Online Food', 'Pleasure', 'daily'), (74, 'Hiburan', 'Pleasure', 'daily'),
	(80, 'Orang Tua', 'Berbagi', 'fixed'), (81, 'Hadiah & Traktir', 'Berbagi', 'daily'),
	(90, 'Lain-lain', 'Lainnya', 'daily'), (91, 'Tidak diketahui', 'Lainnya', 'daily')
) v(n, name, grp, type);
