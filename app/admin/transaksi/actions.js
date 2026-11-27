'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { execute } from '@/lib/db';
import { getAdminUser } from '@/lib/admin';
import { logActivity } from '@/lib/activity';

const ALLOWED_STATUS = new Set(['pending', 'paid', 'shipped', 'completed', 'failed', 'cancelled']);

export async function updateOrderStatus(formData) {
  const admin = await getAdminUser();
  if (!admin) return;

  const orderId = String(formData.get('orderId') || '');
  const status = String(formData.get('status') || '');

  if (!/^LK-\d{10,15}-[a-f0-9]{8}$/.test(orderId) || !ALLOWED_STATUS.has(status)) {
    return;
  }

  try {
    const [result] = await execute('UPDATE orders SET status = ? WHERE order_id = ?', [status, orderId]);
    if (result.affectedRows > 0) {
      const headerStore = await headers();
      await logActivity('admin_order_status', {
        request: { headers: headerStore },
        userId: admin.id,
        description: `Status ${orderId} diubah menjadi ${status}`,
        path: '/admin/transaksi',
        method: 'POST',
      });
      revalidatePath('/admin/transaksi');
      revalidatePath('/admin');
    }
  } catch (err) {
    console.error('Gagal memperbarui status pesanan:', err.message);
  }
}
