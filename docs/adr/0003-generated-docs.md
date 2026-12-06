# ADR 0003 — Dokumentasi Teknis Generated dari Kode

- **Status:** Diterima
- **Tanggal:** 2026-12-06
- **Konteks:** Dokumen RBAC, daftar endpoint, dan model data mudah basi ketika kode berubah. Dokumentasi manual sebelumnya tidak sinkron dengan implementasi.

## Konteks

Route dan model berubah cukup sering. Menjaga tabel RBAC/endpoint/model secara manual rawan drift, terutama karena tidak ada automated test yang bisa menjadi pengaman. AI agent dan developer membutuhkan sumber kebenaran yang akurat.

## Keputusan

Membuat generator Go di `backend/cmd/docgen/` yang menghasilkan:

| Dokumen | Sumber |
| --- | --- |
| `docs/RBAC.md` | AST `backend/app/routes/routes.go` |
| `docs/API-REFERENCE.md` | AST `backend/app/routes/routes.go` |
| `docs/DATA-MODEL.md` | Reflection + `gorm.io/gorm/schema` atas `backend/app/models` |

Generator dijalankan lewat `make docs` (target di `backend/Makefile`). Tiga dokumen tersebut ditandai **generated** dan tidak boleh diedit manual.

Dokumen naratif (PRD, arsitektur, aturan bisnis, konvensi, roadmap, ADR) tetap ditulis manual karena membutuhkan konteks dan keputusan.

## Konsekuensi

**Positif**

- RBAC/endpoint/model selalu sinkron setelah `make docs`.
- Perubahan route/model langsung terlihat di review dokumen.
- Mengurangi beban dokumentasi manual yang repetitif.

**Negatif**

- Generator harus dipelihara; pola route baru yang tidak dikenali bisa terlewat.
- Parsing AST bergantung pada struktur `routes.go` (group + `.Use` + route call).
- Dokumen generated kurang ramah untuk narasi.

## Alternatif yang Dipertimbangkan

- **Swagger/OpenAPI dari anotasi** — anotasi hanya sebagian dan tidak lengkap.
- **Dokumentasi manual** — sudah terbukti drift.
- **Tool pihak ketiga** — tidak ada yang cocok dengan pola RBAC di group Gin.

## Tindak Lanjut

- Jika pola route berubah (mis. registrasi dinamis), perbarui parser.
- Pertimbangkan menambah validasi CI yang gagal bila dokumen generated tidak up-to-date.
- Lengkapi anotasi Swagger pada controller yang belum punya.
