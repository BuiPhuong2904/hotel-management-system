const bcrypt = require('bcryptjs');

// Chỉ lấy DDL và ba danh mục từ baseline. Không sao chép tài khoản hoặc lịch sử local.
function cloudStatements(sql) {
  const statements = sql.replace(/^--.*$/gm, '').split(/;\s*(?:\n|$)/).map(s => s.trim());
  const tables = statements.filter(s => /^CREATE TABLE /i.test(s));
  const reference = ['Settings', 'RoomTypes', 'Services'].map(name => {
    const statement = statements.find(s => s.startsWith(`INSERT INTO ${name} `));
    if (!statement) throw new Error(`Thiếu dữ liệu danh mục ${name}`);
    return statement;
  });
  if (!tables.length || [...tables, ...reference].some(s => s.includes(';'))) {
    throw new Error('Cấu trúc SQL baseline không được hỗ trợ');
  }
  return { tables, reference };
}

async function demoUsers(env) {
  const roles = ['Admin', 'Staff', 'Customer'];
  const passwords = roles.map(role => env[`DEMO_${role.toUpperCase()}_PASSWORD`]);
  if (passwords.some(p => !p || p.trim().length < 12 || Buffer.byteLength(p) > 72)
      || new Set(passwords).size !== roles.length) {
    throw new Error('Cần 3 mật khẩu DEMO_*_PASSWORD khác nhau, tối thiểu 12 ký tự và tối đa 72 byte');
  }
  return Promise.all(roles.map(async (role, i) => [
    `demo_${role.toLowerCase()}`, await bcrypt.hash(passwords[i], 12),
    role, `Demo ${role}`, `090000000${i + 1}`,
  ]));
}

async function seedCloud(conn, reference, users) {
  await conn.beginTransaction();
  try {
    for (const statement of reference) await conn.query(statement);
    const rooms = ['A', 'B', 'C'].flatMap((type, floor) =>
      Array.from({ length: floor === 0 ? 4 : 3 }, (_, i) => [String((floor + 1) * 100 + i + 1), type])
    );
    await conn.query('INSERT INTO Rooms (RoomNumber, RoomTypeID) VALUES ?', [rooms]);
    await conn.query('INSERT INTO Users (Username, PasswordHash, Role, FullName, Phone) VALUES ?', [users]);
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  }
}

module.exports = { cloudStatements, demoUsers, seedCloud };
