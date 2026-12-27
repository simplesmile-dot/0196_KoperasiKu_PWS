const { User, Pinjaman } = require('../models');
const HttpError = require('../middleware/httpError');
const { ok, pick, find, list, saldo, today } = require('../services/util');
const { hashPassword, revokeAll } = require('./auth');

const FIELDS = ['nama', 'email', 'noHp', 'alamat', 'nik', 'tanggalLahir', 'tanggalBergabung', 'status'];
const anggota = async (id) => {
  const u = await find(User, id);
  if (u.role !== 'anggota') throw new HttpError(404, 'Anggota tidak ditemukan');
  return u;
};

exports.list = (req, res) => list(req, res, User, { where: { role: 'anggota' }, search: ['nama', 'nomorAnggota', 'email'], filters: ['status'] });
exports.get = async (req, res) => {
  const u = await anggota(req.params.id);
  const pinjamanBerjalan = await Pinjaman.count({ where: { userId: u.id, status: 'disetujui' } });
  ok(res, { ...u.toJSON(), totalSaldo: await saldo(u.id), pinjamanBerjalan });
};
exports.create = async (req, res) => {
  const data = pick(req.body, FIELDS);
  const u = await User.create({ status: 'aktif', tanggalBergabung: today(), ...data, passwordHash: await hashPassword(req.body?.password) });
  await u.update({ nomorAnggota: `KP-${String(u.id).padStart(4, '0')}` });
  ok(res, await anggota(u.id), 201);
};
exports.update = async (req, res) => {
  const u = await anggota(req.params.id);
  const data = pick(req.body, FIELDS);
  if (data.status === 'aktif' && !u.tanggalBergabung) data.tanggalBergabung ??= today();
  await u.update(data);
  if (u.status !== 'aktif') await revokeAll(u.id);
  ok(res, u);
};
exports.status = async (req, res) => {
  if (!req.body?.status) throw new HttpError(400, 'status wajib diisi');
  req.body = { status: req.body.status };
  await exports.update(req, res);
};
exports.remove = async (req, res) => {
  await (await anggota(req.params.id)).destroy(); // ditolak FK bila sudah punya transaksi
  ok(res, null);
};
