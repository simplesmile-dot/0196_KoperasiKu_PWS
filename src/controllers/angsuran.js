const { db, Angsuran, Pinjaman, User } = require('../models');
const HttpError = require('../middleware/httpError');
const storage = require('../config/storage');
const { ok, find, list, today } = require('../services/util');

const include = [{ model: Pinjaman, as: 'pinjaman', include: [{ model: User, as: 'anggota', attributes: ['id', 'nama'] }] }];
const view = (a) => ({ ...a.toJSON(), terlambat: a.status !== 'lunas' && a.jatuhTempo < today() });
async function own(req, options = {}) {
  const row = await find(Angsuran, req.params.id, options);
  const p = await row.getPinjaman({ transaction: options.transaction });
  if (req.user.role === 'anggota' && p.userId !== req.user.id) throw new HttpError(404, 'Data tidak ditemukan');
  return row;
}

// Ubah angsuran lalu hitung ulang status pinjaman dalam satu transaksi (PNJ-10)
const ubah = (req, fn) => db.transaction(async (t) => {
  const awal = await own(req, { transaction: t });
  const pinjaman = await Pinjaman.findByPk(awal.pinjamanId, { transaction: t, lock: t.LOCK.UPDATE });
  const row = await awal.reload({ transaction: t });
  await row.update(await fn(row), { transaction: t });
  const sisa = await Angsuran.count({ where: { pinjamanId: pinjaman.id, status: ['belum_bayar', 'menunggu_verifikasi'] }, transaction: t });
  await pinjaman.update({ status: sisa ? 'disetujui' : 'lunas' }, { transaction: t });
  return row;
});
const harus = (row, status) => {
  if (row.status !== status) throw new HttpError(409, `Status angsuran saat ini: ${row.status}`);
};

exports.list = async (req, res) => {
  const where = req.user.role === 'anggota' ? { '$pinjaman.user_id$': req.user.id } : {};
  const json = res.json.bind(res);
  res.json = (body) => json({ ...body, data: body.data?.map(view) });
  await list(req, res, Angsuran, { include, where, search: ['$pinjaman.nomor$', '$pinjaman.anggota.nama$'], filters: ['status', 'pinjamanId'], date: 'jatuhTempo' });
};
exports.get = async (req, res) => ok(res, view(await own(req, { include })));
exports.bukti = async (req, res) => storage.send(res, (await own(req)).buktiPath);

exports.bayar = async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Berkas bukti wajib diunggah');
  harus(await own(req), 'belum_bayar');
  const buktiPath = await storage.save(req.file);
  try {
    ok(res, await ubah(req, (row) => { harus(row, 'belum_bayar'); return { status: 'menunggu_verifikasi', buktiPath, catatan: null }; }));
  } catch (e) { await storage.remove(buktiPath); throw e; }
};
exports.tunai = async (req, res) => ok(res, await ubah(req, (row) => {
  harus(row, 'belum_bayar');
  return { status: 'lunas', tanggalBayar: today(), diverifikasiOleh: req.user.id, catatan: 'Pembayaran tunai' };
}));
exports.verifikasi = async (req, res) => {
  const { terima, catatan } = req.body || {};
  if (typeof terima !== 'boolean') throw new HttpError(400, 'terima harus true atau false');
  if (!terima && !String(catatan || '').trim()) throw new HttpError(400, 'Catatan penolakan wajib diisi');
  let buang;
  const row = await ubah(req, (a) => {
    harus(a, 'menunggu_verifikasi');
    if (terima) return { status: 'lunas', tanggalBayar: today(), diverifikasiOleh: req.user.id };
    buang = a.buktiPath;
    return { status: 'belum_bayar', buktiPath: null, catatan };
  });
  await storage.remove(buang);
  ok(res, row);
};
exports.hapus = async (req, res) => {
  let buang;
  const row = await ubah(req, (a) => {
    if (a.status === 'belum_bayar') throw new HttpError(409, 'Belum ada pembayaran');
    buang = a.buktiPath;
    return { status: 'belum_bayar', buktiPath: null, catatan: null, tanggalBayar: null, diverifikasiOleh: null };
  });
  await storage.remove(buang);
  ok(res, row);
};
