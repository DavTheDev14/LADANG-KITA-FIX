/**
 * Pembangun konfigurasi database yang dipakai bersama oleh runtime Next.js
 * (lib/db.js) dan skrip CLI (scripts/db-setup.mjs, scripts/db-check.mjs).
 *
 * Konfigurasi UTAMA memakai variabel terpisah supaya host, user, password, dan
 * nama database tidak tercampur dalam satu URL. Ini mencegah bug koneksi saat
 * password mengandung karakter khusus (@, :, /, #, %, dll) yang harus
 * di-encode pada DATABASE_URL.
 *
 * DATABASE_URL tetap didukung sebagai fallback opsional agar deployment lama
 * tidak langsung rusak.
 */

function toBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).trim().toLowerCase() === 'true';
}

export function buildDbConfig(env = process.env) {
  const sslEnabled = toBool(env.DB_SSL ?? env.DATABASE_SSL, false);
  const ssl = sslEnabled ? { rejectUnauthorized: false } : undefined;

  const host = String(env.DB_HOST || '').trim();
  const user = String(env.DB_USER || '').trim();
  const database = String(env.DB_NAME || '').trim();
  const password = env.DB_PASSWORD === undefined ? '' : String(env.DB_PASSWORD);
  const parsedPort = Number.parseInt(String(env.DB_PORT || '3306'), 10);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3306;

  // Jalur utama: variabel terpisah (host/user/password/name).
  if (host && user && database) {
    return {
      host,
      port,
      user,
      password,
      database,
      charset: 'utf8mb4',
      ssl,
      connectTimeout: 10000,
      multipleStatements: false,
      namedPlaceholders: false,
    };
  }

  // Fallback: URL lama. Tetap aman karena mysql2 akan mem-parse URL tersebut.
  const uri = String(env.DATABASE_URL || '').trim();
  if (uri) {
    return {
      uri,
      charset: 'utf8mb4',
      ssl,
      connectTimeout: 10000,
      multipleStatements: false,
      namedPlaceholders: false,
    };
  }

  return null;
}

/**
 * Deskripsi target koneksi tanpa membocorkan password (untuk log/CLI).
 */
export function describeDbTarget(config) {
  if (!config) return '(belum dikonfigurasi)';
  if (config.host) {
    return `${config.user}@${config.host}:${config.port}/${config.database}`;
  }
  try {
    const url = new URL(config.uri);
    return `${url.username || '(user)'}@${url.hostname}:${url.port || '3306'}/${url.pathname.replace(/^\//, '')}`;
  } catch {
    return '(DATABASE_URL tidak valid)';
  }
}

export function getDbConnectionLimit(env = process.env) {
  const parsed = Number.parseInt(String(env.DB_CONNECTION_LIMIT || '10'), 10);
  if (!Number.isInteger(parsed)) return 10;
  return Math.min(Math.max(parsed, 2), 50);
}
