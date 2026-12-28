// Uji alur utama. Jalankan server dan seed dulu, lalu: npm test (memakai database pengujian, data akan bertambah)
const assert = require('assert');
const base = `http://localhost:${process.env.PORT || 3000}/api`;
let jumlahCek = 0;

async function call(method, path, token, body, expected = 200) {
  const form = body instanceof FormData;
  const res = await fetch(base + path, {
    method, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !form && { 'Content-Type': 'application/json' }) },
    body: form ? body : body && JSON.stringify(body),
  });
  const text = await res.text();
  assert.strictEqual(res.status, expected, `${method} ${path} -> ${res.status} ${text}`);
  jumlahCek++;
  return res.headers.get('content-type').includes('json') ? JSON.parse(text).data : text;
}

(async () => {
  const uniq = String(Date.now());
  const admin = await call('POST', '/auth/login', null, { email: 'pengurus@koperasiku.test', password: 'pengurus123' });
  const P = admin.accessToken;
  const akun = { nama: 'Uji', email: `uji${uniq}@mail.com`, password: 'rahasia123', konfirmasiPassword: 'rahasia123', noHp: '08', alamat: 'Jogja', nik: uniq.padStart(16, '1'), tanggalLahir: '2001-02-03' };
  const { id } = await call('POST', '/auth/register', null, akun, 201);
  await call('POST', '/auth/login', null, akun, 403);
  await call('PATCH', `/anggota/${id}/status`, P, { status: 'aktif' });
  const sesi = await call('POST', '/auth/login', null, akun);
  const baru = await call('POST', '/auth/refresh', null, { refreshToken: sesi.refreshToken });
  await call('POST', '/auth/refresh', null, { refreshToken: sesi.refreshToken }, 401);
  const A = baru.accessToken;
  await call('GET', '/anggota', A, null, 403);
  await call('GET', '/anggota?search=uji&status=aktif', P);
  await call('GET', `/anggota/${id}`, P);
  await call('PUT', `/anggota/${id}`, P, { nama: 'Uji Ubah' });

  const j = await call('POST', '/jenis-simpanan', P, { kode: uniq.slice(-9), nama: 'Uji', dapatDitarik: true }, 201);
  await call('GET', '/jenis-simpanan?search=uji', P);
  await call('PUT', `/jenis-simpanan/${j.id}`, P, { nama: 'Uji 2' });
  const s = await call('POST', '/simpanan', P, { userId: id, jenisId: j.id, tipe: 'setor', jumlah: 1000000 }, 201);
  await call('POST', '/simpanan', P, { userId: id, jenisId: j.id, tipe: 'tarik', jumlah: 2000000 }, 422);
  await call('PUT', `/simpanan/${s.id}`, P, { jumlah: 1200000 });
  await call('GET', '/simpanan?search=uji&tipe=setor&dari=2020-01-01', A);
  await call('GET', '/simpanan/saldo', A);
  await call('DELETE', `/jenis-simpanan/${j.id}`, P, null, 409);
  await call('DELETE', `/anggota/${id}`, P, null, 409);

  await call('POST', '/pinjaman', A, { jumlah: 9000000, tenor: 3, tujuan: 'x' }, 422);
  const p = await call('POST', '/pinjaman', A, { jumlah: 1000000, tenor: 3, tujuan: 'Modal' }, 201);
  await call('POST', '/pinjaman', A, { jumlah: 1000, tenor: 1, tujuan: 'x' }, 409);
  await call('PUT', `/pinjaman/${p.id}`, A, { tujuan: 'Modal usaha' });
  await call('GET', '/pinjaman?search=PJ', P);
  await call('PATCH', `/pinjaman/${p.id}/setujui`, P, { bungaPersen: 1.5 });
  await call('DELETE', `/pinjaman/${p.id}`, P, null, 409);
  const detail = await call('GET', `/pinjaman/${p.id}`, A);
  assert.deepStrictEqual(detail.angsuran.map((x) => x.total), [348333, 348333, 348334]);

  const [a1, a2, a3] = detail.angsuran;
  const bukti = () => { const f = new FormData(); f.append('bukti', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'b.png'); return f; };
  await call('POST', `/angsuran/${a1.id}/bayar`, A, bukti());
  await call('GET', `/angsuran/${a1.id}/bukti`, A);
  await call('PATCH', `/angsuran/${a1.id}/verifikasi`, P, { terima: false, catatan: 'Buram' });
  await call('POST', `/angsuran/${a1.id}/bayar`, A, bukti());
  await call('PATCH', `/angsuran/${a1.id}/verifikasi`, P, { terima: true });
  await call('POST', `/angsuran/${a2.id}/tunai`, P);
  await call('POST', `/angsuran/${a3.id}/tunai`, P);
  assert.strictEqual((await call('GET', `/pinjaman/${p.id}`, P)).status, 'lunas');
  await call('DELETE', `/angsuran/${a3.id}/pembayaran`, P);
  await call('GET', `/angsuran?search=uji&status=lunas`, A);
  await call('GET', `/angsuran/${a2.id}`, P);
  const info = await call('POST', '/pengumuman', P, { judul: `Uji ${uniq}`, isi: 'Isi', status: 'draf' }, 201);
  await call('GET', `/pengumuman/${info.id}`, A, null, 404);
  await call('POST', '/pengumuman', A, { judul: 'x', isi: 'x' }, 403);
  await call('PUT', `/pengumuman/${info.id}`, P, { status: 'terbit' });
  await call('GET', `/pengumuman?search=${uniq}`, A);
  await call('GET', `/pengumuman/${info.id}`, A);
  await call('DELETE', `/pengumuman/${info.id}`, P);
  await call('GET', '/dashboard', P);
  await call('GET', '/dashboard', A);
  await call('GET', '/laporan/simpanan?format=csv', A);
  await call('GET', '/laporan/pinjaman?dari=2020-01-01', P);
  await call('PUT', '/profile', A, { nama: 'Profil Baru' });
  await call('PUT', '/profile/password', A, { passwordLama: 'rahasia123', passwordBaru: 'rahasia456' });
  await call('POST', '/auth/refresh', null, { refreshToken: baru.refreshToken }, 401);
  console.log(`LULUS: ${jumlahCek} permintaan sesuai harapan`);
})().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
