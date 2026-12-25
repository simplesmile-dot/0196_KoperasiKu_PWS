const { DataTypes: T } = require('sequelize');
const db = require('../config/database');

const req = (type, extra) => ({ type, allowNull: false, validate: { notEmpty: { msg: 'Field wajib diisi' } }, ...extra });
const uang = () => ({ type: T.BIGINT, allowNull: false, validate: { isInt: true, min: 1 } });
const def = (name, attrs, opts) => db.define(name, attrs, { tableName: name, underscored: true, ...opts });

const User = def('users', {
  nomorAnggota: { type: T.STRING(10), unique: true },
  nama: req(T.STRING(100)),
  email: req(T.STRING(100), { unique: true, validate: { isEmail: { msg: 'Format email salah' } } }),
  passwordHash: { type: T.STRING, allowNull: false },
  noHp: req(T.STRING(20)),
  alamat: req(T.TEXT),
  nik: { type: T.CHAR(16), unique: true, validate: { is: { args: /^\d{16}$/, msg: 'NIK harus 16 digit' } } },
  tanggalLahir: T.DATEONLY,
  tanggalBergabung: T.DATEONLY,
  role: { type: T.ENUM('pengurus', 'anggota'), allowNull: false, defaultValue: 'anggota' },
  status: { type: T.ENUM('menunggu', 'aktif', 'nonaktif'), allowNull: false, defaultValue: 'menunggu' },
  gagalLogin: { type: T.INTEGER, allowNull: false, defaultValue: 0 },
  dikunciSampai: T.DATE,
}, { defaultScope: { attributes: { exclude: ['passwordHash', 'gagalLogin', 'dikunciSampai'] } }, scopes: { rahasia: {} } });

const RefreshToken = def('refresh_tokens', { tokenHash: req(T.STRING), expiresAt: req(T.DATE), revokedAt: T.DATE });
const Jenis = def('jenis_simpanan', {
  kode: req(T.STRING(10), { unique: true }), nama: req(T.STRING(50)),
  nominalBawaan: { type: T.BIGINT, validate: { min: 0 } },
  dapatDitarik: { type: T.BOOLEAN, allowNull: false, defaultValue: false },
  status: { type: T.ENUM('aktif', 'nonaktif'), allowNull: false, defaultValue: 'aktif' },
  keterangan: T.TEXT,
});
const Simpanan = def('simpanan', {
  tipe: { type: T.ENUM('setor', 'tarik'), allowNull: false }, jumlah: uang(),
  tanggal: req(T.DATEONLY), keterangan: T.TEXT, buktiPath: T.STRING,
});
const Pinjaman = def('pinjaman', {
  nomor: { type: T.STRING(15), unique: true }, jumlah: uang(),
  tenor: { type: T.INTEGER, allowNull: false, validate: { isInt: true, min: 1, max: 36 } },
  tujuan: req(T.TEXT), bungaPersen: T.DECIMAL(5, 2),
  status: { type: T.ENUM('diajukan', 'disetujui', 'ditolak', 'lunas'), allowNull: false, defaultValue: 'diajukan' },
  catatan: T.TEXT, tanggalPengajuan: req(T.DATEONLY), tanggalKeputusan: T.DATEONLY,
});
const Angsuran = def('angsuran', {
  angsuranKe: { type: T.INTEGER, allowNull: false }, jatuhTempo: req(T.DATEONLY),
  pokok: { type: T.BIGINT, allowNull: false }, bunga: { type: T.BIGINT, allowNull: false }, total: { type: T.BIGINT, allowNull: false },
  status: { type: T.ENUM('belum_bayar', 'menunggu_verifikasi', 'lunas'), allowNull: false, defaultValue: 'belum_bayar' },
  buktiPath: T.STRING, catatan: T.TEXT, tanggalBayar: T.DATEONLY,
}, { indexes: [{ unique: true, fields: ['pinjaman_id', 'angsuran_ke'] }] });

const Pengumuman = def('pengumuman', {
  judul: req(T.STRING(150)), isi: req(T.TEXT), tanggal: req(T.DATEONLY),
  status: { type: T.ENUM('terbit', 'draf'), allowNull: false, defaultValue: 'terbit' },
});

const link = (parent, child, key, as, onDelete = 'RESTRICT', allowNull = false) => {
  const foreignKey = { name: key, allowNull };
  child.belongsTo(parent, { as, foreignKey, onDelete });
};
link(User, RefreshToken, 'userId', 'user', 'CASCADE');
link(User, Simpanan, 'userId', 'anggota');
link(User, Simpanan, 'dicatatOleh', 'pencatat');
link(Jenis, Simpanan, 'jenisId', 'jenis');
link(User, Pinjaman, 'userId', 'anggota');
link(User, Pinjaman, 'diprosesOleh', 'pemroses', 'RESTRICT', true);
link(Pinjaman, Angsuran, 'pinjamanId', 'pinjaman', 'CASCADE');
link(User, Angsuran, 'diverifikasiOleh', 'verifikator', 'RESTRICT', true);
link(User, Pengumuman, 'dibuatOleh', 'pembuat');
Pinjaman.hasMany(Angsuran, { as: 'angsuran', foreignKey: 'pinjamanId', onDelete: 'CASCADE' });

module.exports = { db, User, RefreshToken, Jenis, Simpanan, Pinjaman, Angsuran, Pengumuman };
