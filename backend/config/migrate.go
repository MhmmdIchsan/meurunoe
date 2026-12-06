package config

import (
	"log"
	"sim-sekolah/app/models"
)

func MigrateDB() {
	err := DB.AutoMigrate(
		// Auth & RBAC
		&models.Role{},
		&models.User{},
		&models.ActivityLog{},
		&models.Notification{},

		// Akademik
		&models.Guru{},
		&models.Siswa{},
		&models.OrangTua{},
		&models.OrangTuaSiswa{},
		&models.TahunAjaran{},
		&models.Semester{},
		&models.Jurusan{},
		&models.Kelas{},
		&models.MataPelajaran{},

		// Jadwal, Absensi, Nilai
		&models.Jadwal{},
		&models.Absensi{},
		&models.Nilai{},
		&models.Rapor{},

		// E-Learning
		&models.Pertemuan{},
		&models.Kehadiran{},
		&models.Materi{},
		&models.Quiz{},
		&models.QuizSoal{},
		&models.QuizJawaban{},
		&models.Tugas{},
		&models.Pengumpulan{},
	)
	if err != nil {
		log.Fatal("❌ AutoMigrate gagal:", err)
	}
	log.Println("✅ Migrasi database selesai")
}