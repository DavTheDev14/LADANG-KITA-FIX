import { execute } from './db';
import { getCurrentUser } from './session';

/**
 * Mengambil pengguna yang sedang login DAN memiliki peran admin.
 * Mengembalikan null bila belum login, bukan admin, atau terjadi error.
 */
export async function getAdminUser() {
  try {
    const user = await getCurrentUser();
    if (!user) return null;

    const [rows] = await execute(
      'SELECT role FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [user.id]
    );
    if (!rows || rows.length === 0) return null;

    const role = rows[0].role;
    if (role !== 'admin') return null;

    return { ...user, role };
  } catch (err) {
    // Kolom role mungkin belum ada (migrasi belum dijalankan).
    if (process.env.NODE_ENV !== 'production') {
      console.error('Admin guard warning:', err.message);
    }
    return null;
  }
}

export function isAdminRole(role) {
  return role === 'admin';
}
