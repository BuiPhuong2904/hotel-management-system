const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getSecret } = require('../middleware/auth');

// ---------- Mật khẩu ----------

const BCRYPT_ROUNDS = 12;

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);
const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

const PASSWORD_GROUPS = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789'];
const generateTemporaryPassword = (length = 12) => {
  const all = PASSWORD_GROUPS.join('');
  const chars = PASSWORD_GROUPS.map((group) => group[crypto.randomInt(group.length)]);
  while (chars.length < length) chars.push(all[crypto.randomInt(all.length)]);
  // Xáo trộn (Fisher–Yates) để 3 ký tự bắt buộc không luôn nằm đầu chuỗi
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
};

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const generateToken = () => crypto.randomBytes(32).toString('hex');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const generateOtp = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
const hashOtp = (userId, otp) =>
  crypto.createHmac('sha256', getSecret()).update(`${userId}:${otp}`).digest('hex');

const safeEqual = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

module.exports = {
  hashPassword,
  verifyPassword,
  generateTemporaryPassword,
  TOKEN_PATTERN,
  generateToken,
  hashToken,
  generateOtp,
  hashOtp,
  safeEqual,
};
