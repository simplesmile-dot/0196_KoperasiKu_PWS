// [method, path, akses, controller.fungsi, {contoh body, file}] dipakai oleh router dan Swagger
const P = 'pengurus', A = 'anggota', S = 'semua', U = 'publik';
const anggota = { nama: 'Siti', email: 'siti@mail.com', password: 'rahasia123', noHp: '0812', alamat: 'Bantul', nik: '3402000000000009', tanggalLahir: '2000-01-31' };
const jenis = { kode: 'HARIRAYA', nama: 'Simpanan Hari Raya', nominalBawaan: 50000, dapatDitarik: true };
const simpanan = { userId: 2, jenisId: 3, tipe: 'setor', jumlah: 100000, tanggal: '2026-12-22', keterangan: 'Setoran' };
const pinjaman = { jumlah: 1000000, tenor: 10, tujuan: 'Modal usaha' };
const crud = (base, name, access, body, file) => [
  ['get', base, access, `${name}.list`], ['get', `${base}/:id`, access, `${name}.get`],
  ['post', base, access, `${name}.create`, { body, file }], ['put', `${base}/:id`, access, `${name}.update`, { body, file }],
  ['delete', `${base}/:id`, access, `${name}.remove`],
];

module.exports = [
  ['post', '/auth/register', U, 'auth.register', { body: { ...anggota, konfirmasiPassword: 'rahasia123' } }],
  ['post', '/auth/login', U, 'auth.login', { body: { email: 'pengurus@koperasiku.test', password: 'pengurus123' } }],
  ['post', '/auth/refresh', U, 'auth.refresh', { body: { refreshToken: '' } }],
  ['post', '/auth/logout', S, 'auth.logout', { body: { refreshToken: '' } }],
  ['get', '/profile', S, 'auth.profile'],
  ['put', '/profile', S, 'auth.updateProfile', { body: { nama: 'Nama Baru' } }],
  ['put', '/profile/password', S, 'auth.password', { body: { passwordLama: '', passwordBaru: '' } }],
  ...crud('/anggota', 'anggota', P, anggota),
  ['patch', '/anggota/:id/status', P, 'anggota.status', { body: { status: 'aktif' } }],
  ...crud('/jenis-simpanan', 'jenis', P, jenis),
  ['get', '/simpanan/saldo', S, 'simpanan.saldo'],
  ['get', '/simpanan', S, 'simpanan.list'],
  ['get', '/simpanan/:id', S, 'simpanan.get'],
  ['get', '/simpanan/:id/bukti', S, 'simpanan.bukti'],
  ['post', '/simpanan', P, 'simpanan.create', { body: simpanan, file: true }],
  ['put', '/simpanan/:id', P, 'simpanan.update', { body: simpanan, file: true }],
  ['delete', '/simpanan/:id', P, 'simpanan.remove'],
  ['get', '/pinjaman', S, 'pinjaman.list'],
  ['get', '/pinjaman/:id', S, 'pinjaman.get'],
  ['post', '/pinjaman', A, 'pinjaman.create', { body: pinjaman }],
  ['put', '/pinjaman/:id', A, 'pinjaman.update', { body: pinjaman }],
  ['delete', '/pinjaman/:id', S, 'pinjaman.remove'],
  ['patch', '/pinjaman/:id/setujui', P, 'pinjaman.setujui', { body: { bungaPersen: 1.5 } }],
  ['patch', '/pinjaman/:id/tolak', P, 'pinjaman.tolak', { body: { catatan: 'Alasan' } }],
  ['get', '/angsuran', S, 'angsuran.list'],
  ['get', '/angsuran/:id', S, 'angsuran.get'],
  ['get', '/angsuran/:id/bukti', S, 'angsuran.bukti'],
  ['post', '/angsuran/:id/bayar', A, 'angsuran.bayar', { body: {}, file: true }],
  ['post', '/angsuran/:id/tunai', P, 'angsuran.tunai'],
  ['patch', '/angsuran/:id/verifikasi', P, 'angsuran.verifikasi', { body: { terima: true, catatan: '' } }],
  ['delete', '/angsuran/:id/pembayaran', P, 'angsuran.hapus'],
  ['get', '/pengumuman', S, 'pengumuman.list'],
  ['get', '/pengumuman/:id', S, 'pengumuman.get'],
  ['post', '/pengumuman', P, 'pengumuman.create', { body: { judul: 'Rapat Anggota', isi: 'Sabtu pukul 09.00', tanggal: '2026-12-26', status: 'terbit' } }],
  ['put', '/pengumuman/:id', P, 'pengumuman.update', { body: { judul: 'Rapat Anggota Tahunan' } }],
  ['delete', '/pengumuman/:id', P, 'pengumuman.remove'],
  ['get', '/dashboard', S, 'laporan.dashboard'],
  ['get', '/laporan/simpanan', S, 'laporan.simpanan'],
  ['get', '/laporan/pinjaman', P, 'laporan.pinjaman'],
];
