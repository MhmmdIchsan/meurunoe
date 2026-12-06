# Konvensi Kode

| Atribut | Nilai |
| --- | --- |
| Versi | 1.0 |
| Status | Living document |

> Dokumen ini menjelaskan gaya dan pola yang **sudah dipakai** di repo. Ikuti pola yang ada sebelum menciptakan pola baru.

---

## 1. Prinsip Umum

1. **Konsisten dengan sekitarnya** lebih penting daripada preferensi pribadi.
2. Satu domain = satu controller backend + satu service frontend.
3. Jangan menambah dependency baru tanpa kebutuhan jelas.
4. Perubahan perilaku wajib memperbarui dokumen terkait.
5. Bahasa komentar Indonesia diperbolehkan; nama identifier konsisten (Inggris atau Indonesia) mengikuti file.

---

## 2. Penamaan

| Hal | Konvensi | Contoh |
| --- | --- | --- |
| Go package | lowercase, satu kata | `controllers`, `middlewares` |
| Model | PascalCase | `MataPelajaran`, `OrangTuaSiswa` |
| Handler | PascalCase kata kerja + entity | `GetSiswa`, `BulkInputAbsensi` |
| File controller | snake_case domain | `nilai_controller.go` |
| File model | snake_case domain | `akademik.go`, `elearning.go` |
| Tabel | plural snake_case (default GORM) | `mata_pelajarans` |
| Kolom | snake_case | `nilai_akhir` |
| JSON | snake_case | `nilai_akhir` |
| Service frontend | camelCase + `Service` | `siswaService` |
| Komponen React | PascalCase | `StatCard.jsx` |
| Fungsi JS | camelCase | `formatTanggal` |
| Konstanta JS | UPPER_SNAKE | `ALL_MENU` |

Role hanya boleh dari konstanta di `backend/app/models/role.go`.

---

## 3. Backend (Go)

### 3.1 Struktur file

```text
backend/
├── server/main.go          # entry point
├── config/                 # env, DB, migrate
├── app/
│   ├── controllers/        # satu file per domain
│   ├── middlewares/        # auth, role, activity log
│   ├── models/             # model GORM per kelompok
│   ├── routes/routes.go    # semua route terpusat
│   └── services/           # logika non-HTTP
├── utils/                  # jwt.go, response.go
├── migrations/seeder/      # seeder terpisah
└── cmd/docgen/             # generator dokumen
```

### 3.2 Handler

- Nama fungsi: `GetX`, `CreateX`, `UpdateX`, `DeleteX`, `GetXByID`, `Bulk...`.
- DTO request berupa anonymous struct di dalam handler dengan binding tag:
  ```go
  var req struct {
      Nama string `json:"nama" binding:"required,min=3,max=100"`
  }
  if err := c.ShouldBindJSON(&req); err != nil {
      utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
      return
  }
  ```
- Selalu `return` setelah mengirim response error.
- Ambil user login dengan `middlewares.GetCurrentUser(c)`.
- Jangan membaca `user_id` dari body untuk endpoint personal; ambil dari claims.

### 3.3 Response

Gunakan helper di `utils/response.go`:

| Helper | Status |
| --- | --- |
| `ResponseOK` | 200 |
| `ResponseCreated` | 201 |
| `ResponseBadRequest` | 400 |
| `ResponseUnauthorized` | 401 |
| `ResponseForbidden` | 403 |
| `ResponseNotFound` | 404 |
| `ResponseInternalError` | 500 |
| `ResponsePaginated` | 200 + pagination |

Jangan menambah `c.JSON` manual baru. Pengecualian lama yang sudah ada (login, bulk absensi) tidak perlu diubah tanpa alasan.

### 3.4 Query & relasi

- Gunakan `Preload` eksplisit untuk relasi yang dipakai.
- Hindari query di dalam loop; gunakan join/agregasi bila memungkinkan.
- Gunakan `config.DB.Transaction` untuk operasi multi-tabel (create user + profil, assign relasi).
- Cek error GORM dan petakan ke response yang sesuai.

### 3.5 Model

- Daftarkan model baru di `backend/config/migrate.go`.
- Tambahkan `DeletedAt` hanya bila memang butuh soft delete.
- Tag GORM memakai tipe eksplisit untuk string: `gorm:"type:varchar(100)"`.
- Unique index dideklarasikan di tag (`uniqueIndex`).
- Hook `BeforeCreate` pada `User` meng-hash password; jangan hash dua kali.

### 3.6 Route

Urutan middleware:

```go
protected.GET("/path",
    middlewares.RoleMiddleware(models.RoleAdmin),
    middlewares.ActivityLogger("ACTION", "entity"),
    controllers.Handler,
)
```

- `AuthMiddleware` dipasang di group `protected`.
- `RoleMiddleware` boleh di level group (`group.Use(...)`) atau per route.
- `ActivityLogger` hanya untuk mutasi penting.

### 3.7 Error & log

- Pesan error ke user berbahasa Indonesia dan tidak membocorkan detail internal.
- Detail error teknis boleh masuk ke `errors` untuk validasi, tetapi jangan untuk error DB mentah.
- Gunakan `log` untuk error startup/migrasi.

### 3.8 Format & verifikasi

```bash
cd backend
gofmt -w ./...
go build ./...
go vet ./...
```

---

## 4. Frontend (React)

### 4.1 Struktur

```text
frontend/src/
├── components/
│   ├── Common/       # Modal, Alert, ConfirmDialog, EmptyState, LoadingSpinner, PageHeader, StatCard
│   ├── Layout/       # Sidebar, Header, MainLayout
│   └── Notifications/
├── context/          # AuthContext, ThemeContext
├── pages/<Domain>/   # satu folder per domain
├── routes/           # PrivateRoute
├── services/         # satu file per domain
└── utils/            # api.js, pdfExport.js, excelExport.js
```

### 4.2 Service

Named export object, bukan default export:

```js
import api from '../utils/api';

export const siswaService = {
  getAll: (params) => api.get('/siswa', { params }),
  create: (data) => api.post('/siswa', data),
};
```

Halaman memanggil service, bukan Axios langsung.

### 4.3 Halaman & akses role

- Daftarkan route di `frontend/src/App.jsx`.
- Tambah menu + `roles` di `frontend/src/components/Layout/Sidebar.jsx`.
- **Cek role juga di dalam halaman**, jangan hanya mengandalkan sidebar.
- `PrivateRoute` hanya mengecek autentikasi; pembatasan role dilakukan di halaman.

### 4.4 Komponen & state

- State lokal `useState`/`useEffect`; tidak ada Redux/Zustand.
- Ambil data per halaman (tidak ada cache global).
- Gunakan komponen `Common/` sebelum membuat komponen baru.
- Loading, empty state, dan error state harus ditangani.

### 4.5 Styling

- Tailwind utility + token di `tailwind.config.js`.
- Dark mode via class (`darkMode: 'class'`).
- Kelas reusable: `card`, `btn-primary`, `btn-secondary`, `input-field` (didefinisikan di `index.css`).
- Hindari warna hardcode baru; gunakan token yang ada.

### 4.6 Format

- Tanggal ditampilkan dengan helper/`date-fns`, konsisten per halaman.
- Export PDF memakai `utils/pdfExport.js`; Excel memakai `utils/excelExport.js`.
- Jangan menambah library baru tanpa kebutuhan jelas.

### 4.7 Verifikasi

```bash
cd frontend
npm run build
```

---

## 5. Dokumentasi

1. Perubahan scope/fitur → perbarui `docs/PRD.md`.
2. Perubahan aturan bisnis → `docs/BUSINESS-RULES.md`.
3. Perubahan pola kode → `docs/CONVENTIONS.md`.
4. Perubahan arsitektur → `docs/ARCHITECTURE.md` + ADR baru.
5. Perubahan route/model → jalankan `make docs` (menghasilkan `RBAC.md`, `API-REFERENCE.md`, `DATA-MODEL.md`).
6. **Jangan edit** tiga dokumen generated secara manual.
7. Tech debt baru → catat di `docs/ROADMAP.md`.

---

## 6. Git & Commit

- Commit kecil dan fokus; hindari mencampur refactor besar dengan fitur.
- Jangan commit `.env`, `uploads/`, `storage/`, `bin/`, `node_modules/`, `dist/`.
- Sertakan perubahan dokumen dalam commit yang sama dengan perubahan kode.
- Pesan commit deskriptif (contoh: `feat: validasi pertemuan 1-18`).

---

## 7. Yang Harus Dihindari

| Hindari | Alasan |
| --- | --- |
| `c.JSON` manual baru | Melanggar envelope konsisten |
| Hardcode nama role string | Gunakan konstanta `models.Role*` |
| Query di dalam loop | N+1 |
| Menyimpan file di luar `uploads/`/`storage/` | Tidak tersaji / tidak konsisten |
| Mengedit dokumen generated | Akan tertimpa |
| Menambah dependency global untuk satu kasus | Beban maintenance |
| Memperluas mock login di `AuthContext` | Risiko keamanan |
