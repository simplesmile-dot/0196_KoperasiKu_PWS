const bcrypt = require('bcryptjs');
const { db, User, Jenis, Simpanan } = require('./models');
const { today } = require('./services/util');

(async () => {
  await db.sync();
  const akun = async (email, password, data) => {
    const [u, baru] = await User.findOrCreate({ where: { email }, defaults: { ...data, status: 'aktif', tanggalBergabung: today(), passwordHash: await bcrypt.hash(password, 10) } });
    return { u, baru };
  };
  const { u: pengurus } = await akun(process.env.ADMIN_EMAIL || 'pengurus@koperasiku.test', process.env.ADMIN_PASSWORD || 'pengurus123',
    { nama: 'Pengurus Koperasi', role: 'pengurus', noHp: '081200000001', alamat: 'Yogyakarta' });
  const jenis = [];
  for (const [kode, nama, nominalBawaan, dapatDitarik] of [['POKOK', 'Simpanan Pokok', 500000, false], ['WAJIB', 'Simpanan Wajib', 100000, false], ['SUKARELA', 'Simpanan Sukarela', null, true]]) {
    jenis.push((await Jenis.findOrCreate({ where: { kode }, defaults: { nama, nominalBawaan, dapatDitarik } }))[0]);
  }
  if (process.env.SEED_DEMO !== 'false') {
    const { u, baru } = await akun('anggota@koperasiku.test', 'anggota123',
      { nama: 'Asep Sunandar', noHp: '081200000002', alamat: 'Bantul', nik: '3402000000000001', tanggalLahir: '2000-01-01' });
    if (baru) {
      await u.update({ nomorAnggota: `KP-${String(u.id).padStart(4, '0')}` });
      await Simpanan.create({ userId: u.id, jenisId: jenis[0].id, dicatatOleh: pengurus.id, tipe: 'setor', jumlah: 500000, tanggal: today() });
    }
  }
  console.log('Database siap');
  await db.close();
})().catch((e) => { console.error(e); process.exit(1); });
