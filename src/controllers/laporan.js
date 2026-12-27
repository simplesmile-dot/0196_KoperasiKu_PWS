const { Op } = require('sequelize');
const { User, Simpanan, Jenis, Pinjaman, Angsuran } = require('../models');
const { ok, today, tanggal, saldo, sisaTagihan } = require('../services/util');

exports.dashboard = async (req, res) => {
  if (req.user.role === 'pengurus') {
    const total = async (tipe) => Number(await Simpanan.sum('jumlah', { where: { tipe } })) || 0;
    return ok(res, {
      anggotaAktif: await User.count({ where: { role: 'anggota', status: 'aktif' } }),
      totalSaldo: (await total('setor')) - (await total('tarik')),
      pinjamanBerjalan: await Pinjaman.count({ where: { status: 'disetujui' } }),
      menungguVerifikasi: await Angsuran.count({ where: { status: 'menunggu_verifikasi' } }),
      angsuranTerlambat: await Angsuran.count({ where: { status: { [Op.ne]: 'lunas' }, jatuhTempo: { [Op.lt]: today() } } }),
    });
  }
  const userId = req.user.id;
  const berikutnya = await Angsuran.findOne({
    where: { status: { [Op.ne]: 'lunas' } }, order: [['jatuhTempo', 'ASC']],
    include: [{ model: Pinjaman, as: 'pinjaman', where: { userId }, attributes: ['nomor'] }],
  });
  ok(res, { totalSaldo: await saldo(userId), sisaTagihan: await sisaTagihan(userId), angsuranBerikutnya: berikutnya });
};

// Awalan ' mencegah teks dianggap rumus oleh aplikasi spreadsheet
const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
function kirim(req, res, nama, rows) {
  if (req.query.format !== 'csv') return ok(res, rows);
  const csv = rows.length ? [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.map(cell).join(',')).join('\n') : '';
  res.attachment(`${nama}-${today()}.csv`).type('text/csv').send(csv);
}
const periode = (req, field) => {
  const { dari, sampai } = req.query;
  const range = {
    ...(dari && { [Op.gte]: tanggal(dari, 'dari') }), ...(sampai && { [Op.lte]: tanggal(sampai, 'sampai') }),
  };
  return dari || sampai ? { [field]: range } : {};
};

exports.simpanan = async (req, res) => {
  const userId = req.user.role === 'anggota' ? req.user.id : Number(req.query.userId) || null;
  const data = await Simpanan.findAll({
    where: { ...periode(req, 'tanggal'), ...(userId && { userId }) }, order: [['tanggal', 'ASC']],
    include: [{ model: User, as: 'anggota' }, { model: Jenis, as: 'jenis' }],
  });
  kirim(req, res, 'laporan-simpanan', data.map((s) => ({ tanggal: s.tanggal, anggota: s.anggota.nama, jenis: s.jenis.nama, tipe: s.tipe, jumlah: s.jumlah })));
};
exports.pinjaman = async (req, res) => {
  const data = await Angsuran.findAll({
    order: [['pinjamanId', 'ASC'], ['angsuranKe', 'ASC']],
    include: [{ model: Pinjaman, as: 'pinjaman', required: true, where: periode(req, 'tanggalPengajuan'), include: [{ model: User, as: 'anggota' }] }],
  });
  kirim(req, res, 'laporan-pinjaman', data.map((a) => ({
    nomor: a.pinjaman.nomor, anggota: a.pinjaman.anggota.nama, jumlahPinjaman: a.pinjaman.jumlah, angsuranKe: a.angsuranKe,
    jatuhTempo: a.jatuhTempo, total: a.total, status: a.status,
  })));
};
