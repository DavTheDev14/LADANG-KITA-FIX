import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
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

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[key] = next;
      i += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const name = String(args.name || 'Admin Ladang Kita').slice(0, 80);
  const email = String(args.email || 'admin@ladangkita.id').trim().toLowerCase();
  const password = String(args.password || '');

  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
    console.error('GAGAL: format email tidak valid. Contoh:');
    console.error('  npm run admin:create -- --email admin@ladangkita.id --password "PasswordKuat123"');
    process.exit(1);
  }

  if (password.length < 8 || password.length > 72) {
    console.error('GAGAL: password wajib 8-72 karakter. Contoh:');
    console.error('  npm run admin:create -- --email admin@ladangkita.id --password "PasswordKuat123"');
    process.exit(1);
  }

  const config = buildDbConfig();
  if (!config) {
    console.error('GAGAL: konfigurasi database belum lengkap.');
    process.exit(1);
  }

  console.log(`Target: ${describeDbTarget(config)}`);
  let connection;
  try {
    connection = await mysql.createConnection(config);

    const [columns] = await connection.query(
      `SELECT COUNT(*) AS total FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'role'`
    );
    if (columns[0].total === 0) {
      console.error('GAGAL: kolom users.role belum ada. Jalankan "npm run db:migrate" terlebih dahulu.');
      process.exit(1);
    }

    const [existing] = await connection.query('SELECT id, name, email FROM users WHERE email = ? LIMIT 1', [
      email,
    ]);

    const passwordHash = await bcrypt.hash(password, 12);

    if (existing.length > 0) {
      await connection.query(
        "UPDATE users SET role = 'admin', password_hash = ?, name = ? WHERE email = ?",
        [passwordHash, name, email]
      );
      console.log(`OK: Akun ${email} dijadikan admin dan password diperbarui.`);
    } else {
      const userId = crypto.randomUUID();
      await connection.query(
        `INSERT INTO users (id, name, email, phone, address, password_hash, role, created_at)
         VALUES (?, ?, ?, NULL, '', ?, 'admin', UTC_TIMESTAMP())`,
        [userId, name, email, passwordHash]
      );
      console.log(`OK: Akun admin baru dibuat: ${email}`);
    }

    console.log('Silakan masuk di /login lalu buka /admin.');
  } catch (err) {
    console.error(`GAGAL: ${err.code || ''} ${err.message}`);
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

main();
