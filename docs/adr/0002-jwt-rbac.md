# ADR 0002 — Autentikasi JWT Stateless + RBAC Middleware

- **Status:** Diterima
- **Tanggal:** 2026-12-06
- **Konteks:** Enam role pengguna dengan hak akses berbeda; API dipanggil SPA dan mungkin klien lain di masa depan.

## Konteks

Aplikasi membutuhkan autentikasi tanpa menyimpan sesi server, serta otorisasi per endpoint yang mudah diaudit. Role pengguna dapat berubah (mis. guru menjadi wali kelas), sehingga klaim role perlu diperbarui saat login berikutnya.

## Keputusan

- Menggunakan **JWT HS256** dengan access token berumur **24 jam**.
- Klaim berisi `user_id`, `role_id`, `nama`, `email`, `role`.
- Middleware:
  - `AuthMiddleware` memvalidasi token dan menyimpan claims di context.
  - `RoleMiddleware(...roles)` membatasi akses berdasarkan `claims.Role`.
- Otorisasi dilakukan **di server**; UI hanya menyembunyikan menu.
- Endpoint personal mengambil identitas dari claims, bukan input client.

## Konsekuensi

**Positif**

- Tidak perlu session store.
- Otorisasi terpusat dan mudah dibaca di `routes.go`.
- Cocok untuk SPA dan klien API lain.

**Negatif**

- Token tidak bisa dicabut sebelum kedaluwarsa (tidak ada blacklist).
- Perubahan role baru berlaku setelah login ulang.
- Tidak ada refresh token yang dipakai; pengguna harus login ulang setiap 24 jam.
- Secret fallback di `utils/jwt.go` berbahaya bila tidak di-override.

## Alternatif yang Dipertimbangkan

- **Session + cookie** — ditolak karena API mungkin dipakai klien non-browser.
- **OAuth2/Keycloak** — berlebihan untuk satu sekolah.
- **Refresh token rotation** — ditunda; fungsi refresh sudah ada tetapi belum diimplementasikan penuh.

## Tindak Lanjut

- Wajibkan `JWT_SECRET` di production.
- Implementasikan refresh token (P1-3) dan pertimbangkan token revocation.
- Tambahkan rate limiting pada login.
