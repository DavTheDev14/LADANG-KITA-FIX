import crypto from 'node:crypto';
import { execute } from './db';

/**
 * Mengembalikan respons JSON dengan header Cache-Control: no-store
 */
export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    },
  });
}

/**
 * Memeriksa Origin/Sec-Fetch-Site untuk mencegah CSRF pada POST/PATCH/DELETE
 */
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');

  if (origin) {
    try {
      const originUrl = new URL(origin);

      // Tolak skema selain http/https (mis. "null", file:, chrome-extension:).
      if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
        return false;
      }

      // Host request saat ini + host situs resmi yang dikonfigurasi.
      const allowedHosts = new Set();
      if (host) allowedHosts.add(host);
      try {
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
        if (siteUrl) allowedHosts.add(new URL(siteUrl).host);
      } catch {
        // Konfigurasi situs tidak valid, abaikan.
      }

      return allowedHosts.has(originUrl.host);
    } catch {
      return false;
    }
  }

  // Jika tidak ada header Origin, periksa sec-fetch-site
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && !['same-origin', 'none'].includes(secFetchSite)) {
    return false;
  }

  return true;
}

/**
 * Membaca JSON body secara aman dengan batas ukuran maksimum (default 10KB)
 */
export async function readJson(request, maxBytes = 10000) {
  try {
    // Hanya terima JSON. Ini menutup celah CSRF lewat form text/plain dan
    // memastikan body tidak diproses sebagai format lain.
    const contentType = request.headers.get('content-type') || '';
    if (!/^application\/json\b/i.test(contentType)) {
      return null;
    }

    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > maxBytes) {
      return null;
    }

    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      return null;
    }

    if (!text.trim()) {
      return null;
    }

    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Membersihkan input teks: hapus karakter kontrol, hilangkan < dan >, potong panjang
 */
export function clean(str, max = 255) {
  if (typeof str !== 'string') return '';
  return str
    // Normalisasi unicode agar karakter "mirip" (fullwidth <, dsb) tidak lolos.
    .normalize('NFKC')
    .replace(/[\x00-\x1F\x7F]/g, '')
    // Buang karakter pembentuk tag HTML. Output React tetap di-escape,
    // ini lapisan pertahanan tambahan (defense in depth).
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, max);
}

/**
 * Normalisasi dan validasi email
 */
export function normalizeEmail(email) {
  if (typeof email !== 'string') return null;
  const cleaned = email.trim().toLowerCase();
  if (cleaned.length === 0 || cleaned.length > 191) return null;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(cleaned)) return null;
  return cleaned;
}

/**
 * Normalisasi dan validasi nomor telepon Indonesia
 */
export function normalizePhone(phone) {
  if (!phone || typeof phone !== 'string') return '';
  const compact = phone.replace(/[\s().-]/g, '').trim();
  if (!compact) return '';

  let normalized = compact;
  if (normalized.startsWith('0')) {
    normalized = '+62' + normalized.slice(1);
  } else if (normalized.startsWith('62')) {
    normalized = '+' + normalized;
  } else if (!normalized.startsWith('+62')) {
    normalized = '+62' + normalized;
  }

  if (/^\+62[0-9]{8,13}$/.test(normalized)) {
    return normalized;
  }
  return null;
}

/**
 * Validasi kebijakan password
 * 8-72 byte, mengandung huruf dan angka, tidak boleh sama dengan email
 */
export function validatePassword(password, email = '') {
  if (typeof password !== 'string') {
    return { valid: false, error: 'Password wajib diisi.' };
  }

  const byteLength = Buffer.byteLength(password, 'utf8');
  if (byteLength < 8 || byteLength > 72) {
    return { valid: false, error: 'Password harus memiliki panjang 8 hingga 72 karakter.' };
  }

  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, error: 'Password harus mengandung kombinasi huruf dan angka.' };
  }

  if (email && password.toLowerCase() === email.toLowerCase()) {
    return { valid: false, error: 'Password tidak boleh sama dengan alamat email.' };
  }

  return { valid: true };
}

/**
 * Hash SHA-256
 */
export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/**
 * Mengambil secret OTP. Jika OTP_SECRET belum diisi, gunakan secret acak
 * per-proses (bukan string hardcoded) agar OTP tidak bisa dipalsukan dengan
 * secret publik. Di production, secret kosong berarti OTP lama hangus saat restart.
 */
let ephemeralOtpSecret = null;
export function getOtpSecret() {
  const configured = (process.env.OTP_SECRET || '').trim();
  if (configured.length >= 16) return configured;

  if (!ephemeralOtpSecret) {
    ephemeralOtpSecret = crypto.randomBytes(32).toString('hex');
    if (process.env.NODE_ENV === 'production') {
      console.error('PERINGATAN: OTP_SECRET belum diisi. Memakai secret acak sementara.');
    }
  }
  return ephemeralOtpSecret;
}

/**
 * HMAC-SHA256 untuk OTP
 */
export function hmac(code) {
  return crypto.createHmac('sha256', getOtpSecret()).update(String(code)).digest('hex');
}

/**
 * Mengambil client IP. Header proxy HANYA dipercaya bila TRUST_PROXY=true
 * atau berjalan di platform yang memang menetapkannya (Netlify/Vercel).
 * Ini mencegah penyerang memalsukan header untuk melewati rate limit.
 */
export function getIp(request) {
  const trustProxy =
    process.env.TRUST_PROXY === 'true' ||
    Boolean(process.env.NETLIFY) ||
    Boolean(process.env.VERCEL);

  const sanitize = (value) => {
    const ip = String(value || '').trim().slice(0, 64);
    // Hanya karakter yang mungkin ada pada IPv4/IPv6.
    return /^[0-9a-fA-F:.]+$/.test(ip) ? ip : '';
  };

  if (trustProxy) {
    const nfIp = sanitize(request.headers.get('x-nf-client-connection-ip'));
    if (nfIp) return nfIp;

    const xRealIp = sanitize(request.headers.get('x-real-ip'));
    if (xRealIp) return xRealIp;

    const xForwardedFor = request.headers.get('x-forwarded-for');
    if (xForwardedFor) {
      // Entri pertama adalah IP klien asli pada proxy standar.
      const first = sanitize(xForwardedFor.split(',')[0]);
      if (first) return first;
    }
  }

  return 'local';
}

/**
 * Memeriksa apakah suatu bucket rate limit ter-throttle
 */
export async function isThrottled(bucket, maxAttempts, windowSec) {
  try {
    const sec = Number.isInteger(windowSec) ? windowSec : 900;
    const [rows] = await execute(
      `SELECT COUNT(*) as count FROM auth_attempts WHERE bucket = ? AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${sec} SECOND)`,
      [bucket]
    );
    const count = rows && rows[0] ? rows[0].count : 0;
    return count >= maxAttempts;
  } catch (err) {
    // Jika DB bermasalah saat cek throttle, jangan crash alur build/dev tapi catat
    console.error('Peringatan: Gagal memeriksa rate limit:', err.message);
    return false;
  }
}

/**
 * Mencatat percobaan aksi pada bucket rate limit
 */
export async function recordAttempt(bucket) {
  try {
    await execute('INSERT INTO auth_attempts (bucket, created_at) VALUES (?, UTC_TIMESTAMP())', [bucket]);

    // Bersihkan catatan lama sesekali agar tabel tidak tumbuh tanpa batas.
    if (Math.random() < 0.02) {
      await execute('DELETE FROM auth_attempts WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)');
    }
  } catch (err) {
    console.error('Peringatan: Gagal mencatat rate limit attempt:', err.message);
  }
}

/**
 * Menghapus catatan percobaan setelah sukses (misal login berhasil)
 */
export async function clearAttempts(bucket) {
  try {
    await execute('DELETE FROM auth_attempts WHERE bucket = ?', [bucket]);
  } catch (err) {
    console.error('Peringatan: Gagal menghapus rate limit bucket:', err.message);
  }
}

/**
 * Memastikan parameter redirect URL aman (mencegah open redirect)
 * Hanya path internal yang diawali '/', bukan '//', tanpa '\' atau ':'
 */
export function safeNextPath(next) {
  if (typeof next !== 'string') return '/';
  const trimmed = next.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('\\') &&
    !trimmed.includes(':')
  ) {
    return trimmed;
  }
  return '/';
}
