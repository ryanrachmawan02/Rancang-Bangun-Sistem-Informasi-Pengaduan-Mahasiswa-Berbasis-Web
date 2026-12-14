/**
 * Pengujian otomatis logika backend SIPM (Code.gs) tanpa Google.
 * Layanan Google (SpreadsheetApp, CacheService, LockService, Utilities, DriveApp,
 * ContentService) ditiru (mock) di memori, lalu Code.gs dijalankan apa adanya.
 *
 * Jalankan:   CODE_GS=/path/ke/Code.gs node --test test/code.test.js
 * (tanpa CODE_GS, dipakai ../Code.gs). Code.gs TIDAK ikut diunggah ke GitHub.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const CODE = process.env.CODE_GS || path.join(__dirname, '..', 'Code.gs');

/* ---------- Mock layanan Google ---------- */
function createEnv() {
  const clock = { t: Date.parse('2026-12-14T07:00:00Z') };
  const sheets = {};
  const cacheStore = {};
  const stats = { lockWait: 0, lockRelease: 0, drive: [] };

  function makeSheet(name) {
    const data = [];
    const sh = {
      getMaxRows: () => 1000,
      getLastRow: () => data.length,
      appendRow: (arr) => { data.push(arr.slice()); },
      setFrozenRows: () => sh,
      getRange(r, c, nr, nc) {
        return {
          getValues: () => {
            const out = [];
            for (let i = 0; i < nr; i++) {
              const row = [];
              for (let j = 0; j < nc; j++) row.push((data[r - 1 + i] || [])[c - 1 + j] ?? '');
              out.push(row);
            }
            return out;
          },
          setValues(v) { v.forEach((row, i) => { data[r - 1 + i] = row.slice(); }); return this; },
          setValue(v) { data[r - 1] = data[r - 1] || []; data[r - 1][c - 1] = v; return this; },
          setNumberFormat() { return this; },
          setFontWeight() { return this; },
          setBackground() { return this; }
        };
      },
      _data: data
    };
    return sh;
  }

  const pad = (n, l = 2) => String(n).padStart(l, '0');
  function fmt(date, _tz, f) {
    const d = new Date(date.getTime() + 7 * 3600 * 1000); // Asia/Jakarta
    const Y = d.getUTCFullYear(), M = pad(d.getUTCMonth() + 1), D = pad(d.getUTCDate());
    const h = pad(d.getUTCHours()), m = pad(d.getUTCMinutes()), s = pad(d.getUTCSeconds());
    if (f === 'yyyy-MM-dd HH:mm:ss') return `${Y}-${M}-${D} ${h}:${m}:${s}`;
    if (f === 'yyMMddHHmmss') return `${String(Y).slice(2)}${M}${D}${h}${m}${s}`;
    throw new Error('format tidak didukung: ' + f);
  }

  const sandbox = {
    console, Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(clock.t); } static now() { return clock.t; } },
    Logger: { log: () => {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (n) => sheets[n] || null,
        insertSheet: (n) => (sheets[n] = makeSheet(n))
      })
    },
    Utilities: {
      formatDate: fmt,
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'SHA256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (_a, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      base64Decode: (b64) => Array.from(Buffer.from(b64, 'base64')),
      newBlob: (bytes, type, name) => ({ bytes, type, name })
    },
    CacheService: {
      getScriptCache: () => ({
        put: (k, v, ttl) => { cacheStore[k] = { v, exp: clock.t + ttl * 1000 }; },
        get: (k) => { const e = cacheStore[k]; return e && e.exp > clock.t ? e.v : null; },
        remove: (k) => { delete cacheStore[k]; }
      })
    },
    LockService: {
      getScriptLock: () => ({ waitLock: () => { stats.lockWait++; }, releaseLock: () => { stats.lockRelease++; } })
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (s) => ({ getContent: () => s, setMimeType() { return this; } })
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      Permission: { VIEW: 'VIEW' },
      getFoldersByName: () => ({ hasNext: () => false }),
      createFolder: () => ({
        createFile: (blob) => {
          stats.drive.push(blob);
          return { setSharing() {}, getUrl: () => 'https://drive.google.com/file/d/' + blob.name }
        }
      })
    }
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(CODE, 'utf8') + '\n;this.__api = { doPost, doGet, setup, resetAdmin, CFG };', ctx);
  const api = ctx.__api;
  api.setup();

  const call = (action, data = {}) => {
    const res = api.doPost({ postData: { contents: JSON.stringify({ action, ...data }) } });
    return JSON.parse(res.getContent());
  };
  return { call, api, clock, sheets, stats, cacheStore };
}

const MHS = { nama: 'Budi Santoso', nim: '202343500001', email: 'budi@mail.com', prodi: 'Teknik Informatika', no_hp: '081234567890', password: 'rahasia1' };
const PNG = Buffer.from('iVBORw0KGgo=', 'base64').toString('base64');

function fresh() {
  const env = createEnv();
  const admin = env.call('login', { email: env.api.CFG.ADMIN.email, password: env.api.CFG.ADMIN.password });
  env.adminToken = admin.data.token;
  env.call('register', MHS);
  env.mhsToken = env.call('login', { email: MHS.email, password: MHS.password }).data.token;
  return env;
}

/* ---------- Autentikasi ---------- */
test('BB-01 setup membuat sheet dan akun admin awal', () => {
  const e = createEnv();
  assert.deepEqual(Object.keys(e.sheets).sort(), ['Pengaduan', 'Tanggapan', 'Users']);
  assert.equal(e.sheets.Users._data.length, 2);
  assert.equal(e.sheets.Users._data[1][3], 'admin@sipm.com');
});

test('BB-02 login admin valid mengembalikan token tanpa password', () => {
  const e = createEnv();
  const r = e.call('login', { email: 'admin@sipm.com', password: 'admin123' });
  assert.equal(r.success, true);
  assert.equal(r.data.user.role, 'admin');
  assert.ok(r.data.token.length >= 60);
  assert.equal(r.data.user.password, undefined);
});

test('BB-03 login password salah ditolak', () => {
  const e = createEnv();
  const r = e.call('login', { email: 'admin@sipm.com', password: 'salah' });
  assert.equal(r.success, false);
  assert.equal(r.message, 'Email atau password salah.');
});

test('BB-04 login email tidak terdaftar ditolak (pesan sama, tidak membocorkan akun)', () => {
  const e = createEnv();
  const r = e.call('login', { email: 'tidakada@mail.com', password: 'x' });
  assert.equal(r.message, 'Email atau password salah.');
});

test('BB-05 registrasi valid menyimpan mahasiswa dengan password ter-hash', () => {
  const e = createEnv();
  assert.equal(e.call('register', MHS).success, true);
  const row = e.sheets.Users._data[2];
  assert.equal(row[5], 'mahasiswa');
  assert.notEqual(row[4], MHS.password);
  assert.equal(row[4].length, 64);
});

test('BB-06 registrasi menolak email ganda, NIM ganda, dan input tidak valid', () => {
  const e = createEnv();
  e.call('register', MHS);
  assert.match(e.call('register', { ...MHS, nim: '999999' }).message, /Email sudah terdaftar/);
  assert.match(e.call('register', { ...MHS, email: 'lain@mail.com' }).message, /NIM sudah terdaftar/);
  assert.match(e.call('register', { ...MHS, nama: 'Al' }).message, /Nama minimal 3/);
  assert.match(e.call('register', { ...MHS, nim: 'abc' }).message, /NIM harus berupa angka/);
  assert.match(e.call('register', { ...MHS, email: 'bukan-email' }).message, /Format email/);
  assert.match(e.call('register', { ...MHS, password: '123' }).message, /Password minimal 6/);
  assert.match(e.call('register', { ...MHS, email: 'p@mail.com', nim: '777777', prodi: 'A' }).message, /Program studi wajib/);
  assert.match(e.call('register', { ...MHS, email: 'q@mail.com', nim: '888888', no_hp: 'abc' }).message, /Nomor HP tidak valid/);
});

test('BB-07 registrasi selalu berperan mahasiswa (role tidak bisa dipaksa admin)', () => {
  const e = createEnv();
  e.call('register', { ...MHS, role: 'admin' });
  assert.equal(e.sheets.Users._data[2][5], 'mahasiswa');
});

/* ---------- Sesi & otorisasi ---------- */
test('BB-08 token tidak valid / kosong ditolak dengan kode AUTH', () => {
  const e = fresh();
  assert.equal(e.call('me', { token: 'palsu' }).code, 'AUTH');
  assert.equal(e.call('me', {}).code, 'AUTH');
  assert.equal(e.call('myComplaints', { token: '' }).code, 'AUTH');
});

test('BB-09 logout menghapus token', () => {
  const e = fresh();
  assert.equal(e.call('me', { token: e.mhsToken }).success, true);
  e.call('logout', { token: e.mhsToken });
  assert.equal(e.call('me', { token: e.mhsToken }).code, 'AUTH');
});

test('BB-10 token kedaluwarsa setelah 6 jam', () => {
  const e = fresh();
  e.clock.t += 6 * 3600 * 1000 - 1000;
  assert.equal(e.call('me', { token: e.mhsToken }).success, true);
  e.clock.t += 2000;
  assert.equal(e.call('me', { token: e.mhsToken }).code, 'AUTH');
});

test('BB-11 mahasiswa tidak dapat memakai fitur admin', () => {
  const e = fresh();
  for (const act of ['allComplaints', 'students', 'stats', 'report']) {
    const r = e.call(act, { token: e.mhsToken });
    assert.equal(r.success, false, act);
    assert.match(r.message, /tidak memiliki akses/);
  }
  assert.equal(e.call('respond', { token: e.mhsToken, pengaduan_id: 'x', isi: 'abc' }).success, false);
  assert.equal(e.call('setStatus', { token: e.mhsToken, id: 'x', status: 'Selesai' }).success, false);
});

test('BB-12 admin tidak dapat membuat pengaduan', () => {
  const e = fresh();
  const r = e.call('createComplaint', { token: e.adminToken, judul: 'Judul valid', kategori: 'Akademik', isi: 'Isi pengaduan valid' });
  assert.equal(r.success, false);
});

test('BB-13 aksi tidak dikenal ditolak', () => {
  const e = createEnv();
  assert.match(e.call('hapusSemua').message, /Aksi tidak dikenal/);
});

/* ---------- Pengaduan ---------- */
const ADUAN = { judul: 'AC kelas rusak', kategori: 'Fasilitas', isi: 'AC di ruang 302 tidak dingin sejak minggu lalu.' };

test('BB-14 membuat pengaduan valid berstatus Menunggu', () => {
  const e = fresh();
  const r = e.call('createComplaint', { token: e.mhsToken, ...ADUAN });
  assert.equal(r.success, true);
  assert.match(r.data.id, /^PGD-\d{12}-\d{3}$/);
  const list = e.call('myComplaints', { token: e.mhsToken }).data;
  assert.equal(list.length, 1);
  assert.equal(list[0].status, 'Menunggu');
  assert.equal(list[0].nim, MHS.nim);
});

test('BB-15 validasi judul, kategori, dan isi pengaduan', () => {
  const e = fresh();
  const t = e.mhsToken;
  assert.match(e.call('createComplaint', { token: t, ...ADUAN, judul: 'abc' }).message, /Judul harus 5-150/);
  assert.match(e.call('createComplaint', { token: t, ...ADUAN, judul: 'x'.repeat(151) }).message, /Judul harus 5-150/);
  assert.match(e.call('createComplaint', { token: t, ...ADUAN, kategori: 'Rahasia' }).message, /Kategori tidak valid/);
  assert.match(e.call('createComplaint', { token: t, ...ADUAN, isi: 'pendek' }).message, /Isi pengaduan harus 10-3000/);
  assert.match(e.call('createComplaint', { token: t, ...ADUAN, isi: 'x'.repeat(3001) }).message, /Isi pengaduan harus 10-3000/);
  assert.equal(e.call('createComplaint', { token: t, ...ADUAN, judul: 'x'.repeat(150) }).success, true);
});

test('BB-16 lampiran PNG valid tersimpan ke Drive dengan akses "siapa saja dengan tautan"', () => {
  const e = fresh();
  const r = e.call('createComplaint', { token: e.mhsToken, ...ADUAN, file: { type: 'image/png', data: PNG } });
  assert.equal(r.success, true);
  assert.equal(e.stats.drive.length, 1);
  const p = e.call('complaintDetail', { token: e.mhsToken, id: r.data.id }).data.pengaduan;
  assert.match(p.lampiran, /^https:\/\/drive\.google\.com\//);
});

test('BB-17 lampiran bertipe selain JPG/PNG/PDF ditolak', () => {
  const e = fresh();
  const r = e.call('createComplaint', { token: e.mhsToken, ...ADUAN, file: { type: 'application/x-msdownload', data: PNG } });
  assert.match(r.message, /JPG, PNG, atau PDF/);
  assert.equal(e.sheets.Pengaduan._data.length, 1); // hanya header
});

test('BB-18 lampiran tepat 2 MB diterima, 2 MB + 1 byte ditolak (batas)', () => {
  const e = fresh();
  const ok = Buffer.alloc(2 * 1024 * 1024).toString('base64');
  const big = Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64');
  assert.equal(e.call('createComplaint', { token: e.mhsToken, ...ADUAN, file: { type: 'application/pdf', data: ok } }).success, true);
  assert.match(e.call('createComplaint', { token: e.mhsToken, ...ADUAN, file: { type: 'application/pdf', data: big } }).message, /maksimal 2 MB/);
});

test('BB-19 mahasiswa hanya melihat pengaduan miliknya', () => {
  const e = fresh();
  e.call('register', { ...MHS, nim: '202343500002', email: 'sari@mail.com', nama: 'Sari Dewi' });
  const tSari = e.call('login', { email: 'sari@mail.com', password: MHS.password }).data.token;
  const idBudi = e.call('createComplaint', { token: e.mhsToken, ...ADUAN }).data.id;
  e.call('createComplaint', { token: tSari, ...ADUAN, judul: 'Wifi lambat sekali' });
  assert.equal(e.call('myComplaints', { token: e.mhsToken }).data.length, 1);
  assert.equal(e.call('myComplaints', { token: tSari }).data.length, 1);
  const r = e.call('complaintDetail', { token: tSari, id: idBudi });
  assert.equal(r.success, false);
  assert.match(r.message, /tidak memiliki akses ke pengaduan ini/);
  assert.equal(e.call('complaintDetail', { token: e.adminToken, id: idBudi }).success, true);
  assert.match(e.call('complaintDetail', { token: e.adminToken, id: 'PGD-tidakada' }).message, /tidak ditemukan/);
});

/* ---------- Admin ---------- */
test('BB-20 admin menanggapi dan mengubah status sekaligus', () => {
  const e = fresh();
  const id = e.call('createComplaint', { token: e.mhsToken, ...ADUAN }).data.id;
  const r = e.call('respond', { token: e.adminToken, pengaduan_id: id, isi: 'Sedang kami tindaklanjuti.', status: 'Diproses' });
  assert.equal(r.success, true);
  const d = e.call('complaintDetail', { token: e.mhsToken, id }).data;
  assert.equal(d.pengaduan.status, 'Diproses');
  assert.equal(d.tanggapan.length, 1);
  assert.equal(d.tanggapan[0].admin_nama, 'Administrator');
});

test('BB-21 tanggapan tanpa status mempertahankan status lama; validasi isi dan status', () => {
  const e = fresh();
  const id = e.call('createComplaint', { token: e.mhsToken, ...ADUAN }).data.id;
  const A = e.adminToken;
  assert.equal(e.call('respond', { token: A, pengaduan_id: id, isi: 'Terima kasih' }).success, true);
  assert.equal(e.call('complaintDetail', { token: A, id }).data.pengaduan.status, 'Menunggu');
  assert.match(e.call('respond', { token: A, pengaduan_id: id, isi: 'ab' }).message, /minimal 3/);
  assert.match(e.call('respond', { token: A, pengaduan_id: id, isi: 'x'.repeat(2001) }).message, /maksimal 2000/);
  assert.match(e.call('respond', { token: A, pengaduan_id: id, isi: 'abc', status: 'Hilang' }).message, /Status tidak valid/);
  assert.match(e.call('respond', { token: A, pengaduan_id: 'PGD-x', isi: 'abc' }).message, /tidak ditemukan/);
});

test('BB-22 setStatus menerima 4 status dan menolak status lain', () => {
  const e = fresh();
  const id = e.call('createComplaint', { token: e.mhsToken, ...ADUAN }).data.id;
  for (const s of ['Diproses', 'Selesai', 'Ditolak', 'Menunggu']) {
    assert.equal(e.call('setStatus', { token: e.adminToken, id, status: s }).success, true, s);
    assert.equal(e.call('complaintDetail', { token: e.adminToken, id }).data.pengaduan.status, s);
  }
  assert.match(e.call('setStatus', { token: e.adminToken, id, status: 'Batal' }).message, /Status tidak valid/);
  assert.match(e.call('setStatus', { token: e.adminToken, id: 'PGD-x', status: 'Selesai' }).message, /tidak ditemukan/);
});

test('BB-23 daftar mahasiswa menyertakan jumlah pengaduan dan tanpa password', () => {
  const e = fresh();
  e.call('createComplaint', { token: e.mhsToken, ...ADUAN });
  e.call('createComplaint', { token: e.mhsToken, ...ADUAN, judul: 'Judul kedua' });
  const list = e.call('students', { token: e.adminToken }).data;
  assert.equal(list.length, 1);
  assert.equal(list[0].total_pengaduan, 2);
  assert.equal(list[0].password, undefined);
});

test('BB-24 statistik dashboard menghitung per status dan per kategori', () => {
  const e = fresh();
  const a = e.call('createComplaint', { token: e.mhsToken, ...ADUAN }).data.id;
  e.clock.t += 1000;
  const b = e.call('createComplaint', { token: e.mhsToken, ...ADUAN, kategori: 'Akademik', judul: 'Nilai belum keluar' }).data.id;
  e.call('setStatus', { token: e.adminToken, id: b, status: 'Selesai' });
  const s = e.call('stats', { token: e.adminToken }).data;
  assert.equal(s.total, 2);
  assert.equal(s.per_status.Menunggu, 1);
  assert.equal(s.per_status.Selesai, 1);
  assert.equal(s.per_kategori.find((k) => k.kategori === 'Fasilitas').jumlah, 1);
  assert.equal(s.per_kategori.find((k) => k.kategori === 'Akademik').jumlah, 1);
  assert.equal(s.total_mahasiswa, 1);
  assert.equal(s.terbaru[0].id, b); // terbaru di atas
  assert.ok(a);
});

test('BB-25 laporan memfilter rentang tanggal dan status', () => {
  const e = fresh();
  e.call('createComplaint', { token: e.mhsToken, ...ADUAN });              // 2026-12-14
  e.clock.t += 2 * 24 * 3600 * 1000; // token lama kedaluwarsa (6 jam), login ulang
  const tM = e.call('login', { email: MHS.email, password: MHS.password }).data.token;
  const A = e.call('login', { email: 'admin@sipm.com', password: 'admin123' }).data.token;
  const id2 = e.call('createComplaint', { token: tM, ...ADUAN, judul: 'Judul dua' }).data.id; // 2026-12-16
  e.call('setStatus', { token: A, id: id2, status: 'Selesai' });
  assert.equal(e.call('report', { token: A, dari: '2026-12-14', sampai: '2026-12-14' }).data.total, 1);
  assert.equal(e.call('report', { token: A, dari: '2026-12-14', sampai: '2026-12-16' }).data.total, 2);
  assert.equal(e.call('report', { token: A, dari: '2026-12-15' }).data.total, 1);
  assert.equal(e.call('report', { token: A, dari: '2026-12-14', status: 'Selesai' }).data.total, 1);
  assert.equal(e.call('report', { token: A, dari: '2027-01-01' }).data.total, 0);
});

/* ---------- Profil ---------- */
test('BB-26 ubah profil dan ganti password (password lama wajib benar)', () => {
  const e = fresh();
  const t = e.mhsToken;
  assert.match(e.call('updateProfile', { token: t, nama: 'Budi S', prodi: 'SI', no_hp: '', password_lama: 'salah', password_baru: 'baru123' }).message, /Password lama salah/);
  assert.match(e.call('updateProfile', { token: t, nama: 'Budi S', prodi: 'SI', no_hp: '', password_lama: MHS.password, password_baru: '123' }).message, /Password baru minimal 6/);
  assert.match(e.call('updateProfile', { token: t, nama: 'Bu', prodi: 'SI', no_hp: '' }).message, /Nama minimal 3/);
  assert.match(e.call('updateProfile', { token: t, nama: 'Budi S', prodi: 'SI', no_hp: 'abc' }).message, /Nomor HP tidak valid/);
  const ok = e.call('updateProfile', { token: t, nama: 'Budi S', prodi: 'SI', no_hp: '081111111111', password_lama: MHS.password, password_baru: 'baru123' });
  assert.equal(ok.success, true);
  assert.equal(ok.data.nama, 'Budi S');
  assert.equal(e.call('login', { email: MHS.email, password: MHS.password }).success, false);
  assert.equal(e.call('login', { email: MHS.email, password: 'baru123' }).success, true);
});

/* ---------- White box ---------- */
test('WB-01 aksi tulis memakai LockService dan melepasnya (juga saat error)', () => {
  const e = fresh();
  const before = e.stats.lockWait;
  e.call('createComplaint', { token: e.mhsToken, ...ADUAN });             // sukses
  e.call('createComplaint', { token: e.mhsToken, ...ADUAN, judul: 'a' }); // gagal validasi
  assert.equal(e.stats.lockWait - before, 2);
  assert.equal(e.stats.lockWait, e.stats.lockRelease);
});

test('WB-02 aksi baca tidak memakai lock', () => {
  const e = fresh();
  const before = e.stats.lockWait;
  e.call('myComplaints', { token: e.mhsToken });
  e.call('stats', { token: e.adminToken });
  assert.equal(e.stats.lockWait, before);
});

test('WB-03 hash_ deterministik: password sama menghasilkan hash sama; beda password beda hash', () => {
  const e = createEnv();
  e.call('register', MHS);
  e.call('register', { ...MHS, nim: '202343500009', email: 'x@mail.com' });
  const u = e.sheets.Users._data;
  assert.equal(u[2][4], u[3][4]);
  e.call('register', { ...MHS, nim: '202343500010', email: 'y@mail.com', password: 'berbeda99' });
  assert.notEqual(u[2][4], u[4][4]);
});

test('WB-04 doPost mengembalikan JSON valid untuk input rusak (tanpa crash)', () => {
  const e = createEnv();
  const res = e.api.doPost({ postData: { contents: '{bukan json' } });
  const r = JSON.parse(res.getContent());
  assert.equal(r.success, false);
  const r2 = JSON.parse(e.api.doPost({}).getContent());
  assert.equal(r2.success, false);
});

test('WB-05 doGet menandakan API aktif', () => {
  const e = createEnv();
  assert.equal(JSON.parse(e.api.doGet().getContent()).data, 'SIPM API aktif');
});

test('WB-06 resetAdmin mengembalikan password admin ke nilai bawaan', () => {
  const e = createEnv();
  const t = e.call('login', { email: 'admin@sipm.com', password: 'admin123' }).data.token;
  e.call('updateProfile', { token: t, nama: 'Administrator', prodi: '', no_hp: '', password_lama: 'admin123', password_baru: 'GantiBaru1' });
  assert.equal(e.call('login', { email: 'admin@sipm.com', password: 'admin123' }).success, false);
  e.api.resetAdmin();
  assert.equal(e.call('login', { email: 'admin@sipm.com', password: 'admin123' }).success, true);
});

test('WB-07 setup idempoten: dijalankan dua kali tidak menggandakan admin', () => {
  const e = createEnv();
  e.api.setup();
  assert.equal(e.sheets.Users._data.length, 2);
});

test('WB-08 token valid tetapi akun sudah dihapus dari sheet Users ditolak', () => {
  const e = fresh();
  e.sheets.Users._data.splice(2, 1); // hapus baris mahasiswa
  const r = e.call('me', { token: e.mhsToken });
  assert.equal(r.code, 'AUTH');
  assert.match(r.message, /Akun tidak ditemukan/);
});
