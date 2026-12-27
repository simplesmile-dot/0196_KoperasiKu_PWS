// Bukti disimpan di Supabase Storage (bucket privat). Tanpa konfigurasi Supabase, disimpan lokal untuk pengembangan.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const HttpError = require('../middleware/httpError');

const { SUPABASE_URL: url, SUPABASE_SERVICE_KEY: key, SUPABASE_BUCKET: bucket = 'bukti' } = process.env;
const dir = path.join(__dirname, '../../uploads');
const api = async (route, options = {}) => {
  const res = await fetch(`${url}/storage/v1/${route}`, { ...options, headers: { Authorization: `Bearer ${key}`, apikey: key, ...options.headers } });
  if (!res.ok) throw new Error(`Supabase Storage: ${res.status} ${await res.text()}`);
  return res.json();
};

exports.save = async (file) => {
  if (!file) return null;
  const png = file.buffer.subarray(0, 4).toString('hex') === '89504e47';
  const jpg = file.buffer.subarray(0, 3).toString('hex') === 'ffd8ff';
  if (!png && !jpg) throw new HttpError(400, 'Bukti harus berupa gambar JPG atau PNG');
  const name = `${crypto.randomUUID()}.${png ? 'png' : 'jpg'}`;
  if (url) await api(`object/${bucket}/${name}`, { method: 'POST', headers: { 'Content-Type': png ? 'image/png' : 'image/jpeg' }, body: file.buffer });
  else if (process.env.VERCEL) throw new Error('Supabase Storage belum dikonfigurasi');
  else { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(path.join(dir, name), file.buffer); }
  return name;
};

exports.remove = async (name) => {
  if (!name) return;
  try {
    if (url) await api(`object/${bucket}/${name}`, { method: 'DELETE' });
    else await fs.unlink(path.join(dir, name));
  } catch (e) { console.error(e.message); }
};

// Kirim bukti: signed URL (Supabase) atau berkas lokal
exports.send = async (res, name) => {
  if (!name) throw new HttpError(404, 'Bukti tidak ada');
  if (!url) return res.sendFile(path.join(dir, name));
  const { signedURL } = await api(`object/sign/${bucket}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"expiresIn":300}' });
  res.json({ success: true, data: { url: `${url}/storage/v1${signedURL}` } });
};
