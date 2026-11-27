/**
 * Uji serangan keamanan (penetration smoke test) untuk Ladang Kita.
 *
 * Jalankan server lebih dulu, misalnya:
 *   npm run build && npm run start -- -p 3100
 *   $env:TRUST_PROXY='true'; $env:TEST_URL='http://localhost:3100'; npm run check:attack
 *
 * TRUST_PROXY=true di server uji diperlukan agar header X-Forwarded-For dipakai
 * untuk memisahkan bucket rate limit antar-kasus. Di production, aktifkan
 * TRUST_PROXY hanya jika berada di belakang reverse proxy tepercaya.
 */

const BASE_URL = (process.env.TEST_URL || 'http://localhost:3100').replace(/\/$/, '');
const results = [];
let ipCounter = 1;

function nextIp() {
  const n = ipCounter++;
  return `10.20.${Math.floor(n / 250) % 250}.${(n % 250) + 1}`;
}

function check(name, passed, detail = '') {
  results.push({ name, passed, detail });
  console.log(`[${passed ? 'LULUS' : 'GAGAL'}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function request(path, { method = 'GET', body, cookie, ip = nextIp(), contentType = 'application/json', origin } = {}) {
  const headers = { 'X-Forwarded-For': ip };
  if (body !== undefined) headers['Content-Type'] = contentType;
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    redirect: 'manual',
  });

  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // bukan JSON
  }
  return { response, status: response.status, text, json, headers: response.headers };
}

async function register(label) {
  const email = `atk_${label}_${Date.now()}_${Math.floor(Math.random() * 1e6)}@example.com`;
  const password = 'AttackTest123!';
  const res = await request('/api/auth/register', {
    method: 'POST',
    body: { name: `Attack ${label}`, email, password, phone: '081234567890' },
    ip: nextIp(),
  });
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  return { email, password, cookie, res };
}

function containsSqlLeak(text) {
  return /SQL syntax|ER_PARSE_ERROR|mysql_|You have an error in your SQL|Sequelize|stack trace|at Object\./i.test(text);
}

async function main() {
  console.log(`\n=== UJI SERANGAN KEAMANAN LADANG KITA (${BASE_URL}) ===\n`);

  // 1. Header keamanan & penyembunyian teknologi server
  {
    const res = await request('/');
    const h = res.headers;
    const ok =
      h.get('x-content-type-options') === 'nosniff' &&
      h.get('x-frame-options') === 'DENY' &&
      !h.get('x-powered-by') &&
      Boolean(h.get('referrer-policy')) &&
      Boolean(h.get('permissions-policy')) &&
      Boolean(h.get('content-security-policy') || h.get('content-security-policy-report-only'));
    check('Header keamanan lengkap dan X-Powered-By tidak bocor', ok, `status=${res.status}`);
  }

  // 2. SQL injection di endpoint publik (katalog & auth)
  {
    const payloads = [
      "/api/reviews?productId=1%27%20OR%20%271%27%3D%271",
      "/api/reviews?productId=1%20UNION%20SELECT%20password_hash%20FROM%20users--",
      "/api/order-status?order_id=LK-1234567890-aaaaaaaa%27%20OR%201%3D1--",
    ];
    let allSafe = true;
    const details = [];
    for (const path of payloads) {
      const res = await request(path);
      const safe = res.status < 500 && !containsSqlLeak(res.text);
      details.push(`${res.status}`);
      if (!safe) allSafe = false;
    }
    check('Payload SQL injection ditolak tanpa error SQL bocor', allSafe, details.join(','));
  }

  // 3. SQL injection pada login & register
  {
    const res1 = await request('/api/auth/login', {
      method: 'POST',
      body: { email: "admin' OR '1'='1", password: "x' OR '1'='1" },
    });
    const res2 = await request('/api/auth/register', {
      method: 'POST',
      body: { name: "x' OR 1=1--", email: "x' OR 1=1--@a.com", password: 'Password123', phone: '08123456789' },
    });
    const res3 = await request('/api/auth/forgot', {
      method: 'POST',
      body: { email: "a@b.com' OR 1=1--" },
    });
    const ok =
      [res1, res2, res3].every((r) => r.status < 500 && !containsSqlLeak(r.text)) &&
      res1.status === 400 &&
      res2.status === 400;
    check('SQL injection login/register/forgot ditolak', ok, `${res1.status},${res2.status},${res3.status}`);
  }

  // 4. XSS tersimpan di ulasan dibersihkan
  const userA = await register('xss');
  {
    const payload = '<img src=x onerror=alert(1)><script>alert(2)</script> Produk bagus';
    const post = await request('/api/reviews', {
      method: 'POST',
      cookie: userA.cookie,
      body: { productId: '1', rating: 5, comment: payload },
    });
    const get = await request('/api/reviews?productId=1');
    const saved = (get.json?.reviews || []).find((r) => r.userId && r.comment.includes('Produk bagus'));
    const clean = saved && !/[<>]/.test(saved.comment);
    check('XSS ulasan dibersihkan sebelum disimpan', post.status === 200 && clean, `post=${post.status}, bersih=${Boolean(clean)}`);
  }

  // 5. XSS pada nama pengguna (register) tidak tersimpan sebagai tag
  {
    const reg = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: '<svg onload=alert(1)>Petani',
        email: `xssname_${Date.now()}@example.com`,
        password: 'Password123',
        phone: '081234567891',
      },
    });
    const name = reg.json?.user?.name || '';
    check('XSS pada nama pengguna dibersihkan', reg.status < 500 && !/[<>]/.test(name), `status=${reg.status}, name=${name}`);
  }

  // 6. CSRF lintas origin
  {
    const res = await request('/api/auth/login', {
      method: 'POST',
      origin: 'https://evil.example',
      body: { email: 'a@b.com', password: 'Password123' },
    });
    check('POST lintas origin (CSRF) ditolak 403', res.status === 403, `status=${res.status}`);
  }

  // 7. Content-Type tidak valid / body kebesaran
  {
    const textPlain = await request('/api/auth/login', {
      method: 'POST',
      contentType: 'text/plain',
      body: '{"email":"a@b.com","password":"Password123"}',
    });
    const bigBody = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'a@b.com', password: 'x'.repeat(20000) },
    });
    const ok = textPlain.status === 400 && bigBody.status === 400;
    check('Body non-JSON dan body kebesaran ditolak', ok, `${textPlain.status},${bigBody.status}`);
  }

  // 8. Path traversal, dotfile, file sensitif, directory listing
  {
    const paths = [
      '/.env',
      '/.env.local',
      '/.git/config',
      '/package.json',
      '/yarn.lock',
      '/sql/schema.sql',
      '/lib/db.js',
      '/node_modules/next/package.json',
      '/%2e%2e/%2e%2e/etc/passwd',
      '/..%2f..%2fetc%2fpasswd',
      '/images/',
      '/public/',
      '/api/',
      '/.next/',
    ];
    let allBlocked = true;
    const details = [];
    for (const path of paths) {
      const res = await request(path);
      const listing = /Index of \/|Directory listing for|<title>Index of/i.test(res.text);
      const blocked = res.status === 404 || (res.status === 308 && !listing);
      if (!blocked || listing) allBlocked = false;
      details.push(`${path}:${res.status}`);
    }
    check('Dotfile, file sensitif, traversal, dan directory listing tidak dapat diakses', allBlocked, details.join(' '));
  }

  // 9. Proteksi checkout & IDOR pesanan
  {
    const noAuth = await request('/api/checkout', {
      method: 'POST',
      body: { name: 'Penerima Uji', phone: '081234567890', address: 'Jalan Uji Nomor 123', city: 'Bandung', postalCode: '40123', items: [{ id: '1', quantity: 1 }] },
    });
    const badQty = await request('/api/checkout', {
      method: 'POST',
      cookie: userA.cookie,
      body: { name: 'Penerima Uji', phone: '081234567890', address: 'Jalan Uji Nomor 123', city: 'Bandung', postalCode: '40123', items: [{ id: '1', quantity: 999 }] },
    });
    const idor = await request('/api/order-status?order_id=LK-1234567890-aaaaaaaa', { cookie: userA.cookie });
    const ok = noAuth.status === 401 && badQty.status === 400 && (idor.status === 404 || idor.status === 400);
    check('Checkout wajib login, quantity invalid ditolak, pesanan pengguna lain tidak bocor', ok, `${noAuth.status},${badQty.status},${idor.status}`);
  }

  // 10. Wishlist SQL/IDOR
  {
    const sqli = await request('/api/wishlist', {
      method: 'POST',
      cookie: userA.cookie,
      body: { productId: "1; DROP TABLE users;--" },
    });
    const noAuthDelete = await request('/api/wishlist?productId=1', { method: 'DELETE' });
    const ok = sqli.status === 400 && noAuthDelete.status === 401;
    check('Wishlist menolak productId berbahaya dan hapus tanpa login', ok, `${sqli.status},${noAuthDelete.status}`);
  }

  // 11. Rate limit login (6 percobaan salah)
  {
    const email = `rl_${Date.now()}@example.com`;
    const ip = nextIp();
    let lastStatus = 0;
    for (let i = 0; i < 6; i += 1) {
      const res = await request('/api/auth/login', {
        method: 'POST',
        ip,
        body: { email, password: 'WrongPassword123' },
      });
      lastStatus = res.status;
    }
    check('Brute-force login dibatasi (429 pada percobaan ke-6)', lastStatus === 429, `status=${lastStatus}`);
  }

  // 12. Cache & robots untuk API
  {
    const res = await request('/api/auth/me');
    const noStore = /no-store/i.test(res.headers.get('cache-control') || '');
    const noIndex = /noindex/i.test(res.headers.get('x-robots-tag') || '');
    check('Respons API no-store dan noindex', noStore && noIndex, `cache=${res.headers.get('cache-control')}, robots=${res.headers.get('x-robots-tag')}`);
  }

  // 13. Tidak ada kebocoran detail internal pada error
  {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'x@y.com', password: 'Password123', junk: { nested: true } },
    });
    const leak = /at\s+\w+\s+\(|\/workspace\/|C:\\\\|node_modules|syntaxerror/i.test(res.text);
    check('Error API tidak membocorkan stack trace/path server', !leak, `status=${res.status}`);
  }

  // 14. Cookie sesi memiliki atribut keamanan
  {
    const setCookie = userA.res.headers.get('set-cookie') || '';
    const ok = /httponly/i.test(setCookie) && /samesite=lax/i.test(setCookie) && /path=\//i.test(setCookie);
    check('Cookie sesi HttpOnly + SameSite=Lax + Path=/', ok);
  }

  // 15. Open redirect via parameter next tidak dijalankan server
  {
    const res = await request('/login?next=https://evil.example/phish');
    const ok = res.status === 200 && !/location:\s*https:\/\/evil\.example/i.test(res.text);
    check('Parameter redirect eksternal tidak dieksekusi', ok, `status=${res.status}`);
  }

  const passed = results.filter((r) => r.passed).length;
  console.log(`\n=== RINGKASAN: ${passed}/${results.length} LULUS ===\n`);
  if (passed !== results.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Uji serangan gagal dijalankan:', err);
  process.exit(1);
});
