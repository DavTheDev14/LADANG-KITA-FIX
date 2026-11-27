import { json, sameOrigin, readJson, getIp, isThrottled, recordAttempt } from '@/lib/security';
import { getCurrentUser } from '@/lib/session';
import { logActivity } from '@/lib/activity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Menerima ping kunjungan halaman dari ActivityTracker (client).
 * IP dan user-agent diambil dari header request di server, bukan dari body,
 * sehingga tidak bisa dipalsukan lewat JavaScript.
 */
export async function POST(request) {
  if (!sameOrigin(request)) {
    return json({ ok: false }, 403);
  }

  const body = await readJson(request, 2000);
  let path = body && typeof body.path === 'string' ? body.path : '';

  if (!path.startsWith('/') || path.startsWith('//') || path.length > 200) {
    return json({ ok: false }, 400);
  }
  if (path.startsWith('/api') || path.startsWith('/admin')) {
    return json({ ok: true });
  }

  // Pastikan path bersih dari karakter kontrol.
  path = path.replace(/[\x00-\x1F\x7F]/g, '').slice(0, 200);

  // Batasi jumlah ping per IP agar log tidak bisa dibanjiri (anti log-flooding).
  const ip = getIp(request);
  const bucket = `activity:ip:${ip}`;
  if (await isThrottled(bucket, 90, 60)) {
    return json({ ok: false }, 429);
  }
  await recordAttempt(bucket);

  try {
    const user = await getCurrentUser();
    await logActivity('page_view', {
      request,
      userId: user ? user.id : null,
      description: user ? `Membuka ${path}` : `Pengunjung membuka ${path}`,
      path,
      method: 'GET',
    });
  } catch {
    // Kegagalan pelacakan tidak boleh terlihat oleh pengguna.
  }

  return json({ ok: true });
}
