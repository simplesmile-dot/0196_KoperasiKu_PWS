# KoperasiKu API

Web service simpan pinjam koperasi: Express, PostgreSQL, Sequelize, JWT + refresh token, bcrypt, Multer, Supabase Storage, Swagger.
Halaman di `/` hanya alat uji tambahan (tema ungu, mode terang dan gelap). Dokumentasi API ada di `/api-docs`.

## Menjalankan di komputer
1. Siapkan PostgreSQL: `docker compose up -d`, atau buat user dan database `koperasiku` secara manual.
2. `npm install`
3. Salin `.env.example` menjadi `.env`, lalu ganti `JWT_ACCESS_SECRET`.
4. `npm run db:seed`
5. `npm run dev`, lalu buka http://localhost:3000

| Akun awal (ganti untuk produksi) | Kata sandi |
|---|---|
| pengurus@koperasiku.test | pengurus123 |
| anggota@koperasiku.test | anggota123 |

Uji otomatis: biarkan server menyala, lalu `npm test` di terminal lain. Uji ini menambah data, jadi jangan dijalankan pada database produksi.

## Deploy (Supabase + Vercel)
1. Supabase: buat project, buat bucket **privat** bernama `bukti`.
2. Di `.env` lokal isi `DATABASE_URL` (Transaction pooler, port 6543), `DB_SSL=true`, `ADMIN_PASSWORD` baru, `SEED_DEMO=false`, lalu `npm run db:seed`.
3. Vercel: import repo, isi `DATABASE_URL`, `DB_SSL`, `JWT_ACCESS_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (service role, rahasia), `SUPABASE_BUCKET`.

## Progres mingguan
| Tanggal (2026) | Fitur | Status |
|---|---|---|
| 21-23 Desember | SRS, ERD, Use Case, backend, halaman uji | Selesai |
| 24 Desember | Deploy Vercel dan Supabase | Selesai |
| 25-28 Desember | Unggah bertahap ke GitHub | Selesai |

## Link
- Vercel: https://koperasiku-0196.vercel.app/
- Swagger: https://koperasiku-0196.vercel.app/api-docs
- ERD: https://drive.google.com/drive/folders/1TPLBz4fWhHeywfmrGwVsBSEEB0S6SdBP?usp=sharing
- Use Case: https://drive.google.com/drive/folders/1TPLBz4fWhHeywfmrGwVsBSEEB0S6SdBP?usp=sharing
