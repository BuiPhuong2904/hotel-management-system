const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { databaseOptions, isLocal } = require('../config/database');
const { cloudStatements, demoUsers, seedCloud } = require('./cloudDemo');
const mysql = require('mysql2/promise');

const BASELINE_FILE = path.join(__dirname, '../../database/Hotel_Management.sql');
const MIGRATIONS_DIR = path.join(__dirname, '../../database/migrations');

const normalize = (text) => text.replace(/\r\n/g, '\n');
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

async function migrate(conn, cloud) {
  const [rows] = await conn.query('SELECT filename, checksum FROM schema_migrations');
  const applied = new Map(rows.map((r) => [r.filename, r.checksum]));

  const files = fs.existsSync(MIGRATIONS_DIR)
    ? fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()
    : [];

  let count = 0;
  for (const file of files) {
    const sql = normalize(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    const checksum = sha256(sql);

    if (applied.has(file)) {
      if (applied.get(file) !== checksum) {
        const message = (
          `[db] file ${file} đã bị sửa sau khi được chạy. ` +
            'Đừng sửa migration cũ, hãy tạo migration mới.'
        );
        if (cloud) throw new Error(message);
        console.warn(message);
      }
      continue;
    }

    console.log(`[db] Đang chạy migration: ${file}`);
    await conn.query(sql);
    await conn.query(
      'INSERT INTO schema_migrations (filename, checksum) VALUES (?, ?)',
      [file, checksum]
    );
    count++;
  }

  console.log(
    count > 0
      ? `[db] Đã áp dụng ${count} migration mới.`
      : '[db] Database đã ở phiên bản mới nhất.'
  );
}

async function prepareCloud(conn, database) {
  const [tables] = await conn.query('SHOW TABLES');
  if (tables.length) {
    const [marker] = await conn.query(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = ? AND table_name = 'schema_migrations' AND table_comment = 'grand-hotel-cloud'",
      [database]
    );
    if (!marker.length) throw new Error('Schema không trống hoặc chưa hoàn thành khởi tạo cloud');
    return;
  }
  const { tables: ddl, reference } = cloudStatements(fs.readFileSync(BASELINE_FILE, 'utf8'));
  const users = await demoUsers(process.env);
  for (const statement of ddl) await conn.query(statement);
  await seedCloud(conn, reference, users);
}

async function setupDatabase({ reset = false, cloud = false } = {}) {
  const options = databaseOptions();
  const { database, ...connection } = options;
  if (!/^[a-zA-Z0-9_]+$/.test(database)) throw new Error('DB_NAME không hợp lệ');
  if (process.env.VERCEL) throw new Error('Chỉ chạy migration từ máy quản trị');
  if (cloud && (!options.ssl || reset)) throw new Error('Cloud yêu cầu DB_SSL=true và không cho phép reset');
  if (!cloud && !isLocal(options)) throw new Error('Dùng db:setup:cloud cho kết nối từ xa');

  const conn = await mysql.createConnection({ ...connection, multipleStatements: true });
  try {
    const [lock] = await conn.query("SELECT GET_LOCK('hotel_migrations', 30) AS ok");
    if (Number(lock[0].ok) !== 1) throw new Error('Không lấy được khóa migration');
    try {
      const [dbs] = await conn.query('SHOW DATABASES');
      const found = dbs.find(d => d.Database.toLowerCase() === database.toLowerCase());
      const name = found?.Database || database;
      if (reset && database !== 'Hotel_Management') throw new Error('Chỉ reset được Hotel_Management local');
      if (found && reset) await conn.query('DROP DATABASE ??', [name]);
      if (cloud) {
        if (!found) await conn.query('CREATE DATABASE ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', [name]);
        await conn.query('USE ??', [name]);
        await prepareCloud(conn, name);
      } else {
        if (!found || reset) {
          if (database !== 'Hotel_Management') throw new Error('SQL local yêu cầu DB_NAME=Hotel_Management');
          await conn.query(fs.readFileSync(BASELINE_FILE, 'utf8'));
        }
        await conn.query('USE ??', [name]);
      }

      await conn.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          filename VARCHAR(255) PRIMARY KEY,
          checksum CHAR(64) NOT NULL,
          applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB ${cloud ? "COMMENT='grand-hotel-cloud'" : ''}`);
      await migrate(conn, cloud);
    } finally {
      const [result] = await conn.query("SELECT RELEASE_LOCK('hotel_migrations') AS ok");
      if (Number(result[0].ok) !== 1) throw new Error('Không giải phóng được khóa migration');
    }
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  setupDatabase({ cloud: process.argv.includes('--cloud'), reset: process.argv.includes('--reset') }).catch((err) => {
    console.error('[db] Lỗi:', err.message);
    process.exit(1);
  });
}

module.exports = { setupDatabase };
