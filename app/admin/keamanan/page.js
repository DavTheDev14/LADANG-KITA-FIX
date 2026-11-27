import Link from 'next/link';
import { Filter, Search, ShieldAlert, ShieldCheck, Siren, Globe2 } from 'lucide-react';
import { execute } from '@/lib/db';
import {
  EmptyState,
  IpChip,
  Pagination,
  SECURITY_META,
  SectionCard,
  SecurityBadge,
  StatCard,
  formatDateTime,
  formatNumber,
  formatRelative,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;
const CRITICAL_TYPES = [
  'csrf_blocked',
  'webhook_invalid_signature',
  'payment_mismatch',
  'login_throttled',
  'register_throttled',
];

export default async function AdminSecurityPage({ searchParams }) {
  const params = (await searchParams) || {};
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const type = /^[a-z0-9_]{1,40}$/.test(String(params.type || '')) ? String(params.type) : '';
  const page = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);

  let stats = { total: 0, last24: 0, critical: 0, ips: 0 };
  let types = [];
  let events = [];
  let count = 0;
  let dataError = false;

  try {
    const [statRows] = await execute(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)), 0) AS last24,
              COALESCE(SUM(type IN (${CRITICAL_TYPES.map(() => '?').join(',')})), 0) AS critical,
              COUNT(DISTINCT ip) AS ips
       FROM security_events`,
      CRITICAL_TYPES
    );
    stats = { ...stats, ...(statRows[0] || {}) };

    const [typeRows] = await execute(
      `SELECT type, COUNT(*) AS total
       FROM security_events
       GROUP BY type
       ORDER BY total DESC
       LIMIT 20`
    );
    types = typeRows || [];

    const where = [];
    const bindings = [];
    if (type) {
      where.push('type = ?');
      bindings.push(type);
    }
    if (q) {
      where.push('(ip LIKE ? OR detail LIKE ?)');
      const like = `%${q}%`;
      bindings.push(like, like);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const [totalRows] = await execute(`SELECT COUNT(*) AS total FROM security_events ${whereSql}`, bindings);
    count = Number(totalRows[0]?.total) || 0;

    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * PAGE_SIZE;

    const [rows] = await execute(
      `SELECT id, type, ip, user_id, detail, created_at
       FROM security_events
       ${whereSql}
       ORDER BY id DESC
       LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
      bindings
    );
    events = rows || [];
  } catch (err) {
    console.error('Admin security query error:', err.message);
    dataError = true;
  }

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const makeHref = (targetPage) => {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (type) search.set('type', type);
    if (targetPage > 1) search.set('page', String(targetPage));
    const query = search.toString();
    return query ? `/admin/keamanan?${query}` : '/admin/keamanan';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">Keamanan</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173b2d]">Log Keamanan</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">
          Kejadian keamanan otomatis: login gagal, pembatasan laju, CSRF, dan verifikasi pembayaran.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total kejadian" value={formatNumber(stats.total)} hint="Tersimpan 30 hari" icon={ShieldAlert} tone="slate" />
        <StatCard label="24 jam terakhir" value={formatNumber(stats.last24)} hint="Kejadian baru" icon={Siren} tone="rose" />
        <StatCard label="Perlu perhatian" value={formatNumber(stats.critical)} hint="CSRF, throttle, webhook" icon={Siren} tone="amber" />
        <StatCard label="IP terlibat" value={formatNumber(stats.ips)} hint="Alamat IP berbeda" icon={Globe2} tone="sky" />
      </div>

      <SectionCard title="Filter kejadian" description="Pilih jenis kejadian atau cari IP / detail" bodyClassName="p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa595]" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari IP atau detail kejadian"
              className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white pl-9 pr-3 text-[12px] text-[#3d5447] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
            />
          </label>
          <select
            name="type"
            defaultValue={type}
            className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
          >
            <option value="">Semua jenis</option>
            {types.map((item) => (
              <option key={item.type} value={item.type}>
                {SECURITY_META[item.type]?.label || item.type} ({formatNumber(item.total)})
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1c4a36] px-4 text-[12px] font-semibold text-white transition hover:bg-[#2a6048]"
            >
              <Filter size={13} /> Terapkan
            </button>
            <Link
              href="/admin/keamanan"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Reset
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Riwayat kejadian keamanan"
        description={`Menampilkan ${formatNumber(events.length)} dari ${formatNumber(count)} kejadian`}
        bodyClassName="p-0"
        action={
          <span className="rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
            Halaman {currentPage} / {totalPages}
          </span>
        }
      >
        {dataError ? (
          <EmptyState title="Log keamanan belum tersedia" description="Periksa koneksi database lalu muat ulang halaman." icon={ShieldAlert} />
        ) : events.length === 0 ? (
          <EmptyState title="Tidak ada kejadian" description="Tidak ada kejadian keamanan yang cocok dengan filter." icon={ShieldCheck} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
                  <th className="px-5 py-3 font-semibold">Waktu</th>
                  <th className="px-3 py-3 font-semibold">Jenis kejadian</th>
                  <th className="px-3 py-3 font-semibold">Alamat IP</th>
                  <th className="px-3 py-3 font-semibold">Detail</th>
                  <th className="px-5 py-3 font-semibold">User ID</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => {
                  const critical = CRITICAL_TYPES.includes(event.type);
                  return (
                    <tr
                      key={event.id}
                      className={critical ? 'border-b border-[#f2f4ec] bg-rose-50/30 last:border-0' : 'border-b border-[#f2f4ec] last:border-0 hover:bg-[#fafcf7]'}
                    >
                      <td className="whitespace-nowrap px-5 py-3">
                        <p className="text-[11px] font-semibold text-[#3d5447]">{formatDateTime(event.created_at)}</p>
                        <p className="text-[10px] text-[#9aa595]">{formatRelative(event.created_at)}</p>
                      </td>
                      <td className="px-3 py-3">
                        <SecurityBadge type={event.type} />
                      </td>
                      <td className="px-3 py-3">
                        <IpChip ip={event.ip} />
                      </td>
                      <td className="max-w-[320px] px-3 py-3">
                        <p className="truncate text-[11px] text-[#5c6d5e]" title={event.detail || ''}>
                          {event.detail || '-'}
                        </p>
                      </td>
                      <td className="max-w-[180px] px-5 py-3">
                        <p className="truncate font-mono text-[10px] text-[#9aa595]" title={event.user_id || ''}>
                          {event.user_id || '-'}
                        </p>
                      </td>
                    </tr>
                  );
                })}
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
