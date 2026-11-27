import { json, sameOrigin, getIp } from '@/lib/security';
import { destroySession, getCurrentUser } from '@/lib/session';
import { logEvent } from '@/lib/audit';
import { logActivity } from '@/lib/activity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const ip = getIp(request);

  if (!sameOrigin(request)) {
    await logEvent('csrf_blocked', { ip, detail: 'Logout cross-origin blocked' });
    return json({ error: 'Akses ditolak.' }, 403);
  }

  const user = await getCurrentUser();
  await destroySession();

  if (user) {
    await logActivity('logout', {
      request,
      userId: user.id,
      description: `Keluar dari akun ${user.email}`,
      path: '/logout',
    });
  }

  return json({ success: true });
}
