# Meurunoe — Sistem Informasi Manajemen Sekolah

Sistem Informasi Manajemen Sekolah berbasis web untuk mengelola data akademik: siswa, guru, kelas, jadwal, absensi, penilaian, rapor, e-learning, dan monitoring orang tua.

> **Untuk AI agent / kontributor baru:** baca [`AGENTS.md`](./AGENTS.md) lebih dulu. Dokumentasi lengkap ada di [`docs/`](./docs/README.md).

## Teknologi

| Layer | Teknologi |
| --- | --- |
| Backend | Go 1.23, Gin, GORM, PostgreSQL, JWT |
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, Chart.js, jsPDF, xlsx |

## Role Pengguna

| Role | Deskripsi |
| --- | --- |
| Admin | Akses penuh — user, master data, jadwal, laporan |
| Kepala Sekolah | Monitoring & laporan (read-only) |
| Guru | Input absensi & nilai, kelola e-learning |
| Wali Kelas | Seperti guru + monitoring kelas bimbingan + generate rapor |
| Siswa | Lihat jadwal, nilai, rapor, e-learning (data sendiri) |
| Orang Tua | Monitoring nilai, jadwal, absensi, rapor anak |

> **Catatan:** `guru` dan `wali_kelas` adalah dua role berbeda di database. Guru yang di-assign sebagai wali kelas otomatis berubah role menjadi `wali_kelas`; saat dilepas, kembali menjadi `guru`. Lihat [`docs/BUSINESS-RULES.md`](./docs/BUSINESS-RULES.md).

## Menjalankan Aplikasi

### Prasyarat

- Go 1.23+
- Node.js 18+
- PostgreSQL 13+

### Backend

```bash
cd backend
cp .env.example .env     # sesuaikan kredensial DB & JWT_SECRET
make run                 # http://localhost:8080

# Seed data (urut):
make seed                # role + admin
make seed-akademik       # mapel + guru + kelas (butuh tahun ajaran & jurusan)
make seed-siswa          # 12 siswa dummy
```

### Frontend

```bash
cd frontend
npm install
npm run dev              # http://localhost:3000, proxy /api/v1 → :8080
```

### Login Default

Hanya admin yang dibuat otomatis oleh `make seed`:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@simsekolah.sch.id` | `Admin@12345` |

Seeder akademik membuat guru dengan password `Guru@123`, seeder siswa memakai `Siswa@123`. Akun role lain dibuat manual lewat panel admin. Detail: [`AKUN.md`](./AKUN.md).

## Fitur Utama

- **Data master** — tahun ajaran, semester, jurusan, mata pelajaran, user, guru, siswa, orang tua, kelas.
- **Jadwal** — CRUD + validasi bentrok guru & kelas + tampilan mingguan.
- **Absensi** — input per jadwal, bulk per kelas, rekap per siswa/kelas.
- **Nilai** — harian/UTS/UAS dengan nilai akhir (40/30/30) dan predikat otomatis.
- **Rapor** — generate PDF, download, arsip.
- **E-Learning** — pertemuan, kehadiran, materi, quiz (koreksi otomatis), tugas (upload & penilaian).
- **Monitoring** — siswa dan orang tua melihat data akademik.
- **Analytics & laporan** — statistik dan export PDF/Excel.
- **Notifikasi** — daftar, tandai dibaca, hapus (belum ada trigger otomatis).

Batasan yang diketahui ada di [`docs/ROADMAP.md`](./docs/ROADMAP.md).

## Struktur Proyek

```text
meurunoe/
├── AGENTS.md                 # aturan AI agent (kanonik)
├── CLAUDE.md                 # pointer ke AGENTS.md
├── AKUN.md                   # quick reference akun & flow
├── README.md
├── docs/                     # PRD, arsitektur, RBAC, data model, dll.
├── backend/
│   ├── server/main.go        # entry point
│   ├── config/               # env, DB, AutoMigrate
│   ├── app/
│   │   ├── controllers/      # handler per domain
│   │   ├── middlewares/      # auth, RBAC, activity log
│   │   ├── models/           # model GORM
│   │   ├── routes/           # definisi route
│   │   └── services/         # logika non-HTTP (jadwal)
│   ├── migrations/seeder/    # seeder
│   ├── cmd/docgen/           # generator RBAC/API/DATA-MODEL
│   ├── utils/                # JWT, response
│   └── Makefile
└── frontend/
    └── src/
        ├── components/       # Layout, Common, Notifications
        ├── context/          # Auth, Theme
        ├── pages/            # halaman per domain
        ├── routes/           # PrivateRoute
        ├── services/         # modul API per domain
        └── utils/            # api, pdf, excel
```

## Dokumentasi

| Dokumen | Isi |
| --- | --- |
| [`AGENTS.md`](./AGENTS.md) | Aturan wajib AI agent, invariant, checklist |
| [`docs/PRD.md`](./docs/PRD.md) | Visi, persona, scope, user flow, acceptance criteria |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Arsitektur, layer, request lifecycle |
| [`docs/BUSINESS-RULES.md`](./docs/BUSINESS-RULES.md) | Aturan bisnis aktual |
| [`docs/RBAC.md`](./docs/RBAC.md) | Role per endpoint *(generated)* |
| [`docs/DATA-MODEL.md`](./docs/DATA-MODEL.md) | Model & relasi *(generated)* |
| [`docs/API.md`](./docs/API.md) | Panduan umum API & contoh |
| [`docs/API-REFERENCE.md`](./docs/API-REFERENCE.md) | Daftar endpoint *(generated)* |
| [`docs/CONVENTIONS.md`](./docs/CONVENTIONS.md) | Gaya & pola kode |
| [`docs/ROADMAP.md`](./docs/ROADMAP.md) | Status, tech debt, rencana |
| [`docs/adr/`](./docs/adr/) | Keputusan arsitektur |

Regenerate dokumen generated:

```bash
cd backend
make docs
```

## Kontribusi

1. Ikuti [`docs/CONVENTIONS.md`](./docs/CONVENTIONS.md).
2. Verifikasi backend: `go build ./... && go vet ./...`.
3. Verifikasi frontend: `npm run build`.
4. Jika route/model berubah, jalankan `make docs`.
5. Perbarui dokumen terkait dan [`docs/ROADMAP.md`](./docs/ROADMAP.md) bila perlu.

> Saat ini belum ada automated test. Jangan mengklaim `go test`/`npm test` berhasil.
