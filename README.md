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

## Catatan Login Admin di Vercel / Netlify / Firebase Hosting
Login admin sekarang **otomatis menggunakan Firebase Google Sign-In** saat di-deploy di hosting statis (Vercel, Netlify, Cloudflare Pages, atau Firebase Hosting) tanpa memerlukan server backend:
1. Akun Google pertama yang masuk akan otomatis dikunci sebagai pemilik admin di Firestore (`meta/admin_owner`).
2. Pastikan domain publik Anda (contoh: `ra-2.vercel.app`) ditambahkan di **Firebase Console → Authentication → Settings → Authorized domains** agar popup login Google diizinkan.

Jika dijalankan di lingkungan server Node.js / AI Studio, login username/password (`/api/admin/*`) juga tetap tersedia dengan environment variable opsional `ADMIN_USERNAME`, `ADMIN_PASSWORD`, dan `SESSION_SECRET`.
