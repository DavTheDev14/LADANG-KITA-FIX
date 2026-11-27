import { NextResponse } from 'next/server';

/**
 * Header keamanan dasar yang dipasang untuk SEMUA respons (halaman, API,
 * maupun aset). next.config.mjs juga memasang header ini; middleware menjadi
 * lapisan kedua agar tetap ada pada respons redirect/error.
 */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'X-Download-Options': 'noopen',
  'Origin-Agent-Cluster': '?1',
};

function applySecurityHeaders(response) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

/**
 * Mendeteksi percobaan path traversal, akses file sensitif, dotfile,
 * dan pola directory listing. Semua dijawab 404 agar penyerang tidak
 * mendapat informasi apakah file benar-benar ada.
 */
function isBlockedPath(pathname) {
  if (!pathname) return true;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
    // Decode ganda untuk menangkap bypass seperti %252e%252e (..).
    if (decoded.includes('%')) {
      decoded = decodeURIComponent(decoded);
    }
  } catch {
    // Percent-encoding rusak (mis. %00, %2e%2e) -> tolak.
    return true;
  }

  const lower = decoded.toLowerCase();

  if (lower.includes('\0')) return true;
  if (lower.includes('..')) return true;
  // Backslash dinormalisasi sebagian server menjadi slash; tolak untuk aman.
  if (lower.includes('\\')) return true;

  // Dotfile/dot-directory. /.well-known/ tetap diizinkan.
  if (lower.includes('/.') && !lower.startsWith('/.well-known/')) return true;
  if (lower.startsWith('/.')) return true;

  const BLOCKED_PREFIXES = [
    '/.git',
    '/.env',
    '/.env.local',
    '/.git/config',
    '/package.json',
    '/package-lock.json',
    '/yarn.lock',
    '/pnpm-lock.yaml',
    '/sql/',
    '/scripts/',
    '/lib/',
    '/data/',
    '/app/',
    '/components/',
    '/backup',
    '/backups',
    '/database',
    '/dump',
    '/phpmyadmin',
    '/server-status',
    '/server-info',
    '/wp-admin',
    '/wp-login',
    '/vendor/',
    '/composer.json',
    '/composer.lock',
    '/public/',
    '/config/',
    '/config.json',
    '/.htaccess',
    '/web.config',
    '/.aws',
    '/.ssh',
    '/.npmrc',
    '/.well-known/../',
  ];

  return BLOCKED_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(prefix));
}

export function proxy(request) {
  const { pathname } = request.nextUrl;

  // 1. Blokir akses file/folder sensitif dan path traversal.
  if (isBlockedPath(pathname)) {
    return applySecurityHeaders(
      new NextResponse('Not Found', {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      })
    );
  }

  // 2. Lindungi halaman checkout (validasi sesi tetap dilakukan server-side).
  if (pathname === '/checkout' || pathname.startsWith('/checkout/')) {
    const token =
      request.cookies.get('__Host-lk_session')?.value ||
      request.cookies.get('lk_session')?.value;

    if (!token) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }
  }

  // 3. Area admin butuh sesi. Pemeriksaan peran admin dilakukan di layout server.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const token =
      request.cookies.get('__Host-lk_session')?.value ||
      request.cookies.get('lk_session')?.value;

    if (!token) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }
  }

  const response = NextResponse.next();
  applySecurityHeaders(response);

  // Jangan pernah cache respons API di browser/proxy.
  if (pathname.startsWith('/api/')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  }

  // Area admin tidak boleh diindeks mesin pencari maupun di-cache.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, private');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }

  return response;
}

export const config = {
  // Jalankan untuk semua path kecuali aset build Next.js dan favicon.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};