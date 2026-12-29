# AR_2 — Aplikasi E-Commerce Real-Time

Aplikasi e-commerce AR_2 dengan katalog produk, keranjang belanja, pelacakan pesanan, alur Input · Proses · Output (IPO), stok opname, laporan keuangan, pratinjau export PDF/Excel, serta notifikasi dropdown orderan masuk di panel Admin.

## Deploy Gratis Tanpa Billing Google Cloud

### 1. Bagikan langsung lewat AI Studio (Paling Cepat)
Gunakan tombol **Share** di AI Studio untuk membagikan link aplikasi tanpa perlu setup billing.

### 2. Deploy gratis ke Vercel / Netlify (dari GitHub)
1. Klik tombol **GitHub** di AI Studio untuk menyimpan kode ke repositori GitHub Anda.
2. Buka [Vercel](https://vercel.com) atau [Netlify](https://netlify.com), login dengan GitHub, lalu pilih repositori ini.
3. Pengaturan build sudah otomatis tersedia di `vercel.json` dan `netlify.toml` (`npm run build` → folder `dist`).

### 3. Deploy gratis ke Firebase Hosting (Spark Plan)
1. Jalankan `npm run build` di komputer lokal.
2. Jalankan `npx firebase-tools login` lalu `npx firebase-tools deploy --only hosting`.
3. Konfigurasi hosting sudah tersedia di `firebase.json`.

## Catatan Keamanan Login Admin
Endpoint login admin (`/api/admin/*`) berjalan pada server Express (`server.ts`). Jika di-deploy ke hosting yang mendukung backend Node.js (seperti Render free tier / Railway), atur environment variable berikut:
- `ADMIN_USERNAME` (contoh: `herti`)
- `ADMIN_PASSWORD` (password admin Anda)
- `SESSION_SECRET` (string acak panjang untuk tanda tangan token sesi)
