'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ImageOff, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { resetProduct, updateProduct } from '@/app/admin/produk/actions';

const inputClass =
  'h-10 w-full rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#2f4a3a] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15';
const labelClass = 'mb-1.5 block text-[11px] font-semibold text-[#5c6d5e]';
const hintClass = 'mt-1 text-[10px] text-[#9aa595]';

export default function ProductEditForm({ product }) {
  const [preview, setPreview] = useState(product.image || '');
  const [broken, setBroken] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/produk"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7c8a7d] transition hover:text-[#2f4a3a]"
          >
            <ArrowLeft size={13} /> Kembali ke daftar produk
          </Link>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#173b2d]">{product.name}</h2>
          <p className="mt-1 text-[12px] text-[#7c8a7d]">
            Produk #{product.id} · {product.category} · {product.farmer}
          </p>
        </div>
        <span
          className={[
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ring-1 ring-inset',
            product.isActive
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              : 'bg-slate-100 text-slate-600 ring-slate-200',
          ].join(' ')}
        >
          <span className={['h-1.5 w-1.5 rounded-full', product.isActive ? 'bg-emerald-500' : 'bg-slate-400'].join(' ')} />
          {product.isActive ? 'Tampil di toko' : 'Disembunyikan'}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <form id="product-form-fields" action={updateProduct} className="contents">
          <input type="hidden" name="productId" value={product.id} />
          <section className="overflow-hidden rounded-2xl border border-[#e4e8dc] bg-white shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
            <div className="border-b border-[#eef0e8] px-5 py-4">
              <h3 className="text-sm font-bold text-[#173b2d]">Detail produk</h3>
              <p className="mt-0.5 text-[11px] text-[#8b958a]">
                Perubahan disimpan ke database dan langsung tampil di toko.
              </p>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="name">Nama produk</label>
                <input id="name" name="name" defaultValue={product.name} maxLength={100} required className={inputClass} />
                <p className={hintClass}>2–100 karakter.</p>
              </div>

              <div>
                <label className={labelClass} htmlFor="price">Harga (Rp)</label>
                <input id="price" name="price" type="number" min={100} max={10000000} step={1} defaultValue={product.price} required className={inputClass} />
                <p className={hintClass}>Rp100 – Rp10.000.000.</p>
              </div>

              <div>
                <label className={labelClass} htmlFor="stock">Stok</label>
                <input id="stock" name="stock" type="number" min={0} max={99999} step={1} defaultValue={product.stock} required className={inputClass} />
                <p className={hintClass}>0 = habis. Maksimal 99.999.</p>
              </div>

              <div>
                <label className={labelClass} htmlFor="unit">Satuan</label>
                <input id="unit" name="unit" defaultValue={product.unit} maxLength={20} required className={inputClass} />
                <p className={hintClass}>Contoh: kg, ikat, pack.</p>
              </div>

              <div>
                <label className={labelClass} htmlFor="farmer">Nama petani</label>
                <input id="farmer" name="farmer" defaultValue={product.farmer} maxLength={100} required className={inputClass} />
                <p className={hintClass}>2–100 karakter.</p>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="description">Deskripsi</label>
                <textarea
                  id="description"
                  name="description"
                  defaultValue={product.description}
                  rows={5}
                  maxLength={1000}
                  required
                  className="w-full resize-y rounded-xl border border-[#e0e6d7] bg-white px-3 py-2.5 text-[12px] text-[#2f4a3a] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
                />
                <p className={hintClass}>10–1000 karakter. Tag HTML otomatis dibuang.</p>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="image">URL gambar</label>
                <input
                  id="image"
                  name="image"
                  defaultValue={product.image}
                  maxLength={500}
                  required
                  onChange={(event) => {
                    setBroken(false);
                    setPreview(event.target.value.trim());
                  }}
                  className={inputClass}
                />
                <p className={hintClass}>
                  Hanya HTTPS dari images.unsplash.com / images.pexels.com, atau path lokal seperti /images/produk.jpg.
                </p>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-3 rounded-xl bg-[#f7faf2] p-4 sm:flex-row sm:items-center sm:gap-6">
                <label className="flex items-center gap-2 text-[12px] font-medium text-[#3d5447]">
                  <input type="checkbox" name="featured" value="1" defaultChecked={Boolean(product.featured)} className="h-4 w-4 rounded border-[#c7d3b8] text-[#1c4a36] focus:ring-[#8fae6b]" />
                  Tampilkan sebagai unggulan
                </label>
                <label className="flex items-center gap-2 text-[12px] font-medium text-[#3d5447]">
                  <input type="checkbox" name="is_active" value="1" defaultChecked={Boolean(product.isActive)} className="h-4 w-4 rounded border-[#c7d3b8] text-[#1c4a36] focus:ring-[#8fae6b]" />
                  Produk aktif (tampil di toko)
                </label>
              </div>
            </div>
          </section>
        </form>

        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-[#e4e8dc] bg-white shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
            <div className="border-b border-[#eef0e8] px-5 py-4">
              <h3 className="text-sm font-bold text-[#173b2d]">Pratinjau gambar</h3>
            </div>
            <div className="p-5">
              <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#eef0e8] bg-[#f4f7ef]">
                {preview && !broken ? (
                  <Image
                    src={preview}
                    alt="Pratinjau gambar produk"
                    fill
                    sizes="320px"
                    unoptimized
                    className="object-cover"
                    onError={() => setBroken(true)}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-[#aab4a4]">
                    <ImageOff size={26} />
                    <span className="text-[11px]">Gambar tidak dapat dimuat</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#e4e8dc] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
            <div className="flex items-start gap-2 rounded-xl bg-[#f2f7ea] p-3 text-[11px] text-[#4f7a3f]">
              <ShieldCheck size={15} className="mt-0.5 shrink-0" />
              <p>Semua input divalidasi ulang di server. Hanya admin yang dapat menyimpan perubahan.</p>
            </div>
            <button
              type="submit"
              form="product-form-fields"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#1c4a36] text-[12px] font-semibold text-white transition hover:bg-[#2a6048]"
            >
              <Save size={15} /> Simpan perubahan
            </button>
            <Link
              href="/admin/produk"
              className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#e0e6d7] bg-white text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Batal
            </Link>
          </section>

          <section className="rounded-2xl border border-[#e4e8dc] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
            <h3 className="text-sm font-bold text-[#173b2d]">Kembalikan ke awal</h3>
            <p className="mt-1 text-[11px] text-[#8b958a]">
              Hapus semua perubahan dan pakai data katalog dasar lagi.
            </p>
            <form
              action={resetProduct}
              onSubmit={(event) => {
                if (!window.confirm('Kembalikan produk ini ke data katalog dasar?')) {
                  event.preventDefault();
                }
              }}
            >
              <input type="hidden" name="productId" value={product.id} />
              <button
                type="submit"
                className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 text-[12px] font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <RotateCcw size={14} /> Reset produk
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
