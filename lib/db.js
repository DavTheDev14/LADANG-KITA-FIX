import mysql from 'mysql2/promise';
import { buildDbConfig, getDbConnectionLimit } from './dbConfig.mjs';

/**
 * Mengambil atau menginisialisasi MySQL connection pool.
 * Dibuat secara lazy saat pertama kali dipanggil agar tidak melempar error saat build.
 *
 * Konfigurasi diambil dari variabel terpisah (DB_HOST, DB_PORT, DB_USER,
 * DB_PASSWORD, DB_NAME). DATABASE_URL hanya fallback opsional.
 */
export function getPool() {
  if (!globalThis.__lk_db_pool) {
    const config = buildDbConfig();

    if (!config) {
      throw new Error(
        'Konfigurasi database belum lengkap. Isi DB_HOST, DB_USER, DB_PASSWORD, dan DB_NAME di .env.local.'
      );
    }

    globalThis.__lk_db_pool = mysql.createPool({
      ...config,
      // Kembalikan DATETIME/TIMESTAMP sebagai string "YYYY-MM-DD HH:mm:ss" (UTC)
      // agar konversi zona waktu ke WIB konsisten di semua server.
      dateStrings: true,
      waitForConnections: true,
      connectionLimit: getDbConnectionLimit(),
      maxIdle: getDbConnectionLimit(),
      idleTimeout: 60000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      // Wajib false agar tidak ada multi-statement yang bisa memperluas SQL injection.
      multipleStatements: false,
    });
  }
  return globalThis.__lk_db_pool;
}

/**
 * Menjalankan prepared statement dengan pool.execute.
 * Selalu gunakan parameter binding (?) untuk nilai dari pengguna.
 */
export async function execute(sql, params = []) {
  const pool = getPool();
  return pool.execute(sql, params);
}

/**
 * Menjalankan query standar dengan pool.query.
 * Hanya untuk SQL statis tanpa input pengguna.
 */
export async function query(sql, params = []) {
  const pool = getPool();
  return pool.query(sql, params);
}

/**
 * Menguji koneksi database tanpa menyimpan status error ke klien.
 * Berguna untuk health-check dan skrip `npm run db:check`.
 */
export async function pingDatabase() {
  const pool = getPool();
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    const [rows] = await connection.query('SELECT DATABASE() AS database_name, VERSION() AS version');
    return { ok: true, ...(rows && rows[0] ? rows[0] : {}) };
  } finally {
    connection.release();
  }
}
