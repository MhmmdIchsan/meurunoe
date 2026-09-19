# Meurunoe - Sistem Informasi Manajemen Sekolah (SIM Sekolah)

Meurunoe adalah aplikasi Sistem Informasi Manajemen Sekolah (SIM Sekolah) modern berbasis web yang dirancang untuk mengelola kegiatan akademik sekolah secara terpadu.

## 🚀 Tech Stack

### Backend (`backend/`)
- **Language**: Go 1.23
- **Framework**: Gin (HTTP Web Framework)
- **ORM**: GORM
- **Database**: PostgreSQL
- **Authentication**: JSON Web Tokens (JWT)
- **Utilities**: GoPDF (PDF generation), Godotenv

### Frontend (`frontend/`)
- **Framework**: React 18 + Vite
- **Styling**: Tailwind CSS
- **Routing**: React Router DOM
- **HTTP Client**: Axios
- **Data Visualization**: Chart.js / `react-chartjs-2`
- **Document Export**: `jspdf`, `jspdf-autotable`, `xlsx` (SheetJS)

---

## 📁 Repository Structure

```text
meurunoe/
├── backend/            # Go REST API backend
│   ├── app/            # Models, controllers, services, routes
│   ├── config/         # Database & environment configuration
│   ├── migrations/     # Database seeders & migration utilities
│   ├── server/         # Entrypoint (main.go)
│   └── uploads/        # Uploaded files (profile photos, etc.)
└── frontend/           # React + Vite frontend application
    └── src/
        ├── components/ # Reusable UI components & Layouts
        ├── context/    # Auth & application context
        ├── pages/      # Page views grouped by user roles
        ├── routes/     # Protected route guards
        └── services/   # API service modules
```

---

## ⚙️ Getting Started & Installation

### Prasyarat
- Go (v1.23+)
- Node.js & npm
- PostgreSQL

### 1. Backend Setup
1. Masuk ke direktori backend:
   ```bash
   cd backend
   ```
2. Salin file environment:
   ```bash
   cp .env.example .env
   ```
3. Sesuaikan konfigurasi database PostgreSQL pada file `.env`.
4. Install dependensi dan jalankan migrasi/seeder (mengisi data role & admin awal):
   ```bash
   go mod tidy
   make seed
   ```
5. Jalankan server backend:
   ```bash
   make run
   # atau menggunakan air untuk hot-reload: make dev
   ```
   Server backend akan berjalan di `http://localhost:8080` (atau sesuai konfigurasi `.env`).

### 2. Frontend Setup
1. Masuk ke direktori frontend:
   ```bash
   cd frontend
   ```
2. Salin file environment:
   ```bash
   cp .env.example .env
   ```
3. Install dependensi:
   ```bash
   npm install
   ```
4. Jalankan development server:
   ```bash
   npm run dev
   ```
   Aplikasi frontend dapat diakses melalui browser di `http://localhost:5173`.

---

## 🔑 Fitur Utama & Hak Akses (Role-Based)
- **Admin**: Manajemen pengguna, guru, siswa, orang tua, tahun ajaran, semester, jurusan, kelas, dan mata pelajaran.
- **Guru**: Input nilai, presensi/absensi siswa, dan pengelolaan jadwal mengajar.
- **Wali Kelas**: Monitoring kelas dan rekapitulasi kehadiran siswa.
- **Siswa & Orang Tua**: Dashboard khusus untuk melihat jadwal anak, nilai akademik, rekap absensi, dan unduh rapor.
