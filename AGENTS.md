# AGENTS.md — Panduan untuk AI Agent

> **Titik masuk wajib** bagi AI agent (Claude Code, Codex, Cursor, Gemini CLI, dll.) sebelum mengubah kode.
> Baca file ini sampai selesai, lalu buka dokumen pendukung yang relevan.
> Ditulis dalam Bahasa Indonesia agar konsisten dengan dokumentasi proyek.

---

## 1. Ringkasan Proyek

**Meurunoe / SIM Sekolah** adalah Sistem Informasi Manajemen Sekolah berbasis web untuk mengelola siswa, guru, kelas, jadwal, absensi, nilai, rapor, e-learning, dan monitoring orang tua.

| Layer | Teknologi |
| --- | --- |
| Backend | Go 1.23, Gin, GORM, PostgreSQL, JWT |
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, Chart.js, jsPDF, xlsx |
| Auth | JWT HS256, access token 24 jam, RBAC 6 role |
| Database | PostgreSQL via GORM AutoMigrate |

Role yang ada: `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua`.

> **Penting:** `guru` dan `wali_kelas` adalah dua role berbeda di database, tetapi secara fungsional digabung. Guru yang di-assign sebagai wali kelas otomatis role-nya berubah menjadi `wali_kelas`; jika dilepas, kembali menjadi `guru`.

---

## 2. Identitas & Konvensi Nama

| Hal | Nilai |
| --- | --- |
| Nama produk | **Meurunoe** |
| Folder repo | `meurunoe/` |
| Go module | `sim-sekolah` |
| Nama database default | `meurunoe` |
| Base API | `/api/v1` |
| Backend dev | `http://localhost:8080` |
| Frontend dev | `http://localhost:3000` |
| Prefix tabel | plural snake_case (default GORM) |

Jangan mengganti nama module/package/prefix tabel tanpa alasan kuat dan tanpa memperbarui semua import.

---

## 3. Command Penting

### Backend (dari `backend/`)

```bash
make run            # go run ./server/main.go
make dev            # hot reload (butuh air)
make build          # build ke bin/sim-sekolah
make start          # build + run binary
make seed           # seed 6 role + admin
make seed-akademik  # seed mapel + guru + kelas (butuh TA & jurusan)
make seed-siswa     # seed 12 siswa dummy
make tidy           # go mod tidy
make docs           # regenerate docs/RBAC.md, docs/DATA-MODEL.md, docs/API-REFERENCE.md
```

### Frontend (dari `frontend/`)

```bash
npm install
npm run dev      # Vite di port 3000, proxy /api/v1 → localhost:8080
npm run build    # production build ke dist/
npm run preview  # preview hasil build
```

### Akun hasil seeder

- `make seed` **hanya** membuat role + admin:
  - Email: `admin@simsekolah.sch.id`
  - Password: `Admin@12345`
- `make seed-akademik` membuat guru (password `Guru@123`) dan kelas, **setelah** admin membuat Tahun Ajaran + Jurusan.
- `make seed-siswa` membuat 12 siswa (password `Siswa@123`).
- Role lain tidak otomatis dibuat; buat lewat panel admin.

> Jangan menganggap README lama sebagai sumber kebenaran akun. Selalu cek `backend/migrations/seeder/`.

---

## 4. Peta Repo

| Mau mengubah... | Buka... |
| --- | --- |
| Entry point backend | `backend/server/main.go` |
| Koneksi DB / env / migrasi | `backend/config/` |
| Route + middleware | `backend/app/routes/routes.go` |
| Handler HTTP | `backend/app/controllers/*.go` |
| Model GORM | `backend/app/models/*.go` |
| Business logic non-HTTP | `backend/app/services/` |
| Auth / RBAC / audit middleware | `backend/app/middlewares/` |
| JWT & response helper | `backend/utils/` |
| Seeder | `backend/migrations/seeder/` |
| Entry point frontend | `frontend/src/main.jsx`, `frontend/src/App.jsx` |
| Auth & role frontend | `frontend/src/context/AuthContext.jsx` |
| Layout & menu sidebar | `frontend/src/components/Layout/` |
| Halaman | `frontend/src/pages/<Domain>/` |
| Service API frontend | `frontend/src/services/*.js` |
| Axios instance | `frontend/src/utils/api.js` |
| Dokumentasi | `docs/` |

---

## 5. Alur Request

```
Browser
  → React page
  → services/<domain>Service.js
  → utils/api.js (inject Bearer token)
  → Vite proxy /api/v1
  → Gin route
  → AuthMiddleware (validasi JWT, simpan claims)
  → RoleMiddleware (cek role)
  → ActivityLogger (opsional, untuk request mutasi)
  → controller
  → GORM / service
  → utils.Response* (envelope JSON)
```

- Claims diambil dengan `middlewares.GetCurrentUser(c)`.
- Semua endpoint di grup `protected` wajib token, kecuali `/api/v1/health` dan `/api/v1/auth/login`.

---

## 6. Invariant yang Tidak Boleh Dilanggar

1. **Response envelope**: gunakan `utils.ResponseOK`, `ResponseCreated`, `ResponseBadRequest`, `ResponseUnauthorized`, `ResponseForbidden`, `ResponseNotFound`, `ResponseInternalError`, atau `ResponsePaginated`. Jangan menambah `c.JSON` manual baru.
2. **Model baru wajib didaftarkan** di `backend/config/migrate.go` agar ikut AutoMigrate.
3. **Role** hanya dari konstanta `backend/app/models/role.go`. Jangan hardcode string role baru.
4. **Urutan middleware route**: `AuthMiddleware` → `RoleMiddleware` → `ActivityLogger` → handler.
5. **Password** selalu di-hash. Gunakan `User.HashPassword` / `CheckPassword`; hook `BeforeCreate` sudah meng-hash otomatis. Untuk update password, ikuti pola `ChangePassword` (bypass hook dengan `Update("password", ...)`).
6. **JWT claims** jangan diubah bentuknya tanpa memperbarui `utils/jwt.go`, `middlewares/auth.go`, dan frontend `extractRole`.
7. **Pagination** hanya dipakai di endpoint users, guru, siswa, orang tua. Endpoint list lain mengembalikan array penuh.
8. **Soft delete** hanya ada di `User`, `Guru`, `Siswa`, dan `Notification` (`gorm.DeletedAt`). Model lain hard delete.
9. **Upload** disimpan di `uploads/` (disajikan via `r.Static("/uploads", "./uploads")`) atau `storage/rapor/` untuk PDF. Jangan simpan file di luar folder tersebut.
10. **Dokumen generated** (`docs/RBAC.md`, `docs/DATA-MODEL.md`, `docs/API-REFERENCE.md`) jangan diedit manual. Ubah generator di `backend/cmd/docgen/` lalu jalankan `make docs`.
11. **Activity log** hanya dipasang di route mutasi tertentu. Jangan menganggap semua perubahan tercatat.
12. **Notifikasi** saat ini belum punya trigger otomatis. `SendNotification` tersedia tetapi tidak dipanggil controller mana pun. Jangan mengklaim fitur notifikasi berjalan penuh.

---

## 7. RBAC Ringkas

| Role | Akses utama |
| --- | --- |
| `admin` | Penuh: user, master data, jadwal, absensi, nilai, rapor, laporan |
| `kepala_sekolah` | Read-only monitoring, analytics, laporan, jadwal, siswa, guru, kelas, rapor |
| `guru` | Jadwal sendiri, absensi, nilai, e-learning, monitoring kelas (jika wali) |
| `wali_kelas` | Sama seperti guru + generate rapor kelas bimbingan |
| `siswa` | Jadwal, nilai sendiri, rapor sendiri, e-learning |
| `orang_tua` | Monitoring anak: nilai, jadwal, absensi, rapor |

Matriks lengkap per endpoint: [`docs/RBAC.md`](./docs/RBAC.md).

---

## 8. Business Rules Ringkas

- Nilai akhir = `harian × 40% + UTS × 30% + UAS × 30%`.
- Predikat: `>= 90 A`, `>= 80 B`, `>= 70 C`, `>= 60 D`, sisanya `E`.
- Bentrok jadwal dicek dari sisi **guru** dan **kelas**, hanya dalam semester yang sama.
- Absensi: `hadir`, `izin`, `sakit`, `alfa`. Satu siswa hanya boleh 1 absensi per jadwal per tanggal.
- Rapor digenerate menjadi PDF di `storage/rapor/` dan langsung berstatus `published`.
- Orang tua tidak melihat data apa pun sebelum di-assign ke siswa.
- Beberapa endpoint orang tua memakai **anak pertama** (lihat `docs/BUSINESS-RULES.md`).
- Belum ada validasi backend untuk batas pertemuan 1–18.
- Belum ada validasi tipe/ukuran file untuk upload tugas.

Detail: [`docs/BUSINESS-RULES.md`](./docs/BUSINESS-RULES.md).

---

## 9. Checklist Menambah Fitur

### Backend

1. Tambah/ubah model di `backend/app/models/`.
2. Daftarkan model di `backend/config/migrate.go` (jika model baru).
3. Tambah handler di `backend/app/controllers/`.
4. Tambah route di `backend/app/routes/routes.go` dengan urutan middleware yang benar.
5. Gunakan `utils.Response*` dan binding tag yang konsisten.
6. Tambah `ActivityLogger` bila endpoint memutasi data penting.
7. Jika ada aturan bisnis non-HTTP, taruh di `backend/app/services/`.
8. Update seeder bila data awal diperlukan.
9. Jalankan `make docs` agar RBAC/API/DATA-MODEL ikut diperbarui.

### Frontend

1. Tambah method di `frontend/src/services/<domain>Service.js`.
2. Buat/ubah halaman di `frontend/src/pages/<Domain>/`.
3. Daftarkan route di `frontend/src/App.jsx`.
4. Tambah menu + role di `frontend/src/components/Layout/Sidebar.jsx`.
5. Gunakan komponen `Common/` dan token Tailwind yang ada.
6. Pastikan akses role dicek di halaman, bukan hanya disembunyikan di sidebar.

### Dokumentasi

1. Ubah `docs/PRD.md` bila scope/fitur berubah.
2. Ubah `docs/BUSINESS-RULES.md` bila aturan berubah.
3. Ubah `docs/CONVENTIONS.md` bila pola kode berubah.
4. Ubah `docs/ROADMAP.md` bila menyelesaikan/menambah tech debt.
5. Jalankan `make docs` untuk dokumen generated.

---

## 10. Konvensi Kode

- Bahasa komentar: Indonesia boleh; nama variabel/fungsi: Inggris atau Indonesia yang konsisten dengan sekitarnya.
- Satu domain = satu controller dan satu service frontend.
- DTO request biasanya berupa anonymous struct di dalam handler dengan `binding` tag.
- Gunakan `Preload` eksplisit; hindari query di dalam loop bila bisa di-join.
- Transaksi (`config.DB.Transaction`) untuk operasi multi-tabel.
- Frontend memakai named export service object, bukan default export.
- Styling memakai Tailwind utility + token di `tailwind.config.js`; dark mode via class.
- Format tanggal API: `YYYY-MM-DD` untuk tanggal, `YYYY-MM-DDTHH:mm` untuk deadline.
- Jangan menambah dependency baru tanpa kebutuhan jelas.

Detail: [`docs/CONVENTIONS.md`](./docs/CONVENTIONS.md).

---

## 11. Testing & Verifikasi

**Belum ada automated test.** Jangan mengklaim `go test`/`npm test` berhasil karena belum ada suite-nya.

Verifikasi minimum setelah perubahan backend:

```bash
cd backend
go build ./...
go vet ./...
```

Smoke test manual:

```bash
# 1. Login
curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@simsekolah.sch.id","password":"Admin@12345"}'

# 2. Gunakan token
curl -s http://localhost:8080/api/v1/auth/me \
  -H "Authorization: Bearer <TOKEN>"
```

Verifikasi frontend:

```bash
cd frontend
npm run build
```

---

## 12. Jangan Edit / Hati-hati

| Path | Alasan |
| --- | --- |
| `.env`, `backend/.env` | Berisi kredensial; jangan commit |
| `frontend/node_modules/`, `frontend/dist/` | Dependency/build output |
| `backend/bin/` | Build output |
| `backend/uploads/`, `backend/storage/` | File runtime |
| `docs/RBAC.md`, `docs/DATA-MODEL.md`, `docs/API-REFERENCE.md` | Generated; edit generator |
| `frontend/src/context/AuthContext.jsx` bagian mock login | Tech debt; jangan diperluas |

---

## 13. Peta Dokumentasi

| Dokumen | Isi | Kapan dibaca/diubah |
| --- | --- | --- |
| `AGENTS.md` | Aturan agent, peta repo, invariant | Selalu, pertama |
| `docs/PRD.md` | Visi, persona, scope, user flow, acceptance criteria | Sebelum menambah fitur |
| `docs/ARCHITECTURE.md` | Arsitektur, layer, request lifecycle | Sebelum mengubah struktur |
| `docs/DATA-MODEL.md` | ERD & detail model (generated) | Sebelum mengubah model |
| `docs/RBAC.md` | Matriks role × endpoint (generated) | Sebelum mengubah akses |
| `docs/API.md` | Panduan umum API & contoh | Saat integrasi frontend/backend |
| `docs/API-REFERENCE.md` | Daftar endpoint (generated) | Saat mencari endpoint |
| `docs/BUSINESS-RULES.md` | Aturan bisnis mendetail | Sebelum mengubah logika |
| `docs/CONVENTIONS.md` | Gaya kode & pola | Sebelum menulis kode baru |
| `docs/ROADMAP.md` | Status, tech debt, rencana | Saat memilih pekerjaan |
| `docs/adr/` | Keputusan arsitektur | Saat mempertanyakan keputusan |
| `AKUN.md` | Ringkasan akun & flow per role | Saat butuh quick reference |

---

## 14. Known Gaps

Lihat [`docs/ROADMAP.md`](./docs/ROADMAP.md). Yang paling penting:

- Tidak ada automated test.
- Mock login fallback di `AuthContext` (bahaya di production).
- Refresh token belum dipakai.
- Notifikasi belum pernah dibuat otomatis.
- Belum ada validasi upload tugas (tipe/ukuran).
- Belum ada file migration/rollback (hanya AutoMigrate).
- CORS `*` + credentials dan fallback JWT secret perlu diperbaiki sebelum production.

---

## 15. Definition of Done

- [ ] Perubahan mengikuti invariant di bagian 6.
- [ ] `go build ./...` dan `go vet ./...` lolos.
- [ ] `npm run build` lolos (jika frontend berubah).
- [ ] Route baru punya middleware role yang benar.
- [ ] Model baru terdaftar di AutoMigrate.
- [ ] Dokumentasi terkait diperbarui.
- [ ] `make docs` dijalankan jika route/model berubah.
- [ ] Tidak ada secret/credential yang ikut ter-commit.
