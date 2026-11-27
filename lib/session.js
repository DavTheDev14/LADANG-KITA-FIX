import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { execute } from './db';
import { sha256 } from './security';

const COOKIE_NAME = process.env.NODE_ENV === 'production' ? '__Host-lk_session' : 'lk_session';

/**
 * Membersihkan sesi kedaluwarsa secara acak (~2% peluang setiap request)
 */
async function maybePurgeExpiredSessions() {
  if (Math.random() < 0.02) {
    try {
      await execute('DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP()');
    } catch {
      // Abaikan kegagalan pembersihan background
    }
  }
}

/**
 * Membuat sesi baru dan menyimpan cookie HttpOnly.
 *
 * - remember = true (30 hari) untuk pengguna biasa, false (12 jam).
 * - Sesi admin SELALU dibatasi maksimal 12 jam, apa pun pilihan "remember".
 * - Sesi lama dihapus lebih dulu (rotasi sesi) untuk mencegah session fixation.
 *
 * @param {string} userId
 * @param {boolean} remember
 * @param {{ isAdmin?: boolean }} options
 */
export async function createSession(userId, remember = true, { isAdmin = false } = {}) {
  await maybePurgeExpiredSessions();

  const cookieStore = await cookies();

  // Rotasi sesi: buang token lama bila pemanggil sudah punya sesi.
  const existingToken =
    cookieStore.get(COOKIE_NAME)?.value ||
    cookieStore.get('lk_session')?.value ||
    cookieStore.get('__Host-lk_session')?.value;
  if (existingToken) {
    try {
      await execute('DELETE FROM sessions WHERE token_hash = ?', [sha256(existingToken)]);
    } catch {
      // Abaikan kegagalan rotasi; sesi baru tetap dibuat.
    }
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256(token);
  const hours = isAdmin ? 12 : remember ? 720 : 12; // admin 12 jam; user 30 hari / 12 jam

  await execute(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${hours} HOUR), UTC_TIMESTAMP())`,
    [tokenHash, userId]
  );

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };

  if (isAdmin) {
    cookieOptions.maxAge = 12 * 60 * 60; // 12 jam
  } else if (remember) {
    cookieOptions.maxAge = 30 * 24 * 60 * 60; // 30 hari
  }

  cookieStore.set(COOKIE_NAME, token, cookieOptions);
  return token;
}

/**
 * Mengambil pengguna yang sedang login berdasarkan cookie sesi
 */
export async function getCurrentUser() {
  await maybePurgeExpiredSessions();

  const cookieStore = await cookies();
  const token =
    cookieStore.get(COOKIE_NAME)?.value ||
    cookieStore.get('lk_session')?.value ||
    cookieStore.get('__Host-lk_session')?.value;

  if (!token) return null;

  try {
    const tokenHash = sha256(token);
    const [rows] = await execute(
      `SELECT u.id, u.name, u.email, u.phone, u.address, u.role, u.created_at
       FROM sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()
         AND u.deleted_at IS NULL
       LIMIT 1`,
      [tokenHash]
    );

    if (!rows || rows.length === 0) {
      return null;
    }

    const row = rows[0];
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone || '',
      address: row.address || '',
      role: row.role || 'user',
      createdAt: row.created_at,
    };
  } catch (err) {
    console.error('Error saat getCurrentUser:', err.message);
    return null;
  }
}

/**
 * Menghapus sesi saat ini dari database dan menghapus cookie
 */
export async function destroySession() {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(COOKIE_NAME)?.value ||
    cookieStore.get('lk_session')?.value ||
    cookieStore.get('__Host-lk_session')?.value;

  if (token) {
    try {
      const tokenHash = sha256(token);
      await execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    } catch (err) {
      console.error('Error saat destroySession:', err.message);
    }
  }

  const deleteOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  };

  try {
    cookieStore.set(COOKIE_NAME, '', deleteOptions);
    cookieStore.set('lk_session', '', deleteOptions);
    cookieStore.set('__Host-lk_session', '', deleteOptions);
  } catch {
    // Abaikan jika cookie context read-only
  }
}

/**
 * Mencabut seluruh sesi milik pengguna lain TANPA menyentuh sesi admin yang
 * sedang aktif. Dipakai saat admin mengubah password atau menghapus akun.
 */
export async function revokeUserSessions(userId) {
  try {
    await execute('DELETE FROM sessions WHERE user_id = ?', [userId]);
  } catch (err) {
    console.error('Error saat revokeUserSessions:', err.message);
  }
}

/**
 * Menghapus semua sesi milik pengguna tertentu (misalnya setelah ganti password)
 */
export async function destroyAllSessions(userId) {
  try {
    await execute('DELETE FROM sessions WHERE user_id = ?', [userId]);
  } catch (err) {
    console.error('Error saat destroyAllSessions:', err.message);
  }
  await destroySession();
}
