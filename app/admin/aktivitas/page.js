import Link from 'next/link';
import { Activity, Filter, Globe2, Search, Users } from 'lucide-react';
import { execute } from '@/lib/db';
import {
  ActionBadge,
  EmptyState,
  IpChip,
  Pagination,
  SectionCard,
  StatCard,
  describeAgent,
  formatDateTime,
  formatNumber,
  formatRelative,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;

export default async function AdminActivityPage({ searchParams }) {
  const params = (await searchParams) || {};
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const action = /^[a-z0-9_]{1,40}$/.test(String(params.action || '')) ? String(params.action) : '';
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(params.from || '')) ? String(params.from) : '';
  const page = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);

  let counts = { total: 0, today: 0, ips: 0, users: 0 };
  let actionTypes = [];
  let logs = [];
  let count = 0;
  let dataError = false;

  try {
    const [countRows] = await execute(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)), 0) AS today,
              COUNT(DISTINCT ip) AS ips
       FROM activity_logs`
    );
    counts = { ...counts, ...(countRows[0] || {}) };

    const [userRows] = await execute(
      `SELECT COUNT(DISTINCT user_id) AS users
       FROM activity_logs
       WHERE user_id IS NOT NULL
         AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)`
    );
    counts.users = Number(userRows[0]?.users) || 0;

    const [typeRows] = await execute(
      `SELECT action, COUNT(*) AS total
       FROM activity_logs
       GROUP BY action
       ORDER BY total DESC
       LIMIT 20`
    );
    actionTypes = typeRows || [];

    const where = [];
    const bindings = [];
    if (action) {
      where.push('a.action = ?');
      bindings.push(action);
    }
    if (q) {
      where.push('(a.ip LIKE ? OR a.path LIKE ? OR a.description LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
      const like = `%${q}%`;
      bindings.push(like, like, like, like, like);
    }
    if (from) {
      where.push('a.created_at >= ?');
      bindings.push(`${from} 00:00:00`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [totalRows] = await execute(
      `SELECT COUNT(*) AS total FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id ${whereSql}`,
      bindings
    );
    count = Number(totalRows[0]?.total) || 0;

    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * PAGE_SIZE;

    const [rows] = await execute(
      `SELECT a.id, a.action, a.description, a.ip, a.method, a.path, a.user_agent, a.created_at,
              u.name AS user_name, u.email AS user_email
       FROM activity_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${whereSql}
       ORDER BY a.id DESC
       LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
      bindings
    );
    logs = rows || [];
  } catch (err) {
    console.error('Admin activity query error:', err.message);
    dataError = true;
  }

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const makeHref = (targetPage) => {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (action) search.set('action', action);
    if (from) search.set('from', from);
    if (targetPage > 1) search.set('page', String(targetPage));
    const query = search.toString();
    return query ? `/admin/aktivitas?${query}` : '/admin/aktivitas';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">Monitoring</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173b2d]">Log Aktivitas</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">
          Jejak kunjungan halaman, login, checkout, ulasan, dan tindakan admin lengkap dengan alamat IP.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total aktivitas" value={formatNumber(counts.total)} hint="Tersimpan 90 hari" icon={Activity} tone="sky" />
        <StatCard label="24 jam terakhir" value={formatNumber(counts.today)} hint="Semua jenis aktivitas" icon={Activity} tone="green" />
        <StatCard label="IP unik" value={formatNumber(counts.ips)} hint="Sepanjang periode log" icon={Globe2} tone="amber" />
        <StatCard label="Pengguna aktif" value={formatNumber(counts.users)} hint="7 hari terakhir" icon={Users} tone="violet" />
      </div>

      <SectionCard title="Filter aktivitas" description="Kombinasikan jenis aksi, kata kunci, dan tanggal" bodyClassName="p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa595]" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari IP, halaman, pengguna, keterangan"
              className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white pl-9 pr-3 text-[12px] text-[#3d5447] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
            />
          </label>
          <select
            name="action"
            defaultValue={action}
            className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
          >
            <option value="">Semua jenis aksi</option>
            {actionTypes.map((type) => (
              <option key={type.action} value={type.action}>
                {type.action} ({formatNumber(type.total)})
              </option>
            ))}
          </select>
          <input
            type="date"
            name="from"
            defaultValue={from}
            aria-label="Dari tanggal"
            className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1c4a36] px-4 text-[12px] font-semibold text-white transition hover:bg-[#2a6048]"
            >
              <Filter size={13} /> Terapkan
            </button>
            <Link
              href="/admin/aktivitas"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Reset
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Riwayat aktivitas"
        description={`Menampilkan ${formatNumber(logs.length)} dari ${formatNumber(count)} catatan`}
        bodyClassName="p-0"
        action={
          <span className="rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
            Halaman {currentPage} / {totalPages}
          </span>
        }
      >
        {dataError ? (
          <EmptyState title="Log aktivitas belum tersedia" description="Jalankan migrasi database: npm run db:migrate" icon={Activity} />
        ) : logs.length === 0 ? (
          <EmptyState title="Tidak ada aktivitas" description="Belum ada catatan yang cocok dengan filter." icon={Activity} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
                  <th className="px-5 py-3 font-semibold">Waktu</th>
                  <th className="px-3 py-3 font-semibold">Aksi</th>
                  <th className="px-3 py-3 font-semibold">Pengguna</th>
                  <th className="px-3 py-3 font-semibold">Keterangan</th>
                  <th className="px-3 py-3 font-semibold">Halaman</th>
                  <th className="px-3 py-3 font-semibold">Alamat IP</th>
                  <th className="px-5 py-3 font-semibold">Perangkat</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-[#f2f4ec] align-top last:border-0 hover:bg-[#fafcf7]">
                    <td className="whitespace-nowrap px-5 py-3">
                      <p className="text-[11px] font-semibold text-[#3d5447]">{formatDateTime(log.created_at)}</p>
                      <p className="text-[10px] text-[#9aa595]">{formatRelative(log.created_at)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <ActionBadge action={log.action} />
                    </td>
                    <td className="px-3 py-3">
                      {log.user_name ? (
                        <>
                          <p className="font-medium text-[#3d5447]">{log.user_name}</p>
                          <p className="text-[10px] text-[#9aa595]">{log.user_email}</p>
                        </>
                      ) : (
                        <span className="text-[11px] text-[#9aa595]">Tamu / anonim</span>
                      )}
                    </td>
                    <td className="max-w-[260px] px-3 py-3">
                      <p className="truncate text-[11px] text-[#5c6d5e]" title={log.description || ''}>
                        {log.description || '-'}
                      </p>
                    </td>
                    <td className="max-w-[200px] px-3 py-3">
                      <p className="truncate font-mono text-[10px] text-[#6f7d70]" title={log.path || ''}>
                        {log.method ? `${log.method} ` : ''}
                        {log.path || '-'}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <IpChip ip={log.ip} />
                    </td>
                    <td className="max-w-[190px] px-5 py-3">
                      <p className="truncate text-[11px] text-[#5c6d5e]" title={log.user_agent || ''}>
                        {describeAgent(log.user_agent)}
                      </p>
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
