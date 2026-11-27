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

async function columnExists(connection, table, column) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS total FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows[0].total > 0;
}

async function indexExists(connection, table, indexName) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS total FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, indexName]
  );
  return rows[0].total > 0;
}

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
    console.log('OK: Database terhubung. Menjalankan migrasi dasbor admin...');

    // 1. Kolom role pada tabel users.
    if (!(await columnExists(connection, 'users', 'role'))) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'"
      );
      console.log('  + kolom users.role ditambahkan');
    } else {
      console.log('  = kolom users.role sudah ada');
    }

    if (!(await indexExists(connection, 'users', 'idx_users_role'))) {
      await connection.query('ALTER TABLE users ADD INDEX idx_users_role (role)');
      console.log('  + indeks users.idx_users_role ditambahkan');
    }

    // 1b. Kolom deleted_at untuk penghapusan akun secara aman (anonimisasi).
    if (!(await columnExists(connection, 'users', 'deleted_at'))) {
      await connection.query('ALTER TABLE users ADD COLUMN deleted_at DATETIME NULL');
      console.log('  + kolom users.deleted_at ditambahkan');
    } else {
      console.log('  = kolom users.deleted_at sudah ada');
    }

    if (!(await indexExists(connection, 'users', 'idx_users_deleted'))) {
      await connection.query('ALTER TABLE users ADD INDEX idx_users_deleted (deleted_at)');
      console.log('  + indeks users.idx_users_deleted ditambahkan');
    }

    // 2. Tabel activity_logs.
    await connection.query(
      `CREATE TABLE IF NOT EXISTS activity_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id CHAR(36) NULL,
        action VARCHAR(40) NOT NULL,
        description VARCHAR(255) NULL,
        ip VARCHAR(64) NULL,
        method VARCHAR(10) NULL,
        path VARCHAR(255) NULL,
        user_agent VARCHAR(255) NULL,
        created_at DATETIME NOT NULL,
        INDEX idx_activity_created (created_at),
        INDEX idx_activity_user (user_id, created_at),
        INDEX idx_activity_ip (ip, created_at),
        INDEX idx_activity_action (action, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
    );
    console.log('  = tabel activity_logs siap');

    // 3. Tabel product_overrides (edit produk dari dasbor admin).
    await connection.query(
      `CREATE TABLE IF NOT EXISTS product_overrides (
        product_id INT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        price INT NOT NULL,
        stock INT NOT NULL DEFAULT 0,
        description VARCHAR(1000) NOT NULL,
        image VARCHAR(500) NOT NULL,
        unit VARCHAR(20) NOT NULL,
        farmer VARCHAR(100) NOT NULL,
        featured TINYINT(1) NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        updated_by CHAR(36) NULL,
        updated_at DATETIME NOT NULL,
        INDEX idx_product_active (is_active),
        INDEX idx_product_updated (updated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
    );
    console.log('  = tabel product_overrides siap');

    // 4. Indeks IP untuk security_events (mempercepat halaman log IP).
    if (!(await indexExists(connection, 'security_events', 'idx_events_ip'))) {
      await connection.query(
        'ALTER TABLE security_events ADD INDEX idx_events_ip (ip, created_at)'
      );
      console.log('  + indeks security_events.idx_events_ip ditambahkan');
    }

    console.log('Migrasi selesai.');
  } catch (err) {
    console.error(`GAGAL migrasi: ${err.code || ''} ${err.message}`);
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

main();
