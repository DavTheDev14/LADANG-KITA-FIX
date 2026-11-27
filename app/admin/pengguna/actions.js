'use server';

import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { execute, getPool } from '@/lib/db';
import { getAdminUser } from '@/lib/admin';
import { logActivity } from '@/lib/activity';
import { logEvent } from '@/lib/audit';
import { revokeUserSessions } from '@/lib/session';
import { clean, normalizeEmail, normalizePhone, validatePassword, getIp } from '@/lib/security';

/**
 * Server Actions untuk mengelola akun pengguna oleh admin.
 *
 * Pertahanan berlapis:
 * - Peran admin diverifikasi ulang di server pada setiap aksi.
 * - ID harus berformat UUID dan akun harus ada serta belum dihapus.
 * - Admin tidak bisa menghapus atau menurunkan peran dirinya sendiri,
 *   dan tidak bisa menghapus/menurunkan admin terakhir.
 * - Semua input dibersihkan, divalidasi, dan dikirim sebagai parameter terikat.
 * - Email dicek duplikat; password baru memakai bcrypt cost 12, tidak boleh
 *   sama dengan password lama, dan langsung mencabut sesi akun tersebut.
 * - Penghapusan memakai transaksi + anonimisasi (soft delete) agar riwayat
 *   pesanan dan foreign key tetap utuh, sementara akun tidak bisa login lagi.
 * - Next.js Server Actions memverifikasi Origin secara bawaan (anti CSRF).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES = new Set(['user', 'admin']);

function errorRedirect(id, code) {
  const target = id ? `/admin/pengguna/${id}` : '/admin/pengguna';
  redirect(`${target}?error=${encodeURIComponent(code)}`);
}

async function loadTarget(id) {
  const [rows] = await execute(
    'SELECT id, name, email, role, password_hash, deleted_at FROM users WHERE id = ? LIMIT 1',
    [id]
  );
  return rows && rows.length > 0 ? rows[0] : null;
}

async function activeAdminCount() {
  const [rows] = await execute(
    "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND deleted_at IS NULL"
  );
  return Number(rows[0]?.total) || 0;
}

function revalidateUserPaths(id) {
  revalidatePath('/admin');
  revalidatePath('/admin/pengguna');
  revalidatePath(`/admin/pengguna/${id}`);
}

export async function updateUser(formData) {
  const admin = await getAdminUser();
  if (!admin) errorRedirect(null, 'forbidden');

  const userId = String(formData.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) errorRedirect(null, 'not_found');

  const target = await loadTarget(userId);
  if (!target || target.deleted_at) errorRedirect(null, 'not_found');

  const name = clean(formData.get('name'), 80);
  const email = normalizeEmail(formData.get('email'));
  const phoneRaw = String(formData.get('phone') || '').trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : '';
  const address = clean(formData.get('address'), 300);
  const role = String(formData.get('role') || '').trim();

  if (name.length < 2 || name.length > 80) errorRedirect(userId, 'invalid_name');
  if (!email) errorRedirect(userId, 'invalid_email');
  if (phone === null) errorRedirect(userId, 'invalid_phone');
  if (address.length > 300) errorRedirect(userId, 'invalid_address');
  if (!ROLES.has(role)) errorRedirect(userId, 'invalid_role');

  // Admin tidak boleh menurunkan perannya sendiri (mencegah penguncian akses).
  if (target.id === admin.id && role !== 'admin') errorRedirect(userId, 'self_role');
  // Admin terakhir tidak boleh diturunkan menjadi pengguna biasa.
  if (target.role === 'admin' && role !== 'admin' && (await activeAdminCount()) <= 1) {
    errorRedirect(userId, 'last_admin');
  }

  // Email harus unik di antara akun yang masih aktif.
  const [duplicates] = await execute(
    'SELECT id FROM users WHERE email = ? AND id <> ? AND deleted_at IS NULL LIMIT 1',
    [email, userId]
  );
  if (duplicates && duplicates.length > 0) errorRedirect(userId, 'email_taken');

  // Password baru bersifat opsional. Jika diisi, berlaku kebijakan kuat.
  const newPassword = String(formData.get('newPassword') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');
  let passwordHash = null;

  if (newPassword || confirmPassword) {
    if (newPassword !== confirmPassword) errorRedirect(userId, 'password_mismatch');
    const check = validatePassword(newPassword, email);
    if (!check.valid) errorRedirect(userId, 'weak_password');
    if (await bcrypt.compare(newPassword, target.password_hash)) {
      errorRedirect(userId, 'same_password');
    }
    passwordHash = await bcrypt.hash(newPassword, 12);
  }

  try {
    const sets = ['name = ?', 'email = ?', 'phone = ?', 'address = ?', 'role = ?'];
    const params = [name, email, phone || null, address, role];
    if (passwordHash) {
      sets.push('password_hash = ?');
      params.push(passwordHash);
    }
    params.push(userId);

    await execute(`UPDATE users SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`, params);

    if (passwordHash) {
      // Cabut seluruh sesi akun ini tanpa mengganggu sesi admin yang sedang aktif.
      await revokeUserSessions(userId);
    }

    const headerStore = await headers();
    await logActivity('admin_user_update', {
      request: { headers: headerStore },
      userId: admin.id,
      description: `Akun ${email} diperbarui${passwordHash ? ' (password diganti)' : ''}`,
      path: `/admin/pengguna/${userId}`,
      method: 'POST',
    });
  } catch (err) {
    console.error('Gagal memperbarui pengguna:', err.message);
    errorRedirect(userId, 'db_error');
  }

  revalidateUserPaths(userId);
  redirect(`/admin/pengguna/${userId}?saved=1`);
}

export async function deleteUser(formData) {
  const admin = await getAdminUser();
  if (!admin) errorRedirect(null, 'forbidden');

  const userId = String(formData.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) errorRedirect(null, 'not_found');

  const target = await loadTarget(userId);
  if (!target || target.deleted_at) errorRedirect(null, 'not_found');
  if (target.id === admin.id) errorRedirect(userId, 'self_delete');
  if (target.role === 'admin' && (await activeAdminCount()) <= 1) {
    errorRedirect(userId, 'last_admin');
  }

  // Anonimisasi: email placeholder memakai UUID agar tetap unik.
  const anonymizedName = 'Pengguna Dihapus';
  const anonymizedEmail = `deleted-${userId}@invalid.local`;

  let connection;
  try {
    const pool = getPool();
    connection = await pool.getConnection();
    await connection.beginTransaction();

    await connection.execute(
      `UPDATE users
       SET name = ?, email = ?, phone = NULL, address = '', role = 'user', deleted_at = UTC_TIMESTAMP()
       WHERE id = ? AND deleted_at IS NULL`,
      [anonymizedName, anonymizedEmail, userId]
    );
    await connection.execute('DELETE FROM sessions WHERE user_id = ?', [userId]);
    await connection.execute('DELETE FROM password_resets WHERE user_id = ?', [userId]);

    await connection.commit();
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Gagal menghapus pengguna:', err.message);
    errorRedirect(userId, 'db_error');
  } finally {
    if (connection) connection.release();
  }

  const headerStore = await headers();
  const ip = getIp({ headers: headerStore });
  await logActivity('admin_user_delete', {
    request: { headers: headerStore },
    userId: admin.id,
    description: `Akun ${target.email} dihapus (anonimisasi)`,
    path: `/admin/pengguna/${userId}`,
    method: 'POST',
  });
  await logEvent('user_deleted', { ip, userId: admin.id, detail: `user:${userId.slice(0, 8)}` });

  revalidateUserPaths(userId);
  redirect('/admin/pengguna?deleted=1');
}
