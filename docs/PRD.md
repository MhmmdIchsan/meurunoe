# PRD — Meurunoe SIM Sekolah

| Atribut | Nilai |
| --- | --- |
| Nama produk | Meurunoe — Sistem Informasi Manajemen Sekolah |
| Versi dokumen | 1.0 |
| Status | Living document |
| Terakhir diperbarui | 6 Desember 2026 |
| Pemilik produk | Pemilik repo / admin sekolah |
| Audiens | Product owner, developer, AI agent, operator sekolah |

> Dokumen ini menjelaskan **apa** yang dibangun dan **mengapa**. Detail teknis ada di [`ARCHITECTURE.md`](./ARCHITECTURE.md), aturan bisnis di [`BUSINESS-RULES.md`](./BUSINESS-RULES.md), dan daftar endpoint di [`API-REFERENCE.md`](./API-REFERENCE.md).

---

## 1. Ringkasan Eksekutif

Meurunoe adalah aplikasi web untuk mengelola operasional akademik sekolah menengah kejuruan: data master, jadwal, absensi, penilaian, rapor, e-learning, dan monitoring orang tua. Sistem memiliki 6 role dengan hak akses berbeda, serta mendukung pembuatan rapor PDF dan ekspor laporan.

Tujuan utamanya adalah menggantikan pencatatan manual yang tersebar (buku absen, spreadsheet nilai, rekap rapor) dengan satu sumber data yang konsisten dan dapat diakses sesuai peran.

---

## 2. Latar Belakang & Masalah

Sekolah umumnya menghadapi masalah berikut:

1. **Data terpisah-pisah** — data siswa di spreadsheet, absensi di buku, nilai di file terpisah.
2. **Rekap lambat** — wali kelas harus menghitung kehadiran dan nilai secara manual.
3. **Orang tua tidak punya visibilitas** — informasi nilai/absensi baru diterima saat pembagian rapor.
4. **Distribusi materi tidak terpusat** — materi dan tugas tersebar di grup chat.
5. **Kesalahan input** — tidak ada validasi bentrok jadwal atau duplikasi absensi.

Meurunoe menjawab masalah tersebut dengan:

- basis data terpusat,
- validasi di sisi server,
- akses berbasis role,
- rekap absensi/nilai otomatis,
- rapor PDF yang dapat diunduh,
- portal e-learning dan monitoring orang tua.

---

## 3. Tujuan

### 3.1 Tujuan produk

1. Menyediakan satu sumber data akademik yang konsisten.
2. Mempercepat pekerjaan guru dan wali kelas (absensi, nilai, rekap, rapor).
3. Memberi siswa dan orang tua akses mandiri ke data akademik.
4. Menyediakan kanal e-learning sederhana (pertemuan, materi, quiz, tugas).
5. Menjaga keamanan data melalui autentikasi dan otorisasi berbasis role.

### 3.2 Metrik sukses (usulan, belum diinstrumentasi)

| Metrik | Target awal | Cara mengukur |
| --- | --- | --- |
| Waktu input absensi satu kelas | < 3 menit | Observasi manual |
| Waktu generate rapor per siswa | < 10 detik | Log/observasi |
| Guru aktif menggunakan sistem | ≥ 80% guru | Data login |
| Orang tua mengakses minimal 1×/bulan | ≥ 50% akun ortu | Data login |
| Kesalahan input ganda absensi | 0 | Unique check di server |

> Saat ini belum ada instrumentasi analytics produk. Metrik di atas adalah usulan.

---

## 4. Non-Goals (Di Luar Ruang Lingkup)

Hal berikut **bukan** tujuan versi ini:

- Pembayaran SPP/keuangan sekolah.
- Penerimaan peserta didik baru (PPDB) online.
- Manajemen inventaris/sarana prasarana.
- Aplikasi mobile native (Android/iOS).
- Chat real-time guru–siswa–orang tua.
- Video conference bawaan.
- Multi-sekolah (multi-tenant) dalam satu instalasi.
- Integrasi Dapodik.
- Tanda tangan digital rapor.
- Notifikasi push/email/WhatsApp otomatis (belum diimplementasikan).

---

## 5. Persona & Role

| Role | Kode | Kebutuhan utama | Hak akses |
| --- | --- | --- | --- |
| Admin | `admin` | Menyiapkan data master dan mengelola user | Penuh |
| Kepala Sekolah | `kepala_sekolah` | Memantau sekolah tanpa mengubah data | Read-only monitoring + laporan |
| Guru | `guru` | Input absensi & nilai, kelola e-learning | Kelas yang diajar |
| Wali Kelas | `wali_kelas` | Sama seperti guru + monitoring & rapor kelas bimbingan | Kelas bimbingan |
| Siswa | `siswa` | Melihat jadwal, nilai, rapor, e-learning | Data sendiri |
| Orang Tua | `orang_tua` | Memantau perkembangan anak | Data anak yang di-assign |

Catatan penting:

- `guru` dan `wali_kelas` adalah dua role terpisah di database, tetapi **fungsional digabung**. Assign wali kelas mengubah `users.role_id`; melepasnya mengembalikan ke `guru`.
- Role tidak bisa diubah sendiri oleh user; hanya admin (atau proses assign wali kelas).
- Orang tua tidak melihat data apa pun sebelum admin menghubungkan orang tua ke siswa.

---

## 6. Model Operasional & Hirarki Data

### 6.1 Urutan setup awal

```text
Role → User → Tahun Ajaran → Semester → Jurusan → Mata Pelajaran
                                                   ↓
User (Guru) → Guru ────────────────────────────────┤
                                                   ↓
                 Kelas (jurusan + wali_kelas + TA)  │
                                                   ↓
User (Siswa) → Siswa (assign ke kelas) ─────────────┤
                                                   ↓
User (Ortu) → Orang Tua → Assign ke Siswa ──────────┤
                                                   ↓
                                   Jadwal (kelas + guru + mapel + semester)
                                                   ↓
                             Absensi (siswa + jadwal + tanggal)
                                                   ↓
                             Nilai (siswa + mapel + semester)
                                                   ↓
                             Rapor (siswa + semester) → generate wali kelas
```

### 6.2 Prasyarat per fitur

| Fitur | Prasyarat |
| --- | --- |
| Jadwal | Tahun ajaran, semester, jurusan, kelas, guru, mapel |
| Absensi | Jadwal + siswa di kelas tersebut |
| Nilai | Siswa + mapel + semester |
| Rapor | Nilai siswa di semester tersebut + data kelas |
| E-Learning | Jadwal + pertemuan |
| Monitoring orang tua | Relasi `orang_tua_siswa` |

---

## 7. Ruang Lingkup Modul

Legenda: ✅ berfungsi · 🟡 sebagian · ⛔ belum ada

| Modul | Deskripsi | Status | Catatan |
| --- | --- | --- | --- |
| Autentikasi | Login, JWT, refresh token, ganti password | ✅ | Mock login dihapus; refresh token aktif via `/auth/refresh` |
| Profil | Lihat/edit profil, upload foto, ganti password | ✅ | Foto: jpg/jpeg/png/webp maks 2 MB dengan cek magic bytes |
| Manajemen User | CRUD user + pagination + filter role | ✅ | Admin only; edit password didukung |
| Master Akademik | Tahun ajaran, semester, jurusan, mapel | ✅ | Satu TA/semester aktif pada satu waktu; write khusus admin |
| Guru | CRUD data guru + akun | ✅ | Write khusus admin; `NIP` nullable |
| Siswa | CRUD data siswa, assign kelas, pindah kelas | ✅ | Write khusus admin; `NIS` nullable |
| Orang Tua | CRUD data ortu + assign anak | ✅ | Write khusus admin; dukung lepas semua anak |
| Kelas | CRUD kelas + wali kelas | ✅ | 1 guru maks 1 kelas wali/TA; transaksi DB |
| Jadwal | CRUD jadwal + validasi bentrok + bulk | ✅ | Format `HH:MM` tervalidasi; write khusus admin |
| Absensi | Input per jadwal, bulk, rekap | ✅ | Rekap anti N+1 + notifikasi otomatis |
| Nilai | Input harian/UTS/UAS, auto nilai akhir & predikat | ✅ | Bobot 40/30/30 + pembulatan + notifikasi otomatis |
| Rapor | Generate PDF, download, arsip | ✅ | Generate khusus `admin` & `wali_kelas`; FE terintegrasi penuh |
| E-Learning — Pertemuan | CRUD pertemuan per jadwal | ✅ | Validasi pertemuan 1–18 + cascade delete |
| E-Learning — Kehadiran | Input kehadiran per pertemuan | ✅ | Status `hadir/izin/sakit/alfa` tervalidasi dalam transaksi |
| E-Learning — Materi | Metadata URL & upload file materi | ✅ | Upload maks 10 MB + download terautentikasi |
| E-Learning — Quiz | Soal PG, submit, koreksi otomatis | ✅ | Kunci jawaban disembunyikan dari siswa/ortu; deadline WIB |
| E-Learning — Tugas | Buat tugas, upload, beri nilai | ✅ | Validasi tipe/ukuran 10 MB + download terautentikasi |
| Monitoring Siswa | Jadwal, nilai, rapor sendiri | ✅ | Menu Sidebar lengkap + proteksi IDOR |
| Monitoring Orang Tua | Nilai, jadwal, absensi, rapor anak | ✅ | Konsisten multi-anak via `?siswa_id=` + validasi relasi |
| Analytics | Statistik kelas, kehadiran, nilai | ✅ | Menu Sidebar aktif + bebas N+1 & NaN% |
| Laporan | Rekap kelas + export Excel | ✅ | Header & tabel terpisah rapi (`A4`) |
| Notifikasi | List, tandai dibaca, hapus, trigger otomatis | ✅ | Trigger aktif untuk absensi, nilai, rapor, quiz, tugas |
| Audit Log | Model, middleware `entity_id`, API & UI admin | ✅ | Endpoint `/activity-logs` + halaman `/audit-log` |
| Export PDF/Excel | Rapor backend PDF, rekap PDF/Excel | ✅ | gofpdf (rapor resmi) + jsPDF + xlsx |

---

## 8. User Flow per Role

### 8.1 Admin

**Tujuan:** menyiapkan dan memelihara seluruh data.

1. Login.
2. Buat tahun ajaran dan set aktif.
3. Buat semester dan set aktif.
4. Buat jurusan.
5. Buat mata pelajaran beserta KKM.
6. Buat user dengan role yang sesuai.
7. Lengkapi data guru (pilih/tutup user guru).
8. Buat kelas (jurusan + tahun ajaran + wali kelas opsional).
9. Lengkapi data siswa dan assign ke kelas.
10. Lengkapi data orang tua dan assign ke siswa.
11. Buat jadwal pelajaran.
12. Pantau absensi, nilai, rapor, dan laporan.
13. Kelola profil sendiri.

**Batasan:** admin tidak otomatis menjadi wali kelas; generate rapor tetap bisa dilakukan admin.

### 8.2 Kepala Sekolah

**Tujuan:** memantau tanpa mengubah.

1. Login.
2. Lihat dashboard analytics.
3. Lihat data siswa, guru, kelas (read-only).
4. Lihat jadwal semua kelas.
5. Lihat rapor.
6. Lihat dan export laporan.
7. Kelola profil sendiri.

**Batasan:** tidak bisa input absensi/nilai atau mengubah master data.

### 8.3 Guru

**Tujuan:** mengelola kelas yang diajar.

1. Login.
2. Lihat jadwal mengajar sendiri.
3. Input absensi per jadwal atau bulk per kelas.
4. Input nilai harian/UTS/UAS.
5. Kelola e-learning: pertemuan, kehadiran, materi, quiz, tugas.
6. Lihat data siswa/kelas yang diajar (read-only).
7. Kelola profil sendiri.

**Batasan:** tidak bisa generate rapor kecuali juga menjabat wali kelas (role berubah).

### 8.4 Wali Kelas

**Tujuan:** guru + tanggung jawab kelas bimbingan.

1. Login.
2. Lihat dashboard kelas bimbingan.
3. Monitoring kelas: daftar siswa + rekap absensi + persentase kehadiran.
4. Input absensi dan nilai seperti guru.
5. Lihat jadwal mengajar.
6. Generate rapor siswa di kelas bimbingan.
7. Export rekap PDF.
8. Kelola profil sendiri.

**Batasan:** akses rapor terbatas pada siswa di kelas yang diampu sebagai wali.

### 8.5 Siswa

**Tujuan:** melihat data pribadi dan mengikuti e-learning.

1. Login.
2. Lihat jadwal kelas.
3. Lihat nilai per semester + rata-rata + predikat.
4. Lihat dan unduh rapor.
5. Akses e-learning: materi, quiz, tugas.
6. Kelola profil sendiri.

**Batasan:** read-only untuk data akademik; hanya bisa submit quiz/tugas.

### 8.6 Orang Tua

**Tujuan:** memantau anak.

1. Login.
2. Pilih anak (jika lebih dari satu).
3. Lihat ringkasan: rata-rata nilai, persentase kehadiran, izin/sakit/alfa, nilai terbaru.
4. Lihat nilai lengkap anak.
5. Lihat jadwal anak.
6. Lihat rapor anak.
7. Kelola profil sendiri.

**Prasyarat:** admin sudah meng-assign orang tua ke siswa.

**Batasan saat ini:** beberapa endpoint (absensi & rapor personal) memakai anak pertama; pemilihan anak belum konsisten di semua halaman.

---

## 9. Functional Requirements & Acceptance Criteria

### 9.1 Autentikasi & Profil

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-AUTH-01 | User dapat login dengan email & password | Email valid + password benar → dapat token & data user; salah → 401 | ✅ |
| FR-AUTH-02 | Password disimpan sebagai hash | Tidak ada password plaintext di DB; bcrypt digunakan | ✅ |
| FR-AUTH-03 | Token JWT berlaku 24 jam | Token kedaluwarsa → 401; frontend redirect ke login | ✅ |
| FR-AUTH-04 | User dapat mengganti password | Password lama benar + baru minimal 8 karakter → tersimpan | ✅ |
| FR-AUTH-05 | User dapat mengubah profil & foto | Nama/telepon berubah; foto jpg/jpeg/png/webp tersimpan | ✅ |
| FR-AUTH-06 | Refresh token | Endpoint refresh tersedia dan dipakai frontend | ✅ |

### 9.2 Manajemen User

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-USER-01 | Admin dapat melihat user dengan pagination | Respons memuat `pagination.page/limit/total/total_pages` | ✅ |
| FR-USER-02 | Admin dapat mencari & memfilter user | Filter `search` (nama/email) dan `role_id` bekerja | ✅ |
| FR-USER-03 | Admin dapat membuat/mengubah/menghapus user | Email unik; password minimal 8; role valid | ✅ |
| FR-USER-04 | User nonaktif tidak bisa login | `is_active=false` → 401 | ✅ |

### 9.3 Master Akademik

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-MASTER-01 | CRUD tahun ajaran | Hanya satu TA aktif; set aktif menonaktifkan yang lain | ✅ |
| FR-MASTER-02 | CRUD semester | Terhubung ke TA; hanya satu semester aktif | ✅ |
| FR-MASTER-03 | CRUD jurusan | Kode unik | ✅ |
| FR-MASTER-04 | CRUD mata pelajaran | Kode unik; KKM default 75 | ✅ |
| FR-MASTER-05 | Admin dapat menyiapkan data sebelum operasional | Urutan setup di bagian 6 dapat dijalankan tanpa error | ✅ |

### 9.4 Guru, Siswa, Orang Tua

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-GURU-01 | Admin dapat membuat data guru + akun | Bisa buat akun baru atau tautkan user role guru | ✅ |
| FR-GURU-02 | NIP unik bila diisi | Duplikat NIP → 400 | ✅ |
| FR-SISWA-01 | Admin dapat membuat data siswa + akun | NISN wajib & unik; NIS opsional | ✅ |
| FR-SISWA-02 | Siswa dapat dipindah kelas | `PATCH /siswa/:id/pindah-kelas` memperbarui `kelas_id` | ✅ |
| FR-SISWA-03 | Siswa dapat ditautkan ke orang tua | Relasi unik per pasangan; `hubungan` Ayah/Ibu/Wali | ✅ |
| FR-ORTU-01 | Admin dapat membuat data orang tua + akun | Bisa buat akun baru atau tautkan user role orang tua | ✅ |
| FR-ORTU-02 | Admin dapat assign banyak siswa ke orang tua | Assign mengganti relasi lama; mengembalikan jumlah | ✅ |

### 9.5 Kelas & Wali Kelas

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-KELAS-01 | CRUD kelas | Tingkat hanya X/XI/XII; jurusan & TA wajib | ✅ |
| FR-KELAS-02 | Assign wali kelas mengubah role user | Guru yang di-assign menjadi `wali_kelas` | ✅ |
| FR-KELAS-03 | Lepas wali mengembalikan role | Jika tidak menjadi wali di kelas lain → kembali `guru` | ✅ |
| FR-KELAS-04 | Guru yang masih wali tidak bisa dihapus | Delete guru → 400 | ✅ |

### 9.6 Jadwal

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-JADWAL-01 | CRUD jadwal per kelas/guru/mapel/semester | Jadwal tersimpan dengan hari & jam | ✅ |
| FR-JADWAL-02 | Validasi bentrok guru | Slot overlap untuk guru sama di semester sama → ditolak | ✅ |
| FR-JADWAL-03 | Validasi bentrok kelas | Slot overlap untuk kelas sama di semester sama → ditolak | ✅ |
| FR-JADWAL-04 | Bulk create | Banyak jadwal dapat dibuat sekaligus | ✅ |
| FR-JADWAL-05 | Tampilan mingguan | Jadwal dikelompokkan per hari untuk kelas/guru | ✅ |
| FR-JADWAL-06 | Jadwal personal | Guru/wali melihat jadwal mengajar; siswa melihat jadwal kelas | ✅ |

### 9.7 Absensi

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-ABS-01 | Input absensi satu siswa | Status salah → 400; duplikat → 400 | ✅ |
| FR-ABS-02 | Input massal satu kelas | Respons per item; status 207 bila sebagian gagal | ✅ |
| FR-ABS-03 | Rekap per siswa | Mengembalikan total & persentase hadir | ✅ |
| FR-ABS-04 | Rekap per kelas | Per siswa: hadir/izin/sakit/alfa + persentase | ✅ |
| FR-ABS-05 | Siswa/orang tua melihat rekap sendiri | `semester_id` wajib; ortu mendukung `?siswa_id=` eksplisit | ✅ |

### 9.8 Nilai

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-NILAI-01 | Input nilai harian/UTS/UAS | Nilai akhir & predikat dihitung otomatis | ✅ |
| FR-NILAI-02 | Update nilai menghitung ulang | Nilai akhir/predikat ikut berubah | ✅ |
| FR-NILAI-03 | Rekap nilai per siswa/semester | Total mapel, rata-rata, predikat umum | ✅ |
| FR-NILAI-04 | Siswa melihat nilai sendiri | `semester_id` wajib | ✅ |
| FR-NILAI-05 | Orang tua melihat nilai anak | Memakai endpoint siswa dengan otorisasi role | ✅ |

### 9.9 Rapor

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-RAPOR-01 | Generate rapor PDF | Butuh nilai di semester tsb; file dibuat di `storage/rapor/` | ✅ |
| FR-RAPOR-02 | Rapor menyertakan identitas, nilai, absensi | PDF memuat data siswa, mapel, nilai, rekap absensi | ✅ |
| FR-RAPOR-03 | Download rapor | File ada → terunduh; tidak ada → 404 | ✅ |
| FR-RAPOR-04 | Arsip rapor | Delete mengubah status menjadi `draft`, bukan hapus file | ✅ |
| FR-RAPOR-05 | Siswa/orang tua melihat rapor sendiri | Siswa berdasarkan user; ortu mendukung `?siswa_id=` eksplisit (hanya `published`) | ✅ |

### 9.10 E-Learning

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-EL-01 | Guru membuat pertemuan per jadwal | Pertemuan tersimpan dengan tanggal & topik | ✅ |
| FR-EL-02 | Input kehadiran per pertemuan | Upsert per siswa; status hadir/izin/sakit/alfa | ✅ |
| FR-EL-03 | Materi | Guru menambah materi bertipe video/dokumen/link (URL & upload) | ✅ |
| FR-EL-04 | Quiz | Guru membuat soal PG; siswa submit; koreksi otomatis; kunci jawaban tersembunyi | ✅ |
| FR-EL-05 | Deadline quiz | Submit setelah deadline (WIB) → 400 | ✅ |
| FR-EL-06 | Tugas | Guru membuat tugas; siswa upload (tervalidasi 10 MB); guru unduh & beri nilai | ✅ |
| FR-EL-07 | Upload materi file | File materi terunggah, tervalidasi (maks 10 MB), & dapat diunduh terautentikasi | ✅ |
| FR-EL-08 | Validasi pertemuan 1–18 | Pertemuan di luar 1–18 ditolak | ✅ |

### 9.11 Notifikasi, Laporan, Analytics

| ID | Requirement | Acceptance criteria | Status |
| --- | --- | --- | --- |
| FR-NOTIF-01 | User melihat notifikasi sendiri | List terbaru + jumlah unread | ✅ |
| FR-NOTIF-02 | User menandai dibaca / menghapus | Satu atau semua | ✅ |
| FR-NOTIF-03 | Notifikasi otomatis saat absensi/nilai/rapor/quiz/tugas dibuat | Notifikasi muncul di akun siswa & orang tua terkait | ✅ |
| FR-REPORT-01 | Analytics kelas | Statistik siswa, kehadiran, nilai tampil | ✅ |
| FR-REPORT-02 | Export laporan Excel | File terunduh dengan data sesuai filter & header rapi | ✅ |
| FR-AUDIT-01 | Audit log dapat dibaca admin | Endpoint `/activity-logs` & UI `/audit-log` tersedia untuk admin | ✅ |

---

## 10. Aturan Bisnis

Ringkasan; detail lengkap di [`BUSINESS-RULES.md`](./BUSINESS-RULES.md).

- Nilai akhir = 40% harian + 30% UTS + 30% UAS.
- Predikat: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, E < 60.
- Satu siswa hanya boleh satu absensi per jadwal per tanggal.
- Bentrok jadwal dicek untuk guru dan kelas pada semester yang sama.
- Wali kelas ditentukan oleh `kelas.wali_kelas_id`; role user mengikuti.
- Rapor langsung `published`; arsip = `draft`.
- Orang tua hanya melihat anak yang di-assign.
- Beberapa endpoint orang tua memakai anak pertama.

---

## 11. Non-Functional Requirements

### 11.1 Keamanan

- Password di-hash dengan bcrypt.
- JWT HS256, expiry 24 jam.
- RBAC dicek di server, bukan hanya di UI.
- Endpoint personal memfilter berdasarkan `user_id` dari claims.
- **Belum ada:** rate limiting, account lockout, refresh token rotation, 2FA.
- **Perlu diperbaiki:** fallback `JWT_SECRET`, CORS `*` + credentials, mock login fallback.

### 11.2 Kinerja

- Target respons API < 500 ms untuk data normal (< 10.000 baris).
- Pagination wajib untuk daftar user/guru/siswa/orang tua.
- Beberapa rekap melakukan query per siswa (N+1); perlu optimasi bila data besar.

### 11.3 Keandalan

- AutoMigrate saat start; tidak ada rollback otomatis.
- Generate rapor menulis file ke disk; kegagalan disk harus ditangani.
- Belum ada backup/restore otomatis.

### 11.4 Usability

- UI responsif desktop-first.
- Dukungan dark mode.
- Pesan error backend berbahasa Indonesia.
- Navigasi sidebar difilter per role.

### 11.5 Kompatibilitas

- Browser modern (Chrome/Edge/Firefox/Safari versi terbaru).
- PostgreSQL 13+.
- Go 1.23+, Node.js 18+.

### 11.6 Maintainability

- Dokumen generated dari kode (RBAC, model, API).
- Belum ada automated test; ini risiko utama.
- Struktur controller per domain memudahkan navigasi.

---

## 12. Asumsi & Batasan

1. Satu instalasi melayani satu sekolah.
2. Data master diisi admin sebelum operasional.
3. Guru hanya mengajar kelas yang ada di jadwal; pembatasan ketat per jadwal belum sepenuhnya ditegakkan di semua endpoint.
4. Orang tua terhubung ke siswa melalui tabel relasi.
5. File upload disimpan di filesystem lokal, bukan object storage.
6. Tidak ada integrasi eksternal (Dapodik, WhatsApp, email).
7. Bahasa antarmuka: Indonesia.

---

## 13. Rencana Rilis

Lihat [`ROADMAP.md`](./ROADMAP.md) untuk status dan prioritas. Ringkas:

- **Sekarang:** stabilkan fitur inti, perbaiki keamanan auth, tambah test.
- **Berikutnya:** trigger notifikasi, upload materi, refresh token, perbaikan multi-anak orang tua.
- **Nanti:** Docker/CI, audit log UI, integrasi eksternal.

---

## 14. Pertanyaan Terbuka

1. Apakah satu guru boleh menjadi wali di lebih dari satu kelas? Saat ini tidak ada unique constraint.
2. Apakah rapor boleh diedit setelah `published`, atau harus generate ulang?
3. Apakah orang tua perlu bisa memilih anak aktif secara global di UI?
4. Apakah pertemuan e-learning harus dibatasi 1–18 di backend?
5. Berapa batas ukuran file upload tugas yang diizinkan?
6. Apakah nilai KKM dipakai untuk validasi ketuntasan, atau hanya informasi?
7. Apakah kepala sekolah boleh mengunduh semua rapor sekaligus?
8. Apakah perlu audit log yang bisa dibaca admin?

---

## 15. Lampiran: Istilah

| Istilah | Arti |
| --- | --- |
| TA | Tahun Ajaran, contoh `2024/2025` |
| KKM | Kriteria Ketuntasan Minimal |
| Wali Kelas | Guru penanggung jawab satu kelas |
| Rapor | Dokumen hasil belajar per semester |
| Pertemuan | Sesi pembelajaran dalam e-learning |
| Pengumpulan | Jawaban/file tugas yang diunggah siswa |
| RBAC | Role-Based Access Control |
| Soft delete | Data ditandai terhapus, tidak dihapus permanen |
