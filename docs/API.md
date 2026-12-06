# Panduan API

| Atribut | Nilai |
| --- | --- |
| Versi | 1.0 |
| Base URL | `/api/v1` |
| Format | JSON |
| Auth | JWT Bearer |

> Daftar endpoint lengkap dan role-nya ada di [`API-REFERENCE.md`](./API-REFERENCE.md) dan [`RBAC.md`](./RBAC.md) (keduanya generated). Dokumen ini menjelaskan cara memakai API.

---

## 1. Menjalankan & Base URL

| Lingkungan | URL |
| --- | --- |
| Backend dev | `http://localhost:8080` |
| Lewat proxy Vite | `http://localhost:3000/api/v1` |

Frontend memakai Axios dengan `baseURL: '/api/v1'`, sehingga path di service cukup `/users`, `/nilai`, dan seterusnya.

---

## 2. Autentikasi

### 2.1 Login

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@simsekolah.sch.id",
  "password": "Admin@12345"
}
```

Response sukses (200):

```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "token": "<JWT>",
    "user": {
      "id": 1,
      "nama": "Administrator",
      "email": "admin@simsekolah.sch.id",
      "role": { "id": 1, "nama": "admin", "deskripsi": "..." }
    }
  }
}
```

- Token berlaku **24 jam**.
- Login gagal → `401`.
- User nonaktif (`is_active=false`) → ditolak.

### 2.2 Memakai token

```http
GET /api/v1/auth/me
Authorization: Bearer <JWT>
```

Semua endpoint di grup `protected` wajib menyertakan header ini.

### 2.3 Ganti password

```http
PUT /api/v1/auth/change-password
Authorization: Bearer <JWT>
Content-Type: application/json

{
  "password_lama": "...",
  "password_baru": "..."
}
```

Password baru minimal **8 karakter**.

### 2.4 Login ulang / 401

Frontend menghapus token dan mengarahkan ke `/login` saat menerima `401`. Tidak ada refresh token yang dipakai saat ini, jadi token kedaluwarsa berarti login ulang.

---

## 3. Envelope Response

### 3.1 Sukses

```json
{
  "success": true,
  "message": "Pesan",
  "data": {}
}
```

### 3.2 Error

```json
{
  "success": false,
  "message": "Pesan error",
  "errors": "detail opsional"
}
```

### 3.3 Berpaginasi

Hanya endpoint daftar user, guru, siswa, dan orang tua:

```json
{
  "success": true,
  "message": "Daftar siswa",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "total_pages": 5
  }
}
```

Query: `?page=1&limit=10&search=...` (dan `role_id` untuk users).

---

## 4. Status Code

| Code | Arti |
| --- | --- |
| `200` | Sukses |
| `201` | Dibuat |
| `207` | Sebagian berhasil (khusus bulk absensi) |
| `400` | Validasi gagal / input tidak valid |
| `401` | Tidak ada / token tidak valid |
| `403` | Role tidak diizinkan |
| `404` | Data tidak ditemukan |
| `500` | Error server |

---

## 5. Format Data

| Jenis | Format | Contoh |
| --- | --- | --- |
| Tanggal | `YYYY-MM-DD` | `2026-12-06` |
| Deadline / datetime | `YYYY-MM-DDTHH:mm` | `2026-12-31T23:59` |
| Jam pelajaran | `HH:MM` | `07:30` |
| Hari | integer `1..6` | `1` = Senin |

Nilai uang/angka memakai tipe JSON number. Boolean memakai `true`/`false`.

---

## 6. Contoh Alur

### 6.1 Login → ambil jadwal → input absensi

```bash
# 1. Login
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@simsekolah.sch.id","password":"Admin@12345"}' \
  | sed -E 's/.*"token":"([^"]+)".*/\1/')

# 2. Ambil jadwal kelas
curl -s "http://localhost:8080/api/v1/jadwal/kelas/1?semester_id=1" \
  -H "Authorization: Bearer $TOKEN"

# 3. Input absensi
curl -s -X POST http://localhost:8080/api/v1/absensi \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jadwal_id":1,"siswa_id":1,"tanggal":"2026-12-06","status":"hadir"}'
```

### 6.2 Generate rapor

```http
POST /api/v1/rapor/generate
Authorization: Bearer <TOKEN>
Content-Type: application/json

{ "siswa_id": 1, "semester_id": 1 }
```

Response menyertakan data rapor dan URL `download`. File PDF disimpan di `storage/rapor/`.

```http
GET /api/v1/rapor/<id>/download
Authorization: Bearer <TOKEN>
```

### 6.3 Upload pengumpulan tugas

```http
POST /api/v1/elearning/tugas/upload
Authorization: Bearer <JWT siswa>
Content-Type: multipart/form-data

tugas_id=1
file=<file>
catatan=...
```

File disimpan di `uploads/tugas/` dan path-nya dicatat di database. Belum ada validasi tipe/ukuran.

### 6.4 Upload foto profil

```http
POST /api/v1/profile/foto
Authorization: Bearer <TOKEN>
Content-Type: multipart/form-data

foto=<file.jpg|jpeg|png|webp>
```

File dapat diakses lewat `/uploads/foto-profil/...` (static).

---

## 7. Upload & File Statis

| Jenis | Endpoint | Lokasi | Akses |
| --- | --- | --- | --- |
| Foto profil | `POST /profile/foto` | `uploads/foto-profil/` | `GET /uploads/...` |
| Tugas siswa | `POST /elearning/tugas/upload` | `uploads/tugas/` | path di database |
| PDF rapor | `POST /rapor/generate` | `storage/rapor/` | `GET /rapor/:id/download` |

`/uploads` disajikan sebagai static oleh Gin; `storage/` tidak.

---

## 8. Catatan & Batasan

- Tidak ada rate limiting, refresh token rotation, atau 2FA.
- Beberapa handler lama masih memakai `c.JSON` langsung (mis. login, bulk absensi), meski mayoritas memakai `utils.Response*`.
- Endpoint personal memakai `user_id` dari JWT, bukan dari input client.
- Endpoint orang tua tertentu memakai **anak pertama** (lihat [`BUSINESS-RULES.md`](./BUSINESS-RULES.md)).
- Beberapa group master data mengizinkan role non-admin melakukan mutasi karena middleware dipasang di level group; lihat [`ROADMAP.md`](./ROADMAP.md).

---

## 9. Dokumentasi Terkait

- [`API-REFERENCE.md`](./API-REFERENCE.md) — daftar endpoint generated.
- [`RBAC.md`](./RBAC.md) — role per endpoint.
- [`BUSINESS-RULES.md`](./BUSINESS-RULES.md) — aturan validasi & bisnis.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — alur request & layer.
