const { db, Simpanan, Jenis, User } = require('../models');
const HttpError = require('../middleware/httpError');
const storage = require('../config/storage');
const { ok, pick, find, list, lockUser, saldo, tanggal, today } = require('../services/util');

const include = [{ model: User, as: 'anggota', attributes: ['id', 'nama', 'nomorAnggota'] }, { model: Jenis, as: 'jenis' }];
const milik = (req) => (req.user.role === 'anggota' ? { userId: req.user.id } : {});
const own = async (req) => {
  const row = await find(Simpanan, req.params.id, { include });
  if (req.user.role === 'anggota' && row.userId !== req.user.id) throw new HttpError(404, 'Data tidak ditemukan');
  return row;
};
const cekSaldo = async (userId, jenisId, t) => {
  if ((await saldo(userId, jenisId, t)) < 0) throw new HttpError(422, 'Saldo tidak mencukupi');
};

exports.list = (req, res) => list(req, res, Simpanan, {
  include, where: milik(req), search: ['$anggota.nama$', '$jenis.nama$'], filters: ['tipe', 'jenisId', 'userId'], date: 'tanggal',
});
exports.get = async (req, res) => ok(res, await own(req));
exports.bukti = async (req, res) => storage.send(res, (await own(req)).buktiPath);
exports.saldo = async (req, res) => {
  const userId = req.user.role === 'anggota' ? req.user.id : Number(req.query.userId) || 0;
  const jenis = await Jenis.findAll({ order: [['id', 'ASC']] });
  const rincian = await Promise.all(jenis.map(async (j) => ({ jenisId: j.id, nama: j.nama, saldo: await saldo(userId, j.id) })));
  ok(res, { userId, total: await saldo(userId), rincian });
};

async function save(req, row) {
  const data = pick(req.body, ['userId', 'jenisId', 'tipe', 'jumlah', 'tanggal', 'keterangan']);
  if (!row) data.tanggal ||= today();
  if (data.tanggal) tanggal(data.tanggal);
  const lama = row && { userId: row.userId, jenisId: row.jenisId, bukti: row.buktiPath };
  const next = { ...(row && row.get()), ...data };
  const bukti = await storage.save(req.file);
  try {
    const saved = await db.transaction(async (t) => {
      const ids = [...new Set([Number(next.userId), lama?.userId].filter(Boolean))].sort((a, b) => a - b);
      for (const id of ids) await lockUser(id, t);
      const user = await find(User, next.userId, { transaction: t });
      if (user.role !== 'anggota') throw new HttpError(400, 'userId bukan anggota');
      const jenis = await find(Jenis, next.jenisId, { transaction: t });
      if ((!row || jenis.id !== lama.jenisId) && jenis.status !== 'aktif') throw new HttpError(422, 'Jenis simpanan tidak aktif');
      if (next.tipe === 'tarik' && !jenis.dapatDitarik) throw new HttpError(422, 'Jenis simpanan ini tidak dapat ditarik');
      const values = { ...data, ...(bukti && { buktiPath: bukti }) };
      const result = row ? await row.update(values, { transaction: t })
        : await Simpanan.create({ ...values, dicatatOleh: req.user.id }, { transaction: t });
      await cekSaldo(result.userId, result.jenisId, t);
      if (lama) await cekSaldo(lama.userId, lama.jenisId, t);
      return result;
    });
    if (bukti && lama) await storage.remove(lama.bukti);
    return saved;
  } catch (e) {
    await storage.remove(bukti);
    throw e;
  }
}

exports.create = async (req, res) => ok(res, await save(req), 201);
exports.update = async (req, res) => ok(res, await save(req, await find(Simpanan, req.params.id)));
exports.remove = async (req, res) => {
  const row = await find(Simpanan, req.params.id);
  await db.transaction(async (t) => {
    await lockUser(row.userId, t);
    await row.destroy({ transaction: t });
    await cekSaldo(row.userId, row.jenisId, t);
  });
  await storage.remove(row.buktiPath);
  ok(res, null);
};
