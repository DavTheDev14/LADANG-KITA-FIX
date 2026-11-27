import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  Globe2,
  ReceiptText,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { execute } from '@/lib/db';
import { getAdminUser } from '@/lib/admin';
import {
  ActionBadge,
  EmptyState,
  IpChip,
  SectionCard,
  SecurityBadge,
  StatCard,
  StatusBadge,
  cn,
  formatDateTime,
  formatNumber,
  formatRelative,
  formatRupiah,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

const dayLabel = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const todayLabel = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});

async function safe(query, fallback) {
  try {
    const [rows] = await execute(query);
    return rows;
  } catch (err) {
    console.error('Admin overview query warning:', err.message);
    return fallback;
  }
}

export default async function AdminOverviewPage() {
  const admin = await getAdminUser();

  const [
    userRows,
    orderRows,
    todayRows,
    securityRows,
    revenueRows,
    recentOrders,
    recentActivity,
    topIpRows,
    recentSecurity,
  ] = await Promise.all([
    safe(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)), 0) AS baru
       FROM users WHERE deleted_at IS NULL`,
      [{ total: 0, baru: 0 }]
    ),
    safe(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN subtotal ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid,
              COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
              COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed
       FROM orders`,
      [{ total: 0, revenue: 0, paid: 0, pending: 0, failed: 0 }]
    ),
    safe(
      `SELECT COUNT(*) AS hits, COUNT(DISTINCT ip) AS ips
       FROM activity_logs
       WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)`,
      [{ hits: 0, ips: 0 }]
    ),
    safe(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)), 0) AS last24
       FROM security_events`,
      [{ total: 0, last24: 0 }]
    ),
    safe(
      `SELECT DATE(created_at) AS day, COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN subtotal ELSE 0 END), 0) AS total
       FROM orders
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
       GROUP BY DATE(created_at)
       ORDER BY day ASC`,
      []
    ),
    safe(
      `SELECT o.order_id, o.customer_name, o.subtotal, o.status, o.created_at,
              (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS items
       FROM orders o
       ORDER BY o.created_at DESC, o.order_id DESC
       LIMIT 5`,
      []
    ),
    safe(
      `SELECT a.id, a.action, a.description, a.ip, a.user_agent, a.created_at, u.name AS user_name
       FROM activity_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.id DESC
       LIMIT 6`,
      []
    ),
    safe(
      `SELECT a.ip, COUNT(*) AS hits, COUNT(DISTINCT a.user_id) AS users, MAX(a.created_at) AS last_seen
       FROM activity_logs a
       WHERE a.ip IS NOT NULL AND a.ip <> ''
         AND a.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)
       GROUP BY a.ip
       ORDER BY hits DESC
       LIMIT 5`,
      []
    ),
    safe(
      `SELECT id, type, ip, detail, created_at
       FROM security_events
       ORDER BY id DESC
       LIMIT 4`,
      []
    ),
  ]);

  const users = userRows[0] || { total: 0, baru: 0 };
  const orders = orderRows[0] || { total: 0, revenue: 0, paid: 0, pending: 0, failed: 0 };
  const today = todayRows[0] || { hits: 0, ips: 0 };
  const security = securityRows[0] || { total: 0, last24: 0 };

  // Lengkapi 7 hari terakhir walau tidak ada transaksi.
  const revenueMap = new Map();
  for (const row of revenueRows || []) {
    const key = typeof row.day === 'string' ? row.day.slice(0, 10) : String(row.day || '').slice(0, 10);
    revenueMap.set(key, { total: Number(row.total) || 0, orders: Number(row.orders) || 0 });
  }
  const now = new Date();
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    const found = revenueMap.get(key) || { total: 0, orders: 0 };
    days.push({ key, label: dayLabel.format(d), total: found.total, orders: found.orders });
  }
  const maxRevenue = Math.max(1, ...days.map((d) => d.total));
  const weekTotal = days.reduce((sum, d) => sum + d.total, 0);

  const paid = Number(orders.paid) || 0;
  const pending = Number(orders.pending) || 0;
  const failed = Number(orders.failed) || 0;
  const totalOrders = Number(orders.total) || 0;
  const other = Math.max(0, totalOrders - paid - pending - failed);
  const statusTotal = Math.max(1, totalOrders);
  const paidPct = Math.round((paid / statusTotal) * 100);
  const pendingPct = Math.round((pending / statusTotal) * 100);
  const failedPct = Math.round((failed / statusTotal) * 100);
  const otherPct = Math.max(0, 100 - paidPct - pendingPct - failedPct);
  const donut = totalOrders
    ? `conic-gradient(#10b981 0% ${paidPct}%, #f59e0b ${paidPct}% ${paidPct + pendingPct}%, #f43f5e ${
        paidPct + pendingPct
      }% ${paidPct + pendingPct + failedPct}%, #cbd5e1 ${paidPct + pendingPct + failedPct}% 100%)`
    : 'conic-gradient(#e2e8f0 0% 100%)';

  const firstName = (admin?.name || 'Admin').split(' ')[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">
            <Sparkles size={13} /> Ringkasan toko
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#173b2d] lg:text-[28px]">
            Selamat datang, {firstName} 👋
          </h2>
          <p className="mt-1 max-w-xl text-[12px] text-[#7c8a7d]">
            Pantau transaksi, aktivitas pengunjung, dan keamanan Ladang Kita dalam satu tempat.
          </p>
        </div>
        <div className="rounded-xl border border-[#e2e8d8] bg-white px-4 py-2.5 text-right shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9aa595]">Hari ini</p>
          <p className="text-[12px] font-bold text-[#2f4a3a]">{todayLabel.format(new Date())}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total pendapatan"
          value={formatRupiah(orders.revenue)}
          hint={`${formatNumber(paid)} pesanan dibayar`}
          icon={Wallet}
          tone="green"
        />
        <StatCard
          label="Total transaksi"
          value={formatNumber(totalOrders)}
          hint={`${formatNumber(pending)} menunggu · ${formatNumber(failed)} gagal`}
          icon={ReceiptText}
          tone="amber"
        />
        <StatCard
          label="Pengguna terdaftar"
          value={formatNumber(users.total)}
          hint={`+${formatNumber(users.baru)} dalam 7 hari`}
          icon={Users}
          tone="violet"
        />
        <StatCard
          label="Aktivitas 24 jam"
          value={formatNumber(today.hits)}
          hint={`${formatNumber(today.ips)} alamat IP unik`}
          icon={Activity}
          tone="sky"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Pendapatan 7 hari terakhir"
          description={`Total ${formatRupiah(weekTotal)} dari pesanan yang sudah dibayar`}
          action={
            <span className="inline-flex items-center gap-1 rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
              <ArrowUpRight size={12} /> 7 hari
            </span>
          }
        >
          <div className="flex h-48 items-end gap-2 sm:gap-4">
            {days.map((day, index) => {
              const height = day.total > 0 ? Math.max(8, Math.round((day.total / maxRevenue) * 100)) : 3;
              const isToday = index === days.length - 1;
              return (
                <div key={day.key} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-[10px] font-semibold text-[#6d7f6d] opacity-0 transition group-hover:opacity-100">
                    {formatRupiah(day.total)}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={cn(
                        'w-full rounded-t-lg transition-all duration-500',
                        isToday
                          ? 'bg-gradient-to-t from-[#3f7d55] to-[#9dc36a]'
                          : 'bg-gradient-to-t from-[#dfe8d2] to-[#eef3e5] group-hover:from-[#c5d7ae] group-hover:to-[#e2eccc]'
                      )}
                      style={{ height: `${height}%` }}
                      title={`${day.label}: ${formatRupiah(day.total)} (${day.orders} pesanan)`}
                    />
                  </div>
                  <div className="text-center">
                    <p className={cn('text-[10px] font-semibold', isToday ? 'text-[#2f5c40]' : 'text-[#8b958a]')}>
                      {day.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Status pesanan" description="Distribusi seluruh transaksi">
          <div className="flex items-center gap-5">
            <div className="relative h-32 w-32 shrink-0">
              <div className="h-full w-full rounded-full" style={{ background: donut }} />
              <div className="absolute inset-[18%] grid place-items-center rounded-full bg-white text-center shadow-inner">
                <div>
                  <p className="text-xl font-bold text-[#173b2d]">{formatNumber(totalOrders)}</p>
                  <p className="text-[9px] font-semibold uppercase tracking-widest text-[#9aa595]">Pesanan</p>
                </div>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2.5 text-[11px]">
              {[
                { label: 'Dibayar', value: paid, pct: paidPct, dot: 'bg-emerald-500' },
                { label: 'Menunggu', value: pending, pct: pendingPct, dot: 'bg-amber-500' },
                { label: 'Gagal', value: failed, pct: failedPct, dot: 'bg-rose-500' },
                { label: 'Lainnya', value: other, pct: otherPct, dot: 'bg-slate-300' },
              ].map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span className={cn('h-2 w-2 rounded-full', item.dot)} />
                  <span className="flex-1 text-[#6f7d70]">{item.label}</span>
                  <span className="font-semibold text-[#2f4a3a]">{formatNumber(item.value)}</span>
                  <span className="w-8 text-right text-[#9aa595]">{item.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Transaksi terbaru"
          description="5 pesanan terakhir yang masuk"
          bodyClassName="p-0"
          action={
            <Link
              href="/admin/transaksi"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3f7d55] hover:text-[#2f5c40]"
            >
              Lihat semua <ArrowUpRight size={12} />
            </Link>
          }
        >
          {recentOrders.length === 0 ? (
            <EmptyState title="Belum ada transaksi" description="Pesanan pelanggan akan muncul di sini." icon={ReceiptText} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
                    <th className="px-5 py-3 font-semibold">Pesanan</th>
                    <th className="px-3 py-3 font-semibold">Pelanggan</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">Total</th>
                    <th className="px-5 py-3 text-right font-semibold">Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.order_id} className="border-b border-[#f2f4ec] last:border-0 hover:bg-[#fafcf7]">
                      <td className="px-5 py-3">
                        <p className="font-mono text-[11px] font-semibold text-[#2f4a3a]">{order.order_id}</p>
                        <p className="mt-0.5 text-[10px] text-[#9aa595]">{formatNumber(order.items)} produk</p>
                      </td>
                      <td className="px-3 py-3 text-[#4c6354]">{order.customer_name}</td>
                      <td className="px-3 py-3">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-[#2f4a3a]">
                        {formatRupiah(order.subtotal)}
                      </td>
                      <td className="px-5 py-3 text-right text-[11px] text-[#8b958a]">
                        {formatRelative(order.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Aktivitas terbaru"
          description="Alur pemakaian pengguna & admin"
          action={
            <Link
              href="/admin/aktivitas"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3f7d55] hover:text-[#2f5c40]"
            >
              Semua <ArrowUpRight size={12} />
            </Link>
          }
        >
          {recentActivity.length === 0 ? (
            <EmptyState title="Belum ada aktivitas" description="Kunjungan dan tindakan pengguna akan tercatat di sini." icon={Activity} />
          ) : (
            <ol className="space-y-3">
              {recentActivity.map((item) => (
                <li key={item.id} className="flex gap-2.5">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#9dc36a] ring-4 ring-[#f2f6ea]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ActionBadge action={item.action} />
                      <span className="text-[10px] text-[#9aa595]">{formatRelative(item.created_at)}</span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-[#5c6d5e]">
                      {item.user_name || 'Pengunjung'} · {item.description || item.action}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#9aa595]">{item.ip || '-'}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard
          title="IP paling aktif (7 hari)"
          description="Alamat IP dengan aktivitas terbanyak"
          action={
            <Link
              href="/admin/ip"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3f7d55] hover:text-[#2f5c40]"
            >
              Detail <ArrowUpRight size={12} />
            </Link>
          }
        >
          {topIpRows.length === 0 ? (
            <EmptyState title="Belum ada log IP" description="Data IP akan terkumpul seiring kunjungan pengunjung." icon={Globe2} />
          ) : (
            <ul className="divide-y divide-[#f0f2ea]">
              {topIpRows.map((row) => (
                <li key={row.ip} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f3f6ee] text-[#7f9a68]">
                    <Globe2 size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <IpChip ip={row.ip} />
                    <p className="mt-1 truncate text-[10px] text-[#9aa595]">
                      {formatNumber(row.users)} pengguna · terakhir {formatRelative(row.last_seen)}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#1c4a36] px-2 py-0.5 text-[10px] font-bold text-white">
                    {formatNumber(row.hits)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Peringatan keamanan"
          description={`${formatNumber(security.last24)} kejadian dalam 24 jam terakhir`}
          action={
            <Link
              href="/admin/keamanan"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3f7d55] hover:text-[#2f5c40]"
            >
              Semua <ArrowUpRight size={12} />
            </Link>
          }
        >
          {recentSecurity.length === 0 ? (
            <EmptyState title="Tidak ada peringatan" description="Tidak ada kejadian keamanan tercatat." icon={BadgeCheck} />
          ) : (
            <ul className="space-y-3">
              {recentSecurity.map((event) => (
                <li key={event.id} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-500">
                    <ShieldAlert size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SecurityBadge type={event.type} />
                      <span className="text-[10px] text-[#9aa595]">{formatRelative(event.created_at)}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-[#7c8a7d]">
                      {event.ip || '-'} {event.detail ? `· ${event.detail}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <p className="pb-2 text-center text-[10px] text-[#9aa595]">
        Terakhir diperbarui {formatDateTime(new Date())} · Semua waktu ditampilkan dalam WIB
      </p>
    </div>
  );
}
