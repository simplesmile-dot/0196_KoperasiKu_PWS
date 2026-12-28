const router = require('express').Router();
const { authenticate, role } = require('../middleware/auth');
const upload = require('../middleware/upload');
const list = require('./list');
// require ditulis satu per satu agar semua controller ikut ter-bundle di Vercel
const controllers = {
  auth: require('../controllers/auth'), anggota: require('../controllers/anggota'), jenis: require('../controllers/jenis'),
  simpanan: require('../controllers/simpanan'), pinjaman: require('../controllers/pinjaman'),
  angsuran: require('../controllers/angsuran'), laporan: require('../controllers/laporan'),
  pengumuman: require('../controllers/pengumuman'),
};

for (const [method, path, access, handler, opts = {}] of list) {
  const [name, fn] = handler.split('.');
  const guard = access === 'publik' ? [] : [authenticate, ...(access === 'semua' ? [] : [role(access)])];
  router[method](path, ...guard, ...(opts.file ? [upload] : []), controllers[name][fn]);
}
module.exports = router;
