# OHSE Portal (D'BEST White-Label) — Arsitektur Google Apps Script (Backend) + Vercel (Frontend)

Proyek ini memisahkan **Backend API di Google Apps Script + Google Sheets + Google Drive** (`backend-gas/`) dan **Frontend SPA + Serverless Proxy di Vercel** (`frontend-vercel/`) agar loading halaman super cepat, bebas masalah CORS, serta URL backend terlindungi lewat Environment Variable Vercel.

---

## Struktur Folder Proyek

```text
Website/
├── backend-gas/                 # <-- Upload ke Google Apps Script (JSON API Backend)
│   ├── appsscript.json
│   ├── Code.gs                  # doGet() health + doPost() JSON RPC router (20 actions)
│   ├── Database.gs              # 25 tabel Google Sheets (termasuk AppSettings & AuditLog)
│   └── Auth.gs                  # SHA-256 Auth, Captcha, Session Token, 4-Role RBAC
│
└── frontend-vercel/             # <-- Deploy ke Vercel (Frontend + Serverless Proxy)
    ├── api/
    │   └── gas.js               # Vercel Serverless Proxy (/api/gas) -> Zero CORS!
    ├── public/
    │   ├── index.html           # Landing Page + Login + App Shell 4-Role
    │   ├── css/styles.css       # Stylesheet lengkap (Landing, Login, NiceAdmin, Print Card)
    │   └── js/
    │       ├── config.js        # Konfigurasi endpoint (`/api/gas`)
    │       └── app.js           # SPA Controller via fetch('/api/gas')
    ├── package.json
    ├── vercel.json
    ├── .env.example
    └── .gitignore
```

---

## Bagian 1 — Deploy Backend di Google Apps Script (`backend-gas/`)

1. Buka [https://script.google.com](https://script.google.com) -> klik **New Project** (beri nama misal: `OHSE Backend API`).
2. Salin seluruh file di folder `backend-gas/` ke editor Apps Script:
   - `Code.gs`
   - `Database.gs`
   - `Auth.gs`
   - *(Aktifkan "Show appsscript.json manifest file" di Project Settings lalu salin `appsscript.json`)*
3. Buka `Database.gs`, pilih fungsi **`setupDatabase`** di toolbar atas, lalu klik **Run** dan berikan izin akses Google Sheets & Google Drive.
   - Otomatis membuat Spreadsheet **`D'BEST OHSE Database - PT Cemerlang Asa Mandiri`** (25 tabel) beserta data awal & 4 akun role demo.
4. *(Opsional — Direkomendasikan untuk Keamanan)*:
   - Buka **Project Settings -> Script Properties -> Add script property**:
     - Property: `GAS_API_SECRET`
     - Value: buat string acak rahasia (misal `OHSE-SECRET-2026-XYZ`)
5. Klik **Deploy -> New deployment -> Web app**:
   - **Execute as:** `Me`
   - **Who has access:** **`Anyone`** *(wajib `Anyone` agar proxy Vercel bisa mengakses endpoint JSON tanpa redirect halaman login Google)*
6. Klik **Deploy** dan **salin Web App URL** yang berakhiran `/exec`, contoh:
   `https://script.google.com/macros/s/AKfycbxxxxxxxxxxxx/exec`
   *(Anda dapat mengeceknya di browser — akan tampil JSON `{ "ok": true, "service": "... GAS JSON API Backend" }`)*

---

## Bagian 2 — Deploy Frontend di Vercel (`frontend-vercel/`)

### Opsi A: Deploy via GitHub + Dashboard Vercel (Paling Mudah)
1. Push folder `frontend-vercel/` (atau seluruh repo) ke GitHub.
2. Buka [https://vercel.com/new](https://vercel.com/new) -> Import repository Anda.
3. Jika push dari folder root, atur **Root Directory** ke **`frontend-vercel`** (biarkan Framework Preset: `Other`).
4. Pada bagian **Environment Variables**, tambahkan:
   - `GAS_WEBAPP_URL` = *(Web App URL `/exec` dari Google Apps Script di Bagian 1)*
   - `GAS_API_SECRET` = *(isi sama persis jika Anda mengaktifkannya di Script Properties GAS; kosongkan jika tidak dipakai)*
5. Klik **Deploy**!

### Opsi B: Deploy Langsung via Vercel CLI
```bash
cd frontend-vercel
vercel env add GAS_WEBAPP_URL production
vercel --prod
```

### Cek Koneksi Proxy
Setelah deploy selesai, buka `https://<domain-vercel-anda>/api/gas` di browser. Jika konfigurasi benar, Anda akan melihat:
```json
{ "ok": true, "proxy": "Vercel -> Google Apps Script Proxy", "configured": true }
```

---

## Fitur Utama & 4 Role Akses

| Role | Email Demo | Kata Sandi Awal | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@camcoal.co.id` | `Admin2026!` | Pengaturan Nama & Logo Aplikasi, Log Aktivitas, Administrasi Sistem, Manajemen Akun, Edit Profile, F.A.Q, Contact, + akses penuh |
| **Owner** | `owner@camcoal.co.id` | `Owner2026!` | Input data seluruh modul OHSE & Approval pengajuan lintas perusahaan (tanpa menu khusus Admin) |
| **Dokter** | `dokter@camcoal.co.id` | `Dokter2026!` | Dashboard Medis & Antrean Verifikasi Hasil MCU (`Fit to Work` / `Fit with Note` / `Unfit`) sebelum approval Owner |
| **Kontraktor** | `kontraktor@camcoal.co.id` | `Kontraktor2026!` | Terbatas pada pengelolaan pengajuan milik perusahaannya sendiri (MCU, Manpower, Induksi, Permit, SIMPER, Authority, Hazard, SPIP, Uji Kelayakan, PTW) tanpa tombol Approval |

> **Tips Update Backend GAS:** Setiap kali Anda mengubah kode `.gs` di Google Apps Script, gunakan **Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy** agar Web App URL (`/exec`) **tetap sama** dan tidak perlu mengubah `GAS_WEBAPP_URL` di Vercel.
