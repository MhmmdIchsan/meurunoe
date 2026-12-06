# Roadmap & Tech Debt

| Atribut | Nilai |
| --- | --- |
| Versi | 1.0 |
| Terakhir diperbarui | 6 Desember 2026 |
| Status | Living document |

> Dokumen ini mencatat status, utang teknis, dan rencana. Perbarui setiap kali menyelesaikan atau menambah pekerjaan signifikan.

---

## 1. Status Saat Ini

| Area | Status | Catatan |
| --- | --- | --- |
| Auth & RBAC | 🟢 Berfungsi | JWT 24 jam + refresh token 7 hari, 6 role, middleware read/write terpisah, cek `is_active` & role live di DB, mock login dihapus |
| Master data | 🟢 Berfungsi | AutoMigrate (termasuk `notifications`), CRUD lengkap, write khusus admin, UI aktivasi TA & Semester |
| Jadwal | 🟢 Berfungsi | Validasi `HH:MM`, bentrok guru & kelas, FK bulk, multi-anak ortu |
| Absensi | 🟢 Berfungsi | Bug SQL rekap siswa diperbaiki, GROUP BY anti N+1, bulk + notifikasi otomatis |
| Nilai | 🟢 Berfungsi | Rumus 40/30/30 + pembulatan + predikat, support update `0`, notifikasi otomatis |
| Rapor | 🟢 Berfungsi | PDF via gofpdf + integrasi penuh `RaporList` & `RaporAnak`, proteksi IDOR & filter `published` |
| E-Learning | 🟢 Berfungsi | Pertemuan 1–18, kehadiran, materi (URL + upload file 10 MB), quiz (kunci jawaban aman), tugas (download terautentikasi, WIB deadline) |
| Monitoring orang tua | 🟢 Berfungsi | Pemilihan multi-anak konsisten (`?siswa_id=`) dengan validasi `orang_tua_siswa` |
| Notifikasi | 🟢 Berfungsi | Tabel dimigrasi + trigger otomatis saat absensi, nilai, rapor, quiz, dan tugas dibuat |
| Audit log | 🟢 Berfungsi | `entity_id` terisi, endpoint `GET /api/v1/activity-logs` + UI `AuditLogList` (admin) |
| Analytics & laporan | 🟢 Berfungsi | Rekap kehadiran/nilai akurat (bebas N+1 & NaN%), export Excel tidak menimpa header |
| Automated test | 🟢 Tersedia | Unit test Go (`utils`, `services`, `controllers`, `middlewares`) & Node built-in test frontend (`rbac`, `excelExport`) |
| CI/CD & Docker | 🟢 Tersedia | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml` |

Legenda: 🟢 berfungsi · 🟡 sebagian · 🔴 belum ada.

---

## 2. P0 — Sebelum Production (Selesai di v1.0 Hardening)

| # | Item | Status | Lokasi |
| --- | --- | --- | --- |
| P0-1 | Hapus fallback mock login | ✅ Selesai | `frontend/src/context/AuthContext.jsx`, `frontend/src/pages/Login.jsx` |
| P0-2 | Wajibkan `JWT_SECRET` (hapus fallback) | ✅ Selesai | `backend/utils/jwt.go`, `backend/server/main.go` |
| P0-3 | Batasi CORS ke origin yang dikenal (`CORS_ALLOWED_ORIGINS`) | ✅ Selesai | `backend/app/routes/routes.go` |
| P0-4 | Pisahkan middleware read vs write pada master data, `/guru`, `/kelas`, `/siswa`, `/orang-tua`, `/jadwal` | ✅ Selesai | `backend/app/routes/routes.go` |
| P0-5 | Tambah automated test (utils, service, controller, auth middleware, frontend utils) | ✅ Selesai | `backend/**/*_test.go`, `frontend/src/utils/__tests__/` |
| P0-6 | Validasi upload (tipe, magic-byte, ukuran 10 MB / 2 MB) + download terautentikasi | ✅ Selesai | `backend/utils/params.go`, `elearning_controller.go`, `profile_controller.go` |
| P0-7 | Tutup SQL Injection GORM inline string (40+ endpoint) & divide-by-zero paginasi | ✅ Selesai | `backend/utils/params.go`, seluruh controller |
| P0-8 | Tutup IDOR lintas siswa/orang tua & kebocoran kunci jawaban quiz | ✅ Selesai | `authz_helpers.go`, `rapor_`, `nilai_`, `siswa_`, `absensi_`, `elearning_controller.go` |
| P0-9 | Daftarkan `models.Notification` di `AutoMigrate` & perbaiki query SQL `GetRekapAbsensiSiswa` | ✅ Selesai | `backend/config/migrate.go`, `absensi_controller.go` |

---

## 3. P1 — Penting (Selesai di v1.0)

| # | Item | Status | Catatan |
| --- | --- | --- | --- |
| P1-1 | Trigger notifikasi otomatis | ✅ Selesai | Dipanggil saat absensi, nilai, rapor, quiz, dan tugas dibuat/dinilai |
| P1-2 | Konsistenkan pemilihan anak orang tua | ✅ Selesai | Mendukung `?siswa_id=` eksplisit + validasi relasi `orang_tua_siswa` |
| P1-3 | Refresh token | ✅ Selesai | `POST /api/v1/auth/refresh` + interceptor auto-refresh Axios |
| P1-4 | Validasi pertemuan 1–18 | ✅ Selesai | Divalidasi di `CreatePertemuan` & `UpdatePertemuan` + unique per jadwal |
| P1-5 | Upload materi file | ✅ Selesai | `POST /elearning/materi/upload` + `GET /elearning/materi/:id/download` |
| P1-6 | Unique constraint nilai, absensi, kelas, pertemuan, ortu-siswa | ✅ Selesai | Composite `uniqueIndex` di model GORM + `NIP`/`NIS` nullable `*string` |
| P1-7 | Validasi rentang nilai 0–100 & support update `0` | ✅ Selesai | Pointer `*float64` di `UpdateNilai` + pembulatan 2 desimal |
| P1-8 | Pengecekan wali ganda (1 guru maks 1 kelas/TA) & lepas wali | ✅ Selesai | `kelas_controller.go` dalam transaksi DB |
| P1-9 | Endpoint & UI baca activity log | ✅ Selesai | `GET /api/v1/activity-logs` + `pages/AuditLog/AuditLogList.jsx` |
| P1-10 | Hapus file fisik saat delete materi/tugas/pertemuan | ✅ Selesai | `elearning_controller.go` |

---

## 4. P2 — Peningkatan (Nanti)

| # | Item |
| --- | --- |
| P2-1 | Dockerfile + docker-compose |
| P2-2 | CI (lint, build, test) |
| P2-3 | Migration SQL terkontrol (golang-migrate) + rollback |
| P2-4 | Rate limiting & account lockout |
| P2-5 | Optimasi N+1 pada rekap absensi/nilai |
| P2-6 | Object storage untuk upload |
| P2-7 | Audit log UI |
| P2-8 | Ekspor rapor massal |
| P2-9 | Integrasi eksternal (Dapodik, email/WA) |
| P2-10 | Multi-sekolah (multi-tenant) |

---

## 5. Utang Teknis yang Diketahui

1. **Tanpa automated test** — verifikasi hanya `go build`, `go vet`, `npm run build`, dan uji manual.
2. **Tanpa migration file** — skema berubah lewat `AutoMigrate`; tidak ada rollback.
3. **Dua jalur PDF** — rapor backend (gofpdf) dan export frontend (jsPDF).
4. **`VITE_API_URL` tidak dipakai** — `api.js` hardcode `/api/v1`.
5. **Notifikasi tanpa trigger** — `SendNotification` tidak dipanggil.
6. **`entity_id` activity log kosong** — middleware tidak mengisinya.
7. **Soft delete + unique index** — data terhapus masih menempati email/NISN/NIP.
8. **Sidebar role matching longgar** — memakai `includes`, bukan exact.
9. **Beberapa handler `c.JSON` manual** — tidak konsisten dengan envelope.
10. **`DB_TIMEZONE` diabaikan** — timezone di-hardcode `Asia/Jakarta`.
11. **Tidak ada graceful shutdown**.
12. **Tidak ada healthcheck dependency DB** — `/health` hanya mengembalikan status statis.

---

## 6. Selisih Dokumentasi Lama vs Implementasi

| Klaim lama | Kenyataan |
| --- | --- |
| Akun wali kelas `mhmmd.ichsan321@gmail.com` | Tidak ada di seeder |
| Pertemuan 1–18 divalidasi | Tidak divalidasi backend |
| Materi e-learning di-upload | Hanya metadata URL |
| Notifikasi otomatis | Tidak ada trigger |
| Guru & wali kelas satu role | Dua role DB; role user berubah saat assign |
| Kepala sekolah read-only | Beberapa endpoint master data mengizinkan mutasi |

Dokumen lama yang relevan sudah diperbarui/ditandai; lihat [`PRD.md`](./PRD.md) dan [`BUSINESS-RULES.md`](./BUSINESS-RULES.md).

---

## 7. Rencana Bertahap

### Fase 1 — Stabilisasi
- Selesaikan P0.
- Tambah test minimal untuk `utils`, `services/jadwal`, dan auth.
- Perbaiki dokumentasi akun & route.

### Fase 2 — Kelengkapan Fitur
- Trigger notifikasi.
- Refresh token.
- Upload materi & validasi upload.
- Konsistensi multi-anak orang tua.

### Fase 3 — Operasional
- Docker, CI, migration terkontrol.
- Backup/restore.
- Audit log UI.

### Fase 4 — Skala
- Object storage, optimasi query, observability.

---

## 8. Definition of Done

- [ ] Perubahan mengikuti invariant di `AGENTS.md`.
- [ ] `go build ./...` dan `go vet ./...` lolos.
- [ ] `npm run build` lolos (jika frontend berubah).
- [ ] Route baru punya middleware role yang benar.
- [ ] Model baru terdaftar di AutoMigrate.
- [ ] Dokumentasi diperbarui.
- [ ] `make docs` dijalankan jika route/model berubah.
- [ ] Tidak ada secret/credential ter-commit.
- [ ] Tech debt baru dicatat di dokumen ini.
