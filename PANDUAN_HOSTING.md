# Dokumentasi Proses Deployment & Hosting — SIPM (Sistem Informasi Pengaduan Mahasiswa)

Dokumen ini mencatat seluruh tahapan teknis dalam meng-online-kan aplikasi web **SIPM** dari lingkungan pengembangan lokal hingga dapat diakses publik melalui internet.

## 1. Pemilihan Layanan Hosting

Aplikasi ini dibangun menggunakan arsitektur **frontend statis** (HTML5, CSS3, dan Vanilla JavaScript) dengan backend **serverless** berupa **Google Apps Script** dan database **Google Spreadsheet**. Halaman web tidak menjalankan kode di sisi server, sehingga layanan hosting yang dibutuhkan hanyalah penyaji berkas statis. Hosting yang membutuhkan runtime (PHP, Node.js, atau MySQL) tidak diperlukan.

Aplikasi di-*deploy* menggunakan **GitHub Pages** dengan pertimbangan teknis berikut:

* Menyajikan berkas statis secara gratis tanpa konfigurasi server dan tanpa kartu kredit.

* Menyediakan sertifikat **HTTPS** otomatis pada domain `github.io` (`https://ryanrachmawan02.github.io/sipm-appweb/`). HTTPS wajib karena halaman memanggil Web App Google Apps Script yang juga berbasis HTTPS.

* Terintegrasi langsung dengan repositori GitHub: setiap perubahan pada branch `main` otomatis dipublikasikan.

* Data tidak disimpan di server hosting, melainkan di Google Spreadsheet, sehingga pembaruan situs tidak pernah menghapus data pengaduan.

Arsitektur singkat:

```text
Browser (Admin / Mahasiswa)
   │  1. memuat halaman HTML, CSS, JS         ──►  GitHub Pages
   │  2. fetch POST JSON (Content-Type: text/plain)
   ▼
Google Apps Script Web App  (URL /exec)
   ├──►  Google Spreadsheet  (sheet Users, Pengaduan, Tanggapan)
   └──►  Google Drive        (folder sipm_lengkap, lampiran)
```

## 2. Tahapan Deployment yang Dilakukan

### Tahap 1: Deploy Backend Google Apps Script

1. Membuka Google Spreadsheet baru, lalu menu **Extensions** $\rightarrow$ **Apps Script**.

2. Menghapus isi `Code.gs` bawaan, menempelkan seluruh kode backend SIPM, lalu mengganti nilai `CFG.SALT` dengan kalimat rahasia sendiri.

3. Memilih fungsi **`setup`** lalu menekan **Run** dan memberikan izin akses Google. Fungsi ini membuat sheet `Users`, `Pengaduan`, `Tanggapan` beserta akun admin awal.

4. Menu **Deploy** $\rightarrow$ **New deployment** $\rightarrow$ jenis **Web app** dengan parameter:

   * **Execute as:** `Me`

   * **Who has access:** `Anyone`

5. Menyalin URL Web App yang berakhiran `/exec`.

> Setiap perubahan `Code.gs` harus dipublikasikan ulang lewat **Deploy** $\rightarrow$ **Manage deployments** $\rightarrow$ **Edit** (ikon pensil) $\rightarrow$ **Version: New version** $\rightarrow$ **Deploy**. URL `/exec` tetap sama.

### Tahap 2: Menghubungkan Frontend ke Backend

Pada berkas `assets/js/script.js`, konstanta `API_URL` diisi dengan URL Web App dari Tahap 1:

```javascript
const API_URL = 'https://script.google.com/macros/s/<ID_DEPLOYMENT>/exec';
```

### Tahap 3: Penyesuaian Berkas untuk Hosting Statis

GitHub Pages tidak menjalankan PHP. Karena halaman aplikasi hanya berisi HTML dan JavaScript, ekstensi seluruh halaman diubah dari `.php` menjadi `.html`, dan tautan antarhalaman (`href`, `location.href`) diperbarui dari `.php` menjadi `.html`. Berkas `Code.gs` **tidak** disertakan dalam repositori karena memuat `SALT` rahasia.

### Tahap 4: Pengunggahan Kode ke GitHub

Repositori **`sipm-appweb`** dibuat dengan visibilitas **Public**, lalu seluruh isi folder proyek diunggah:

```bash
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/ryanrachmawan02/sipm-appweb.git
git push -u origin main
```

Alternatif tanpa terminal: **Add file** $\rightarrow$ **Upload files**, lalu seret isi folder proyek dan klik **Commit changes**.

### Tahap 5: Aktivasi GitHub Pages

Pada repositori GitHub, menu **Settings** $\rightarrow$ **Pages** diatur sebagai berikut:

* **Source:** `Deploy from a branch`

* **Branch:** `main`

* **Folder:** `/ (root)`

Setelah menekan **Save** dan menunggu 1–2 menit, situs aktif pada alamat:

```text
https://ryanrachmawan02.github.io/sipm-appweb/
```

### Tahap 6: Pengujian dan Pengamanan Setelah Online

1. Membuka `https://ryanrachmawan02.github.io/sipm-appweb/login.html` lalu masuk sebagai admin (`admin@sipm.com`).

2. **Mengganti kata sandi admin bawaan** melalui menu **Profil**, karena alamat situs dan repositori bersifat publik.

3. Mendaftarkan satu akun mahasiswa, membuat satu pengaduan, lalu menanggapinya dari akun admin untuk memastikan seluruh alur berjalan, dan memeriksa bahwa baris baru muncul pada sheet `Users`, `Pengaduan`, dan `Tanggapan`.

## 3. Pembaruan Aplikasi

| Jenis perubahan | Langkah | Waktu aktif |
| :--- | :--- | :--- |
| Tampilan (HTML, CSS, JS) | Ubah berkas di VS Code, uji dengan Live Server, lalu `git push` (atau unggah ulang berkas di GitHub) | 1–2 menit |
| Backend (`Code.gs`) | Ubah di editor Apps Script, lalu **Deploy** $\rightarrow$ **Manage deployments** $\rightarrow$ **New version** | Segera |

## 4. Pemecahan Masalah Hosting

| Gejala | Penyebab Teknis | Solusi |
| :--- | :--- | :--- |
| **Halaman `404`** di GitHub Pages | `index.html` tidak berada di akar repositori, atau Pages belum disimpan | Pastikan `index.html` ada di akar repositori dan pengaturan Pages sudah **Save** |
| **Tampilan tanpa gaya (CSS)** | Folder `assets/` tidak ikut terunggah | Unggah folder `assets/css` dan `assets/js` |
| **`Tidak dapat terhubung ke server`** | Deploy Apps Script bukan `Execute as: Me` / `Anyone`, atau `API_URL` salah | Atur ulang deployment, pilih **New version**, dan periksa URL berakhiran `/exec` |
| **`API_URL belum diisi`** | Nilai bawaan `GANTI_DENGAN_URL_WEB_APP_ANDA` belum diganti | Isi `API_URL` di `assets/js/script.js` lalu unggah ulang |
| **`Email atau password salah`** untuk admin | `SALT` diubah setelah akun admin dibuat | Jalankan fungsi `resetAdmin` di editor Apps Script, lalu deploy versi baru |
| **Perubahan tidak terlihat** | Cache browser atau build Pages belum selesai | Tunggu 2 menit, lalu tekan `Ctrl + F5` |
| **Admin dan mahasiswa saling menimpa sesi** | Sesi tersimpan di `localStorage` satu browser | Gunakan browser berbeda atau jendela Incognito, atau tekan **Keluar** sebelum berganti akun |

## 5. Hasil

Aplikasi dapat diakses publik melalui **https://ryanrachmawan02.github.io/sipm-appweb/**.
