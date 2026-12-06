# Daftar Akun, Role & Alur Penggunaan

## Akun Default (Seeder)

Setelah menjalankan `make seed`, hanya **admin** yang otomatis dibuat:

| Role  | Email                      | Password      |
| ----- | -------------------------- | ------------- |
| Admin | admin@simsekolah.sch.id    | Admin@12345   |

Akun untuk role lain dibuat manual melalui panel admin.

---

## Flow Umum Sistem

```
Login → Dashboard (role-based) → Sidebar menu (role-filtered) → CRUD sesuai hak akses
```

Setiap role melihat sidebar dan dashboard yang berbeda. Berikut alur lengkap per role.

---

## 1. Admin — Akses Penuh

**Tugas utama:** Menyiapkan data master sebelum role lain bisa bekerja.

### Alur Setup Awal (dilakukan sekali):
1. **Tahun Ajaran** → buat tahun ajaran (contoh: `2024/2025`) dan set aktif
2. **Semester** → buat semester `Ganjil` / `Genap` dan set aktif
3. **Jurusan** → buat jurusan (contoh: `RPL`, `TKJ`, `OTKP`)
4. **Mata Pelajaran** → buat mapel dengan KKM

### Alur Manajemen User:
1. **Users** → buat user baru dengan role tertentu (guru/siswa/orang tua/dll)
2. **Guru** → isi data guru (NIP, mapel) — pilih dari user yang sudah dibuat
3. **Kelas** → buat kelas, assign jurusan + tahun ajaran + wali kelas
4. **Siswa** → isi data siswa (NISN, NIS) — pilih dari user + assign ke kelas

### Alur Operasional (sehari-hari):
- **Jadwal** → buat jadwal pelajaran per kelas (hari, jam, guru, mapel)
- **Orang Tua** → hubungkan orang tua ke siswa (fitur `assign siswa`)
- **Laporan** → lihat dan export laporan (PDF/Excel)
- **Rapor** → lihat semua rapor yang sudah di-generate
- **Profile** → edit profil, ganti password, upload foto

---

## 2. Kepala Sekolah — Monitoring

**Tugas utama:** Memantau tanpa mengubah data.

### Alur:
1. **Dashboard Analytics** → lihat statistik siswa, guru, kelas
2. **Data Siswa** → lihat daftar siswa (read-only)
3. **Data Guru** → lihat daftar guru (read-only)
4. **Data Kelas** → lihat daftar kelas dan jumlah siswa
5. **Jadwal** → lihat jadwal semua kelas
6. **Laporan** → lihat & export laporan
7. **Profile** → edit profil sendiri

---

## 3. Guru — Input Akademik

**Tugas utama:** Input absensi dan nilai untuk kelas yang diajar.

### Alur:
1. **Dashboard** → quick links: Jadwal Saya, Absensi, Nilai
2. **Jadwal Saya** → lihat jadwal mengajar pribadi
3. **Absensi** → input absensi per jadwal/kelas (hadir/izin/sakit/alfa), bisa bulk input
4. **Nilai** → input nilai per siswa (harian, UTS, UAS) → nilai akhir otomatis dihitung
5. **Lihat Data** → lihat siswa & kelas (read-only, sebatas yang dia ajar)
6. **Profile** → edit profil sendiri

> **Catatan:** Guru hanya bisa input absensi dan nilai. Tidak bisa generate rapor — itu tugas wali kelas.

---

## 4. Wali Kelas — Guru + Monitoring Kelas

**Tugas utama:** Sama seperti guru, plus monitoring & generate rapor untuk kelas bimbingannya.

### Alur:
1. **Dashboard** → statistik kelas bimbingan (jumlah siswa, quick links)
2. **Monitoring Kelas** → ringkasan kelas, daftar siswa, **rekap absensi** per siswa (dengan persentase kehadiran), export PDF
3. **Absensi** → input absensi (sama seperti guru)
4. **Nilai** → input nilai (sama seperti guru)
5. **Jadwal** → lihat jadwal mengajar
6. **Rapor** → **generate rapor** untuk siswa di kelas bimbingannya
7. **Profile** → edit profil sendiri

---

## 5. Siswa — Melihat Data Pribadi

**Tugas utama:** Melihat jadwal, nilai, absensi, dan rapor sendiri.

### Alur:
1. **Dashboard** → quick links: Jadwal, Nilai, Rapor
2. **Jadwal** → lihat jadwal kelas (mingguan)
3. **Nilai Saya** → lihat nilai per semester, pilih semester, lihat rata-rata & predikat
4. **Rapor** → lihat & download rapor (PDF)
5. **Profile** → edit profil sendiri

> **Catatan:** Siswa tidak bisa input apa pun — hanya read-only data miliknya sendiri.

---

## 6. Orang Tua — Monitoring Anak

**Tugas utama:** Memantau perkembangan akademik anak.

### Alur:
1. **Dashboard Orang Tua** → pilih anak, lihat ringkasan: rata-rata nilai, persentase kehadiran, total izin/sakit/alfa, nilai terbaru
2. **Nilai Anak** → lihat nilai lengkap anak yang dipilih (semua mapel)
3. **Jadwal Anak** → lihat jadwal kelas anak
4. **Rapor Anak** → lihat rapor anak (yang sudah di-generate oleh wali kelas)
5. **Profile** → edit profil sendiri

> **Prasyarat:** Admin harus menghubungkan (assign) siswa ke orang tua terlebih dahulu melalui menu **Data Orang Tua → Assign Siswa**. Tanpa ini, orang tua tidak akan melihat data anak.

---

## Membuat Akun untuk Role Lain

1. Login sebagai admin (`admin@simsekolah.sch.id`)
2. Buka **Manajemen User** → **Tambah User** → pilih role
3. Lengkapi data tambahan:
   - **Guru / Wali Kelas**: buka **Data Guru** → tambah (pilih user yang sudah dibuat)
   - **Siswa**: buka **Data Siswa** → tambah (pilih user, assign ke kelas)
   - **Orang Tua**: buka **Data Orang Tua** → tambah → assign siswa (hubungkan ke anak)

---

## Hirarki Ketergantungan Data

Sebelum sistem bisa berjalan penuh, data harus diisi dengan urutan:

```
Role → User → Tahun Ajaran → Semester → Jurusan → Mata Pelajaran
                                                    ↓
User (Guru) → Guru ──────────────────────────────────┤
                                                    ↓
                  Kelas (jurusan + wali_kelas + TA)  │
                                                    ↓
User (Siswa) → Siswa (assign ke kelas) ─────────────┤
                                                    ↓
User (Ortu) → Orang Tua → Assign ke Siswa ──────────┤
                                                    ↓
                                    Jadwal (kelas + guru + mapel + semester)
                                                    ↓
                              Absensi (siswa + jadwal + tanggal)
                                                    ↓
                              Nilai (siswa + mapel + semester)
                                                    ↓
                              Rapor (siswa + semester) → di-generate wali kelas
```
