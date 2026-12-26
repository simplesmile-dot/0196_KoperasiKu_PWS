const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, RefreshToken } = require('../models');
const HttpError = require('../middleware/httpError');
const { ok, pick, tanggal } = require('../services/util');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const hashPassword = (p) => {
  if (typeof p !== 'string' || p.length < 8) throw new HttpError(400, 'Kata sandi minimal 8 karakter');
  return bcrypt.hash(p, 10);
};
async function tokens(user) {
  const refreshToken = crypto.randomBytes(48).toString('hex');
  await RefreshToken.create({ userId: user.id, tokenHash: sha(refreshToken), expiresAt: new Date(Date.now() + 7 * 864e5) });
  const accessToken = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  return { accessToken, refreshToken };
}
const revokeAll = (userId) => RefreshToken.update({ revokedAt: new Date() }, { where: { userId, revokedAt: null } });

async function register(req, res) {
  const data = pick(req.body, ['nama', 'email', 'noHp', 'alamat', 'nik', 'tanggalLahir']);
  if (!data.nik) throw new HttpError(400, 'NIK wajib diisi');
  tanggal(data.tanggalLahir, 'tanggalLahir');
  if (req.body.password !== req.body.konfirmasiPassword) throw new HttpError(400, 'Konfirmasi kata sandi tidak sama');
  const user = await User.create({ ...data, passwordHash: await hashPassword(req.body.password) });
  await user.update({ nomorAnggota: `KP-${String(user.id).padStart(4, '0')}` });
  ok(res, { id: user.id, nomorAnggota: user.nomorAnggota, status: user.status }, 201);
}

async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Email dan kata sandi wajib diisi');
  const user = await User.scope('rahasia').findOne({ where: { email } });
  if (!user) throw new HttpError(401, 'Email atau kata sandi salah');
  if (user.dikunciSampai > new Date()) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    await user.increment('gagalLogin');
    await user.reload();
    if (user.gagalLogin >= 5) await user.update({ gagalLogin: 0, dikunciSampai: new Date(Date.now() + 15 * 6e4) });
    throw new HttpError(401, 'Email atau kata sandi salah');
  }
  if (user.status !== 'aktif') throw new HttpError(403, `Akun berstatus ${user.status}. Hubungi Pengurus.`);
  await user.update({ gagalLogin: 0, dikunciSampai: null });
  ok(res, { ...(await tokens(user)), user: { id: user.id, nama: user.nama, role: user.role } });
}

async function refresh(req, res) {
  const where = { tokenHash: sha(req.body?.refreshToken), revokedAt: null };
  const old = await RefreshToken.findOne({ where, include: 'user' });
  if (!old || old.expiresAt < new Date() || old.user.status !== 'aktif') throw new HttpError(401, 'Refresh token tidak valid');
  const [count] = await RefreshToken.update({ revokedAt: new Date() }, { where }); // rotasi, hanya sekali pakai
  if (!count) throw new HttpError(401, 'Refresh token tidak valid');
  ok(res, await tokens(old.user));
}

async function logout(req, res) {
  await RefreshToken.update({ revokedAt: new Date() }, { where: { userId: req.user.id, tokenHash: sha(req.body?.refreshToken) } });
  ok(res, null);
}

const profile = (req, res) => ok(res, req.user);
async function updateProfile(req, res) {
  ok(res, await req.user.update(pick(req.body, ['nama', 'noHp', 'alamat'])));
}
async function password(req, res) {
  const user = await User.scope('rahasia').findByPk(req.user.id);
  if (!(await bcrypt.compare(String(req.body?.passwordLama), user.passwordHash))) throw new HttpError(400, 'Kata sandi lama salah');
  await user.update({ passwordHash: await hashPassword(req.body.passwordBaru) });
  await revokeAll(user.id);
  ok(res, null);
}

module.exports = { register, login, refresh, logout, profile, updateProfile, password, hashPassword, revokeAll };
