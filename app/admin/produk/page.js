import Link from 'next/link';
import Image from 'next/image';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Filter,
  Package,
  PackageX,
  Pencil,
  Search,
  Sparkles,
  PackageCheck,
} from 'lucide-react';
import { categories } from '@/data/products/index';
import { getCatalogProducts } from '@/lib/productStore';
import {
  EmptyState,
  Pagination,
  SectionCard,
  StatCard,
  formatDateTime,
  formatNumber,
  formatRupiah,
} from '@/components/admin/ui';
import ResetProductButton from '@/components/admin/ResetProductButton';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 15;
const STATUS_FILTERS = [
  { value: 'semua', label: 'Semua status' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Disembunyikan' },
];
const SOURCE_FILTERS = [
  { value: 'semua', label: 'Semua sumber' },
  { value: 'diubah', label: 'Sudah diubah' },
  { value: 'dasar', label: 'Katalog dasar' },
];
const SORTS = [
  { value: 'default', label: 'Urutan katalog' },
  { value: 'nama', label: 'Nama A–Z' },
  { value: 'harga-naik', label: 'Harga terendah' },
  { value: 'harga-turun', label: 'Harga tertinggi' },
  { value: 'stok-rendah', label: 'Stok tersedikit' },
];

function asOption(value, allowed, fallback) {
  return allowed.some((item) => item.value === value) ? value : fallback;
}

export default async function AdminProductsPage({ searchParams }) {
  const params = (await searchParams) || {};
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const status = asOption(params.status, STATUS_FILTERS, 'semua');
  const source = asOption(params.source, SOURCE_FILTERS, 'semua');
  const sort = asOption(params.sort, SORTS, 'default');
  const requestedPage = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);

  let allProducts = [];
  let dataError = false;

  try {
    allProducts = await getCatalogProducts({ includeInactive: true });
  } catch (err) {
    console.error('Admin products query error:', err.message);
    dataError = true;
  }

  const stats = {
    total: allProducts.length,
    aktif: allProducts.filter((p) => p.isActive).length,
    nonaktif: allProducts.filter((p) => !p.isActive).length,
    diubah: allProducts.filter((p) => p.isOverridden).length,
    stokRendah: allProducts.filter((p) => p.isActive && Number(p.stock) > 0 && Number(p.stock) <= 5).length,
    habis: allProducts.filter((p) => p.isActive && Number(p.stock) <= 0).length,
  };

  const categoryMap = new Map(categories.map((item) => [item.id, item.name]));
  const normalizedQuery = q.toLocaleLowerCase('id');

  let filtered = allProducts.filter((product) => {
    if (status === 'aktif' && !product.isActive) return false;
    if (status === 'nonaktif' && product.isActive) return false;
    if (source === 'diubah' && !product.isOverridden) return false;
    if (source === 'dasar' && product.isOverridden) return false;
    if (normalizedQuery) {
      const haystack = `${product.name} ${product.farmer} ${product.region || ''} ${product.id}`.toLocaleLowerCase('id');
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  if (sort === 'nama') filtered = filtered.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  if (sort === 'harga-naik') filtered = filtered.sort((a, b) => a.price - b.price);
  if (sort === 'harga-turun') filtered = filtered.sort((a, b) => b.price - a.price);
  if (sort === 'stok-rendah') filtered = filtered.sort((a, b) => Number(a.stock) - Number(b.stock));

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);

  const makeHref = (targetPage) => {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (status !== 'semua') search.set('status', status);
    if (source !== 'semua') search.set('source', source);
    if (sort !== 'default') search.set('sort', sort);
    if (targetPage > 1) search.set('page', String(targetPage));
    const query = search.toString();
    return query ? `/admin/produk?${query}` : '/admin/produk';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#89a172]">Katalog</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173b2d]">Produk</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">
          Ubah harga, stok, deskripsi, dan status tampil produk. Perubahan langsung berlaku di toko.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total produk" value={formatNumber(stats.total)} hint="Semua item katalog" icon={Package} tone="green" />
        <StatCard label="Aktif" value={formatNumber(stats.aktif)} hint="Tampil di toko" icon={CheckCircle2} tone="sky" />
        <StatCard label="Sudah diubah" value={formatNumber(stats.diubah)} hint="Memakai data admin" icon={Sparkles} tone="violet" />
        <StatCard label="Stok menipis" value={formatNumber(stats.stokRendah + stats.habis)} hint={`${formatNumber(stats.habis)} produk habis`} icon={AlertTriangle} tone="amber" />
      </div>

      <SectionCard title="Cari & filter" description="Temukan produk berdasarkan nama, petani, atau status" bodyClassName="p-4">
        <form method="get" className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto_auto]">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa595]" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari nama, petani, atau ID produk"
              className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white pl-9 pr-3 text-[12px] text-[#3d5447] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
            />
          </label>
          <select name="status" defaultValue={status} className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]">
            {STATUS_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
          <select name="source" defaultValue={source} className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]">
            {SOURCE_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
          <select name="sort" defaultValue={sort} className="h-10 rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b]">
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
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
              href="/admin/produk"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Reset
            </Link>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="Daftar produk"
        description={`Menampilkan ${formatNumber(rows.length)} dari ${formatNumber(total)} produk`}
        bodyClassName="p-0"
        action={
          <span className="rounded-full bg-[#f1f6e8] px-2.5 py-1 text-[11px] font-semibold text-[#4f7a3f]">
            Halaman {currentPage} / {totalPages}
          </span>
        }
      >
        {dataError ? (
          <EmptyState title="Data produk belum tersedia" description="Periksa koneksi database lalu muat ulang." icon={PackageX} />
        ) : rows.length === 0 ? (
          <EmptyState title="Tidak ada produk" description="Tidak ada produk yang cocok dengan pencarian atau filter." icon={PackageX} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
                  <th className="px-5 py-3 font-semibold">Produk</th>
                  <th className="px-3 py-3 font-semibold">Kategori</th>
                  <th className="px-3 py-3 text-right font-semibold">Harga</th>
                  <th className="px-3 py-3 text-right font-semibold">Stok</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Sumber</th>
                  <th className="px-3 py-3 font-semibold">Diperbarui</th>
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((product) => {
                  const stock = Number(product.stock);
                  return (
                    <tr key={product.id} className="border-b border-[#f2f4ec] last:border-0 hover:bg-[#fafcf7]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#eef0e8] bg-[#f4f7ef]">
                            <Image src={product.image} alt={product.imageAlt || product.name} fill sizes="40px" className="object-cover" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#2f4a3a]">{product.name}</p>
                            <p className="truncate text-[10px] text-[#9aa595]">#{product.id} · {product.farmer}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[#5c6d5e]">{categoryMap.get(product.category) || product.category}</td>
                      <td className="px-3 py-3 text-right font-semibold text-[#2f4a3a]">{formatRupiah(product.price)}</td>
                      <td className="px-3 py-3 text-right">
                        <span className={stock <= 0 ? 'font-semibold text-rose-600' : stock <= 5 ? 'font-semibold text-amber-600' : 'text-[#5c6d5e]'}>
                          {formatNumber(stock)}
                        </span>
                        <span className="ml-1 text-[10px] text-[#9aa595]">{product.unit}</span>
                      </td>
                      <td className="px-3 py-3">
                        {product.isActive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {product.isOverridden ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
                            <Sparkles size={11} /> Diubah
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#9aa595]">Dasar</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-[11px] text-[#7c8a7d]">
                        {product.updatedAt ? formatDateTime(product.updatedAt) : '—'}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/produk/${product.id}`}
                            target="_blank"
                            title="Lihat di toko"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e6da] bg-white text-[#5c6d5e] transition hover:bg-[#f4f7ef]"
                          >
                            <ExternalLink size={13} />
                          </Link>
                          <Link
                            href={`/admin/produk/${product.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1c4a36] px-3 text-[11px] font-semibold text-white transition hover:bg-[#2a6048]"
                          >
                            <Pencil size={12} /> Edit
                          </Link>
                          {product.isOverridden ? <ResetProductButton productId={product.id} /> : null}
                        </div>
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

      <div className="flex items-start gap-2 rounded-xl border border-[#e4e8dc] bg-white px-4 py-3 text-[11px] text-[#7c8a7d]">
        <PackageCheck size={15} className="mt-0.5 shrink-0 text-[#89a172]" />
        <p>
          Produk nonaktif tidak muncul di katalog, pencarian, keranjang, maupun checkout. Menghapus produk tidak tersedia
          agar riwayat pesanan lama tetap utuh.
        </p>
      </div>
    </div>
  );
}
