import { notFound } from 'next/navigation';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getProductForAdmin } from '@/lib/productStore';
import ProductEditForm from '@/components/admin/ProductEditForm';

export const dynamic = 'force-dynamic';

const ERROR_MESSAGES = {
  forbidden: 'Sesi admin tidak valid. Silakan masuk ulang.',
  not_found: 'Produk tidak ditemukan.',
  invalid_name: 'Nama produk harus 2–100 karakter.',
  invalid_price: 'Harga harus bilangan bulat antara Rp100 dan Rp10.000.000.',
  invalid_stock: 'Stok harus bilangan bulat antara 0 dan 99.999.',
  invalid_description: 'Deskripsi harus 10–1000 karakter.',
  invalid_unit: 'Satuan harus 1–20 karakter.',
  invalid_farmer: 'Nama petani harus 2–100 karakter.',
  invalid_image: 'URL gambar tidak diizinkan. Gunakan Unsplash/Pexels (HTTPS) atau path lokal yang aman.',
  db_error: 'Gagal menyimpan ke database. Coba lagi.',
};

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: `Edit Produk #${id}` };
}

export default async function AdminEditProductPage({ params, searchParams }) {
  const { id } = await params;
  const product = await getProductForAdmin(id);
  if (!product) notFound();

  const query = (await searchParams) || {};
  const errorCode = typeof query.error === 'string' ? query.error : '';
  const errorMessage = ERROR_MESSAGES[errorCode] || (errorCode ? 'Permintaan tidak valid.' : '');
  const saved = query.saved === '1';
  const reset = query.reset === '1';

  return (
    <div className="space-y-5">
      {saved ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-800">
          <CheckCircle2 size={16} /> Perubahan produk berhasil disimpan.
        </div>
      ) : null}
      {reset ? (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[12px] font-medium text-sky-800">
          <CheckCircle2 size={16} /> Produk dikembalikan ke data katalog dasar.
        </div>
      ) : null}
      {errorMessage ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-800">
          <AlertTriangle size={16} /> {errorMessage}
        </div>
      ) : null}

      <ProductEditForm product={product} />
    </div>
  );
}
