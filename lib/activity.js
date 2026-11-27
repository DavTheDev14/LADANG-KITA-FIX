import { execute } from './db';
import { clean, getIp } from './security';

/**
 * Mencatat aktivitas pengguna (log aktivitas umum).
 * Berbeda dengan security_events yang khusus kejadian keamanan,
 * activity_logs mencatat alur pemakaian normal: buka halaman, login,
 * checkout, ulasan, dan tindakan admin.
 *
 * Selalu best-effort: error tidak pernah menggagalkan request utama.
 */
export async function logActivity(
  action,
  { request = null, userId = null, description = null, path = null, method = null, userAgent = null } = {}
) {
  try {
    const cleanAction = String(action || '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 40);
    if (!cleanAction) return;

    let ip = null;
    let ua = userAgent;
    let reqMethod = method;
    let reqPath = path;

    if (request) {
      ip = getIp(request);
      if (!ua) {
        try {
          ua = request.headers.get('user-agent');
        } catch {
          ua = null;
        }
      }
      if (!reqMethod) reqMethod = request.method || null;
      if (!reqPath) {
        try {
          const url = new URL(request.url);
          reqPath = `${url.pathname}${url.search}`;
        } catch {
          reqPath = null;
        }
      }
    }

    await execute(
      `INSERT INTO activity_logs (user_id, action, description, ip, method, path, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [
        userId ? String(userId).slice(0, 36) : null,
        cleanAction,
        description ? clean(String(description), 255) : null,
        ip ? String(ip).slice(0, 64) : null,
        reqMethod ? String(reqMethod).slice(0, 10) : null,
        reqPath ? clean(String(reqPath), 255) : null,
        ua ? String(ua).slice(0, 255) : null,
      ]
    );

    // Bersihkan log lama secara berkala (~1% request), simpan 90 hari.
    if (Math.random() < 0.01) {
      await execute(
        'DELETE FROM activity_logs WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)'
      );
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Activity log warning:', err.message);
    }
  }
}
