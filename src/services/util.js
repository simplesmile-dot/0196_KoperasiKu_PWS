const { Op } = require('sequelize');
const { User, Simpanan, Pinjaman, Angsuran } = require('../models');
const HttpError = require('../middleware/httpError');

const ok = (res, data, status = 200, extra) => res.status(status).json({ success: true, message: 'Berhasil', data, ...extra });
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const tanggal = (s, nama = 'tanggal') => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s)) || !new Date(s).toISOString().startsWith(s)) {
    throw new HttpError(400, `${nama} harus berformat YYYY-MM-DD`);
  }
  return s;
};
const pick = (body = {}, fields) => Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f] === '' ? null : body[f]]));

async function find(Model, id, options = {}) {
  const row = await Model.findByPk(Number(id) || 0, options);
  if (!row) throw new HttpError(404, 'Data tidak ditemukan');
  return row;
}

// Daftar dengan search, filter, dan paginasi
async function list(req, res, Model, { search = [], where = {}, include = [], filters = [], date } = {}) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const and = [where];
  for (const f of filters) if (req.query[f]) and.push({ [f]: String(req.query[f]) });
  const q = req.query.search;
  if (q) and.push({ [Op.or]: search.map((f) => ({ [f]: { [Op.iLike]: `%${q}%` } })) });
  if (date && req.query.dari) and.push({ [date]: { [Op.gte]: tanggal(req.query.dari, 'dari') } });
  if (date && req.query.sampai) and.push({ [date]: { [Op.lte]: tanggal(req.query.sampai, 'sampai') } });
  const { rows, count } = await Model.findAndCountAll({
    where: { [Op.and]: and }, include, limit, offset: (page - 1) * limit, order: [['id', 'DESC']], subQuery: false,
  });
  ok(res, rows, 200, { meta: { page, limit, total: count } });
}

// Kunci baris anggota agar transaksi bersamaan tidak membuat saldo/plafon salah
const lockUser = async (id, t) => find(User, id, { transaction: t, lock: t.LOCK.UPDATE });

async function saldo(userId, jenisId, t) {
  const where = { userId, ...(jenisId && { jenisId }) };
  const setor = await Simpanan.sum('jumlah', { where: { ...where, tipe: 'setor' }, transaction: t });
  const tarik = await Simpanan.sum('jumlah', { where: { ...where, tipe: 'tarik' }, transaction: t });
  return (Number(setor) || 0) - (Number(tarik) || 0);
}

const sisaTagihan = async (userId) => Number(await Angsuran.sum('total', {
  where: { status: { [Op.ne]: 'lunas' } }, include: [{ model: Pinjaman, as: 'pinjaman', where: { userId }, attributes: [] }],
})) || 0;

module.exports = { ok, today, tanggal, pick, find, list, lockUser, saldo, sisaTagihan };
