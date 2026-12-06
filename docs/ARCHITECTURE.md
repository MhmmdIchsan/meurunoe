# Arsitektur Meurunoe

| Atribut | Nilai |
| --- | --- |
| Versi | 1.0 |
| Terakhir diperbarui | 6 Desember 2026 |
| Status | Living document |

> Dokumen ini menjelaskan **bagaimana** sistem disusun. Untuk requirement produk lihat [`PRD.md`](./PRD.md); untuk aturan bisnis lihat [`BUSINESS-RULES.md`](./BUSINESS-RULES.md); untuk model data lihat [`DATA-MODEL.md`](./DATA-MODEL.md).

---

## 1. Gambaran Umum

Meurunoe adalah aplikasi monolit dua bagian:

- **Backend API** — Go + Gin, menyajikan JSON di `/api/v1`, menyimpan data ke PostgreSQL, dan menulis file ke filesystem lokal.
- **Frontend SPA** — React + Vite, memanggil API melalui Axios, dengan routing di sisi klien.

```mermaid
flowchart LR
    U[Browser] -->|HTTP :3000 dev| V[Vite Dev Server]
    V -->|proxy /api/v1| B[Gin API :8080]
    B --> DB[(PostgreSQL)]
    B --> FS[(uploads/ dan storage/)]
    B -->|JWT| U
```

Tidak ada message queue, cache eksternal, object storage, atau service terpisah. Semua berjalan dalam satu proses backend dan satu proses frontend.

---

## 2. Teknologi

### 2.1 Backend

| Komponen | Teknologi | Versi |
| --- | --- | --- |
| Bahasa | Go | 1.23 |
| Framework HTTP | Gin | 1.9.1 |
| ORM | GORM | 1.25.x |
| Driver | postgres | 1.5.6 |
| Auth | golang-jwt/jwt v5 | 5.2.1 |
| Password | golang.org/x/crypto (bcrypt) | 0.18.0 |
| PDF | jung-kurt/gofpdf | 1.16.2 |
| Env | joho/godotenv | 1.5.1 |

### 2.2 Frontend

| Komponen | Teknologi |
| --- | --- |
| UI | React 18 |
| Build | Vite 7 |
| Routing | React Router v6 |
| HTTP | Axios |
| Styling | Tailwind CSS 3 |
| Chart | Chart.js + react-chartjs-2 |
| PDF | jsPDF + jspdf-autotable |
| Excel | xlsx |
| Tanggal | date-fns |

---

## 3. Struktur Repo

```text
meurunoe/
├── AGENTS.md                  # aturan agent (kanonik)
├── CLAUDE.md                  # pointer ke AGENTS.md
├── AKUN.md                    # quick reference akun & flow
├── README.md                  # onboarding manusia
├── docs/                      # dokumentasi
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── BUSINESS-RULES.md
│   ├── DATA-MODEL.md          # generated
│   ├── RBAC.md                # generated
│   ├── API.md
│   ├── API-REFERENCE.md       # generated
│   ├── CONVENTIONS.md
│   ├── ROADMAP.md
│   └── adr/
├── backend/
│   ├── server/main.go         # entry point
│   ├── config/                # env, DB, AutoMigrate
│   ├── app/
│   │   ├── controllers/       # handler per domain
│   │   ├── middlewares/       # auth, RBAC, activity log
│   │   ├── models/            # model GORM
│   │   ├── routes/            # definisi route
│   │   └── services/          # logika non-HTTP
│   ├── utils/                 # JWT, response
│   ├── migrations/seeder/     # seeder
│   ├── cmd/docgen/            # generator dokumen
│   ├── Makefile
│   └── go.mod
└── frontend/
    ├── src/
    │   ├── components/        # Layout, Common, Notifications
    │   ├── context/           # Auth, Theme
    │   ├── pages/             # halaman per domain
    │   ├── routes/            # PrivateRoute
    │   ├── services/          # modul API per domain
    │   ├── utils/             # api, pdf, excel, notifications
    │   ├── App.jsx
    │   └── main.jsx
    ├── vite.config.js
    └── package.json
```

---

## 4. Backend

### 4.1 Urutan startup

`backend/server/main.go`:

```text
config.LoadEnv()
  → utils.ValidateJWTConfig()
  → config.ConnectDB()
  → config.MigrateDB()
  → gin.Default() + SetTrustedProxies(nil)
  → routes.RegisterRoutes(r)
  → http.Server (ReadHeaderTimeout/ReadTimeout/WriteTimeout/IdleTimeout) + graceful shutdown (SIGINT/SIGTERM)
```

- `LoadEnv` memuat `.env` hanya saat `APP_ENV=development`.
- `ValidateJWTConfig` memastikan `JWT_SECRET` terisi saat startup.
- `ConnectDB` memakai DSN dari env (`DB_TIMEZONE` default `Asia/Jakarta`), pool `MaxIdleConns=10`, `MaxOpenConns=100`, `ConnMaxLifetime=30m`, `ConnMaxIdleTime=5m`.
- `MigrateDB` menjalankan `AutoMigrate` untuk seluruh model terdaftar termasuk `Notification`.
- Mode Gin `release` dipakai bila `APP_ENV=production`.

### 4.2 Layer

| Layer | Tanggung jawab | Contoh |
| --- | --- | --- |
| Routes | Definisikan path, method, middleware | `app/routes/routes.go` |
| Middleware | Auth, RBAC, audit | `app/middlewares/` |
| Controller | Parse request, validasi, panggil model/service, bentuk response | `app/controllers/` |
| Service | Logika bisnis yang tidak bergantung HTTP | `app/services/jadwal_service.go` |
| Model | Skema GORM + hook | `app/models/` |
| Config | Env, koneksi, migrasi | `config/` |
| Utils | JWT, response, helper | `utils/` |

Controller **boleh** mengakses `config.DB` langsung. Saat ini hanya logika jadwal yang dipisah ke service. Jangan memaksakan service layer untuk semua hal; ikuti pola yang ada.

### 4.3 Request lifecycle

```mermaid
sequenceDiagram
    participant Page as React Page
    participant Svc as Service FE
    participant Ax as Axios api.js
    participant Rt as Gin Route
    participant MW as Middleware
    participant Ctrl as Controller
    participant DB as GORM/PostgreSQL

    Page->>Svc: panggil method
    Svc->>Ax: api.get/post(...)
    Ax->>Rt: HTTP + Authorization: Bearer
    Rt->>MW: AuthMiddleware
    MW->>MW: RoleMiddleware
    MW->>MW: ActivityLogger (opsional)
    MW->>Ctrl: handler
    Ctrl->>DB: query / transaksi
    DB-->>Ctrl: hasil
    Ctrl-->>Ax: utils.APIResponse
    Ax-->>Page: response.data
```

### 4.4 Autentikasi & otorisasi

**JWT** (`backend/utils/jwt.go`):

```go
type JWTClaims struct {
    UserID    uint
    RoleID    uint
    Nama      string
    Email     string
    Role      string
    TokenType string // "access" atau "refresh"
    jwt.RegisteredClaims
}
```

- Algoritma: HS256.
- Access token: 24 jam (`token_type: "access"`).
- Refresh token: 7 hari (`token_type: "refresh"`), ditukar melalui `POST /api/v1/auth/refresh`.
- Issuer: `sim-sekolah`.
- Secret wajib dari env `JWT_SECRET` (tanpa fallback hardcode).

**Middleware** (`backend/app/middlewares/auth.go`):

- `AuthMiddleware` membaca `Authorization: Bearer <token>`, validasi access token, verifikasi status `is_active` & sinkronisasi role aktual dari DB, lalu menyimpan claims di context dengan key `userClaims`.
- `RoleMiddleware(allowedRoles...)` membandingkan `claims.Role` dengan daftar role.
- `GetCurrentUser(c)` mengambil claims.

**Login** (`auth_controller.go`):

- Cari user aktif berdasarkan email.
- Cek bcrypt.
- Generate access token & refresh token.
- Update `last_login`.
- Response memakai `utils.ResponseOK`: `{ success, message, data: { token, refresh_token, user } }`.

**Frontend**:

- `AuthContext` menyimpan `token`, `refresh_token`, dan `user` di `localStorage`, lalu menyinkronkan profil lewat `GET /auth/me`. Fallback mock login telah dihapus.
- `utils/api.js` memakai `VITE_API_URL` (default `/api/v1`), menyuntikkan header Bearer, dan otomatis melakukan refresh token sekali (terdeduplikasi) saat menerima `401` sebelum redirect ke `/login`.

### 4.5 Response envelope

Semua response seharusnya memakai helper di `backend/utils/response.go`:

```json
{
  "success": true,
  "message": "Pesan",
  "data": {}
}
```

Untuk error:

```json
{
  "success": false,
  "message": "Pesan error",
  "errors": "detail opsional"
}
```

Untuk list berpaginasi:

```json
{
  "success": true,
  "message": "Daftar user",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "total_pages": 5
  }
}
```

Beberapa handler lama memakai `c.JSON` langsung (misalnya login, bulk absensi). Jangan menambah pola baru; gunakan helper.

### 4.6 Data layer

- GORM dengan `AutoMigrate` di `config/migrate.go`.
- Tidak ada file migration SQL, tidak ada rollback.
- Soft delete hanya pada `User`, `Guru`, `Siswa`.
- Relasi di-preload eksplisit di controller.
- Transaksi dipakai untuk operasi multi-tabel (misalnya create user + guru/siswa/orang tua, assign orang tua).
- Unique index: `users.email`, `guru.user_id`, `guru.nip`, `siswa.user_id`, `siswa.nisn`, `siswa.nis`, `jurusan.kode`, `mata_pelajaran.kode`, `roles.nama`.

Detail entity: [`DATA-MODEL.md`](./DATA-MODEL.md).

### 4.7 Service layer

Saat ini hanya `backend/app/services/jadwal_service.go`:

- `ValidasiKonflikJadwal` — cek overlap waktu untuk guru & kelas.
- `GetJadwalMingguanGuru` / `GetJadwalMingguanKelas` — kelompokkan per hari.
- `namaHari` — konversi int ke nama hari.

Tambahkan service baru hanya jika logika dipakai lebih dari satu controller atau cukup kompleks.

### 4.8 File & storage

| Jenis | Lokasi | Akses |
| --- | --- | --- |
| Foto profil | `uploads/foto-profil/` | `GET /uploads/foto-profil/...` (static) |
| Materi e-learning | `storage/materi/` | `GET /api/v1/elearning/materi/:id/download` (terautentikasi) |
| File tugas siswa | `storage/tugas/` | `GET /api/v1/elearning/tugas/pengumpulan/:id/download` (terautentikasi) |
| PDF rapor | `storage/rapor/` | `GET /api/v1/rapor/:id/download` (terautentikasi) |

- Hanya `/uploads/foto-profil` yang disajikan static (`r.Static("/uploads/foto-profil", "./uploads/foto-profil")`).
- `storage/` tidak disajikan static; seluruh file privat diunduh lewat controller yang memeriksa hak akses.
- Seluruh upload divalidasi ukuran (5 MB foto profil, 10 MB materi/tugas), ekstensi whitelist, MIME sniffing, dan sanitasi nama file.

### 4.9 Activity log

`ActivityLogger(action, entity)`:

- Dipasang pada route mutasi penting.
- Menunggu handler selesai (`c.Next()`), mencatat status 2xx beserta `entity_id` (via `SetAuditEntityID` atau param `:id`), dan mencatat error DB jika gagal.
- Endpoint baca `GET /api/v1/activity-logs` (khusus `admin`) dengan pagination & filter, ditampilkan di halaman `/audit-log`.

### 4.10 Notifikasi

- Model `Notification` (terdaftar di `AutoMigrate`) per user dengan tipe: `absensi`, `nilai`, `jadwal`, `rapor`, `kehadiran`, `general`.
- Endpoint: list, mark read, read-all, delete, delete-all.
- Trigger otomatis aktif melalui `notifySiswaAndOrangTua` / `notifyKelasStudents` pada absensi, nilai, rapor, quiz, tugas, dan penilaian tugas.

---

## 5. Frontend

### 5.1 Bootstrap

`frontend/src/main.jsx` merender `App` di dalam `ThemeProvider` dan `AuthProvider`. `BrowserRouter` ada di `App.jsx`.

```text
ThemeProvider
  └── AuthProvider
        └── BrowserRouter
              └── Routes
```

### 5.2 Routing

| Path | Halaman | Akses |
| --- | --- | --- |
| `/` | LandingPage | Publik |
| `/login` | Login | Publik |
| `/dashboard` | Dashboard | Login |
| `/profile` | ProfilePage | Login |
| `/users` | UserList | Admin |
| `/siswa` | SiswaList | Admin, kepala sekolah, guru, wali |
| `/guru` | GuruList | Admin, kepala sekolah |
| `/kelas` | KelasList | Admin, kepala sekolah, guru, wali |
| `/jurusan` | JurusanList | Admin |
| `/mapel` | MataPelajaranList | Admin |
| `/tahun-ajaran` | TahunAjaranList | Admin |
| `/jadwal` | JadwalList | Admin, kepala sekolah, guru, wali, siswa |
| `/absensi` | AbsensiInput | Admin, guru, wali |
| `/nilai` | NilaiInput | Admin, guru, wali |
| `/nilai-saya` | NilaiSiswa | Siswa |
| `/rapor` | RaporList | Admin, kepala sekolah, guru, wali |
| `/analytics` | DashboardAnalytics | Admin, kepala sekolah |
| `/laporan` | LaporanList | Admin, kepala sekolah |
| `/elearning` | ElearningPage | Admin, guru, wali, siswa |
| `/orang-tua` | DashboardOrangTua | Orang tua |
| `/orang-tua-list` | OrangTuaList | Admin |
| `/nilai-anak` | NilaiAnak | Orang tua |
| `/jadwal-anak` | JadwalAnak | Orang tua |
| `/rapor-anak` | RaporAnak | Orang tua |
| `/wali-kelas/monitoring` | MonitoringKelas | Guru, wali |
| `/audit-log` | AuditLogList | Admin |

`PrivateRoute` mengecek autentikasi **dan** `allowedRoles` per route (selain pemeriksaan server oleh `RoleMiddleware`). Menu sidebar difilter dengan exact match melalui `frontend/src/utils/rbac.js`.

### 5.3 State management

- Tidak ada Redux/Zustand. State lokal dengan `useState`/`useEffect`.
- `AuthContext` untuk user, login, logout, updateUser.
- `ThemeContext` untuk dark mode.
- Data server diambil ulang per halaman (tidak ada cache global).

### 5.4 Lapisan API

- `utils/api.js` — instance Axios `baseURL: '/api/v1'`, interceptor token & error.
- `services/<domain>Service.js` — object dengan method per endpoint, mengembalikan `response.data`.
- Halaman memanggil service, bukan Axios langsung.

### 5.5 Komponen

- `components/Layout/` — Sidebar, Header, MainLayout.
- `components/Common/` — Modal, Alert, ConfirmDialog, EmptyState, LoadingSpinner, PageHeader, StatCard.
- `components/Notifications/NotificationBell.jsx` — dropdown notifikasi.
- `pages/<Domain>/` — satu file per halaman; beberapa halaman e-learning berisi sub-komponen di file yang sama.

### 5.6 Styling

- Tailwind CSS dengan token di `tailwind.config.js` (`primary`, `surface`, `background`, `text`, `border`, dll.).
- Dark mode via class (`darkMode: 'class'`).
- Banyak halaman memakai utility class langsung dan gradient indigo/purple.
- Kelas reusable (`card`, `btn-primary`, `input-field`) didefinisikan di `index.css`.

### 5.7 Export

- `utils/pdfExport.js` — jsPDF + autotable.
- `utils/excelExport.js` — xlsx.
- Dipakai untuk rapor, rekap, dan laporan.
- Rapor utama juga tersedia sebagai PDF dari backend.

### 5.8 Catatan role frontend

`extractRole(user)`, `ALL_MENU`, dan `filterMenuByRole(role)` terpusat di `frontend/src/utils/rbac.js`. Pencocokan role memakai exact match (`item.roles.includes(normalizedRole)`) dan mengembalikan array kosong jika role tidak valid/kosong. Jangan menambah role baru tanpa memperbarui `ALL_MENU` dan `backend/app/models/role.go`.

---

## 6. Cross-Cutting Concerns

| Concern | Implementasi | Catatan |
| --- | --- | --- |
| Auth | JWT access (24j) + refresh (7h) + DB check | `JWT_SECRET` wajib |
| Otorisasi | `RoleMiddleware` + scoping controller + `PrivateRoute` | Matriks: `RBAC.md` |
| Audit | `ActivityLogger` + `GET /activity-logs` + `/audit-log` | Mencatat `entity_id` |
| Error | `utils.Response*` | Termasuk `409` & `503` |
| Pagination | `ResponsePaginated` | Guard divide-by-zero |
| Upload | Filesystem lokal (`uploads/foto-profil` & `storage/*`) | Validasi ukuran, ekstensi, MIME |
| PDF | `gofpdf` (rapor terpusat di backend), `jsPDF` (laporan) | Rapor disatukan via `/rapor` |
| Excel | `xlsx` (frontend) | Ekspor laporan & rekap |
| Notifikasi | Model + endpoint + trigger otomatis | Absensi, nilai, rapor, e-learning |
| Dark mode | ThemeContext + Tailwind | Disimpan di `localStorage` |

---

## 7. Environment & Konfigurasi

### 7.1 Backend (`backend/.env`)

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `APP_ENV` | `development` | Menentukan load `.env`, mode Gin, & guard dummy seeder |
| `APP_PORT` | `8080` | Port server |
| `DB_HOST` | `localhost` | Host PostgreSQL |
| `DB_PORT` | `5432` | Port PostgreSQL |
| `DB_USER` | `postgres` | User DB |
| `DB_PASSWORD` | — | Password DB |
| `DB_NAME` | `meurunoe` | Nama DB |
| `DB_SSLMODE` | `disable` | Mode SSL |
| `DB_TIMEZONE` | `Asia/Jakarta` | Dipakai di DSN PostgreSQL |
| `JWT_SECRET` | — | **Wajib diisi** (server menolak startup jika kosong) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Daftar origin whitelist (dipisah koma) |

### 7.2 Frontend

| Variabel | Dipakai? | Keterangan |
| --- | --- | --- |
| `VITE_API_URL` | Ya | Default `/api/v1` |
| Proxy Vite | Ya | `/api/v1` dan `/uploads` → `http://localhost:8080` |

---

## 8. Deployment

### 8.1 Build & Container

```bash
# Container full-stack (PostgreSQL + Backend + Frontend Nginx)
docker compose up --build

# Atau build manual
cd backend && make build
cd frontend && npm ci && npm run build
```

Tersedia `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, serta CI pipeline di `.github/workflows/ci.yml`.

### 8.2 Runtime

- Jalankan binary/container backend dengan env production (`JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, `DB_*`).
- Sajikan `frontend/dist` melalui Nginx (`frontend/nginx.conf`) yang mem-proxy `/api/v1/` dan `/uploads/` ke backend.
- Healthcheck `/api/v1/health` melakukan `db.Ping()` dan mengembalikan `503` jika DB tidak tersedia.
- Pastikan volume/folder `uploads/` dan `storage/` persisten dan writable.
- Jalankan `make seed` sekali untuk membuat role + akun admin awal.

### 8.3 Yang tersisa untuk skala produksi lebih lanjut

- File migration SQL + rollback terkontrol (saat ini masih `AutoMigrate`).
- Rate limiting pada endpoint login/refresh.
- Object storage (S3/MinIO) untuk deployment multi-instance.

---

## 9. Batasan & Risiko Arsitektur

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| AutoMigrate tanpa rollback | Perubahan skema berisiko | Backup DB, migrasi SQL bertahap (P2) |
| File di filesystem lokal | Tidak skalabel horizontal | Object storage di masa depan |
| Role `guru`/`wali` diubah | Data historis bisa membingungkan | Audit log & dokumentasi |
| Belum ada rate limit | Rentan brute force login | Tambah middleware rate limit (P2) |

---

## 10. Titik Ekstensi

Jika menambah fitur, ikuti jalur berikut:

| Kebutuhan | Ubah |
| --- | --- |
| Endpoint baru | model → `config/migrate.go` → controller → `routes.go` → `make docs` |
| Halaman baru | `services/` → `pages/` → `App.jsx` → `Sidebar.jsx` |
| Aturan bisnis baru | `services/` atau controller + `BUSINESS-RULES.md` |
| Export baru | `utils/pdfExport.js` / `excelExport.js` |
| Notifikasi otomatis | panggil `SendNotification` dari controller terkait |
| Refresh token | `utils/jwt.go` + route + frontend interceptor |
| Test | buat `*_test.go` per package, mulai dari service & utils |
