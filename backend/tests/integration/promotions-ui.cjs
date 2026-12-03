// Tạo database riêng cho mỗi lần chạy; không dùng db:setup vì SQL gốc cố định tên database.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const express = require('express');
const jwt = require('jsonwebtoken');

require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });
const testDatabase = `hotel_test_${crypto.randomBytes(6).toString('hex')}`;
const testSecret = crypto.randomBytes(32).toString('hex');
let server;
let pool;
let url;
let adminToken;
let staffToken;
let customerToken;
let createdDatabase = false;

before(async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  try {
    // CREATE không dùng IF NOT EXISTS: không bao giờ sử dụng lại database có sẵn.
    await connection.query(`CREATE DATABASE \`${testDatabase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    createdDatabase = true;
    console.log(`Database test được tạo: ${testDatabase}`);
    await connection.query(`USE \`${testDatabase}\``);
    const sql = fs.readFileSync(path.join(__dirname, '../../../database/Hotel_Management.sql'), 'utf8');
    const schema = sql.replace(/^CREATE DATABASE Hotel_Management\s+CHARACTER SET utf8mb4\s+COLLATE utf8mb4_unicode_ci;\s*USE Hotel_Management;\s*/i, '');
    if (schema === sql) throw new Error('Không nhận diện được phần tạo database trong file SQL; dừng để bảo vệ database thật.');
    await connection.query(schema);
    const migrations = path.join(__dirname, '../../../database/migrations');
    for (const filename of fs.readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
      await connection.query(fs.readFileSync(path.join(migrations, filename), 'utf8'));
    }
  } finally {
    await connection.end();
  }

  // Phải đặt trước khi nạp routes/models để pool trỏ tới database test.
  process.env.DB_NAME = testDatabase;
  process.env.JWT_SECRET = testSecret;
  pool = require('../../config/db');
  const [[admin]] = await pool.query("SELECT UserID FROM Users WHERE Role = 'Admin' AND Status = 'Active' LIMIT 1");
  assert.ok(admin, 'Database mẫu phải có tài khoản Admin hoạt động');
  const [staff] = await pool.query("INSERT INTO Users (Username, PasswordHash, Role, FullName) VALUES ('test_staff', 'unused', 'Staff', 'Test Staff')");
  const [customer] = await pool.query("INSERT INTO Users (Username, PasswordHash, Role, FullName) VALUES ('test_customer', 'unused', 'Customer', 'Test Customer')");
  const token = (id) => jwt.sign({ id }, testSecret);
  adminToken = token(admin.UserID);
  staffToken = token(staff.insertId);
  customerToken = token(customer.insertId);

  const app = express();
  app.use(express.json());
  app.use(require('cors')());
  app.use('/api/v1/auth',require('../../routes/authRoutes'));
  const dist=path.resolve(__dirname,'../../../frontend/dist');
  app.use(express.static(dist));
  for(const route of ['/login','/promotions']) app.get(route,(req,res)=>res.sendFile(path.join(dist,'index.html')));
  process.env.QA_PASS=crypto.randomBytes(18).toString('hex');
  process.env.QA_STAFF_TOKEN=staffToken;
  await pool.execute('UPDATE Users SET PasswordHash=? WHERE UserID=?',[await require('bcryptjs').hash(process.env.QA_PASS,10),admin.UserID]);
  app.use('/api/v1/promotions', require('../../routes/promotionRoutes'));
  app.use('/api/v1/bookings', require('../../routes/bookingRoutes'));
  app.use('/api/v1/rooms', require('../../routes/roomRoutes'));
  app.use('/api/v1/room-types', require('../../routes/roomTypeRoutes'));
  server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    instance.on('error', reject);
  });
  url = `http://127.0.0.1:${server.address().port}/api/v1`;
  process.env.QA_WEB_URL=url.replace('/api/v1','');
  process.env.QA_API_URL=url;
});

after(async () => {
  try {
    if (server) await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  } finally {
    try {
      if (pool) await pool.end();
    } finally {
      if (createdDatabase) {
        if (!/^hotel_test_[0-9a-f]{12}$/.test(testDatabase)) throw new Error('Tên database test không hợp lệ; từ chối xóa');
        const connection = await mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          port: Number(process.env.DB_PORT || 3306),
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD,
        });
        try {
          await connection.query(`DROP DATABASE \`${testDatabase}\``);
          console.log(`Đã xóa database test: ${testDatabase}`);
        } finally {
          await connection.end();
        }
      }
    }
  }
});

test('accept 5.4',async()=>console.log((await require('node:util').promisify(require('node:child_process').execFile)('python3',[path.resolve(__dirname,'../../../frontend/tests/promotions_ui.py')])).stdout));