const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Cùng cấu hình TLS cho pool của API và kết nối chạy migration.
function databaseOptions(env = process.env) {
  const tls = (env.DB_SSL || 'false').trim().toLowerCase();
  if (!['true', 'false'].includes(tls)) throw new Error('DB_SSL phải là true hoặc false');
  const host = env.DB_HOST || 'localhost';
  if ((env.VERCEL || /\.tidbcloud\.com$/i.test(host)) && tls !== 'true') {
    throw new Error('Kết nối Vercel/TiDB Cloud yêu cầu DB_SSL=true');
  }
  if (tls === 'true') {
    for (const key of ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']) {
      if (!env[key]) throw new Error('Thiếu ' + key + ' cho kết nối TLS');
    }
  }
  const port = Number(env.DB_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('DB_PORT không hợp lệ');
  return {
    host, port,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD,
    database: env.DB_NAME || 'Hotel_Management',
    charset: 'utf8mb4',
    ssl: tls === 'true' ? { rejectUnauthorized: true, verifyIdentity: true } : undefined,
  };
}

const isLocal = ({ host, ssl }) => !ssl && ['localhost', '127.0.0.1', '::1'].includes(host);

module.exports = { databaseOptions, isLocal };
