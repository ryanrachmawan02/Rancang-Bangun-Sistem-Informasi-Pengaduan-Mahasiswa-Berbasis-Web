# DOKUMENTASI SISTEM, OPERASIONAL & PENGUJIAN PERANGKAT LUNAK
## Sistem Informasi Pengaduan Mahasiswa (SIPM) *(Web Application)*

> **Catatan Penting (*Disclaimer* Tugas Perkuliahan):**
> Aplikasi web beserta seluruh data pengaduan, akun, dan kredensial di dalamnya merupakan **prototipe / sistem simulasi (*dummy*)** yang dikembangkan untuk memenuhi **Tugas Perkuliahan**, bukan sistem operasional kampus yang sesungguhnya.

---

## 1. Identitas Pengembang & Informasi Akses Sistem

| No. | Nama Lengkap Mahasiswa | NPM | Peran Pengembangan |
| :-: | :--- | :--- | :--- |
| 1 | **[Isi Nama Lengkap]** | `[Isi NPM]` | *Full-Stack Development*, Database, Deployment, Pengujian & Dokumentasi |

### 1.1 Tautan Repositori & Hosting Live (GitHub Pages)
* **Website Utama (*Live*):** [https://ryanrachmawan02.github.io/sipm-appweb/](https://ryanrachmawan02.github.io/sipm-appweb/)
* **Halaman Login:** [https://ryanrachmawan02.github.io/sipm-appweb/login.html](https://ryanrachmawan02.github.io/sipm-appweb/login.html)
* **Repositori GitHub:** [https://github.com/ryanrachmawan02/sipm-appweb](https://github.com/ryanrachmawan02/sipm-appweb)
* **Platform Hosting:** GitHub Pages (situs statis, HTTPS otomatis)
* **Backend & Database:** Google Apps Script (Web App) + Google Spreadsheet + Google Drive
* **Server Lokal Pengembangan:** Live Server (Ritwick Dey) pada VS Code, `http://127.0.0.1:5500`

### 1.2 Akun Pengujian

| Peran | Email | Kata Sandi | Keterangan |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@sipm.com` | `[ISI KATA SANDI ADMIN SAAT INI]` | Dibuat otomatis oleh fungsi `setup` |
| **Mahasiswa** | *(daftar sendiri)* | *(dibuat saat mendaftar)* | Daftar lewat halaman `register.html` |

---

## 2. Alur Kerja Sistem Secara Detail (Dari Awal hingga Akhir)

Aplikasi **SIPM** dibangun dengan arsitektur *multi-page* statis di sisi klien (`*.html` dan `assets/js/script.js`) yang memanggil satu *endpoint* REST-like berupa **Web App Google Apps Script** (`doPost`). Setiap permintaan dikirim sebagai JSON dengan `Content-Type: text/plain` (agar tidak memicu *preflight* CORS) dan dibalas JSON berbentuk `{ success, data }` atau `{ success: false, code, message }`.

### Tahap A: Inisialisasi Backend & Database (`setup` di `Code.gs`)
1. **Menjalankan `setup` sekali:** fungsi membuat tiga sheet dengan kolom tetap: `Users` (`id, nama, nim, email, password, role, prodi, no_hp, created_at`), `Pengaduan` (`id, user_id, nama, nim, judul, kategori, isi, lampiran, status, created_at, updated_at`), dan `Tanggapan` (`id, pengaduan_id, admin_nama, isi, created_at`). Seluruh sel diformat teks agar NIM dan nomor HP tidak kehilangan angka `0`.
2. **Akun admin awal:** jika email `admin@sipm.com` belum ada, `setup` membuatnya dengan kata sandi ter-*hash* (`SHA-256` + `SALT`). Menjalankan `setup` berulang kali tidak menggandakan akun (idempoten).
3. **Deploy Web App:** *Execute as* `Me`, *Who has access* `Anyone`; URL `/exec` dipakai sebagai `API_URL` di `assets/js/script.js`.

### Tahap B: Registrasi & Login (`register`, `login`)
1. **Registrasi (`register`):** server memvalidasi nama (≥ 3 karakter), NIM (5–20 digit angka), format email, program studi (≥ 2 karakter), nomor HP (8–16 karakter angka/`+`/`-`/spasi, opsional), dan kata sandi (≥ 6 karakter). Email dan NIM harus unik. Peran akun selalu `mahasiswa`, sehingga peran `admin` tidak dapat dipaksakan dari sisi klien.
2. **Login (`login`):** server membandingkan *hash* kata sandi. Jika cocok, dibuat token acak (dua UUID digabung) yang disimpan di `CacheService` dengan kunci `tok_<token>` selama **6 jam** (`TOKEN_TTL = 21600`). Pesan galat sama (`Email atau password salah.`) untuk email tak terdaftar maupun kata sandi salah, sehingga keberadaan akun tidak terbongkar.
3. **Penyimpanan sesi di browser:** token dan data pengguna disimpan di `localStorage` (`sipm_token`, `sipm_user`). Sebelum memuat halaman dalam, `script.js` memeriksa token dan peran, lalu mengarahkan ke `login.html` bila tidak sah.

### Tahap C: Pengaduan oleh Mahasiswa (`createComplaint`, `myComplaints`, `complaintDetail`)
1. **Membuat pengaduan:** hanya peran `mahasiswa`. Validasi: judul 5–150 karakter, kategori salah satu dari 7 kategori, isi 10–3000 karakter. ID dibuat berformat `PGD-yyMMddHHmmss-nnn`.
2. **Lampiran (opsional):** jenis dibatasi `image/jpeg`, `image/png`, `application/pdf`; ukuran maksimal **2 MB** (`2 × 1024 × 1024` byte). Berkas disimpan ke folder Google Drive `sipm_lengkap` dengan akses "siapa saja yang memiliki tautan" (hanya lihat), lalu URL-nya disimpan di kolom `lampiran`.
3. **Status awal:** `Menunggu`.
4. **Riwayat & detail:** `myComplaints` hanya mengembalikan pengaduan milik pemilik token. `complaintDetail` menolak mahasiswa yang membuka pengaduan orang lain (`Anda tidak memiliki akses ke pengaduan ini.`), dan menyertakan seluruh tanggapan urut waktu naik.

### Tahap D: Penanganan oleh Admin (`allComplaints`, `respond`, `setStatus`, `students`, `stats`, `report`)
1. **Daftar pengaduan:** admin dapat memfilter berdasarkan status dan kategori; hasil diurutkan terbaru di atas.
2. **Tanggapan (`respond`):** isi tanggapan 3–2000 karakter, dengan opsi mengubah status sekaligus. Jika status tidak dikirim, status lama dipertahankan. Tanggapan disimpan di sheet `Tanggapan` dengan nama admin yang menulis.
3. **Ubah status (`setStatus`):** status harus salah satu `Menunggu`, `Diproses`, `Selesai`, `Ditolak`.
4. **Data mahasiswa (`students`):** seluruh akun berperan mahasiswa beserta jumlah pengaduan, urut nama; kata sandi tidak pernah dikembalikan (`clean_()` menghapus kolom `password`).
5. **Statistik & laporan (`stats`, `report`):** jumlah per status dan per kategori; laporan dapat difilter rentang tanggal (`dari`, `sampai`) dan status.

### Tahap E: Keamanan Sesi & Konkurensi
1. **Otorisasi berlapis:** setiap aksi selain `register`, `login`, dan `logout` memanggil `auth_(token, roles)`. Token kosong, tidak dikenal, atau kedaluwarsa menghasilkan kode `AUTH` ("Sesi berakhir, silakan login kembali.") sehingga browser mengarahkan pengguna ke halaman login. Peran yang tidak sesuai ditolak dengan "Anda tidak memiliki akses ke fitur ini."
2. **Kunci penulisan:** aksi tulis (`register`, `updateProfile`, `createComplaint`, `respond`, `setStatus`) memakai `LockService.getScriptLock()` (maksimal menunggu 20 detik) dan selalu dilepas pada blok `finally`, agar dua penulisan bersamaan tidak saling menimpa baris sheet.
3. **Logout:** token dihapus dari `CacheService` sehingga tidak bisa dipakai lagi walau tersalin.

---

## 3. Prosedur Jika Lupa Password

Kata sandi disimpan dalam bentuk *hash* satu arah (`SHA-256` + `SALT`), sehingga tidak dapat dibaca kembali. Pemulihannya sebagai berikut.

### 3.1 Lupa Password Admin
1. Buka Google Spreadsheet $\rightarrow$ **Extensions** $\rightarrow$ **Apps Script**.
2. Pilih fungsi **`resetAdmin`**, lalu klik **Run**. Kata sandi `admin@sipm.com` kembali menjadi nilai bawaan pada `CFG.ADMIN.password`.
3. Login, lalu segera ganti kata sandi lewat menu **Profil**.

### 3.2 Lupa Password Mahasiswa
Tidak ada fitur *lupa password* mandiri. Admin sistem mengatur ulang lewat editor Apps Script: tambahkan fungsi berikut di bawah `resetAdmin` pada `Code.gs`, isi `EMAIL` dan `BARU`, pilih fungsinya, lalu **Run**:

```javascript
function resetPasswordMahasiswa() {
  const EMAIL = 'email.mahasiswa@contoh.com';
  const BARU = 'passwordbaru123';
  const u = readAll_('Users').find(function (x) { return x.email === EMAIL.toLowerCase(); });
  if (!u) throw new Error('Email tidak ditemukan di sheet Users.');
  update_('Users', u._row, { password: hash_(BARU) });
  Logger.log('Password untuk ' + EMAIL + ' berhasil direset.');
}
```

Setelah dijalankan, mahasiswa login dengan kata sandi baru dan dianjurkan menggantinya lewat **Profil**. Hapus kembali nilai `BARU` dari editor setelah dipakai.

### 3.3 Kata Sandi Admin Tidak Cocok Setelah `SALT` Diubah
Mengubah `CFG.SALT` setelah akun dibuat membuat semua *hash* lama tidak cocok. Kembalikan `SALT` semula, atau ganti `SALT` lalu jalankan `resetAdmin`; akun mahasiswa lama harus direset satu per satu (poin 3.2) atau mendaftar ulang.

### 3.4 Lupa Password Akun Google Pemilik Spreadsheet
Gunakan pemulihan akun Google di `https://accounts.google.com/signin/recovery`. Backend hanya dapat diubah oleh pemilik akun Google tersebut.

---

## 4. Panduan Penanganan Masalah (*Troubleshooting*)

| Gejala / Pesan Error | Penyebab Teknis | Solusi Penyelesaian |
| :--- | :--- | :--- |
| **`Tidak dapat terhubung ke server`** | Deployment Apps Script bukan *Execute as: Me* / *Anyone*, atau `API_URL` salah | Edit deployment $\rightarrow$ atur ulang $\rightarrow$ **New version**; pastikan URL berakhiran `/exec` |
| **`API_URL belum diisi...`** | Nilai bawaan `GANTI_DENGAN_URL_WEB_APP_ANDA` belum diganti | Isi `API_URL` di `assets/js/script.js`, lalu unggah ulang |
| **`Email atau password salah.`** untuk admin | `SALT` berubah setelah akun admin dibuat | Jalankan `resetAdmin`, lalu deploy versi baru |
| **`Sesi berakhir, silakan login kembali.`** | Token kedaluwarsa (6 jam), sudah logout, atau logout dari browser lain | Login ulang |
| **`Anda tidak memiliki akses ke fitur ini.`** | Mahasiswa mencoba memakai fitur admin (atau sebaliknya) | Login dengan peran yang sesuai |
| **`Email sudah terdaftar.` / `NIM sudah terdaftar.`** | Email atau NIM yang sama sudah ada di sheet `Users` | Gunakan data lain atau login memakai akun yang ada |
| **`Ukuran lampiran maksimal 2 MB.`** | Lampiran melebihi 2 MB | Kompres atau perkecil berkas |
| **`Lampiran harus berformat JPG, PNG, atau PDF.`** | Jenis berkas tidak diizinkan | Ubah format berkas |
| **Dashboard mahasiswa `Gagal memuat data`** / profil menampilkan akun admin | Admin dan mahasiswa login di **browser yang sama** (`localStorage` bersama) | Gunakan browser berbeda atau Incognito, atau tekan **Keluar** dahulu |
| **Respons lambat (3–5 detik)** | Pemanggilan Apps Script dan Spreadsheet memang tidak instan | Tunggu hingga selesai; hindari klik berulang |
| **Kode `Code.gs` diubah tapi tidak berefek** | Deployment lama masih aktif | **Deploy** $\rightarrow$ **Manage deployments** $\rightarrow$ **Edit** $\rightarrow$ **New version** |
| **`Authorization required`** | Izin Google belum diberikan | Jalankan `setup` dari editor dan setujui izin |
| **Halaman `404` di GitHub Pages** | Berkas tidak berada di akar repositori / Pages belum aktif | Periksa **Settings** $\rightarrow$ **Pages** dan letak `index.html` |

---

## 5. Pengujian Black Box (*Black Box Testing*)

Pengujian **Black Box** menguji fungsionalitas masukan (*input*) dan keluaran (*output*) dari sudut pandang pengguna tanpa melihat kode internal, memakai teknik *Equivalence Partitioning* dan *Boundary Value Analysis*.

> **Metode pelaksanaan:** pengujian 5.1 dijalankan otomatis dengan `node --test test/code.test.js`. Skrip memuat `Code.gs` apa adanya dan **meniru layanan Google** (`SpreadsheetApp`, `CacheService`, `LockService`, `Utilities`, `DriveApp`, `ContentService`) di memori. Jadi pengujian 5.1 memverifikasi logika backend, bukan koneksi nyata ke server Google. Pengujian 5.2 (antarmuka) dilakukan manual pada situs yang sudah online.

### 5.1 Pengujian Fungsi Backend / API (otomatis)

| Kode | Modul | Skenario Pengujian | Data Input | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BB-01** | Setup | Menjalankan `setup` | Spreadsheet kosong | Sheet `Users`, `Pengaduan`, `Tanggapan` dan 1 akun admin terbentuk | Tiga sheet dan akun `admin@sipm.com` terbentuk | **Lulus** |
| **BB-02** | Login | Login admin valid | `admin@sipm.com` / kata sandi bawaan | Token ≥ 60 karakter, peran `admin`, tanpa field `password` | Sesuai | **Lulus** |
| **BB-03** | Login | Kata sandi salah | `admin@sipm.com` / `salah` | Ditolak: `Email atau password salah.` | Sesuai | **Lulus** |
| **BB-04** | Login | Email tidak terdaftar | `tidakada@mail.com` | Pesan sama dengan BB-03 (akun tak terbongkar) | Sesuai | **Lulus** |
| **BB-05** | Registrasi | Data valid | Nama, NIM, email, prodi, HP, sandi `rahasia1` | Akun peran `mahasiswa`, kata sandi tersimpan sebagai *hash* 64 karakter | Sesuai | **Lulus** |
| **BB-06** | Registrasi | Email ganda, NIM ganda, nama 2 huruf, NIM `abc`, email salah format, sandi `123`, prodi 1 huruf, HP `abc` | Berbagai data tidak valid | Setiap input ditolak dengan pesan yang sesuai | Kedelapan kasus ditolak | **Lulus** |
| **BB-07** | Registrasi | Memaksa `role: "admin"` | Payload berisi `role: admin` | Peran tetap `mahasiswa` | Peran `mahasiswa` | **Lulus** |
| **BB-08** | Sesi | Token kosong / palsu | `token: palsu`, tanpa token | Kode `AUTH` | Kode `AUTH` | **Lulus** |
| **BB-09** | Sesi | Logout | Token valid lalu `logout` | Token tidak berlaku lagi | `me` mengembalikan `AUTH` | **Lulus** |
| **BB-10** | Sesi | Batas kedaluwarsa token (*boundary*) | 5 jam 59 menit 59 detik vs 6 jam 1 detik | Masih valid, lalu kedaluwarsa | Sesuai | **Lulus** |
| **BB-11** | Otorisasi | Mahasiswa memakai fitur admin | `allComplaints`, `students`, `stats`, `report`, `respond`, `setStatus` | Semua ditolak: tidak memiliki akses | Semua ditolak | **Lulus** |
| **BB-12** | Otorisasi | Admin membuat pengaduan | Token admin | Ditolak (hanya mahasiswa) | Ditolak | **Lulus** |
| **BB-13** | API | Aksi tidak dikenal | `action: hapusSemua` | `Aksi tidak dikenal` | Sesuai | **Lulus** |
| **BB-14** | Pengaduan | Pengaduan valid | Judul, kategori `Fasilitas`, isi ≥ 10 karakter | ID `PGD-...`, status `Menunggu`, NIM terisi | Sesuai | **Lulus** |
| **BB-15** | Pengaduan | Batas judul dan isi (*boundary*) | Judul 3 / 150 / 151 karakter; isi 6 / 3001 karakter; kategori `Rahasia` | Panjang di luar batas dan kategori tak valid ditolak; judul 150 karakter diterima | Sesuai | **Lulus** |
| **BB-16** | Lampiran | PNG valid | `image/png` kecil | Tersimpan di Drive; URL Drive tercatat | Sesuai | **Lulus** |
| **BB-17** | Lampiran | Jenis tidak diizinkan | `application/x-msdownload` | Ditolak; pengaduan tidak tersimpan | Sesuai | **Lulus** |
| **BB-18** | Lampiran | Batas ukuran (*boundary*) | 2.097.152 byte vs 2.097.153 byte | Yang pertama diterima, yang kedua ditolak | Sesuai | **Lulus** |
| **BB-19** | Pengaduan | Isolasi data antarmahasiswa | Mahasiswa B membuka ID milik A | Ditolak; admin tetap bisa membuka; ID tak ada → `tidak ditemukan` | Sesuai | **Lulus** |
| **BB-20** | Tanggapan | Admin menanggapi + ubah status | Isi `Sedang kami tindaklanjuti.`, status `Diproses` | Tanggapan tersimpan, status berubah, mahasiswa melihatnya | Sesuai | **Lulus** |
| **BB-21** | Tanggapan | Validasi tanggapan | Tanpa status; isi 2 / 2001 karakter; status `Hilang`; ID salah | Status lama dipertahankan; input tak valid ditolak | Sesuai | **Lulus** |
| **BB-22** | Status | Ubah status | `Diproses`, `Selesai`, `Ditolak`, `Menunggu`, lalu `Batal` | Empat status sah diterima; `Batal` ditolak | Sesuai | **Lulus** |
| **BB-23** | Mahasiswa | Daftar mahasiswa | Dua pengaduan milik satu mahasiswa | `total_pengaduan = 2`; tanpa `password` | Sesuai | **Lulus** |
| **BB-24** | Dashboard | Statistik | 2 pengaduan (1 `Selesai`) | Total, per status, per kategori, dan terbaru benar | Sesuai | **Lulus** |
| **BB-25** | Laporan | Filter rentang tanggal & status | Rentang 1 hari, 3 hari, tanpa `sampai`, status `Selesai`, tahun depan | 1, 2, 1, 1, 0 pengaduan | Sesuai | **Lulus** |
| **BB-26** | Profil | Ubah profil & kata sandi | Sandi lama salah; baru 3 karakter; nama 2 huruf; HP `abc`; data valid | Kasus tak valid ditolak; data valid tersimpan; sandi lama tak berlaku | Sesuai | **Lulus** |

### 5.2 Pengujian Antarmuka pada Situs Online (manual)

Isi kolom **Hasil Aktual** dan **Status** setelah mencoba di `https://ryanrachmawan02.github.io/sipm-appweb/`, lalu lampirkan tangkapan layar.

| Kode | Modul | Skenario Pengujian | Data Input | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **UI-01** | Hosting | Membuka alamat situs | URL GitHub Pages | Halaman login tampil dengan HTTPS | | |
| **UI-02** | Registrasi | Mendaftar mahasiswa baru | Data valid | Pesan berhasil lalu diarahkan ke login; baris baru di sheet `Users` | | |
| **UI-03** | Login | Login admin | `admin@sipm.com` + sandi | Masuk ke Dashboard Admin | | |
| **UI-04** | Login | Login mahasiswa | Akun UI-02 | Masuk ke Dashboard Mahasiswa | | |
| **UI-05** | Akses | Membuka halaman admin tanpa login | `.../admin/dashboard.html` | Dialihkan ke `login.html` | | |
| **UI-06** | Pengaduan | Mengirim pengaduan dengan lampiran | Judul, kategori, isi, gambar < 2 MB | Pesan berhasil; muncul di Riwayat dan sheet `Pengaduan` | | |
| **UI-07** | Admin | Menanggapi dan mengubah status | Tanggapan + status `Diproses` | Terlihat di detail mahasiswa | | |
| **UI-08** | Admin | Membuka Laporan | Rentang tanggal hari ini | Rekap tampil sesuai data | | |
| **UI-09** | Profil | Mengganti kata sandi | Sandi lama + baru | Login ulang dengan sandi baru berhasil | | |
| **UI-10** | Keluar | Klik Keluar | - | Kembali ke login; halaman dalam tidak bisa dibuka | | |
| **UI-11** | Tampilan | Lebar layar ponsel (±390 px) | Mode perangkat di DevTools | Tata letak menyesuaikan | | |

---

## 6. Pengujian White Box (*White Box Testing*)

Pengujian **White Box** memverifikasi struktur logika internal `Code.gs`: percabangan kondisi (*branch coverage*), pelepasan kunci, dan kompleksitas siklomatik dengan rumus:

$$V(G) = P + 1$$

di mana $P$ adalah jumlah titik keputusan (*decision points*) pada fungsi yang diuji; kondisi majemuk (`||`, `&&`) dihitung per operan.

### 6.1 Analisis *Basis Path* & *Cyclomatic Complexity* Modul Utama

#### A. Modul Login (`login_`)
* **Titik Keputusan ($P = 2$):** (1) akun tidak ditemukan (`!u`); (2) *hash* kata sandi tidak cocok.
* **Kompleksitas Siklomatik:** $V(G) = 2 + 1 = 3$ jalur independen.
* **Jalur Pengujian Terverifikasi:**
  * **Path 1:** Email tidak terdaftar $\rightarrow$ galat *(BB-04)*.
  * **Path 2:** Kata sandi salah $\rightarrow$ galat *(BB-03)*.
  * **Path 3:** Valid $\rightarrow$ token disimpan di cache dan dikembalikan *(BB-02)*.

#### B. Modul Registrasi (`register_`)
* **Titik Keputusan ($P = 9$):** (1) nama < 3; (2) NIM bukan 5–20 digit; (3) email tidak valid; (4) prodi < 2; (5) nomor HP terisi; (6) format HP tidak valid; (7) sandi < 6; (8) email sudah ada; (9) NIM sudah ada.
* **Kompleksitas Siklomatik:** $V(G) = 9 + 1 = 10$ jalur independen.
* **Jalur Pengujian Terverifikasi:**
  * **Path 1–7:** Tiap validasi masukan (nama, NIM, email, prodi, nomor HP, sandi) menolak data tidak valid *(BB-06)*.
  * **Path 8–9:** Email atau NIM ganda $\rightarrow$ galat *(BB-06)*.
  * **Path 10:** Semua valid $\rightarrow$ baris baru dengan peran `mahasiswa` dan *hash* sandi *(BB-05, BB-07)*.

#### C. Modul Otorisasi Sesi (`auth_`)
* **Titik Keputusan ($P = 5$):** (1) token kosong; (2) token tidak ada di cache; (3) akun tidak ditemukan di `Users`; (4) daftar peran diberikan; (5) peran pengguna tidak ada dalam daftar.
* **Kompleksitas Siklomatik:** $V(G) = 5 + 1 = 6$ jalur independen.
* **Jalur Pengujian Terverifikasi:**
  * **Path 1:** Token kosong $\rightarrow$ `AUTH` *(BB-08)*.
  * **Path 2:** Token palsu / kedaluwarsa / sudah logout $\rightarrow$ `AUTH` *(BB-08, BB-09, BB-10)*.
  * **Path 3:** Token valid tetapi baris akun sudah dihapus $\rightarrow$ `Akun tidak ditemukan.` *(WB-08)*.
  * **Path 4:** Peran tidak sesuai $\rightarrow$ ditolak *(BB-11, BB-12)*.
  * **Path 5–6:** Tanpa pembatasan peran, atau peran sesuai $\rightarrow$ pengguna dikembalikan *(BB-02, BB-14)*.

#### D. Modul Pembuatan Pengaduan (`createComplaint_` + `saveFile_`)
* **Titik Keputusan ($P = 9$):** `createComplaint_`: (1) judul < 5; (2) judul > 150; (3) kategori tidak ada di daftar; (4) isi < 10; (5) isi > 3000. `saveFile_`: (6) tidak ada berkas; (7) jenis berkas tidak diizinkan; (8) ukuran > 2 MB; (9) data berkas kosong.
* **Kompleksitas Siklomatik:** $V(G) = 9 + 1 = 10$ jalur independen.
* **Jalur Pengujian Terverifikasi:**
  * **Path 1–5:** Validasi judul, kategori, dan isi, termasuk nilai batas 150/151 karakter *(BB-15)*.
  * **Path 6:** Tanpa lampiran $\rightarrow$ `lampiran` kosong, pengaduan tersimpan *(BB-14)*.
  * **Path 7:** Jenis berkas tidak diizinkan $\rightarrow$ galat dan tidak ada baris tersimpan *(BB-17)*.
  * **Path 8:** 2 MB + 1 byte $\rightarrow$ galat *(BB-18)*.
  * **Path 9–10:** Berkas valid $\rightarrow$ dikirim ke Drive dan URL dicatat *(BB-16, BB-18)*.

#### E. Modul Tanggapan Admin (`respond_`)
* **Titik Keputusan ($P = 5$):** (1) pengaduan tidak ditemukan; (2) isi < 3; (3) isi > 2000; (4) status tidak dikirim (memakai status lama); (5) status tidak valid.
* **Kompleksitas Siklomatik:** $V(G) = 5 + 1 = 6$ jalur independen.
* **Jalur Pengujian Terverifikasi:** ID tidak ada, isi terlalu pendek, isi terlalu panjang, status tidak valid $\rightarrow$ galat; tanpa status $\rightarrow$ status lama; dengan status $\rightarrow$ berubah *(BB-20, BB-21)*.

#### F. Modul Detail Pengaduan (`complaintDetail_`)
* **Titik Keputusan ($P = 3$):** (1) pengaduan tidak ditemukan; (2) peran mahasiswa; (3) pemilik berbeda.
* **Kompleksitas Siklomatik:** $V(G) = 3 + 1 = 4$ jalur independen.
* **Jalur Pengujian Terverifikasi:** ID tidak ada *(BB-19)*; mahasiswa membuka milik orang lain *(BB-19)*; mahasiswa membuka miliknya *(BB-14, BB-20)*; admin membuka siapa pun *(BB-19)*.

#### G. Modul Entry Point & Konkurensi (`doPost`)
* Aksi tulis dibungkus `LockService` dan kunci selalu dilepas pada `finally`, baik sukses maupun gagal *(WB-01)*; aksi baca tidak memakai kunci *(WB-02)*. Masukan JSON rusak atau kosong menghasilkan JSON galat tanpa menghentikan skrip *(WB-04)*.

### 6.2 Ringkasan Pengujian Otomatis (*Automated Test Suite*)

Seluruh logika backend diuji dengan **34 skenario pengujian otomatis** (`test/code.test.js`, modul bawaan `node:test`), dijalankan lewat:

```bash
node --test test/code.test.js
```

| Kelompok | Jumlah | Cakupan |
| :--- | :-: | :--- |
| Black Box (BB-01 s.d. BB-26) | 26 | Setup, login, registrasi, sesi, otorisasi, pengaduan, lampiran, tanggapan, status, statistik, laporan, profil |
| White Box (WB-01 s.d. WB-08) | 8 | `LockService`, aksi baca tanpa kunci, *hash* deterministik, JSON rusak, `doGet`, `resetAdmin`, `setup` idempoten, akun terhapus |
| **Total** | **34** | **34 lulus, 0 gagal** |

**Validasi efektivitas tes:** setelah semua lulus, dua pemeriksaan keamanan pada salinan `Code.gs` sengaja dirusak (pemeriksaan kepemilikan pengaduan dan batas 2 MB dihilangkan). Tes BB-18 dan BB-19 langsung gagal, sehingga terbukti tes benar-benar mendeteksi kerusakan logika.

### 6.3 Batasan Pengujian
* Pengujian otomatis berjalan pada tiruan layanan Google, bukan pada server Google sesungguhnya. Perilaku yang bergantung pada Google (kuota, latensi, izin akses, URL Drive) dicek lewat pengujian antarmuka manual (5.2).
* Kode antarmuka (`script.js` dan halaman HTML) diuji secara manual (5.2), bukan otomatis.
