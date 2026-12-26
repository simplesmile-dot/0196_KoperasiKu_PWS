const jwt = require('jsonwebtoken');
const { User } = require('../models');
const HttpError = require('./httpError');

exports.authenticate = async (req, res, next) => {
  let payload;
  try { payload = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), process.env.JWT_ACCESS_SECRET); }
  catch { throw new HttpError(401, 'Token tidak valid atau kedaluwarsa'); }
  req.user = await User.findByPk(payload.id);
  if (!req.user || req.user.status !== 'aktif') throw new HttpError(401, 'Akun tidak aktif');
  next();
};

exports.role = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'Akses ditolak');
  next();
};
