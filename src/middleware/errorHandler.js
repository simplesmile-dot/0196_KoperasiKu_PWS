module.exports = (err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.message;
  if (err.name === 'SequelizeUniqueConstraintError') [status, message] = [409, `Data sudah terdaftar: ${Object.keys(err.fields || {}).join(', ')}`];
  else if (err.name === 'SequelizeForeignKeyConstraintError') [status, message] = [409, 'Data masih dipakai atau relasi tidak valid. Nonaktifkan saja.'];
  else if (err.name === 'SequelizeValidationError') [status, message] = [400, err.errors.map((e) => `${e.path}: ${e.message}`).join('; ')];
  else if (err.name === 'SequelizeDatabaseError') [status, message] = [400, 'Format data tidak valid'];
  else if (err.name === 'MulterError') [status, message] = [400, 'Berkas maksimal 2 MB pada field "bukti"'];
  if (status >= 500) { console.error(err); message = 'Terjadi kesalahan server'; }
  res.status(status).json({ success: false, message });
};
