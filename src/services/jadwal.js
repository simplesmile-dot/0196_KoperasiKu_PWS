// Jatuh tempo bulanan; tanggal 31 dipotong ke akhir bulan
function tambahBulan(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const akhir = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, akhir))).toISOString().slice(0, 10);
}

// Bunga flat (PNJ-06): selisih pembulatan pokok dibebankan ke angsuran terakhir
module.exports = (jumlah, tenor, bungaPersen, mulai) => {
  const pokok = Math.floor(jumlah / tenor);
  const bunga = Math.floor((jumlah * Math.round(bungaPersen * 100)) / 10000);
  return Array.from({ length: tenor }, (_, i) => {
    const p = i === tenor - 1 ? jumlah - pokok * (tenor - 1) : pokok;
    return { angsuranKe: i + 1, jatuhTempo: tambahBulan(mulai, i + 1), pokok: p, bunga, total: p + bunga };
  });
};
