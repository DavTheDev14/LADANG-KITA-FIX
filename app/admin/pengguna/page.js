import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Eye, Filter, Search, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { execute } from '@/lib/db';
import { getAdminUser } from '@/lib/admin';
import {
  EmptyState,
  IpChip,
  Pagination,
  SectionCard,
  StatCard,
  formatDate,
  formatDateTime,
  formatNumber,
  formatRelative,
  formatRupiah,
} from '@/components/admin/ui';
import DeleteUserButton from '@/components/admin/DeleteUserButton';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;
const STATUS_FILTERS = [
  { value: 'aktif', label: 'Akun aktif' },
  { value: 'dihapus', label: 'Akun dihapus' },
  { value: 'semua', label: 'Semua akun' },
];

export default async function AdminUsersPage({ searchParams }) {
  const params = (await searchParams) || {};
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const statusParam = typeof params.status === 'string' ? params.status : 'aktif';
  const status = STATUS_FILTERS.some((item) => item.value === statusParam) ? statusParam : 'aktif';
  const page = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);
  const deletedNotice = params.deleted === '1';
  const admin = await getAdminUser();

  let stats = { total: 0, admins: 0, baru: 0, aktif: 0, dihapus: 0 };
  let users = [];
  let count = 0;
  let dataError = false;

  try {
    const [statRows] = await execute(
      `SELECT COALESCE(SUM(deleted_at IS NULL), 0) AS total,
              COALESCE(SUM(role = 'admin' AND deleted_at IS NULL), 0) AS admins,
              COALESCE(SUM(deleted_at IS NULL AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)), 0) AS baru,
              COALESCE(SUM(deleted_at IS NOT NULL), 0) AS dihapus
       FROM users`
    );
    stats = { ...stats, ...(statRows[0] || {}) };

    const [activeRows] = await execute(
      `SELECT COUNT(DISTINCT a.user_id) AS aktif
       FROM activity_logs a
       JOIN users u ON u.id = a.user_id AND u.deleted_at IS NULL
       WHERE a.user_id IS NOT NULL
         AND a.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)`
    );
    stats.aktif = Number(activeRows[0]?.aktif) || 0;

    const where = [];
    const bindings = [];
    if (status === 'dihapus') {
      where.push('u.deleted_at IS NOT NULL');
    } else if (status !== 'semua') {
      where.push('u.deleted_at IS NULL');
    }
    if (q) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
      const like = `%${q}%`;
      bindings.push(like, like, like);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [countRows] = await execute(`SELECT COUNT(*) AS total FROM users u ${whereSql}`, bindings);
    count = Number(countRows[0]?.total) || 0;
    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * PAGE_SIZE;

    const [rows] = await execute(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, u.deleted_at,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders,
              COALESCE((SELECT SUM(o.subtotal) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid'), 0) AS spent,
              (SELECT MAX(a.created_at) FROM activity_logs a WHERE a.user_id = u.id) AS last_active,
              (SELECT a.ip FROM activity_logs a WHERE a.user_id = u.id ORDER BY a.id DESC LIMIT 1) AS last_ip
       FROM users u
       ${whereSql}
       ORDER BY u.created_at DESC
       LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
      bindings
    );
    users = rows || [];
  } catch (err) {
    console.error('Admin users query error:', err.message);
    dataError = true;
  }

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const makeHref = (targetPage) => {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (status !== 'aktif') search.set('status', status);
    if (targetPage > 1) search.set('page', String(targetPage));
    const query = search.toString();
    return query ? `/admin/pengguna?${query}` : '/admin/pengguna';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">Akun</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173b2d]">Pengguna</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">
          Daftar akun pelanggan dan admin beserta ringkasan transaksi serta aktivitas terakhir.
        </p>
      </div>

      {deletedNotice ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-800">
          <CheckCircle2 size={16} /> Akun dihapus, data pribadi dianonimisasi, dan semua sesinya dicabut.
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total pengguna" value={formatNumber(stats.total)} hint="Akun aktif" icon={Users} tone="violet" />
        <StatCard label="Admin" value={formatNumber(stats.admins)} hint="Akses dasbor" icon={ShieldCheck} tone="green" />
        <StatCard label="Baru 7 hari" value={formatNumber(stats.baru)} hint="Pendaftaran terbaru" icon={UserPlus} tone="sky" />
        <StatCard label="Aktif 7 hari" value={formatNumber(stats.aktif)} hint="Punya log aktivitas" icon={Users} tone="amber" />
        <StatCard label="Dihapus" value={formatNumber(stats.dihapus)} hint="Data dianonimisasi" icon={Trash2} tone="rose" />
      </div>

      <SectionCard title="Cari pengguna" description="Cari berdasarkan nama, email, atau nomor telepon" bodyClassName="p-4">
        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa595]" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari nama / email / telepon"
              className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white pl-9 pr-3 text-[12px] text-[#3d5447] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
            />
          </label>
          <select
            name="status"
            defaultValue={status}
            className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
          >
            {STATUS_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1c4a36] px-4 text-[12px] font-semibold text-white transition hover:bg-[#2a6048]"
            >
              <Filter size={13} /> Cari
            </button>
            <Link
              href="/admin/pengguna"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Reset
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Daftar pengguna"
        description={`Menampilkan ${formatNumber(users.length)} dari ${formatNumber(count)} akun`}
        bodyClassName="p-0"
        action={
          <span className="rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
            Halaman {currentPage} / {totalPages}
          </span>
        }
      >
        {dataError ? (
          <EmptyState title="Data pengguna belum tersedia" description="Periksa koneksi database lalu muat ulang." icon={Users} />
        ) : users.length === 0 ? (
          <EmptyState title="Tidak ada pengguna" description="Belum ada akun yang cocok dengan pencarian." icon={Users} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
                  <th className="px-5 py-3 font-semibold">Pengguna</th>
                  <th className="px-3 py-3 font-semibold">Peran</th>
                  <th className="px-3 py-3 text-center font-semibold">Pesanan</th>
                  <th className="px-3 py-3 text-right font-semibold">Belanja</th>
                  <th className="px-3 py-3 font-semibold">IP terakhir</th>
                  <th className="px-5 py-3 font-semibold">Terakhir aktif</th>
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-[#f2f4ec] last:border-0 hover:bg-[#fafcf7]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#eef3e4] text-[11px] font-bold text-[#4f7a3f]">
                          {(user.name || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#2f4a3a]">{user.name}</p>
                          <p className="truncate text-[10px] text-[#9aa595]">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {user.deleted_at ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                          <AlertTriangle size={11} /> Dihapus
                        </span>
                      ) : user.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e7f2d8] px-2.5 py-1 text-[11px] font-bold text-[#3f7d55]">
                          <ShieldCheck size={11} /> Admin
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                          Pengguna
                        </span>
                      )}
                      <p className="mt-1 text-[10px] text-[#9aa595]">Daftar {formatDate(user.created_at)}</p>
                    </td>
                    <td className="px-3 py-3 text-center text-[#5c6d5e]">{formatNumber(user.orders)}</td>
                    <td className="px-3 py-3 text-right font-semibold text-[#2f4a3a]">{formatRupiah(user.spent)}</td>
                    <td className="px-3 py-3">
                      {user.last_ip ? <IpChip ip={user.last_ip} /> : <span className="text-[11px] text-[#aab4a4]">-</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {user.last_active ? (
                        <>
                          <p className="text-[11px] font-semibold text-[#3d5447]">{formatRelative(user.last_active)}</p>
                          <p className="text-[10px] text-[#9aa595]">{formatDateTime(user.last_active)}</p>
                        </>
                      ) : (
                        <span className="text-[11px] text-[#aab4a4]">Belum ada</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/pengguna/${user.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e2e6da] bg-white px-2.5 text-[11px] font-semibold text-[#5c6d5e] transition hover:bg-[#f4f7ef]"
                        >
                          <Eye size={12} /> Detail
                        </Link>
                        {!user.deleted_at && admin && user.id !== admin.id ? (
                          <DeleteUserButton userId={user.id} compact />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-[#eef0e8] px-4 py-4">
          <Pagination page={currentPage} totalPages={totalPages} makeHref={makeHref} />
        </div>
      </SectionCard>
    </div>
  );
}
