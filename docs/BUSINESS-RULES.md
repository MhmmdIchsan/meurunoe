# Aturan Bisnis Meurunoe

| Atribut | Nilai |
| --- | --- |
| Versi | 1.0 |
| Terakhir diperbarui | 6 Desember 2026 |
| Status | Living document |

> Dokumen ini menjelaskan perilaku **aktual** sistem berdasarkan kode sumber. Jika kode dan dokumen berbeda, kode adalah sumber kebenaran — lalu perbarui dokumen ini.
>
> Referensi kode ditulis relatif dari root repo.

---

## 1. Prinsip Umum

1. Data akademik bersifat hierarkis; sebagian besar fitur gagal jika prasyarat belum ada.
2. Otorisasi dicek di server melalui `AuthMiddleware` (verifikasi JWT + status `is_active` & sinkronisasi role langsung dari DB), `RoleMiddleware`, serta scoping kepemilikan di controller; UI juga menjaga akses per route via `PrivateRoute` (`allowedRoles`) dan `Sidebar`.
3. Semua endpoint personal memakai `user_id` dari JWT claims, bukan input client.
4. Validasi input memakai binding tag Gin + helper `utils.ParseUintParam` / `ParsePagination`; error validasi dikembalikan sebagai `400`, konflik sebagai `409`.
5. Operasi multi-tabel memakai transaksi GORM.
6. Unit test tersedia untuk helper/service backend (`*_test.go`) dan utility frontend (`npm test`).

---

## 2. Role & Wali Kelas

### 2.1 Role yang valid

Didefinisikan di `backend/app/models/role.go`:

| Konstanta | Nilai |
| --- | --- |
| `RoleAdmin` | `admin` |
| `RoleKepalaSekolah` | `kepala_sekolah` |
| `RoleGuru` | `guru` |
| `RoleWaliKelas` | `wali_kelas` |
| `RoleSiswa` | `siswa` |
| `RoleOrangTua` | `orang_tua` |

### 2.2 Perubahan role saat assign wali kelas

**Create kelas** (`backend/app/controllers/kelas_controller.go`):

- Jika `wali_kelas_id` diisi dan guru valid, `users.role_id` guru tersebut diubah menjadi role `wali_kelas` dalam transaksi DB.
- **1 guru maksimal menjadi wali 1 kelas per tahun ajaran** (ditolak `409` jika sudah menjadi wali kelas lain di TA yang sama).
- Nama kelas unik per tahun ajaran (dijaga di controller + composite `uniqueIndex` DB).

**Update kelas**:

- Mendukung unassign wali kelas dengan mengirim `wali_kelas_id: null`.
- Jika wali diganti/dilepas, wali lama dikembalikan ke role `guru` **hanya jika** tidak masih menjadi wali di kelas lain.
- Wali baru divalidasi belum menjadi wali di kelas lain pada TA yang sama, lalu diubah menjadi `wali_kelas`.

**Delete kelas**:

- Ditolak jika masih ada siswa atau jadwal di kelas tersebut.
- Wali dikembalikan ke `guru` **hanya jika** tidak ada kelas lain yang memakai guru tersebut sebagai wali.

### 2.3 Guru yang masih wali / jadwal

`DeleteGuru` menolak penghapusan jika guru masih menjadi `wali_kelas_id` di kelas mana pun atau masih memiliki jadwal aktif (`backend/app/controllers/guru_controller.go`).

### 2.4 Efek ke frontend

- `extractRole`, `ALL_MENU`, dan `filterMenuByRole` terpusat di `frontend/src/utils/rbac.js` dan menggunakan **exact match** (bukan `includes`, mencegah bocor saat role kosong).
- Route frontend dijaga dengan `PrivateRoute allowedRoles={...}` di `frontend/src/App.jsx`.

---

## 3. Autentikasi

| Aturan | Nilai | Referensi |
| --- | --- | --- |
| Login | Email + password | `auth_controller.go` |
| Password hash | bcrypt default cost | `models/user.go` |
| Access token | HS256, 24 jam (`token_type: "access"`) | `utils/jwt.go` |
| Refresh token | HS256, 7 hari (`token_type: "refresh"`), endpoint `POST /api/v1/auth/refresh` | `utils/jwt.go`, `auth_controller.go` |
| Issuer | `sim-sekolah` | `utils/jwt.go` |
| Secret | `JWT_SECRET` wajib diisi (startup gagal jika kosong) | `utils/jwt.go`, `server/main.go` |
| Login password minimal | 6 karakter (binding) | `LoginRequest` |
| Buat user/guru/siswa/ortu & ganti password | minimal 8 karakter | `user/guru/siswa/orang_tua/auth_controller.go` |
| User nonaktif | Ditolak saat login, refresh, dan request protected (`AuthMiddleware` cek DB) | `auth_controller.go`, `middlewares/auth.go` |
| `last_login` | Diperbarui saat login sukses | `auth_controller.go` |

**Klaim JWT** berisi: `user_id`, `role_id`, `nama`, `email`, `role`, `token_type`.

**Frontend**: Fallback mock login telah dihapus. `AuthContext` memvalidasi sesi lewat `GET /auth/me`, dan interceptor `utils/api.js` otomatis memanggil `POST /auth/refresh` saat menerima `401` (dengan deduplikasi agar tidak looping).

---

## 4. Master Data

### 4.1 Tahun ajaran

- Nama wajib, unik tidak dipaksakan di DB (tidak ada unique index).
- Hanya satu yang aktif. Saat create/update dengan `is_aktif=true`, semua TA lain di-set `false`.
- Endpoint aktif tidak ada khusus TA; frontend memakai list.

Referensi: `backend/app/controllers/tahun_ajaran_controller.go`.

### 4.2 Semester

- Terhubung ke tahun ajaran (`tahun_ajaran_id` wajib).
- Hanya satu semester aktif secara global. Saat set aktif, semua semester lain di-set `false`.
- Endpoint `GET /semester/aktif` mengembalikan semester aktif beserta tahun ajaran.

### 4.3 Jurusan

- `kode` unik.
- Tidak ada aturan khusus lain.

### 4.4 Mata pelajaran

- `kode` unik.
- `kkm` default 75.
- KKM **tidak** dipakai untuk validasi ketuntasan nilai; hanya informasi.

---

## 5. Guru, Siswa, Orang Tua

### 5.1 Pembuatan akun

Ketiga entity mendukung dua mode:

1. **Buat akun baru** — email + password wajib.
2. **Tautkan user yang sudah ada** — kirim `user_id`.

Aturan:

- Jika tidak ada `user_id` dan email/password kosong → `400`.
- Jika memakai user existing:
  - Guru: user harus role `guru`; user belum punya data guru.
  - Siswa: user harus role `siswa`; user belum punya data siswa.
  - Orang tua: user belum punya data orang tua.
- Jika membuat akun baru: email harus unik.

Referensi: `guru_controller.go`, `siswa_controller.go`, `orang_tua_controller.go`.

### 5.2 Guru

- `NIP` opsional (`*string`), unik **bila diisi** (kosong disimpan sebagai `NULL`).
- `user_id` unik (satu user satu data guru).
- Tidak bisa dihapus jika masih wali kelas atau masih memiliki jadwal.
- Delete bersifat soft delete dan menonaktifkan user.

### 5.3 Siswa

- `NISN` wajib dan unik.
- `NIS` opsional (`*string`), unik bila diisi (kosong disimpan sebagai `NULL`).
- `user_id` unik.
- `kelas_id` opsional (divalidasi keberadaannya jika diisi).
- Pindah kelas hanya mengubah `kelas_id`; alasan tidak disimpan.
- `GET /siswa/:id` dijaga IDOR (`siswa` hanya diri sendiri, `orang_tua` hanya anak sendiri).
- Delete: soft delete siswa + `users.is_active=false`.

### 5.4 Orang tua

- `user_id` wajib dan `uniqueIndex`.
- Relasi ke siswa melalui `orang_tua_siswa` dengan composite `uniqueIndex (orang_tua_id, siswa_id)`.
- `hubungan` divalidasi (`Ayah`, `Ibu`, `Wali`, case-insensitive saat assign dari sisi ortu).
- Assign dari sisi orang tua:
  - Mendukung format `assignments: [{ siswa_id, hubungan }]` (termasuk array kosong `[]` untuk menghapus semua relasi anak) dan format lama `siswa_ids: []`.
  - Memvalidasi setiap `siswa_id` ada di database sebelum mengganti relasi dalam transaksi.
- Assign dari sisi siswa menolak relasi duplikat.

---

## 6. Jadwal

### 6.1 Aturan validasi bentrok

`backend/app/services/jadwal_service.go`:

- Cakupan pengecekan: **semester yang sama** + **hari yang sama**.
- Bentrok jika interval waktu overlap:
  `jam_mulai_A < jam_selesai_B AND jam_selesai_A > jam_mulai_B`.
- Dua jenis konflik:
  1. **Guru** — guru yang sama mengajar di slot overlap.
  2. **Kelas** — kelas yang sama punya pelajaran di slot overlap.
- Saat update, jadwal itu sendiri dikecualikan (`excludeID`).
- `POST /jadwal/validasi` adalah dry-run tanpa menyimpan.
- `POST /jadwal` dan `PUT /jadwal/:id` menolak jika ada konflik.
- `POST /jadwal/bulk` membuat banyak jadwal sekaligus; periksa perilaku validasi di controller.

### 6.2 Format waktu

- `hari_ke`: 1=Senin … 6=Sabtu.
- `jam_mulai` / `jam_selesai`: string `HH:MM` tervalidasi (`00:00`–`23:59`) dan `jam_mulai < jam_selesai`.
- Bentrok mengembalikan HTTP `409 Conflict`.

### 6.3 Tampilan

- `GET /jadwal/kelas/:kelas_id` mengelompokkan per hari (scoping IDOR untuk `siswa`/`orang_tua`).
- `GET /jadwal/guru/:guru_id` mengelompokkan per hari.
- `GET /jadwal/saya`:
  - Guru/wali: cari `guru.user_id` → jadwal guru.
  - Siswa: cari `siswa.user_id` → kelas → jadwal kelas.
  - Orang tua: menerima `?siswa_id=` (atau anak pertama bila kosong) → jadwal kelas anak.
  - Jika `semester_id` kosong, fallback ke semester aktif.
  - Selain itu: `403`.

---

## 7. Absensi

### 7.1 Status

Hanya empat nilai valid: `hadir`, `izin`, `sakit`, `alfa` (binding `oneof`).

### 7.2 Aturan input

- Satu siswa hanya boleh punya **satu absensi per jadwal per tanggal** (dijaga di controller + composite `uniqueIndex (siswa_id, jadwal_id, tanggal)`).
- Guru/wali hanya dapat menginput/mengubah absensi untuk jadwal yang diajarnya; siswa divalidasi berada di kelas jadwal tersebut.
- Input absensi mengirim notifikasi otomatis ke siswa & orang tua terkait.
- Format tanggal: `YYYY-MM-DD`.
- `BulkInputAbsensi`:
  - Memproses per item, tidak all-or-nothing.
  - Item duplikat/gagal dicatat di hasil.
  - Status HTTP `201` jika semua berhasil, `207` jika sebagian gagal.

### 7.3 Rekap

- `GET /absensi/rekap/siswa/:siswa_id`:
  - Dijaga scoping IDOR (`siswa` hanya diri sendiri, `orang_tua` hanya anak sendiri).
  - Filter opsional `semester_id`, `dari`, `sampai`.
  - Menggunakan agregasi `COUNT` + `FILTER` / `CASE` yang terisolasi pada siswa yang diminta.
- `GET /absensi/rekap/kelas/:kelas_id`:
  - `semester_id` wajib; menggunakan single query `GROUP BY` (tanpa N+1) dan menyertakan `nisn`.
- `GET /absensi/saya`:
  - Siswa: memakai data siswa sendiri.
  - Orang tua: mendukung `?siswa_id=` (validasi anak sendiri; fallback ke anak pertama jika tidak dikirim).
  - `semester_id` wajib.

---

## 8. Nilai

### 8.1 Rumus

`backend/app/controllers/nilai_controller.go`:

```text
NilaiAkhir = (NilaiHarian × 0.4) + (NilaiUTS × 0.3) + (NilaiUAS × 0.3)
```

### 8.2 Predikat

| Rentang | Predikat |
| --- | --- |
| ≥ 90 | A |
| ≥ 80 | B |
| ≥ 70 | C |
| ≥ 60 | D |
| < 60 | E |

### 8.3 Aturan input & update

- Input dan update memvalidasi rentang nilai `0–100` (field update memakai `*float64` agar nilai `0` dapat disimpan), membulatkan `nilai_akhir` ke 2 desimal, dan menghitung ulang `predikat`.
- Dijaga oleh composite `uniqueIndex (siswa_id, mata_pelajaran_id, semester_id)` + validasi kepemilikan jadwal guru.
- Input/update nilai memicu notifikasi otomatis ke siswa & orang tua terkait.
- `GET /nilai` menerapkan scoping untuk `siswa` & `orang_tua` (menutup IDOR).
- `GET /nilai/siswa/:siswa_id` membutuhkan `semester_id`, dijaga IDOR, dan mengembalikan rata-rata & predikat umum.
- `GET /nilai/saya` mendukung `siswa` dan `orang_tua` (via `?siswa_id=`).
- Hapus nilai hanya oleh `admin`, `guru`, atau `wali_kelas` (guru/wali hanya nilai miliknya).

---

## 9. Rapor

### 9.1 Generate

`POST /rapor/generate`:

1. Validasi siswa & semester.
2. Ambil semua nilai siswa pada semester tersebut.
3. Jika tidak ada nilai → `400`.
4. Hitung rekap absensi siswa pada semester tersebut.
5. Buat PDF dengan `gofpdf`.
6. Simpan file ke `storage/rapor/rapor_<siswaID>_sem<semesterID>_<unix>.pdf`.
7. Simpan record `Rapor` dengan status **`published`**.
8. Response menyertakan `rapor` dan `download` URL.

### 9.2 Status

- Generate → `published`.
- `DELETE /rapor/:id` tidak menghapus file; hanya mengubah status menjadi `draft` (arsip).
- Tidak ada endpoint untuk publish ulang atau edit isi rapor.
- Generate ulang akan membuat record baru dan file baru; record lama tetap ada.

### 9.3 Akses

- `POST /rapor/generate` dan `DELETE /rapor/:id`: hanya `admin` dan `wali_kelas` (`wali_kelas` dibatasi pada siswa di kelas bimbingannya; `guru` biasa tidak diperbolehkan).
- Generate rapor mengirim notifikasi otomatis ke siswa & orang tua terkait.
- `GET /rapor`: `admin`, `kepala_sekolah`, `wali_kelas` (hanya kelas sendiri), `guru`.
- `GET /rapor/:id` dan `GET /rapor/:id/download`: dijaga IDOR (`siswa`/`orang_tua` hanya bisa mengakses rapor miliknya/anaknya yang berstatus `published`).
- `GET /rapor/saya`: mendukung `siswa` dan `orang_tua` (`?siswa_id=` eksplisit atau anak pertama jika tidak dikirim), hanya mengembalikan rapor berstatus `published`.
- Download memeriksa keberadaan file di disk; jika hilang → `404`.

---

## 10. E-Learning

### 10.1 Pertemuan

- Dibuat per `jadwal_id` (guru/wali hanya dapat mengelola jadwal yang diajarnya).
- Field: `pertemuan_ke` (wajib rentang **1–18**, unik per jadwal via composite `uniqueIndex`), `tanggal` (`YYYY-MM-DD`, invalid ditolak `400`), `topik`, `deskripsi`.
- Delete pertemuan menghapus cascade seluruh kehadiran, materi, quiz+soal+jawaban, dan tugas+pengumpulan terkait beserta file fisiknya dalam transaksi DB.

### 10.2 Kehadiran

- Input per pertemuan, array siswa; status divalidasi `hadir`, `izin`, `sakit`, `alfa`.
- Memvalidasi siswa berada di kelas jadwal tersebut.
- Upsert: jika relasi `pertemuan_id + siswa_id` sudah ada, update status/keterangan.

### 10.3 Materi

- Tipe valid: `video`, `dokumen`, `link`.
- Mendukung input link (`POST /elearning/materi`) **dan** upload file langsung (`POST /elearning/materi/upload`, maks 10 MB, ekstensi dokumen/gambar whitelisted, disimpan di `storage/materi/`).
- Download file materi lewat endpoint terautentikasi `GET /elearning/materi/:id/download` dengan scoping kelas.
- Delete materi menghapus record dan file fisik (jika ada).

### 10.4 Quiz

- Dibuat per pertemuan dengan daftar soal pilihan ganda; memicu notifikasi ke siswa kelas terkait.
- `durasi_menit` default 30.
- `deadline` diparse `YYYY-MM-DDTHH:mm` dengan zona waktu **WIB (`Asia/Jakarta`)**; jika kosong, tidak ada batas.
- Koreksi otomatis:
  - Jawaban disimpan sebagai JSON `{ "1": "a", ... }` (key = nomor soal).
  - Nilai = **jumlah bobot soal yang benar** (`bobot` default 10).
- Satu siswa satu submission per quiz; submit ulang akan **update** record.
- Submit setelah deadline → `400`.
- `JawabanBenar` **selalu disembunyikan** (`""`) dari response `GET /elearning/quiz` dan `GET /elearning/quiz/:id` untuk role `siswa`.
- `GET /elearning/quiz/jawaban?quiz_id=` hanya untuk `admin`/`guru`/`wali_kelas` (guru/wali hanya quiz jadwalnya).

### 10.5 Tugas

- Dibuat per pertemuan; memicu notifikasi ke siswa kelas terkait.
- `deadline` diparse `YYYY-MM-DDTHH:mm` dengan zona waktu **WIB (`Asia/Jakarta`)**.
- Upload pengumpulan (`POST /elearning/tugas/upload`):
  - Hanya siswa di kelas pertemuan terkait.
  - Maksimal **10 MB**, ekstensi tervalidasi (`.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.xls`, `.xlsx`, `.zip`, `.jpg`, `.jpeg`, `.png`), nama file disanitasi.
  - Disimpan di direktori privat `storage/tugas/` (bukan public static).
  - Download terautentikasi via `GET /elearning/tugas/pengumpulan/:id/download` (siswa pemilik atau guru pengajar/admin).
  - Satu siswa satu pengumpulan per tugas; upload ulang mengganti file & record.
- Guru memberi nilai lewat `PUT /elearning/tugas/nilai/:id` (rentang **0–100**, memicu notifikasi ke siswa & orang tua).
- Delete tugas menghapus semua pengumpulan terkait beserta file fisiknya.

---

## 11. Monitoring Orang Tua

### 11.1 Prasyarat

Admin harus membuat relasi `orang_tua_siswa`. Tanpa relasi:

- `GET /orang-tua/saya/anak` mengembalikan array kosong.
- Endpoint personal orang tua → `400` “Belum ada data anak terdaftar”.

### 11.2 Multi-anak (`?siswa_id=`)

| Endpoint | Perilaku |
| --- | --- |
| `GET /orang-tua/saya/anak` | Mengembalikan **semua** anak |
| `GET /jadwal/saya?siswa_id=` | Memakai anak terpilih (validasi relasi ortu-anak; fallback anak pertama) |
| `GET /absensi/saya?siswa_id=` | Memakai anak terpilih (validasi relasi ortu-anak; fallback anak pertama) |
| `GET /nilai/saya?siswa_id=` | Memakai anak terpilih (validasi relasi ortu-anak; fallback anak pertama) |
| `GET /rapor/saya?siswa_id=` | Memakai anak terpilih (validasi relasi ortu-anak; fallback anak pertama) |
| `GET /nilai/siswa/:id` | Memakai ID anak (dijaga IDOR relasi ortu-anak) |
| `GET /jadwal/kelas/:id` | Memakai ID kelas anak (dijaga IDOR relasi ortu-anak) |

### 11.3 Hubungan

- Nilai `hubungan`: `Ayah`, `Ibu`, `Wali`.

---

## 12. Notifikasi

- Tipe: `absensi`, `nilai`, `jadwal`, `rapor`, `kehadiran`, `general`.
- Model `Notification` terdaftar di `AutoMigrate` dengan soft delete (`DeletedAt`).
- Trigger otomatis aktif pada: input absensi, input/update nilai, generate rapor, pembuatan quiz/tugas baru, dan penilaian tugas (dikirim ke siswa terkait dan orang tuanya bila tertaut).

---

## 13. Activity Log

- Middleware `ActivityLogger(action, entity)` dipasang pada route mutasi penting.
- Hanya mencatat response 2xx, mengisi `entity_id` (dari context `SetAuditEntityID` atau param `:id` numerik), dan mencatat error penulisan log.
- Endpoint baca `GET /api/v1/activity-logs` (khusus `admin`, paginated, filterable `action`, `entity`, `user_id`, `dari`, `sampai`) beserta halaman UI `/audit-log`.

---

## 14. File Upload

| Jenis | Endpoint | Lokasi | Validasi |
| --- | --- | --- | --- |
| Foto profil | `POST /profile/foto` | `uploads/foto-profil/` | Maks 5 MB, `.jpg/.jpeg/.png/.webp`, cek MIME |
| Materi e-learning | `POST /elearning/materi/upload` | `storage/materi/` | Maks 10 MB, dokumen/gambar whitelisted, download terautentikasi |
| Tugas siswa | `POST /elearning/tugas/upload` | `storage/tugas/` | Maks 10 MB, dokumen/gambar whitelisted, download terautentikasi |
| Rapor | `POST /rapor/generate` | `storage/rapor/` | Dibuat server, download terautentikasi |

Catatan:

- Hanya `/uploads/foto-profil` yang disajikan static; `storage/` (`rapor`, `tugas`, `materi`) hanya dapat diakses via endpoint download terautentikasi.
- Nama file disanitasi (`SanitizeFilename`); file lama dihapus saat update foto profil berhasil atau saat delete materi/tugas/pertemuan.

---

## 15. Pagination & Pencarian

Endpoint berpaginasi:

| Endpoint | Query |
| --- | --- |
| `GET /users` | `page`, `limit`, `search`, `role_id` |
| `GET /guru` | `page`, `limit`, `search` |
| `GET /siswa` | `page`, `limit`, `search` |
| `GET /orang-tua` | `page`, `limit`, `search` |

Aturan:

- Default `page=1`, `limit=10`.
- `page < 1` dikoreksi menjadi 1.
- `total_pages = ceil(total / limit)`.
- Endpoint list lain mengembalikan seluruh data (tanpa pagination).

Pencarian memakai `ILIKE` (PostgreSQL) pada nama/email/NISN/NIP sesuai controller.

---

## 16. Soft Delete & Uniqueness

### 16.1 Soft delete

| Model | Soft delete | Efek tambahan |
| --- | --- | --- |
| `User` | Ya | — |
| `Guru` | Ya | User dinonaktifkan |
| `Siswa` | Ya | User dinonaktifkan |
| `Notification` | Ya | — |
| Model lain | Tidak | Hard delete |

Karena email/NISN/NIP memakai unique index dan soft delete, data yang sudah di-soft-delete **masih menempati** nilai unik. Membuat ulang dengan email/NISN yang sama bisa gagal.

### 16.2 Unique index

| Tabel | Kolom |
| --- | --- |
| `users` | `email` |
| `roles` | `nama` |
| `guru` | `user_id`, `nip` (nullable) |
| `siswa` | `user_id`, `nisn`, `nis` (nullable) |
| `orang_tua` | `user_id` |
| `orang_tua_siswa` | `(orang_tua_id, siswa_id)` |
| `jurusan` | `kode` |
| `mata_pelajaran` | `kode` |
| `kelas` | `(nama, tahun_ajaran_id)` |
| `absensi` | `(siswa_id, jadwal_id, tanggal)` |
| `nilai` | `(siswa_id, mata_pelajaran_id, semester_id)` |
| `pertemuan` | `(jadwal_id, pertemuan_ke)` |

---

## 17. Validasi Input Penting

| Domain | Aturan |
| --- | --- |
| Login | email valid, password min 6 |
| Change password | password baru min 8 |
| User | nama 3–100, email valid, password min 8 |
| Kelas | nama max 20, tingkat `X/XI/XII` |
| Siswa | nama 3–100, `jenis_kelamin` `L/P/''`, NISN wajib |
| Guru | nama 3–100, `jenis_kelamin` `L/P/''` |
| Absensi | status `hadir/izin/sakit/alfa`, tanggal `YYYY-MM-DD` |
| Materi | tipe `video/dokumen/link`, judul wajib |
| Link ortu-siswa | hubungan `Ayah/Ibu/Wali` |

---

## 18. Catatan Historis & Aturan yang Telah Diimplementasikan

Seluruh gap aturan bisnis utama v1.0 telah diimplementasikan pada fase hardening & kelengkapan PRD:

1. Validasi rentang nilai `0–100` dan nilai tugas `0–100`.
2. Composite unique constraint pada `kelas`, `orang_tua_siswa`, `absensi`, `nilai`, dan `pertemuan`.
3. Validasi `pertemuan_ke` 1–18 serta cascade delete + hapus file fisik.
4. Validasi tipe, MIME, ukuran (5–10 MB), dan sanitasi nama file upload, dengan download privat untuk materi & tugas.
5. Scoping kepemilikan guru/wali kelas/siswa/orang tua (menutup IDOR dan kebocoran kunci jawaban quiz).
6. Pengecekan 1 guru maksimal 1 wali kelas per tahun ajaran dan cek kelas lain saat unassign/update wali.
7. Trigger notifikasi otomatis pada absensi, nilai, rapor, quiz, tugas, dan penilaian tugas.
8. Refresh token (`POST /api/v1/auth/refresh`), `JWT_SECRET` wajib, dan endpoint + UI Audit Log.
