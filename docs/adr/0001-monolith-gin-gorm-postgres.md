# ADR 0001 — Monolith Go (Gin + GORM + PostgreSQL) dengan Frontend React SPA

- **Status:** Diterima
- **Tanggal:** 2026-12-06
- **Konteks:** Aplikasi SIM sekolah berukuran kecil–menengah, dikelola satu tim kecil, dengan kebutuhan CRUD, RBAC, dan pembuatan PDF.

## Konteks

Sistem perlu menangani data akademik relasional (siswa, guru, kelas, jadwal, nilai) dengan aturan bisnis yang cukup banyak, namun tidak ada kebutuhan skalabilitas horizontal ekstrem, real-time, atau integrasi lintas layanan. Tim pengembang kecil.

## Keputusan

Membangun **satu backend monolit** berbasis Go dengan:

- **Gin** untuk routing HTTP,
- **GORM** sebagai ORM dan `AutoMigrate` untuk skema,
- **PostgreSQL** sebagai database,
- **JWT** untuk autentikasi,
- frontend **React + Vite** sebagai SPA terpisah yang memanggil API `/api/v1`.

Frontend dan backend dideploy sebagai dua artefak (static build + binary), bukan microservices.

## Konsekuensi

**Positif**

- Sederhana untuk dikembangkan dan di-deploy.
- Satu bahasa backend, tipe kuat, performa baik.
- GORM mempercepat CRUD dan relasi.
- Tidak ada overhead koordinasi antar-service.

**Negatif**

- `AutoMigrate` tidak punya rollback terkontrol.
- Skala horizontal terbatas (state file di disk lokal).
- Semua domain berbagi satu proses; kegagalan satu bagian memengaruhi semua.
- Frontend dan backend harus dijaga sinkron secara manual.

## Alternatif yang Dipertimbangkan

- **Microservices** — ditolak karena kompleksitas operasional tidak sepadan.
- **Fullstack framework (Next.js)** — ditolak karena tim sudah nyaman dengan Go dan pemisahan API memudahkan klien lain.
- **ORM lain / SQL mentah** — GORM dipilih untuk kecepatan pengembangan.

## Tindak Lanjut

- Tambahkan migration terkontrol sebelum production (lihat `docs/ROADMAP.md` P2-3).
- Siapkan Docker/CI bila akan dideploy rutin.
