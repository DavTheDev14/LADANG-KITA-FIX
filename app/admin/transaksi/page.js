import Link from 'next/link';
import { Filter, ReceiptText, Search, TrendingUp, Wallet } from 'lucide-react';
import { execute } from '@/lib/db';
import {
  Pagination,
  SectionCard,
  StatCard,
  STATUS_META,
  formatNumber,
  formatRupiah,
} from '@/components/admin/ui';
import TransactionTable from '@/components/admin/TransactionTable';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 15;

function normalizeStatus(value) {
  return value && STATUS_META[value] ? value : '';
}

export default async function AdminTransactionsPage({ searchParams }) {
  const params = (await searchParams) || {};
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const status = normalizeStatus(typeof params.status === 'string' ? params.status : '');
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(params.from || '')) ? String(params.from) : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(String(params.to || '')) ? String(params.to) : '';
  const page = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);

  const where = [];
  const bindings = [];

  if (q) {
    where.push('(order_id LIKE ? OR customer_name LIKE ? OR phone LIKE ?)');
    const like = `%${q}%`;
    bindings.push(like, like, like);
  }
  if (status) {
    where.push('status = ?');
    bindings.push(status);
  }
  if (from) {
    where.push('created_at >= ?');
    bindings.push(`${from} 00:00:00`);
  }
  if (to) {
    where.push('created_at < DATE_ADD(?, INTERVAL 1 DAY)');
    bindings.push(`${to} 00:00:00`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  let summary = { total: 0, value: 0, paid: 0 };
  let orders = [];
  let count = 0;

  try {
    const [summaryRows] = await execute(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(subtotal), 0) AS value,
              COALESCE(SUM(CASE WHEN status = 'paid' THEN subtotal ELSE 0 END), 0) AS paid
       FROM orders ${whereSql}`,
      bindings
    );
    summary = summaryRows[0] || summary;

    const [countRows] = await execute(`SELECT COUNT(*) AS total FROM orders ${whereSql}`, bindings);
    count = Number(countRows[0]?.total) || 0;

    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * PAGE_SIZE;

    const [orderRows] = await execute(
      `SELECT order_id, customer_name, phone, address, city, postal_code, subtotal, status, created_at
       FROM orders ${whereSql}
       ORDER BY created_at DESC, order_id DESC
       LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
      bindings
    );
    orders = orderRows || [];

    if (orders.length > 0) {
      const placeholders = orders.map(() => '?').join(', ');
      const ids = orders.map((o) => o.order_id);
      const [itemRows] = await execute(
        `SELECT order_id, product_id, name, price, quantity
         FROM order_items
         WHERE order_id IN (${placeholders})`,
        ids
      );
      const byOrder = new Map();
      for (const item of itemRows || []) {
        if (!byOrder.has(item.order_id)) byOrder.set(item.order_id, []);
        byOrder.get(item.order_id).push({
          product_id: item.product_id,
          name: item.name,
          price: Number(item.price),
          quantity: Number(item.quantity),
        });
      }
      orders = orders.map((order) => ({ ...order, items: byOrder.get(order.order_id) || [] }));
    }
  } catch (err) {
    console.error('Admin transactions query error:', err.message);
  }

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const makeHref = (targetPage) => {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (status) search.set('status', status);
    if (from) search.set('from', from);
    if (to) search.set('to', to);
    if (targetPage > 1) search.set('page', String(targetPage));
    const query = search.toString();
    return query ? `/admin/transaksi?${query}` : '/admin/transaksi';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">Transaksi</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173b2d]">Log Transaksi</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">
          Riwayat lengkap pesanan beserta status pembayaran dan rincian produk.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Transaksi (filter)" value={formatNumber(summary.total)} hint="Jumlah pesanan" icon={ReceiptText} tone="slate" />
        <StatCard label="Nilai transaksi" value={formatRupiah(summary.value)} hint="Seluruh status" icon={Wallet} tone="amber" />
        <StatCard label="Pendapatan dibayar" value={formatRupiah(summary.paid)} hint="Status dibayar" icon={TrendingUp} tone="green" />
      </div>

      <SectionCard title="Filter" description="Cari pesanan berdasarkan ID, nama, atau nomor telepon" bodyClassName="p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa595]" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari ID pesanan / nama / telepon"
              className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white pl-9 pr-3 text-[12px] text-[#3d5447] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
            />
          </label>
          <select
            name="status"
            defaultValue={status}
            className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
          >
            <option value="">Semua status</option>
            {Object.entries(STATUS_META).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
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
          <input
            type="date"
            name="to"
            defaultValue={to}
            aria-label="Sampai tanggal"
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
              href="/admin/transaksi"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Reset
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Daftar transaksi"
        description={`Menampilkan ${formatNumber(orders.length)} dari ${formatNumber(count)} pesanan`}
        bodyClassName="p-0"
        action={
          <span className="rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
            Halaman {currentPage} / {totalPages}
          </span>
        }
      >
        <TransactionTable orders={orders} />
        <div className="border-t border-[#eef0e8] px-4 py-4">
          <Pagination page={currentPage} totalPages={totalPages} makeHref={makeHref} />
        </div>
      </SectionCard>
    </div>
  );
}
