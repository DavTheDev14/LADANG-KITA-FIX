import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { buildDbConfig, describeDbTarget } from '../lib/dbConfig.mjs';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // Abaikan
  }
}

loadEnvFile(path.join(process.cwd(), '.env.local'));
loadEnvFile(path.join(process.cwd(), '.env'));

async function main() {
  const config = buildDbConfig();
  if (!config) {
    console.error('GAGAL: DB_HOST/DB_USER/DB_PASSWORD/DB_NAME belum diisi di .env.local.');
    process.exit(1);
  }

  console.log(`Target: ${describeDbTarget(config)}`);
  let connection;
  try {
    connection = await mysql.createConnection(config);
    const [rows] = await connection.query(
      'SELECT DATABASE() AS database_name, VERSION() AS version, UTC_TIMESTAMP() AS server_time'
    );
    console.log('OK: Database terhubung.');
    console.log(rows[0]);

    const [tables] = await connection.query('SHOW TABLES');
    const names = tables.map((row) => Object.values(row)[0]);
    const required = [
      'users',
      'sessions',
      'auth_attempts',
      'password_resets',
      'orders',
      'order_items',
      'reviews',
      'wishlists',
      'security_events',
      'activity_logs',
      'product_overrides',
    ];
    const missing = required.filter((table) => !names.includes(table));
    if (missing.length > 0) {
      console.error(`GAGAL: Tabel belum lengkap, jalankan "npm run db:setup". Hilang: ${missing.join(', ')}`);
      process.exitCode = 1;
    } else {
      console.log(`OK: ${required.length} tabel utama tersedia.`);
    }
  } catch (err) {
    console.error(`GAGAL: ${err.code || ''} ${err.message}`);
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

main();
