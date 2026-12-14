# SIPM — Sistem Informasi Pengaduan Mahasiswa Berbasis Web

> **Catatan Tugas Perkuliahan (*Disclaimer*):**
> Aplikasi web ini dibuat dan di-*deploy* sebagai **prototipe / simulasi (*dummy*)** untuk memenuhi tugas mata kuliah pengembangan perangkat lunak berbasis web. Seluruh data pengaduan, akun, dan tanggapan di dalamnya merupakan data simulasi untuk keperluan pengujian dan demonstrasi sistem.

---

## Identitas Pengembang

| No. | Nama Lengkap Mahasiswa | NPM |
| :-: | :--- | :--- |
| 1 | **[Isi Nama Lengkap]** | `[Isi NPM]` |

---

## Tautan Aplikasi Online (*Live Demo*) & Akun Pengujian

Aplikasi di-*hosting* di **GitHub Pages**, dengan backend **Google Apps Script** dan database **Google Spreadsheet**.

* **Halaman Utama / Login:** [https://ryanrachmawan02.github.io/sipm-appweb/](https://ryanrachmawan02.github.io/sipm-appweb/)
* **Repositori GitHub:** [https://github.com/ryanrachmawan02/sipm-appweb](https://github.com/ryanrachmawan02/sipm-appweb)

| Peran | Email | Kata Sandi | Hak Akses Utama |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@sipm.com` | `[ISI KATA SANDI ADMIN SAAT INI]` | Melihat semua pengaduan, menanggapi, mengubah status, data mahasiswa, laporan |
| **Mahasiswa** | *(daftar sendiri)* | *(dibuat saat mendaftar)* | Membuat pengaduan, melihat riwayat dan tanggapan |

Mahasiswa mendaftar sendiri lewat tautan **Daftar sekarang** pada halaman login.

> Gunakan **dua browser berbeda** (atau satu jendela Incognito) saat mencoba admin dan mahasiswa bersamaan, karena sesi login disimpan per browser.

---

## Deskripsi Detail Aplikasi

**SIPM** adalah aplikasi web yang memudahkan mahasiswa menyampaikan pengaduan (akademik, fasilitas, administrasi, dan lainnya) kepada pengelola kampus, serta memantau tindak lanjutnya secara daring.

### Fitur Utama Berdasarkan Peran

1. **Mahasiswa**
   * Mendaftar dan login dengan NIM, email, program studi, dan kata sandi.
   * Membuat pengaduan: judul, kategori, isi, dan lampiran opsional (JPG, PNG, atau PDF maksimal 2 MB).
   * Melihat riwayat pengaduan, status (`Menunggu`, `Diproses`, `Selesai`, `Ditolak`), dan tanggapan admin.
   * Mengubah profil dan kata sandi.
2. **Admin**
   * Dashboard ringkasan: jumlah pengaduan per status dan per kategori, pengaduan terbaru.
   * Melihat seluruh pengaduan dengan filter status dan kategori, membuka detail, memberi tanggapan, dan mengubah status.
   * Melihat data mahasiswa beserta jumlah pengaduan masing-masing.
   * Laporan pengaduan berdasarkan rentang tanggal dan status.

### Kategori Pengaduan
`Akademik`, `Fasilitas`, `Administrasi`, `Keuangan`, `Dosen`, `Organisasi`, `Lainnya`

### Arsitektur Teknis

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (tanpa framework), halaman statis |
| **Backend** | Google Apps Script (Web App, `doPost` dengan 14 aksi API, respons JSON) |
| **Database** | Google Spreadsheet: sheet `Users`, `Pengaduan`, `Tanggapan` |
| **Penyimpanan lampiran** | Google Drive, folder `sipm_lengkap` |
| **Hosting** | GitHub Pages (HTTPS otomatis) |
| **Keamanan** | Hash password SHA-256 + `SALT`, token sesi 6 jam (`CacheService`), `LockService` pada aksi tulis, validasi jenis dan ukuran lampiran, pembatasan akses per peran di backend |

---

## Panduan Penggunaan Aplikasi

### A. Simulasi Pengaduan oleh Mahasiswa
1. Buka halaman utama, klik **Daftar sekarang**, isi data, lalu **Daftar**.
2. Login dengan email dan kata sandi tadi.
3. Buka **Buat Pengaduan**, isi judul, kategori, dan isi (lampiran opsional), lalu kirim.
4. Buka **Riwayat** untuk melihat status dan membuka detail.

### B. Simulasi Penanganan oleh Admin
1. Keluar dari akun mahasiswa (atau pakai browser lain), lalu login sebagai `admin@sipm.com`.
2. Buka **Pengaduan**, pilih pengaduan baru, lalu klik **Detail**.
3. Tulis tanggapan, pilih status (`Diproses` / `Selesai` / `Ditolak`), lalu kirim.
4. Buka **Dashboard**, **Mahasiswa**, dan **Laporan** untuk melihat rekap.

---

## Panduan Instalasi & Menjalankan di Komputer Lokal

### Spesifikasi yang Dibutuhkan

| Komponen | Kebutuhan |
| :--- | :--- |
| Sistem operasi | Windows 10/11 (juga Linux/macOS) |
| Perangkat keras | Prosesor dual-core, RAM 4 GB, ruang disk kosong 500 MB, koneksi internet |
| Editor | Visual Studio Code |
| Server lokal | Ekstensi **Live Server** (Ritwick Dey) di VS Code |
| Peramban | Google Chrome atau Microsoft Edge versi terbaru |
| Akun | Akun Google (Spreadsheet, Drive, Apps Script) |
| Node.js | **Opsional**, hanya untuk menjalankan pengujian otomatis (v18 atau lebih baru) |

### Langkah Instalasi

1. **Siapkan backend (sekali saja).**
   1. Buat Google Spreadsheet baru, lalu **Extensions** $\rightarrow$ **Apps Script**.
   2. Tempel seluruh kode `Code.gs`, ganti `CFG.SALT` dengan kalimat rahasia Anda, lalu **Save**.
   3. Pilih fungsi `setup`, klik **Run**, dan beri izin akses.
   4. **Deploy** $\rightarrow$ **New deployment** $\rightarrow$ **Web app** dengan *Execute as:* `Me` dan *Who has access:* `Anyone`, lalu salin URL berakhiran `/exec`.
2. **Unduh atau *clone* repositori ini:**
   ```bash
   git clone https://github.com/ryanrachmawan02/sipm-appweb.git
   cd sipm-appweb
   ```
3. **Hubungkan frontend ke backend.** Buka `assets/js/script.js`, lalu isi `API_URL` di baris 7:
   ```javascript
   const API_URL = 'https://script.google.com/macros/s/<ID_DEPLOYMENT>/exec';
   ```
4. **Jalankan dengan Live Server.**
   1. Di VS Code, buka **Extensions**, cari **Live Server** (Ritwick Dey), lalu **Install**.
   2. Buka folder proyek (**File** $\rightarrow$ **Open Folder**).
   3. Klik kanan `login.html` $\rightarrow$ **Open with Live Server**.
   4. Aplikasi terbuka di `http://127.0.0.1:5500/login.html`.

   > Jangan membuka berkas dengan klik ganda (alamat `file://`), karena sesi login tidak berfungsi dengan benar.
5. **Login awal:** `admin@sipm.com` / `admin123` (bawaan `setup`). Segera ganti kata sandi di menu **Profil**.
6. **Menjalankan pengujian otomatis (opsional):** letakkan `Code.gs` di akar proyek (jangan diunggah ke GitHub), lalu:
   ```bash
   node --test test/code.test.js
   ```

---

## Struktur Direktori Proyek

```text
sipm-appweb/
├── admin/
│   ├── dashboard.html           # Ringkasan pengaduan
│   ├── pengaduan.html           # Daftar & filter pengaduan
│   ├── detail_pengaduan.html    # Detail, tanggapan, ubah status
│   ├── mahasiswa.html           # Data mahasiswa
│   └── laporan.html             # Laporan per rentang tanggal
├── mahasiswa/
│   ├── dashboard.html           # Ringkasan milik mahasiswa
│   ├── buat_pengaduan.html      # Form pengaduan + lampiran
│   ├── riwayat.html             # Riwayat & status
│   └── profil.html              # Ubah profil & kata sandi
├── assets/
│   ├── css/style.css            # Tema tampilan
│   └── js/script.js             # Logika aplikasi, sesi, pemanggilan API
├── docs/
│   ├── PANDUAN_HOSTING.md               # Proses deployment ke GitHub Pages
│   └── DOKUMENTASI_SISTEM_DAN_PENGUJIAN.md  # Alur sistem, operasional, pengujian
├── test/
│   └── code.test.js             # Pengujian otomatis logika backend
├── Deployment_Diagram_SIPM.pdf  # Diagram deployment
├── index.html                   # Pengarah ke dashboard / login
├── login.html · register.html · logout.html
├── .gitignore                   # Mengecualikan Code.gs
├── .nojekyll                    # Menonaktifkan pemrosesan Jekyll
└── README.md                    # Dokumentasi utama repositori
```

> `Code.gs` sengaja **tidak** disertakan di repositori publik karena memuat `SALT` rahasia; berkas ini disimpan di editor Apps Script.
