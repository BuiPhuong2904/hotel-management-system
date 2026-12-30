const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { databaseOptions, isLocal } = require('../../config/database');
const { cloudStatements, demoUsers } = require('../../scripts/cloudDemo');

test('local MySQL vẫn dùng mặc định và không bắt buộc TLS', () => {
  const options = databaseOptions({});
  assert.equal(options.database, 'Hotel_Management');
  assert.equal(options.ssl, undefined);
  assert.ok(isLocal(options));
  assert.equal(isLocal(databaseOptions({ DB_HOST: 'db.example' })), false);
});

test('Vercel và TiDB không được hạ cấp TLS', () => {
  const config = {
    DB_HOST: 'example.tidbcloud.com', DB_USER: 'demo', DB_PASSWORD: 'placeholder', DB_NAME: 'demo',
  };
  assert.throws(() => databaseOptions(config), /DB_SSL/);
  assert.throws(() => databaseOptions({ VERCEL: '1', DB_SSL: 'false' }), /DB_SSL/);
  assert.throws(() => databaseOptions({ DB_SSL: 'true' }), /DB_HOST/);
  const options = databaseOptions({ ...config, DB_SSL: 'true', DB_PORT: '4000' });
  assert.deepEqual(options.ssl, { rejectUnauthorized: true, verifyIdentity: true });
  assert.equal(options.port, 4000);
});

test('baseline cloud không nhập tài khoản và lịch sử local', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../../database/Hotel_Management.sql'), 'utf8');
  const { tables, reference } = cloudStatements(sql);
  assert.equal(tables.length, 10);
  assert.ok(tables.every(stmt => stmt.startsWith('CREATE TABLE ')));
  assert.deepEqual(reference.map(stmt => stmt.split(' ')[2]), ['Settings', 'RoomTypes', 'Services']);
  assert.doesNotMatch([...tables, ...reference].join('\n'), /INSERT INTO (Users|Bookings|Invoices|RoomGuests)/i);
});

test('từ chối thiếu hoặc trùng mật khẩu demo', async () => {
  await assert.rejects(demoUsers({}), /DEMO_/);
  const same = 'sample-only-1234';
  await assert.rejects(demoUsers({
    DEMO_ADMIN_PASSWORD: same, DEMO_STAFF_PASSWORD: same, DEMO_CUSTOMER_PASSWORD: same,
  }), /DEMO_/);
});
