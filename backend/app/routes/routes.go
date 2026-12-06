package routes

import (
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/controllers"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

func RegisterRoutes(r *gin.Engine) {
	// ── Global Middleware ────────────────────────────────────────
	// Catatan: gin.Default() sudah mendaftarkan Logger & Recovery.
	r.Use(corsMiddleware())

	// Hanya foto profil yang disajikan statis; file tugas & materi dilindungi endpoint terautentikasi.
	r.Static("/uploads/foto-profil", "./uploads/foto-profil")

	api := r.Group("/api/v1")

	// ── Health Check (termasuk ping DB) ──────────────────────────
	api.GET("/health", func(c *gin.Context) {
		dbStatus := "ok"
		if config.DB == nil {
			dbStatus = "uninitialized"
		} else if sqlDB, err := config.DB.DB(); err != nil || sqlDB.Ping() != nil {
			utils.ResponseServiceUnavailable(c, "Koneksi database tidak sehat")
			return
		}
		utils.ResponseOK(c, "Service sehat", gin.H{
			"status":  "ok",
			"service": "Meurunoe SIM Sekolah",
			"db":      dbStatus,
		})
	})

	// ── Auth (public) ────────────────────────────────────────────
	auth := api.Group("/auth")
	{
		auth.POST("/login", controllers.Login)
		auth.POST("/refresh", controllers.RefreshToken)
	}

	// ── Protected Routes ─────────────────────────────────────────
	protected := api.Group("")
	protected.Use(middlewares.AuthMiddleware())
	{
		// Auth
		protected.GET("/auth/me", controllers.Me)
		protected.PUT("/auth/change-password", controllers.ChangePassword)

		// ── Activity Log (admin only) ─────────────────────────────
		protected.GET("/activity-logs",
			middlewares.RoleMiddleware(models.RoleAdmin),
			controllers.GetActivityLogs,
		)

		// ── Roles (admin only) ────────────────────────────────────
		roles := protected.Group("/roles")
		roles.Use(middlewares.RoleMiddleware(models.RoleAdmin))
		{
			roles.GET("", controllers.GetRoles)
			roles.GET("/:id", controllers.GetRoleByID)
			roles.POST("", controllers.CreateRole)
			roles.PUT("/:id", controllers.UpdateRole)
			roles.DELETE("/:id", controllers.DeleteRole)
		}

		// ── Users (admin only) ────────────────────────────────────
		users := protected.Group("/users")
		users.Use(middlewares.RoleMiddleware(models.RoleAdmin))
		{
			users.GET("", controllers.GetUsers)
			users.GET("/:id", controllers.GetUserByID)
			users.POST("",
				middlewares.ActivityLogger("CREATE", "user"),
				controllers.CreateUser,
			)
			users.PUT("/:id",
				middlewares.ActivityLogger("UPDATE", "user"),
				controllers.UpdateUser,
			)
			users.DELETE("/:id",
				middlewares.ActivityLogger("DELETE", "user"),
				controllers.DeleteUser,
			)
		}

		// ── Profil (semua user login) ─────────────────────────────
		profile := protected.Group("/profile")
		{
			profile.GET("", controllers.GetProfile)
			profile.PUT("", controllers.UpdateProfile)
			profile.POST("/foto", controllers.UploadFotoProfil)
			profile.DELETE("/foto", controllers.DeleteFotoProfil)
		}

		// ── Notifikasi (semua user login) ─────────────────────────
		notif := protected.Group("/notifications")
		{
			notif.GET("", controllers.GetNotifications)
			notif.PUT("/read-all", controllers.MarkAllNotificationsRead)
			notif.PUT("/:id/read", controllers.MarkNotificationRead)
			notif.DELETE("", controllers.DeleteAllNotifications)
			notif.DELETE("/:id", controllers.DeleteNotification)
		}

		// ── Tahun Ajaran (read: staff, write: admin) ──────────────
		ta := protected.Group("/tahun-ajaran")
		{
			ta.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru),
				controllers.GetTahunAjaran,
			)
			ta.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru),
				controllers.GetTahunAjaranByID,
			)
			ta.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "tahun_ajaran"),
				controllers.CreateTahunAjaran,
			)
			ta.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "tahun_ajaran"),
				controllers.UpdateTahunAjaran,
			)
			ta.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "tahun_ajaran"),
				controllers.DeleteTahunAjaran,
			)
		}

		// ── Semester (read: semua role, write: admin) ─────────────
		sem := protected.Group("/semester")
		{
			sem.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetSemester,
			)
			sem.GET("/aktif",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetSemesterAktif,
			)
			sem.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "semester"),
				controllers.CreateSemester,
			)
			sem.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "semester"),
				controllers.UpdateSemester,
			)
			sem.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "semester"),
				controllers.DeleteSemester,
			)
		}

		// ── Jurusan (read: semua role, write: admin) ──────────────
		jur := protected.Group("/jurusan")
		{
			jur.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetJurusan,
			)
			jur.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetJurusanByID,
			)
			jur.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "jurusan"),
				controllers.CreateJurusan,
			)
			jur.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "jurusan"),
				controllers.UpdateJurusan,
			)
			jur.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "jurusan"),
				controllers.DeleteJurusan,
			)
		}

		// ── Mata Pelajaran (read: staff, write: admin) ────────────
		mp := protected.Group("/mata-pelajaran")
		{
			mp.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru),
				controllers.GetMataPelajaran,
			)
			mp.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru),
				controllers.GetMataPelajaranByID,
			)
			mp.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "mata_pelajaran"),
				controllers.CreateMataPelajaran,
			)
			mp.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "mata_pelajaran"),
				controllers.UpdateMataPelajaran,
			)
			mp.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "mata_pelajaran"),
				controllers.DeleteMataPelajaran,
			)
		}

		// ── Guru (read: staff, write: admin) ──────────────────────
		guru := protected.Group("/guru")
		{
			guru.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas, models.RoleKepalaSekolah),
				controllers.GetGuru,
			)
			guru.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas, models.RoleKepalaSekolah),
				controllers.GetGuruByID,
			)
			guru.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "guru"),
				controllers.CreateGuru,
			)
			guru.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "guru"),
				controllers.UpdateGuru,
			)
			guru.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "guru"),
				controllers.DeleteGuru,
			)
		}

		// ── Kelas (read: semua role / siswa kelas: staff, write: admin)
		kelas := protected.Group("/kelas")
		{
			kelas.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetKelas,
			)
			kelas.GET("/summary",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetKelasWithJumlahSiswa,
			)
			kelas.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetKelasByID,
			)
			kelas.GET("/:id/siswa",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru),
				controllers.GetSiswaByKelas,
			)
			kelas.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "kelas"),
				controllers.CreateKelas,
			)
			kelas.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "kelas"),
				controllers.UpdateKelas,
			)
			kelas.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "kelas"),
				controllers.DeleteKelas,
			)
		}

		// ── Siswa (write: admin only) ─────────────────────────────
		siswRoute := protected.Group("/siswa")
		{
			siswRoute.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru),
				controllers.GetSiswa,
			)
			siswRoute.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleWaliKelas, models.RoleGuru, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetSiswaByID,
			)
			siswRoute.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "siswa"),
				controllers.CreateSiswa,
			)
			siswRoute.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "siswa"),
				controllers.UpdateSiswa,
			)
			siswRoute.PATCH("/:id/pindah-kelas",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("PINDAH_KELAS", "siswa"),
				controllers.PindahKelas,
			)
			siswRoute.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "siswa"),
				controllers.DeleteSiswa,
			)
			siswRoute.POST("/:id/orang-tua",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("LINK_ORANG_TUA", "siswa"),
				controllers.LinkOrangTuaSiswa,
			)
		}

		// ── Orang Tua (write: admin only) ─────────────────────────
		otRoute := protected.Group("/orang-tua")
		{
			otRoute.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetOrangTua,
			)
			otRoute.GET("/saya/anak",
				middlewares.RoleMiddleware(models.RoleOrangTua),
				controllers.GetAnakByOrangTua,
			)
			otRoute.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetOrangTuaByID,
			)
			otRoute.GET("/:id/siswa",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetAnakByOrangTuaID,
			)
			otRoute.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "orang_tua"),
				controllers.CreateOrangTua,
			)
			otRoute.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "orang_tua"),
				controllers.UpdateOrangTua,
			)
			otRoute.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "orang_tua"),
				controllers.DeleteOrangTua,
			)
			otRoute.POST("/:id/assign-siswa",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("ASSIGN_SISWA", "orang_tua"),
				controllers.AssignSiswa,
			)
		}

		// ── Jadwal (write: admin only) ────────────────────────────
		jadwal := protected.Group("/jadwal")
		{
			jadwal.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetJadwal,
			)
			jadwal.GET("/saya",
				middlewares.RoleMiddleware(models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetJadwalSaya,
			)
			jadwal.GET("/kelas/:kelas_id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetJadwalKelas,
			)
			jadwal.GET("/guru/:guru_id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleOrangTua, models.RoleSiswa),
				controllers.GetJadwalGuru,
			)
			jadwal.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetJadwalByID,
			)
			jadwal.POST("/validasi",
				middlewares.RoleMiddleware(models.RoleAdmin),
				controllers.ValidasiJadwal,
			)
			jadwal.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("CREATE", "jadwal"),
				controllers.CreateJadwal,
			)
			jadwal.POST("/bulk",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("BULK_CREATE", "jadwal"),
				controllers.BulkCreateJadwal,
			)
			jadwal.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("UPDATE", "jadwal"),
				controllers.UpdateJadwal,
			)
			jadwal.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin),
				middlewares.ActivityLogger("DELETE", "jadwal"),
				controllers.DeleteJadwal,
			)
		}

		// ── Absensi ───────────────────────────────────────────────
		absensi := protected.Group("/absensi")
		{
			absensi.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetAbsensi,
			)
			absensi.GET("/saya",
				middlewares.RoleMiddleware(models.RoleSiswa, models.RoleOrangTua),
				controllers.GetAbsensiSaya,
			)
			absensi.GET("/rekap/siswa/:siswa_id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetRekapAbsensiSiswa,
			)
			absensi.GET("/rekap/kelas/:kelas_id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetRekapAbsensiKelas,
			)
			absensi.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetAbsensiByID,
			)
			absensi.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("CREATE", "absensi"),
				controllers.InputAbsensi,
			)
			absensi.POST("/bulk",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("BULK_CREATE", "absensi"),
				controllers.BulkInputAbsensi,
			)
			absensi.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("UPDATE", "absensi"),
				controllers.UpdateAbsensi,
			)
			absensi.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("DELETE", "absensi"),
				controllers.DeleteAbsensi,
			)
		}

		// ── Nilai ─────────────────────────────────────────────────
		nilai := protected.Group("/nilai")
		{
			nilai.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetNilai,
			)
			nilai.GET("/siswa/:siswa_id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetNilaiSiswa,
			)
			nilai.GET("/saya",
				middlewares.RoleMiddleware(models.RoleSiswa, models.RoleOrangTua),
				controllers.GetNilaiSaya,
			)
			nilai.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetNilaiByID,
			)
			nilai.POST("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("CREATE", "nilai"),
				controllers.InputNilai,
			)
			nilai.PUT("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("UPDATE", "nilai"),
				controllers.UpdateNilai,
			)
			nilai.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas),
				middlewares.ActivityLogger("DELETE", "nilai"),
				controllers.DeleteNilai,
			)
		}

		// ── Rapor (generate/arsip: admin & wali_kelas) ────────────
		rapor := protected.Group("/rapor")
		{
			rapor.GET("",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas),
				controllers.GetRapor,
			)
			rapor.GET("/saya",
				middlewares.RoleMiddleware(models.RoleSiswa, models.RoleOrangTua),
				controllers.GetRaporSaya,
			)
			rapor.GET("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.GetRaporByID,
			)
			rapor.GET("/:id/download",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas, models.RoleSiswa, models.RoleOrangTua),
				controllers.DownloadRapor,
			)
			rapor.POST("/generate",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleWaliKelas),
				middlewares.ActivityLogger("GENERATE", "rapor"),
				controllers.GenerateRapor,
			)
			rapor.DELETE("/:id",
				middlewares.RoleMiddleware(models.RoleAdmin, models.RoleWaliKelas),
				middlewares.ActivityLogger("DELETE", "rapor"),
				controllers.DeleteRapor,
			)
		}

		// ── E-Learning ────────────────────────────────────────────
		elearn := protected.Group("/elearning")
		{
			// Pertemuan
			elearn.GET("/pertemuan", controllers.GetPertemuan)
			elearn.GET("/pertemuan/:id", controllers.GetPertemuanByID)
			elearn.POST("/pertemuan", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.CreatePertemuan)
			elearn.PUT("/pertemuan/:id", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.UpdatePertemuan)
			elearn.DELETE("/pertemuan/:id", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.DeletePertemuan)

			// Kehadiran
			elearn.GET("/kehadiran", controllers.GetKehadiran)
			elearn.POST("/kehadiran", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.InputKehadiran)

			// Materi
			elearn.GET("/materi", controllers.GetMateri)
			elearn.POST("/materi", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.CreateMateri)
			elearn.POST("/materi/upload", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.UploadMateri)
			elearn.GET("/materi/:id/download", controllers.DownloadMateri)
			elearn.DELETE("/materi/:id", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.DeleteMateri)

			// Quiz
			elearn.GET("/quiz", controllers.GetQuiz)
			elearn.GET("/quiz/:id", controllers.GetQuizByID)
			elearn.POST("/quiz", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.CreateQuiz)
			elearn.DELETE("/quiz/:id", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.DeleteQuiz)
			elearn.POST("/quiz/submit", middlewares.RoleMiddleware(models.RoleSiswa), controllers.SubmitJawaban)
			elearn.GET("/quiz/jawaban", controllers.GetQuizJawaban)

			// Tugas & Pengumpulan
			elearn.GET("/tugas", controllers.GetTugas)
			elearn.POST("/tugas", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.CreateTugas)
			elearn.DELETE("/tugas/:id", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.DeleteTugas)
			elearn.POST("/tugas/upload", middlewares.RoleMiddleware(models.RoleSiswa), controllers.UploadPengumpulan)
			elearn.GET("/tugas/pengumpulan/:id/download", controllers.DownloadPengumpulan)
			elearn.PUT("/tugas/nilai/:id", middlewares.RoleMiddleware(models.RoleAdmin, models.RoleGuru, models.RoleWaliKelas), controllers.NilaiPengumpulan)
		}
	}
}

// corsMiddleware membatasi origin sesuai env CORS_ALLOWED_ORIGINS (menghindari * + credentials)
func corsMiddleware() gin.HandlerFunc {
	rawOrigins := strings.TrimSpace(os.Getenv("CORS_ALLOWED_ORIGINS"))
	if rawOrigins == "" {
		rawOrigins = "http://localhost:3000,http://127.0.0.1:3000"
	}

	allowed := map[string]bool{}
	for _, o := range strings.Split(rawOrigins, ",") {
		o = strings.TrimSpace(o)
		if o != "" && o != "*" {
			allowed[o] = true
		}
	}

	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if origin != "" && allowed[origin] {
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Vary", "Origin")
			c.Header("Access-Control-Allow-Credentials", "true")
			c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH")
			c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Authorization, Accept")
			c.Header("Access-Control-Expose-Headers", "Content-Length, Content-Disposition")
		}

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	}
}
