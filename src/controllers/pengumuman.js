const { Pengumuman, User } = require('../models');
const HttpError = require('../middleware/httpError');
const { ok, pick, find, list, tanggal, today } = require('../services/util');

const include = [{ model: User, as: 'pembuat', attributes: ['id', 'nama'] }];
const FIELDS = ['judul', 'isi', 'tanggal', 'status'];
const data = (req) => {
  const d = pick(req.body, FIELDS);
  if (d.tanggal) tanggal(d.tanggal);
  return d;
};

// Anggota hanya melihat pengumuman yang sudah terbit
exports.list = (req, res) => list(req, res, Pengumuman, {
  include, where: req.user.role === 'anggota' ? { status: 'terbit' } : {},
  search: ['judul', 'isi'], filters: ['status'], date: 'tanggal',
});
exports.get = async (req, res) => {
  const row = await find(Pengumuman, req.params.id, { include });
  if (req.user.role === 'anggota' && row.status !== 'terbit') throw new HttpError(404, 'Data tidak ditemukan');
  ok(res, row);
};
exports.create = async (req, res) => {
  const d = data(req);
  d.tanggal ||= today();
  ok(res, await Pengumuman.create({ ...d, dibuatOleh: req.user.id }), 201);
};
exports.update = async (req, res) => ok(res, await (await find(Pengumuman, req.params.id)).update(data(req)));
exports.remove = async (req, res) => { await (await find(Pengumuman, req.params.id)).destroy(); ok(res, null); };
