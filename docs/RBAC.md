# RBAC — Matriks Akses per Endpoint

> **DOKUMEN GENERATED.** Jangan diedit manual.
> Sumber: `backend/app/routes/routes.go`. Regenerate dengan `cd backend && make docs`.

Dokumen ini merangkum role yang diizinkan untuk setiap endpoint. Semua endpoint berada di bawah prefix `/api/v1`.

## Legenda

| Simbol | Arti |
| --- | --- |
| `Publik` | Tidak perlu token |
| `Semua login` | Butuh token, tanpa batasan role |
| Nama role | Hanya role tersebut yang diizinkan |

Role yang tersedia: `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua`.

> Catatan: `guru` dan `wali_kelas` adalah role terpisah, tetapi banyak endpoint mengizinkan keduanya.

## Ringkasan per Modul

| Modul | Jumlah endpoint |
| --- | --- |
| `absensi` | 9 |
| `activity-logs` | 1 |
| `auth` | 4 |
| `elearning` | 24 |
| `guru` | 5 |
| `health` | 1 |
| `jadwal` | 10 |
| `jurusan` | 5 |
| `kelas` | 7 |
| `mata-pelajaran` | 5 |
| `nilai` | 7 |
| `notifications` | 5 |
| `orang-tua` | 8 |
| `profile` | 4 |
| `rapor` | 6 |
| `roles` | 5 |
| `semester` | 5 |
| `siswa` | 7 |
| `tahun-ajaran` | 5 |
| `users` | 5 |

## absensi

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/absensi` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas` | `GetAbsensi` |
| `GET` | `/api/v1/absensi/saya` | `siswa`, `orang_tua` | `GetAbsensiSaya` |
| `GET` | `/api/v1/absensi/rekap/siswa/:siswa_id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetRekapAbsensiSiswa` |
| `GET` | `/api/v1/absensi/rekap/kelas/:kelas_id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas` | `GetRekapAbsensiKelas` |
| `GET` | `/api/v1/absensi/:id` | `admin`, `guru`, `wali_kelas` | `GetAbsensiByID` |
| `POST` | `/api/v1/absensi` | `admin`, `guru`, `wali_kelas` | `InputAbsensi` |
| `POST` | `/api/v1/absensi/bulk` | `admin`, `guru`, `wali_kelas` | `BulkInputAbsensi` |
| `PUT` | `/api/v1/absensi/:id` | `admin`, `guru`, `wali_kelas` | `UpdateAbsensi` |
| `DELETE` | `/api/v1/absensi/:id` | `admin`, `guru`, `wali_kelas` | `DeleteAbsensi` |

## activity-logs

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/activity-logs` | `admin` | `GetActivityLogs` |

## auth

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | `Publik` | `Login` |
| `POST` | `/api/v1/auth/refresh` | `Semua login` | `RefreshToken` |
| `GET` | `/api/v1/auth/me` | `Semua login` | `Me` |
| `PUT` | `/api/v1/auth/change-password` | `Semua login` | `ChangePassword` |

## elearning

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/elearning/pertemuan` | `Semua login` | `GetPertemuan` |
| `GET` | `/api/v1/elearning/pertemuan/:id` | `Semua login` | `GetPertemuanByID` |
| `POST` | `/api/v1/elearning/pertemuan` | `admin`, `guru`, `wali_kelas` | `CreatePertemuan` |
| `PUT` | `/api/v1/elearning/pertemuan/:id` | `admin`, `guru`, `wali_kelas` | `UpdatePertemuan` |
| `DELETE` | `/api/v1/elearning/pertemuan/:id` | `admin`, `guru`, `wali_kelas` | `DeletePertemuan` |
| `GET` | `/api/v1/elearning/kehadiran` | `Semua login` | `GetKehadiran` |
| `POST` | `/api/v1/elearning/kehadiran` | `admin`, `guru`, `wali_kelas` | `InputKehadiran` |
| `GET` | `/api/v1/elearning/materi` | `Semua login` | `GetMateri` |
| `POST` | `/api/v1/elearning/materi` | `admin`, `guru`, `wali_kelas` | `CreateMateri` |
| `POST` | `/api/v1/elearning/materi/upload` | `admin`, `guru`, `wali_kelas` | `UploadMateri` |
| `GET` | `/api/v1/elearning/materi/:id/download` | `Semua login` | `DownloadMateri` |
| `DELETE` | `/api/v1/elearning/materi/:id` | `admin`, `guru`, `wali_kelas` | `DeleteMateri` |
| `GET` | `/api/v1/elearning/quiz` | `Semua login` | `GetQuiz` |
| `GET` | `/api/v1/elearning/quiz/:id` | `Semua login` | `GetQuizByID` |
| `POST` | `/api/v1/elearning/quiz` | `admin`, `guru`, `wali_kelas` | `CreateQuiz` |
| `DELETE` | `/api/v1/elearning/quiz/:id` | `admin`, `guru`, `wali_kelas` | `DeleteQuiz` |
| `POST` | `/api/v1/elearning/quiz/submit` | `siswa` | `SubmitJawaban` |
| `GET` | `/api/v1/elearning/quiz/jawaban` | `Semua login` | `GetQuizJawaban` |
| `GET` | `/api/v1/elearning/tugas` | `Semua login` | `GetTugas` |
| `POST` | `/api/v1/elearning/tugas` | `admin`, `guru`, `wali_kelas` | `CreateTugas` |
| `DELETE` | `/api/v1/elearning/tugas/:id` | `admin`, `guru`, `wali_kelas` | `DeleteTugas` |
| `POST` | `/api/v1/elearning/tugas/upload` | `siswa` | `UploadPengumpulan` |
| `GET` | `/api/v1/elearning/tugas/pengumpulan/:id/download` | `Semua login` | `DownloadPengumpulan` |
| `PUT` | `/api/v1/elearning/tugas/nilai/:id` | `admin`, `guru`, `wali_kelas` | `NilaiPengumpulan` |

## guru

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/guru` | `admin`, `guru`, `wali_kelas`, `kepala_sekolah` | `GetGuru` |
| `GET` | `/api/v1/guru/:id` | `admin`, `guru`, `wali_kelas`, `kepala_sekolah` | `GetGuruByID` |
| `POST` | `/api/v1/guru` | `admin` | `CreateGuru` |
| `PUT` | `/api/v1/guru/:id` | `admin` | `UpdateGuru` |
| `DELETE` | `/api/v1/guru/:id` | `admin` | `DeleteGuru` |

## health

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | `Publik` | `` |

## jadwal

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/jadwal` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetJadwal` |
| `GET` | `/api/v1/jadwal/saya` | `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetJadwalSaya` |
| `GET` | `/api/v1/jadwal/kelas/:kelas_id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetJadwalKelas` |
| `GET` | `/api/v1/jadwal/guru/:guru_id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `orang_tua`, `siswa` | `GetJadwalGuru` |
| `GET` | `/api/v1/jadwal/:id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetJadwalByID` |
| `POST` | `/api/v1/jadwal/validasi` | `admin` | `ValidasiJadwal` |
| `POST` | `/api/v1/jadwal` | `admin` | `CreateJadwal` |
| `POST` | `/api/v1/jadwal/bulk` | `admin` | `BulkCreateJadwal` |
| `PUT` | `/api/v1/jadwal/:id` | `admin` | `UpdateJadwal` |
| `DELETE` | `/api/v1/jadwal/:id` | `admin` | `DeleteJadwal` |

## jurusan

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/jurusan` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetJurusan` |
| `GET` | `/api/v1/jurusan/:id` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetJurusanByID` |
| `POST` | `/api/v1/jurusan` | `admin` | `CreateJurusan` |
| `PUT` | `/api/v1/jurusan/:id` | `admin` | `UpdateJurusan` |
| `DELETE` | `/api/v1/jurusan/:id` | `admin` | `DeleteJurusan` |

## kelas

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/kelas` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetKelas` |
| `GET` | `/api/v1/kelas/summary` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetKelasWithJumlahSiswa` |
| `GET` | `/api/v1/kelas/:id` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetKelasByID` |
| `GET` | `/api/v1/kelas/:id/siswa` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru` | `GetSiswaByKelas` |
| `POST` | `/api/v1/kelas` | `admin` | `CreateKelas` |
| `PUT` | `/api/v1/kelas/:id` | `admin` | `UpdateKelas` |
| `DELETE` | `/api/v1/kelas/:id` | `admin` | `DeleteKelas` |

## mata-pelajaran

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/mata-pelajaran` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru` | `GetMataPelajaran` |
| `GET` | `/api/v1/mata-pelajaran/:id` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru` | `GetMataPelajaranByID` |
| `POST` | `/api/v1/mata-pelajaran` | `admin` | `CreateMataPelajaran` |
| `PUT` | `/api/v1/mata-pelajaran/:id` | `admin` | `UpdateMataPelajaran` |
| `DELETE` | `/api/v1/mata-pelajaran/:id` | `admin` | `DeleteMataPelajaran` |

## nilai

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/nilai` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetNilai` |
| `GET` | `/api/v1/nilai/siswa/:siswa_id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetNilaiSiswa` |
| `GET` | `/api/v1/nilai/saya` | `siswa`, `orang_tua` | `GetNilaiSaya` |
| `GET` | `/api/v1/nilai/:id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetNilaiByID` |
| `POST` | `/api/v1/nilai` | `admin`, `guru`, `wali_kelas` | `InputNilai` |
| `PUT` | `/api/v1/nilai/:id` | `admin`, `guru`, `wali_kelas` | `UpdateNilai` |
| `DELETE` | `/api/v1/nilai/:id` | `admin`, `guru`, `wali_kelas` | `DeleteNilai` |

## notifications

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/notifications` | `Semua login` | `GetNotifications` |
| `PUT` | `/api/v1/notifications/read-all` | `Semua login` | `MarkAllNotificationsRead` |
| `PUT` | `/api/v1/notifications/:id/read` | `Semua login` | `MarkNotificationRead` |
| `DELETE` | `/api/v1/notifications` | `Semua login` | `DeleteAllNotifications` |
| `DELETE` | `/api/v1/notifications/:id` | `Semua login` | `DeleteNotification` |

## orang-tua

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/orang-tua` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas` | `GetOrangTua` |
| `GET` | `/api/v1/orang-tua/saya/anak` | `orang_tua` | `GetAnakByOrangTua` |
| `GET` | `/api/v1/orang-tua/:id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas` | `GetOrangTuaByID` |
| `GET` | `/api/v1/orang-tua/:id/siswa` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas` | `GetAnakByOrangTuaID` |
| `POST` | `/api/v1/orang-tua` | `admin` | `CreateOrangTua` |
| `PUT` | `/api/v1/orang-tua/:id` | `admin` | `UpdateOrangTua` |
| `DELETE` | `/api/v1/orang-tua/:id` | `admin` | `DeleteOrangTua` |
| `POST` | `/api/v1/orang-tua/:id/assign-siswa` | `admin` | `AssignSiswa` |

## profile

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/profile` | `Semua login` | `GetProfile` |
| `PUT` | `/api/v1/profile` | `Semua login` | `UpdateProfile` |
| `POST` | `/api/v1/profile/foto` | `Semua login` | `UploadFotoProfil` |
| `DELETE` | `/api/v1/profile/foto` | `Semua login` | `DeleteFotoProfil` |

## rapor

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/rapor` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas` | `GetRapor` |
| `GET` | `/api/v1/rapor/saya` | `siswa`, `orang_tua` | `GetRaporSaya` |
| `GET` | `/api/v1/rapor/:id` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `GetRaporByID` |
| `GET` | `/api/v1/rapor/:id/download` | `admin`, `kepala_sekolah`, `guru`, `wali_kelas`, `siswa`, `orang_tua` | `DownloadRapor` |
| `POST` | `/api/v1/rapor/generate` | `admin`, `wali_kelas` | `GenerateRapor` |
| `DELETE` | `/api/v1/rapor/:id` | `admin`, `wali_kelas` | `DeleteRapor` |

## roles

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/roles` | `admin` | `GetRoles` |
| `GET` | `/api/v1/roles/:id` | `admin` | `GetRoleByID` |
| `POST` | `/api/v1/roles` | `admin` | `CreateRole` |
| `PUT` | `/api/v1/roles/:id` | `admin` | `UpdateRole` |
| `DELETE` | `/api/v1/roles/:id` | `admin` | `DeleteRole` |

## semester

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/semester` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetSemester` |
| `GET` | `/api/v1/semester/aktif` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `orang_tua`, `siswa` | `GetSemesterAktif` |
| `POST` | `/api/v1/semester` | `admin` | `CreateSemester` |
| `PUT` | `/api/v1/semester/:id` | `admin` | `UpdateSemester` |
| `DELETE` | `/api/v1/semester/:id` | `admin` | `DeleteSemester` |

## siswa

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/siswa` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru` | `GetSiswa` |
| `GET` | `/api/v1/siswa/:id` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru`, `siswa`, `orang_tua` | `GetSiswaByID` |
| `POST` | `/api/v1/siswa` | `admin` | `CreateSiswa` |
| `PUT` | `/api/v1/siswa/:id` | `admin` | `UpdateSiswa` |
| `PATCH` | `/api/v1/siswa/:id/pindah-kelas` | `admin` | `PindahKelas` |
| `DELETE` | `/api/v1/siswa/:id` | `admin` | `DeleteSiswa` |
| `POST` | `/api/v1/siswa/:id/orang-tua` | `admin` | `LinkOrangTuaSiswa` |

## tahun-ajaran

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/tahun-ajaran` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru` | `GetTahunAjaran` |
| `GET` | `/api/v1/tahun-ajaran/:id` | `admin`, `kepala_sekolah`, `wali_kelas`, `guru` | `GetTahunAjaranByID` |
| `POST` | `/api/v1/tahun-ajaran` | `admin` | `CreateTahunAjaran` |
| `PUT` | `/api/v1/tahun-ajaran/:id` | `admin` | `UpdateTahunAjaran` |
| `DELETE` | `/api/v1/tahun-ajaran/:id` | `admin` | `DeleteTahunAjaran` |

## users

| Method | Path | Role | Handler |
| --- | --- | --- | --- |
| `GET` | `/api/v1/users` | `admin` | `GetUsers` |
| `GET` | `/api/v1/users/:id` | `admin` | `GetUserByID` |
| `POST` | `/api/v1/users` | `admin` | `CreateUser` |
| `PUT` | `/api/v1/users/:id` | `admin` | `UpdateUser` |
| `DELETE` | `/api/v1/users/:id` | `admin` | `DeleteUser` |

