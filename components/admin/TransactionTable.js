'use client';

import { useState } from 'react';
import { ChevronDown, MapPin, Package, Phone, ReceiptText, Save } from 'lucide-react';
import { updateOrderStatus } from '@/app/admin/transaksi/actions';
import {
  EmptyState,
  ORDER_STATUS_OPTIONS,
  StatusBadge,
  cn,
  formatDateTime,
  formatNumber,
  formatRupiah,
} from '@/components/admin/ui';

export default function TransactionTable({ orders }) {
  const [openId, setOpenId] = useState(null);

  if (!orders || orders.length === 0) {
    return (
      <EmptyState
        title="Tidak ada transaksi"
        description="Belum ada pesanan yang cocok dengan filter yang dipilih."
        icon={ReceiptText}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[12px]">
        <thead>
          <tr className="border-b border-[#eef0e8] text-[10px] uppercase tracking-wider text-[#9aa595]">
            <th className="w-8 px-4 py-3" />
            <th className="px-3 py-3 font-semibold">ID Pesanan</th>
            <th className="px-3 py-3 font-semibold">Pelanggan</th>
            <th className="px-3 py-3 font-semibold">Status</th>
            <th className="px-3 py-3 text-center font-semibold">Produk</th>
            <th className="px-3 py-3 text-right font-semibold">Total</th>
            <th className="px-4 py-3 text-right font-semibold">Tanggal</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const open = openId === order.order_id;
            return (
              <FragmentRow key={order.order_id}>
                <tr
                  className={cn(
                    'cursor-pointer border-b border-[#f2f4ec] transition hover:bg-[#fafcf7]',
                    open && 'bg-[#f8fbf3]'
                  )}
                  onClick={() => setOpenId(open ? null : order.order_id)}
                >
                  <td className="px-4 py-3">
                    <ChevronDown
                      size={14}
                      className={cn('text-[#8b958a] transition-transform', open && 'rotate-180')}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-mono text-[11px] font-semibold text-[#2f4a3a]">{order.order_id}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-[#3d5447]">{order.customer_name}</p>
                    <p className="text-[10px] text-[#9aa595]">{order.phone}</p>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-3 py-3 text-center text-[#6f7d70]">{formatNumber(order.items.length)}</td>
                  <td className="px-3 py-3 text-right font-semibold text-[#2f4a3a]">
                    {formatRupiah(order.subtotal)}
                  </td>
                  <td className="px-4 py-3 text-right text-[11px] text-[#8b958a]">
                    {formatDateTime(order.created_at)}
                  </td>
                </tr>
                {open ? (
                  <tr className="border-b border-[#eef0e8] bg-[#fbfcf7]">
                    <td colSpan={7} className="px-5 py-4">
                      <div className="grid gap-4 lg:grid-cols-2">
                        <div className="rounded-xl border border-[#e7ebde] bg-white p-4">
                          <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#2f4a3a]">
                            <Package size={13} /> Rincian produk
                          </p>
                          <ul className="mt-2 divide-y divide-[#f2f4ec]">
                            {order.items.map((item) => (
                              <li key={`${order.order_id}-${item.product_id}`} className="flex items-center justify-between gap-3 py-1.5 text-[11px]">
                                <span className="min-w-0 flex-1 truncate text-[#5c6d5e]">
                                  {item.name} <span className="text-[#9aa595]">×{item.quantity}</span>
                                </span>
                                <span className="font-semibold text-[#2f4a3a]">
                                  {formatRupiah(item.price * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-xl border border-[#e7ebde] bg-white p-4">
                          <p className="text-[11px] font-bold text-[#2f4a3a]">Pengiriman</p>
                          <div className="mt-2 space-y-2 text-[11px] text-[#5c6d5e]">
                            <p className="flex items-start gap-2">
                              <MapPin size={13} className="mt-0.5 shrink-0 text-[#89a172]" />
                              <span>
                                {order.address}
                                <br />
                                {order.city} · {order.postal_code}
                              </span>
                            </p>
                            <p className="flex items-center gap-2">
                              <Phone size={13} className="shrink-0 text-[#89a172]" />
                              {order.phone}
                            </p>
                          </div>

                          <form action={updateOrderStatus} className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#f0f2ea] pt-3">
                            <input type="hidden" name="orderId" value={order.order_id} />
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa595]">
                              Ubah status
                            </label>
                            <select
                              name="status"
                              defaultValue={order.status}
                              className="h-8 flex-1 rounded-lg border border-[#dfe5d5] bg-white px-2 text-[11px] text-[#3d5447] outline-none focus:border-[#8fae6b]"
                            >
                              {ORDER_STATUS_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="submit"
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1c4a36] px-3 text-[11px] font-semibold text-white transition hover:bg-[#2a6048]"
                            >
                              <Save size={12} /> Simpan
                            </button>
                          </form>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </FragmentRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FragmentRow({ children }) {
  return <>{children}</>;
}
