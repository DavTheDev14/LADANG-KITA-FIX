'use client';

import { RotateCcw } from 'lucide-react';
import { resetProduct } from '@/app/admin/produk/actions';

export default function ResetProductButton({ productId }) {
  return (
    <form
      action={resetProduct}
      onSubmit={(event) => {
        if (!window.confirm('Kembalikan produk ini ke data katalog dasar?')) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="productId" value={productId} />
      <button
        type="submit"
        title="Reset ke katalog dasar"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e6e2d8] bg-white px-2.5 text-[11px] font-semibold text-[#8a7a5a] transition hover:bg-[#faf6ec]"
      >
        <RotateCcw size={12} /> Reset
      </button>
    </form>
  );
}
