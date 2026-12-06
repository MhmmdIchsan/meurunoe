# Data Model

> **DOKUMEN GENERATED.** Jangan diedit manual.
> Sumber: `backend/app/models/` dan `backend/config/migrate.go`. Regenerate dengan `cd backend && make docs`.

Skema dibuat otomatis lewat GORM `AutoMigrate`. Tidak ada file migration SQL dan tidak ada rollback otomatis. Semua tabel memakai nama plural snake_case kecuali yang meng-override `TableName()`.

## Daftar Tabel

| Model | Tabel | Jumlah kolom | Soft delete |
| --- | --- | --- | --- |
| `Role` | `roles` | 5 | tidak |
| `User` | `users` | 12 | ya |
| `ActivityLog` | `activity_logs` | 8 | tidak |
| `Notification` | `notifications` | 11 | ya |
| `Guru` | `gurus` | 10 | ya |
| `Siswa` | `siswas` | 12 | ya |
| `OrangTua` | `orang_tuas` | 8 | tidak |
| `OrangTuaSiswa` | `orang_tua_siswas` | 6 | tidak |
| `TahunAjaran` | `tahun_ajarans` | 5 | tidak |
| `Semester` | `semesters` | 6 | tidak |
| `Jurusan` | `jurusans` | 5 | tidak |
| `Kelas` | `kelas` | 8 | tidak |
| `MataPelajaran` | `mata_pelajarans` | 6 | tidak |
| `Jadwal` | `jadwals` | 10 | tidak |
| `Absensi` | `absensis` | 8 | tidak |
| `Nilai` | `nilais` | 11 | tidak |
| `Rapor` | `rapors` | 7 | tidak |
| `Pertemuan` | `pertemuans` | 8 | tidak |
| `Kehadiran` | `kehadirans` | 7 | tidak |
| `Materi` | `materis` | 8 | tidak |
| `Quiz` | `quizzes` | 8 | tidak |
| `QuizSoal` | `quiz_soals` | 11 | tidak |
| `QuizJawaban` | `quiz_jawabans` | 8 | tidak |
| `Tugas` | `tugas` | 7 | tidak |
| `Pengumpulan` | `pengumpulans` | 9 | tidak |

## Detail Model

### Role (`roles`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `nama` | `string` | varchar(50), UNIQUE, NOT NULL | `nama` |
| `deskripsi` | `string` | varchar(255) | `deskripsi` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Users` | has many | `users` |

### User (`users`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `role_id` | `uint` | NOT NULL, INDEX | `role_id` |
| `nama` | `string` | varchar(100), NOT NULL | `nama` |
| `email` | `string` | varchar(100), UNIQUE, NOT NULL | `email` |
| `password` | `string` | varchar(255), NOT NULL | `-` |
| `telepon` | `string` | varchar(20) | `telepon` |
| `foto_profil` | `string` | varchar(500) | `foto_profil` |
| `is_active` | `bool` | default=true | `is_active` |
| `last_login` | `*time.Time` | — | `last_login` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |
| `deleted_at` | `gorm.DeletedAt` | INDEX | `-` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Role` | belongs to | `roles` |

### ActivityLog (`activity_logs`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `user_id` | `uint` | NOT NULL, INDEX | `user_id` |
| `action` | `string` | varchar(100), NOT NULL | `action` |
| `entity` | `string` | varchar(100) | `entity` |
| `entity_id` | `*uint` | — | `entity_id` |
| `ip_address` | `string` | varchar(45) | `ip_address` |
| `user_agent` | `string` | text | `user_agent` |
| `created_at` | `time.Time` | — | `created_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `User` | belongs to | `users` |

### Notification (`notifications`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `user_id` | `uint` | NOT NULL, INDEX | `user_id` |
| `type` | `models.NotificationType` | varchar(50), NOT NULL, default='general' | `type` |
| `icon` | `string` | varchar(10), default='📢' | `icon` |
| `title` | `string` | varchar(200), NOT NULL | `title` |
| `message` | `string` | text, NOT NULL | `message` |
| `link` | `string` | varchar(255) | `link` |
| `is_read` | `bool` | default=false, INDEX | `is_read` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |
| `deleted_at` | `gorm.DeletedAt` | INDEX | `-` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `User` | belongs to | `users` |

### Guru (`gurus`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `user_id` | `uint` | UNIQUE, NOT NULL | `user_id` |
| `nip` | `*string` | varchar(30), UNIQUE | `nip` |
| `nama` | `string` | varchar(100), NOT NULL | `nama` |
| `jenis_kelamin` | `string` | varchar(10) | `jenis_kelamin` |
| `alamat` | `string` | text | `alamat` |
| `telepon` | `string` | varchar(20) | `telepon` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |
| `deleted_at` | `gorm.DeletedAt` | INDEX | `-` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `User` | belongs to | `users` |

### Siswa (`siswas`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `user_id` | `uint` | UNIQUE, NOT NULL | `user_id` |
| `nisn` | `string` | varchar(20), UNIQUE, NOT NULL | `nisn` |
| `nis` | `*string` | varchar(20), UNIQUE | `nis` |
| `nama` | `string` | varchar(100), NOT NULL | `nama` |
| `jenis_kelamin` | `string` | varchar(10) | `jenis_kelamin` |
| `tanggal_lahir` | `*time.Time` | — | `tanggal_lahir` |
| `alamat` | `string` | text | `alamat` |
| `kelas_id` | `*uint` | INDEX | `kelas_id` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |
| `deleted_at` | `gorm.DeletedAt` | INDEX | `-` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Kelas` | belongs to | `kelas` |
| `User` | belongs to | `users` |

### OrangTua (`orang_tuas`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `user_id` | `uint` | UNIQUE, NOT NULL | `user_id` |
| `nama` | `string` | NOT NULL | `nama` |
| `telepon` | `string` | — | `telepon` |
| `pekerjaan` | `string` | — | `pekerjaan` |
| `alamat` | `string` | — | `alamat` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Anak` | has many | `orang_tua_siswas` |
| `User` | belongs to | `users` |

### OrangTuaSiswa (`orang_tua_siswas`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `orang_tua_id` | `uint` | NOT NULL, UNIQUE | `orang_tua_id` |
| `siswa_id` | `uint` | NOT NULL, UNIQUE | `siswa_id` |
| `hubungan` | `string` | varchar(10), default='Wali' | `hubungan` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `OrangTua` | belongs to | `orang_tuas` |
| `Siswa` | belongs to | `siswas` |

### TahunAjaran (`tahun_ajarans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `nama` | `string` | varchar(20), NOT NULL | `nama` |
| `is_aktif` | `bool` | default=false | `is_aktif` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

### Semester (`semesters`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `tahun_ajaran_id` | `uint` | NOT NULL, INDEX | `tahun_ajaran_id` |
| `nama` | `string` | varchar(20), NOT NULL | `nama` |
| `is_aktif` | `bool` | default=false | `is_aktif` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `TahunAjaran` | belongs to | `tahun_ajarans` |

### Jurusan (`jurusans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `kode` | `string` | varchar(10), UNIQUE, NOT NULL | `kode` |
| `nama` | `string` | varchar(100), NOT NULL | `nama` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

### Kelas (`kelas`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `nama` | `string` | varchar(20), NOT NULL, UNIQUE | `nama` |
| `tingkat` | `string` | varchar(5), NOT NULL | `tingkat` |
| `jurusan_id` | `uint` | NOT NULL, INDEX | `jurusan_id` |
| `wali_kelas_id` | `*uint` | INDEX | `wali_kelas_id` |
| `tahun_ajaran_id` | `uint` | NOT NULL, INDEX, UNIQUE | `tahun_ajaran_id` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Jurusan` | belongs to | `jurusans` |
| `TahunAjaran` | belongs to | `tahun_ajarans` |
| `WaliKelas` | belongs to | `gurus` |

### MataPelajaran (`mata_pelajarans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `kode` | `string` | varchar(20), UNIQUE, NOT NULL | `kode` |
| `nama` | `string` | varchar(100), NOT NULL | `nama` |
| `kkm` | `float64` | default=75 | `kkm` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

### Jadwal (`jadwals`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `kelas_id` | `uint` | NOT NULL, INDEX | `kelas_id` |
| `guru_id` | `uint` | NOT NULL, INDEX | `guru_id` |
| `mata_pelajaran_id` | `uint` | NOT NULL, INDEX | `mata_pelajaran_id` |
| `semester_id` | `uint` | NOT NULL, INDEX | `semester_id` |
| `hari_ke` | `int` | NOT NULL | `hari_ke` |
| `jam_mulai` | `string` | varchar(5), NOT NULL | `jam_mulai` |
| `jam_selesai` | `string` | varchar(5), NOT NULL | `jam_selesai` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Guru` | belongs to | `gurus` |
| `Kelas` | belongs to | `kelas` |
| `MataPelajaran` | belongs to | `mata_pelajarans` |
| `Semester` | belongs to | `semesters` |

### Absensi (`absensis`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `siswa_id` | `uint` | NOT NULL, INDEX, UNIQUE | `siswa_id` |
| `jadwal_id` | `uint` | NOT NULL, INDEX, UNIQUE | `jadwal_id` |
| `tanggal` | `time.Time` | date, NOT NULL, INDEX, UNIQUE | `tanggal` |
| `status` | `string` | varchar(10), NOT NULL | `status` |
| `keterangan` | `string` | text | `keterangan` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Jadwal` | belongs to | `jadwals` |
| `Siswa` | belongs to | `siswas` |

### Nilai (`nilais`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `siswa_id` | `uint` | NOT NULL, INDEX, UNIQUE | `siswa_id` |
| `mata_pelajaran_id` | `uint` | NOT NULL, INDEX, UNIQUE | `mata_pelajaran_id` |
| `semester_id` | `uint` | NOT NULL, INDEX, UNIQUE | `semester_id` |
| `nilai_harian` | `float64` | — | `nilai_harian` |
| `nilai_uts` | `float64` | — | `nilai_uts` |
| `nilai_uas` | `float64` | — | `nilai_uas` |
| `nilai_akhir` | `float64` | — | `nilai_akhir` |
| `predikat` | `string` | varchar(5) | `predikat` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `MataPelajaran` | belongs to | `mata_pelajarans` |
| `Semester` | belongs to | `semesters` |
| `Siswa` | belongs to | `siswas` |

### Rapor (`rapors`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK, auto | `id` |
| `siswa_id` | `uint` | NOT NULL, INDEX | `siswa_id` |
| `semester_id` | `uint` | NOT NULL, INDEX | `semester_id` |
| `file_path` | `string` | varchar(255) | `file_path` |
| `status` | `string` | varchar(20), default='draft' | `status` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Semester` | belongs to | `semesters` |
| `Siswa` | belongs to | `siswas` |

### Pertemuan (`pertemuans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `jadwal_id` | `uint` | NOT NULL, INDEX, UNIQUE | `jadwal_id` |
| `pertemuan_ke` | `int` | NOT NULL, UNIQUE | `pertemuan_ke` |
| `tanggal` | `time.Time` | NOT NULL, date | `tanggal` |
| `topik` | `string` | varchar(255) | `topik` |
| `deskripsi` | `string` | text | `deskripsi` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Jadwal` | belongs to | `jadwals` |
| `Kehadiran` | has many | `kehadirans` |
| `Materi` | has many | `materis` |

### Kehadiran (`kehadirans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `pertemuan_id` | `uint` | NOT NULL, INDEX | `pertemuan_id` |
| `siswa_id` | `uint` | NOT NULL, INDEX | `siswa_id` |
| `status` | `string` | varchar(10), NOT NULL, default='hadir' | `status` |
| `keterangan` | `string` | varchar(255) | `keterangan` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Pertemuan` | belongs to | `pertemuans` |
| `Siswa` | belongs to | `siswas` |

### Materi (`materis`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `pertemuan_id` | `uint` | NOT NULL, INDEX | `pertemuan_id` |
| `judul` | `string` | varchar(255), NOT NULL | `judul` |
| `tipe` | `string` | varchar(20), NOT NULL, default='dokumen' | `tipe` |
| `file_path` | `string` | varchar(500) | `file_path` |
| `url` | `string` | varchar(500) | `url` |
| `deskripsi` | `string` | text | `deskripsi` |
| `created_at` | `time.Time` | — | `created_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Pertemuan` | belongs to | `pertemuans` |

### Quiz (`quizzes`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `pertemuan_id` | `uint` | NOT NULL, INDEX | `pertemuan_id` |
| `judul` | `string` | varchar(255), NOT NULL | `judul` |
| `deskripsi` | `string` | text | `deskripsi` |
| `deadline` | `time.Time` | — | `deadline` |
| `durasi_menit` | `int` | default=30 | `durasi_menit` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Pertemuan` | belongs to | `pertemuans` |
| `Soal` | has many | `quiz_soals` |

### QuizSoal (`quiz_soals`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `quiz_id` | `uint` | NOT NULL, INDEX | `quiz_id` |
| `nomor` | `int` | NOT NULL | `nomor` |
| `pertanyaan` | `string` | text, NOT NULL | `pertanyaan` |
| `pilihan_a` | `string` | varchar(255) | `pilihan_a` |
| `pilihan_b` | `string` | varchar(255) | `pilihan_b` |
| `pilihan_c` | `string` | varchar(255) | `pilihan_c` |
| `pilihan_d` | `string` | varchar(255) | `pilihan_d` |
| `jawaban_benar` | `string` | varchar(5), NOT NULL | `jawaban_benar` |
| `bobot` | `float64` | default=10 | `bobot` |
| `created_at` | `time.Time` | — | `created_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Quiz` | belongs to | `quizzes` |

### QuizJawaban (`quiz_jawabans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `quiz_id` | `uint` | NOT NULL, INDEX | `quiz_id` |
| `siswa_id` | `uint` | NOT NULL, INDEX | `siswa_id` |
| `jawaban` | `string` | text, NOT NULL | `jawaban` |
| `nilai` | `float64` | — | `nilai` |
| `selesai_pada` | `*time.Time` | — | `selesai_pada` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Quiz` | belongs to | `quizzes` |
| `Siswa` | belongs to | `siswas` |

### Tugas (`tugas`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `pertemuan_id` | `uint` | NOT NULL, INDEX | `pertemuan_id` |
| `judul` | `string` | varchar(255), NOT NULL | `judul` |
| `deskripsi` | `string` | text | `deskripsi` |
| `deadline` | `time.Time` | — | `deadline` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Pengumpulan` | has many | `pengumpulans` |
| `Pertemuan` | belongs to | `pertemuans` |

### Pengumpulan (`pengumpulans`)

| Kolom | Tipe Go | Atribut | JSON |
| --- | --- | --- | --- |
| `id` | `uint` | PK | `id` |
| `tugas_id` | `uint` | NOT NULL, INDEX | `tugas_id` |
| `siswa_id` | `uint` | NOT NULL, INDEX | `siswa_id` |
| `file_path` | `string` | varchar(500) | `file_path` |
| `catatan` | `string` | text | `catatan` |
| `nilai` | `*float64` | — | `nilai` |
| `dikumpulkan_pada` | `time.Time` | — | `dikumpulkan_pada` |
| `created_at` | `time.Time` | — | `created_at` |
| `updated_at` | `time.Time` | — | `updated_at` |

**Relasi:**

| Field | Jenis | Tabel tujuan |
| --- | --- | --- |
| `Siswa` | belongs to | `siswas` |
| `Tugas` | belongs to | `tugas` |

## ERD Ringkas

```mermaid
erDiagram
    ROLE ||--o{ USER : memiliki
    USER ||--o| GURU : profil
    USER ||--o| SISWA : profil
    USER ||--o| ORANG_TUA : profil
    TAHUN_AJARAN ||--o{ SEMESTER : punya
    JURUSAN ||--o{ KELAS : punya
    TAHUN_AJARAN ||--o{ KELAS : punya
    GURU ||--o{ KELAS : wali_kelas
    KELAS ||--o{ SISWA : berisi
    ORANG_TUA ||--o{ ORANG_TUA_SISWA : punya
    SISWA ||--o{ ORANG_TUA_SISWA : punya
    KELAS ||--o{ JADWAL : punya
    GURU ||--o{ JADWAL : mengajar
    MATA_PELAJARAN ||--o{ JADWAL : diajarkan
    SEMESTER ||--o{ JADWAL : berlaku
    JADWAL ||--o{ ABSENSI : punya
    SISWA ||--o{ ABSENSI : punya
    SISWA ||--o{ NILAI : punya
    MATA_PELAJARAN ||--o{ NILAI : dinilai
    SEMESTER ||--o{ NILAI : berlaku
    SISWA ||--o{ RAPOR : punya
    SEMESTER ||--o{ RAPOR : berlaku
    JADWAL ||--o{ PERTEMUAN : punya
    PERTEMUAN ||--o{ KEHADIRAN : punya
    PERTEMUAN ||--o{ MATERI : punya
    PERTEMUAN ||--o{ QUIZ : punya
    QUIZ ||--o{ QUIZ_SOAL : punya
    QUIZ ||--o{ QUIZ_JAWABAN : punya
    SISWA ||--o{ QUIZ_JAWABAN : mengerjakan
    PERTEMUAN ||--o{ TUGAS : punya
    TUGAS ||--o{ PENGUMPULAN : punya
    SISWA ||--o{ PENGUMPULAN : mengumpulkan
    USER ||--o{ NOTIFICATION : menerima
    USER ||--o{ ACTIVITY_LOG : melakukan
```

## Catatan

- Soft delete (`gorm.DeletedAt`) hanya ada di `User`, `Guru`, `Siswa`, dan `Notification`.
- Karena email/NISN/NIP memakai unique index, data yang sudah soft-delete masih menempati nilai unik.
- Tidak ada foreign key constraint eksplisit; relasi ditegakkan di level aplikasi.
- Tabel `notifications` meng-override `TableName()`.
