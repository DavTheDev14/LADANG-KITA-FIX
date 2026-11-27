import Link from 'next/link';
import { ArrowDownUp, Filter, Globe2, Search, ShieldAlert, Signal } from 'lucide-react';
import { execute } from '@/lib/db';
import {
  EmptyState,
  IpChip,
  Pagination,
  SectionCard,
  StatCard,
  describeAgent,
  formatDateTime,
  formatNumber,
  formatRelative,
  shortAgent,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

const SORTS = {
  last_seen: { label: 'Terakhir aktif', sql: 'last_seen DESC' },
  hits: { label: 'Aktivitas terbanyak', sql: 'hits DESC, last_seen DESC' },
  security: { label: 'Peringatan keamanan', sql: 'security_events DESC, last_seen DESC' },
};

export default async function AdminIpPage({ searchParams }) {
  const params = (await searchParams) || {};
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 64) : '';
  const sort = SORTS[params.sort] ? String(params.sort) : 'last_seen';
  const page = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);

  let stats = { unique: 0, active24: 0, flagged: 0 };
  let rows = [];
  let count = 0;
  let uniqueCount = 0;
  let dataError = false;

  try {
    const [statRows] = await execute(
      `SELECT COUNT(DISTINCT ip) AS unique_ips,
              COUNT(DISTINCT CASE WHEN created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR) THEN ip END) AS active24
       FROM activity_logs
       WHERE ip IS NOT NULL AND ip <> ''`
    );
    stats.unique = Number(statRows[0]?.unique_ips) || 0;
    stats.active24 = Number(statRows[0]?.active24) || 0;

    const [flagRows] = await execute(
      `SELECT COUNT(DISTINCT ip) AS flagged FROM security_events WHERE ip IS NOT NULL AND ip <> ''`
    );
    stats.flagged = Number(flagRows[0]?.flagged) || 0;

    const where = ["a.ip IS NOT NULL", "a.ip <> ''"];
    const bindings = [];
    if (q) {
      where.push('a.ip LIKE ?');
      bindings.push(`%${q}%`);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;

    const [countRows] = await execute(
      `SELECT COUNT(DISTINCT a.ip) AS total FROM activity_logs a ${whereSql}`,
      bindings
    );
    count = Number(countRows[0]?.total) || 0;
    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * PAGE_SIZE;

    const orderSql = SORTS[sort].sql;

    const [result] = await execute(
      `SELECT a.ip,
              COUNT(*) AS hits,
              COUNT(DISTINCT a.user_id) AS users,
              COALESCE(SUM(a.action = 'login'), 0) AS logins,
              MIN(a.created_at) AS first_seen,
              MAX(a.created_at) AS last_seen,
              MAX(a.user_agent) AS agent,
              COALESCE(sec.events, 0) AS security_events
       FROM activity_logs a
       LEFT JOIN (
         SELECT ip, COUNT(*) AS events
         FROM security_events
         WHERE ip IS NOT NULL AND ip <> ''
         GROUP BY ip
       ) sec ON sec.ip = a.ip
       ${whereSql}
       GROUP BY a.ip, sec.events
       ORDER BY ${orderSql}
       LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
      bindings
    );
    rows = result || [];
    uniqueCount = count;
  } catch (err) {
    console.error('Admin IP query error:', err.message);
    dataError = true;
  }

  let filteredTotal = uniqueCount;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const makeHref = (targetPage) => {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (sort !== 'last_seen') search.set('sort', sort);
    if (targetPage > 1) search.set('page', String(targetPage));
    const query = search.toString();
    return query ? `/admin/ip?${query}` : '/admin/ip';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">Jaringan</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173b2d]">Log Alamat IP</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">
          Rekapitulasi alamat IP pengunjung: jumlah aktivitas, login, pengguna, dan indikasi keamanan.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="IP unik tercatat" value={formatNumber(stats.unique)} hint="Dari log aktivitas" icon={Globe2} tone="sky" />
        <StatCard label="Aktif 24 jam" value={formatNumber(stats.active24)} hint="IP yang mengakses hari ini" icon={Signal} tone="green" />
        <StatCard
          label="IP dengan peringatan"
          value={formatNumber(stats.flagged)}
          hint="Terkait kejadian keamanan"
          icon={ShieldAlert}
          tone="rose"
        />
      </div>

      <SectionCard title="Filter & urutan" description="Cari alamat IP tertentu atau ubah urutan tampilan" bodyClassName="p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa595]" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari alamat IP, misal 192.168 atau ::1"
              className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white pl-9 pr-3 font-mono text-[12px] text-[#3d5447] outline-none transition placeholder:font-sans placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
            />
          </label>
          <select
            name="sort"
            defaultValue={sort}
            className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
          >
            {Object.entries(SORTS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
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
              href="/admin/ip"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Reset
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Rekap alamat IP"
        description={`${formatNumber(filteredTotal)} alamat IP ditemukan`}
        bodyClassName="p-0"
        action={
          <span className="inline-flex items-center gap-1 rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
            <ArrowDownUp size={11} /> {SORTS[sort].label}
          </span>
        }
      >
        {dataError ? (
          <EmptyState title="Log IP belum tersedia" description="Jalankan migrasi database: npm run db:migrate" icon={Globe2} />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada alamat IP" description="Data IP akan muncul setelah pengunjung membuka halaman." icon={Globe2} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
                  <th className="px-5 py-3 font-semibold">Alamat IP</th>
                  <th className="px-3 py-3 text-center font-semibold">Aktivitas</th>
                  <th className="px-3 py-3 text-center font-semibold">Login</th>
                  <th className="px-3 py-3 text-center font-semibold">Pengguna</th>
                  <th className="px-3 py-3 text-center font-semibold">Keamanan</th>
                  <th className="px-3 py-3 font-semibold">Perangkat terakhir</th>
                  <th className="px-5 py-3 text-right font-semibold">Terakhir aktif</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.ip} className="border-b border-[#f2f4ec] last:border-0 hover:bg-[#fafcf7]">
                    <td className="px-5 py-3">
                      <IpChip ip={row.ip} />
                      <p className="mt-1 text-[10px] text-[#9aa595]">Pertama: {formatDateTime(row.first_seen)}</p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="rounded-full bg-[#eef4e4] px-2 py-0.5 text-[11px] font-bold text-[#4f7a3f]">
                        {formatNumber(row.hits)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center text-[#5c6d5e]">{formatNumber(row.logins)}</td>
                    <td className="px-3 py-3 text-center text-[#5c6d5e]">{formatNumber(row.users)}</td>
                    <td className="px-3 py-3 text-center">
                      {Number(row.security_events) > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                          <ShieldAlert size={11} /> {formatNumber(row.security_events)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#aab4a4]">Aman</span>
                      )}
                    </td>
                    <td className="max-w-[210px] px-3 py-3">
                      <p className="truncate text-[11px] font-medium text-[#3d5447]">{describeAgent(row.agent)}</p>
                      <p className="truncate text-[10px] text-[#9aa595]" title={row.agent || ''}>
                        {shortAgent(row.agent, 36)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <p className="text-[11px] font-semibold text-[#3d5447]">{formatRelative(row.last_seen)}</p>
                      <p className="text-[10px] text-[#9aa595]">{formatDateTime(row.last_seen)}</p>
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

      <p className="rounded-xl border border-[#e7ebde] bg-white px-4 py-3 text-[11px] leading-relaxed text-[#7c8a7d]">
        <strong className="text-[#3d5447]">Catatan:</strong> IP diambil dari koneksi langsung server. Jika situs berada di
        balik reverse proxy (Nginx/Cloudflare), aktifkan <code className="rounded bg-[#f2f5ec] px-1 py-0.5 font-mono text-[10px]">TRUST_PROXY=true</code>{' '}
        agar IP asli pengunjung yang tercatat, bukan IP proxy.
      </p>
    </div>
  );
}
