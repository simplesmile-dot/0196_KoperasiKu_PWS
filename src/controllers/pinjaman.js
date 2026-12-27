const { db, Pinjaman, Angsuran, User } = require('../models');
const HttpError = require('../middleware/httpError');
const jadwal = require('../services/jadwal');
const storage = require('../config/storage');
const { ok, pick, find, list, lockUser, saldo, today } = require('../services/util');

const PENGALI = Number(process.env.PENGALI_PLAFON) || 3;
const include = [{ model: User, as: 'anggota', attributes: ['id', 'nama', 'nomorAnggota'] }];

async function own(req, options = {}) {
  const row = await find(Pinjaman, req.params.id, options);
  if (req.user.role === 'anggota' && row.userId !== req.user.id) throw new HttpError(404, 'Data tidak ditemukan');
  return row;
}
async function cekPlafon(userId, jumlah, t) {
  const plafon = PENGALI * (await saldo(userId, null, t));
  if (Number(jumlah) > plafon) throw new HttpError(422, `Jumlah melebihi plafon Rp${plafon.toLocaleString('id-ID')}`);
}
const harusDiajukan = (row) => {
  if (row.status !== 'diajukan') throw new HttpError(409, `Pinjaman sudah ${row.status}`);
};
// Transaksi dengan baris pinjaman terkunci
const locked = (req, fn) => db.transaction(async (t) => fn(await own(req, { transaction: t, lock: t.LOCK.UPDATE }), t));

exports.list = (req, res) => list(req, res, Pinjaman, {
  include, where: req.user.role === 'anggota' ? { userId: req.user.id } : {},
  search: ['nomor', '$anggota.nama$'], filters: ['status'], date: 'tanggalPengajuan',
});
exports.get = async (req, res) => {
  const row = await own(req, { include: [...include, { model: Angsuran, as: 'angsuran' }], order: [[{ model: Angsuran, as: 'angsuran' }, 'angsuranKe', 'ASC']] });
  const sisaTagihan = row.angsuran.filter((a) => a.status !== 'lunas').reduce((n, a) => n + a.total, 0);
  ok(res, { ...row.toJSON(), sisaTagihan });
};
exports.create = async (req, res) => {
  const data = pick(req.body, ['jumlah', 'tenor', 'tujuan']);
  const userId = req.user.id;
  const row = await db.transaction(async (t) => {
    await lockUser(userId, t);
    if (await Pinjaman.count({ where: { userId, status: ['diajukan', 'disetujui'] }, transaction: t })) {
      throw new HttpError(409, 'Masih ada pinjaman yang berjalan');
    }
    await cekPlafon(userId, data.jumlah, t);
    const p = await Pinjaman.create({ ...data, userId, tanggalPengajuan: today() }, { transaction: t });
    return p.update({ nomor: `PJ-${today().slice(0, 7).replace('-', '')}-${String(p.id).padStart(4, '0')}` }, { transaction: t });
  });
  ok(res, row, 201);
};
exports.update = async (req, res) => ok(res, await locked(req, async (row, t) => {
  harusDiajukan(row);
  const data = pick(req.body, ['jumlah', 'tenor', 'tujuan']);
  if (data.jumlah !== undefined) await cekPlafon(row.userId, data.jumlah, t);
  return row.update(data, { transaction: t });
}));
exports.remove = async (req, res) => {
  await locked(req, async (row, t) => {
    const boleh = req.user.role === 'pengurus' ? ['diajukan', 'ditolak'] : ['diajukan'];
    if (!boleh.includes(row.status)) throw new HttpError(409, `Pinjaman ${row.status} tidak dapat dihapus`);
    await row.destroy({ transaction: t });
  });
  ok(res, null);
};
exports.setujui = async (req, res) => {
  const bunga = Number(req.body?.bungaPersen);
  if (req.body?.bungaPersen === undefined || req.body.bungaPersen === '' || !(bunga >= 0 && bunga <= 100)) throw new HttpError(400, 'bungaPersen harus 0 sampai 100');
  ok(res, await locked(req, async (row, t) => {
    harusDiajukan(row);
    await cekPlafon(row.userId, row.jumlah, t);
    const baris = jadwal(row.jumlah, row.tenor, bunga, today()).map((a) => ({ ...a, pinjamanId: row.id }));
    await Angsuran.bulkCreate(baris, { transaction: t });
    return row.update({ status: 'disetujui', bungaPersen: bunga, diprosesOleh: req.user.id, tanggalKeputusan: today() }, { transaction: t });
  }));
};
exports.tolak = async (req, res) => {
  const catatan = String(req.body?.catatan || '').trim();
  if (!catatan) throw new HttpError(400, 'Catatan penolakan wajib diisi');
  ok(res, await locked(req, (row, t) => {
    harusDiajukan(row);
    return row.update({ status: 'ditolak', catatan, diprosesOleh: req.user.id, tanggalKeputusan: today() }, { transaction: t });
  }));
};
