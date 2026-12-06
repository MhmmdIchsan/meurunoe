package controllers

import (
	"strconv"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/app/services"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── DTOs ──────────────────────────────────────────────────────

type CreateJadwalRequest struct {
	KelasID         uint   `json:"kelas_id" binding:"required"`
	GuruID          uint   `json:"guru_id" binding:"required"`
	MataPelajaranID uint   `json:"mata_pelajaran_id" binding:"required"`
	SemesterID      uint   `json:"semester_id" binding:"required"`
	HariKe          int    `json:"hari_ke" binding:"required,min=1,max=6"`
	JamMulai        string `json:"jam_mulai" binding:"required"`
	JamSelesai      string `json:"jam_selesai" binding:"required"`
}

type UpdateJadwalRequest struct {
	GuruID          uint   `json:"guru_id"`
	MataPelajaranID uint   `json:"mata_pelajaran_id"`
	HariKe          int    `json:"hari_ke" binding:"omitempty,min=1,max=6"`
	JamMulai        string `json:"jam_mulai"`
	JamSelesai      string `json:"jam_selesai"`
}

// ── Handlers ──────────────────────────────────────────────────

func GetJadwal(c *gin.Context) {
	semID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}
	kelasID, hasKelas, ok := utils.ParseUintQuery(c, "kelas_id")
	if !ok {
		return
	}
	guruID, hasGuru, ok := utils.ParseUintQuery(c, "guru_id")
	if !ok {
		return
	}
	hariKe, hasHari, ok := utils.ParseUintQuery(c, "hari_ke")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Jadwal{}).
		Preload("Kelas.Jurusan").
		Preload("Guru").
		Preload("MataPelajaran").
		Preload("Semester.TahunAjaran")

	if hasSem {
		query = query.Where("semester_id = ?", semID)
	}
	if hasKelas {
		query = query.Where("kelas_id = ?", kelasID)
	}
	if hasGuru {
		query = query.Where("guru_id = ?", guruID)
	}
	if hasHari {
		query = query.Where("hari_ke = ?", hariKe)
	}

	var list []models.Jadwal
	if err := query.Order("hari_ke ASC, jam_mulai ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data jadwal")
		return
	}
	utils.ResponseOK(c, "Daftar jadwal", list)
}

func GetJadwalByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var j models.Jadwal
	err := config.DB.
		Preload("Kelas.Jurusan").
		Preload("Guru").
		Preload("MataPelajaran").
		Preload("Semester.TahunAjaran").
		First(&j, id).Error
	if err != nil {
		utils.ResponseNotFound(c, "Jadwal tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail jadwal", j)
}

func GetJadwalKelas(c *gin.Context) {
	kelasID, ok := utils.ParseUintParam(c, "kelas_id")
	if !ok {
		return
	}
	semesterID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}
	if !hasSem {
		utils.ResponseBadRequest(c, "Parameter semester_id wajib diisi", nil)
		return
	}

	var kelas models.Kelas
	if err := config.DB.Preload("Jurusan").Preload("WaliKelas").First(&kelas, kelasID).Error; err != nil {
		utils.ResponseNotFound(c, "Kelas tidak ditemukan")
		return
	}

	jadwalPerHari := services.GetJadwalMingguanKelas(kelasID, semesterID)

	utils.ResponseOK(c, "Jadwal kelas "+kelas.Nama, gin.H{
		"kelas":           kelas,
		"jadwal_per_hari": jadwalPerHari,
	})
}

func GetJadwalGuru(c *gin.Context) {
	guruID, ok := utils.ParseUintParam(c, "guru_id")
	if !ok {
		return
	}
	semesterID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}
	if !hasSem {
		utils.ResponseBadRequest(c, "Parameter semester_id wajib diisi", nil)
		return
	}

	var guru models.Guru
	if err := config.DB.First(&guru, guruID).Error; err != nil {
		utils.ResponseNotFound(c, "Guru tidak ditemukan")
		return
	}

	jadwalPerHari := services.GetJadwalMingguanGuru(guruID, semesterID)

	totalSlot := 0
	for _, slot := range jadwalPerHari {
		totalSlot += len(slot)
	}

	utils.ResponseOK(c, "Jadwal mengajar "+guru.Nama, gin.H{
		"guru":            guru,
		"jadwal_per_hari": jadwalPerHari,
		"total_slot":      totalSlot,
	})
}

func GetJadwalSaya(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	semesterID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}
	if !hasSem {
		// Fallback ke semester aktif bila tidak dikirim eksplisit
		var semAktif models.Semester
		if err := config.DB.Where("is_aktif = true").First(&semAktif).Error; err != nil {
			utils.ResponseBadRequest(c, "Parameter semester_id wajib diisi", nil)
			return
		}
		semesterID = semAktif.ID
	}

	switch claims.Role {
	case models.RoleGuru, models.RoleWaliKelas:
		guru, err := getGuruByUserID(claims.UserID)
		if err != nil {
			utils.ResponseNotFound(c, "Data guru tidak ditemukan")
			return
		}
		jadwalPerHari := services.GetJadwalMingguanGuru(guru.ID, semesterID)
		utils.ResponseOK(c, "Jadwal mengajar saya", gin.H{
			"guru":            guru,
			"jadwal_per_hari": jadwalPerHari,
		})

	case models.RoleSiswa:
		siswa, err := getSiswaByUserID(claims.UserID)
		if err != nil {
			utils.ResponseNotFound(c, "Data siswa tidak ditemukan")
			return
		}
		if siswa.KelasID == nil {
			utils.ResponseBadRequest(c, "Siswa belum memiliki kelas", nil)
			return
		}
		jadwalPerHari := services.GetJadwalMingguanKelas(*siswa.KelasID, semesterID)
		utils.ResponseOK(c, "Jadwal pelajaran saya", gin.H{
			"siswa":           siswa,
			"jadwal_per_hari": jadwalPerHari,
		})

	case models.RoleOrangTua:
		siswa, ok := resolveOrangTuaTargetSiswa(c, claims.UserID)
		if !ok {
			return
		}
		if siswa.KelasID == nil {
			utils.ResponseBadRequest(c, "Anak belum memiliki kelas", nil)
			return
		}
		jadwalPerHari := services.GetJadwalMingguanKelas(*siswa.KelasID, semesterID)
		utils.ResponseOK(c, "Jadwal pelajaran anak", gin.H{
			"siswa":           siswa,
			"jadwal_per_hari": jadwalPerHari,
		})

	default:
		utils.ResponseForbidden(c, "Role ini tidak memiliki jadwal personal")
	}
}

func ValidasiJadwal(c *gin.Context) {
	var req CreateJadwalRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if !utils.IsValidHHMM(req.JamMulai) || !utils.IsValidHHMM(req.JamSelesai) {
		utils.ResponseBadRequest(c, "Format jam harus HH:MM (contoh: 07:30)", nil)
		return
	}
	if req.JamMulai >= req.JamSelesai {
		utils.ResponseBadRequest(c, "Jam mulai harus lebih awal dari jam selesai", nil)
		return
	}

	hasil := services.ValidasiKonflikJadwal(
		req.SemesterID, req.KelasID, req.GuruID,
		req.HariKe, req.JamMulai, req.JamSelesai, 0,
	)

	if hasil.AdaKonflik {
		utils.ResponseConflict(c, "Jadwal bentrok terdeteksi", hasil)
		return
	}

	utils.ResponseOK(c, "Tidak ada konflik, jadwal aman untuk disimpan", hasil)
}

func CreateJadwal(c *gin.Context) {
	var req CreateJadwalRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if !utils.IsValidHHMM(req.JamMulai) || !utils.IsValidHHMM(req.JamSelesai) {
		utils.ResponseBadRequest(c, "Format jam harus HH:MM (contoh: 07:30)", nil)
		return
	}
	if req.JamMulai >= req.JamSelesai {
		utils.ResponseBadRequest(c, "Jam mulai harus lebih awal dari jam selesai", nil)
		return
	}

	if err := validateJadwalFK(c, req.KelasID, req.GuruID, req.MataPelajaranID, req.SemesterID); err != nil {
		return
	}

	hasil := services.ValidasiKonflikJadwal(
		req.SemesterID, req.KelasID, req.GuruID,
		req.HariKe, req.JamMulai, req.JamSelesai, 0,
	)
	if hasil.AdaKonflik {
		utils.ResponseConflict(c, "Gagal menyimpan jadwal — ditemukan bentrok", hasil)
		return
	}

	jadwal := models.Jadwal{
		KelasID:         req.KelasID,
		GuruID:          req.GuruID,
		MataPelajaranID: req.MataPelajaranID,
		SemesterID:      req.SemesterID,
		HariKe:          req.HariKe,
		JamMulai:        req.JamMulai,
		JamSelesai:      req.JamSelesai,
	}
	if err := config.DB.Create(&jadwal).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan jadwal")
		return
	}

	middlewares.SetAuditEntityID(c, jadwal.ID)
	config.DB.
		Preload("Kelas.Jurusan").Preload("Guru").
		Preload("MataPelajaran").Preload("Semester.TahunAjaran").
		First(&jadwal, jadwal.ID)

	utils.ResponseCreated(c, "Jadwal berhasil dibuat", jadwal)
}

func UpdateJadwal(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var jadwal models.Jadwal
	if err := config.DB.First(&jadwal, id).Error; err != nil {
		utils.ResponseNotFound(c, "Jadwal tidak ditemukan")
		return
	}

	var req UpdateJadwalRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	guruID := jadwal.GuruID
	if req.GuruID != 0 {
		var guru models.Guru
		if err := config.DB.First(&guru, req.GuruID).Error; err != nil {
			utils.ResponseBadRequest(c, "Guru tidak ditemukan", nil)
			return
		}
		guruID = req.GuruID
	}
	mapelID := jadwal.MataPelajaranID
	if req.MataPelajaranID != 0 {
		var mp models.MataPelajaran
		if err := config.DB.First(&mp, req.MataPelajaranID).Error; err != nil {
			utils.ResponseBadRequest(c, "Mata pelajaran tidak ditemukan", nil)
			return
		}
		mapelID = req.MataPelajaranID
	}
	hariKe := jadwal.HariKe
	if req.HariKe != 0 {
		hariKe = req.HariKe
	}
	jamMulai := jadwal.JamMulai
	if req.JamMulai != "" {
		jamMulai = req.JamMulai
	}
	jamSelesai := jadwal.JamSelesai
	if req.JamSelesai != "" {
		jamSelesai = req.JamSelesai
	}

	if !utils.IsValidHHMM(jamMulai) || !utils.IsValidHHMM(jamSelesai) {
		utils.ResponseBadRequest(c, "Format jam harus HH:MM (contoh: 07:30)", nil)
		return
	}
	if jamMulai >= jamSelesai {
		utils.ResponseBadRequest(c, "Jam mulai harus lebih awal dari jam selesai", nil)
		return
	}

	hasil := services.ValidasiKonflikJadwal(
		jadwal.SemesterID, jadwal.KelasID, guruID,
		hariKe, jamMulai, jamSelesai, jadwal.ID,
	)
	if hasil.AdaKonflik {
		utils.ResponseConflict(c, "Update gagal — jadwal baru bentrok", hasil)
		return
	}

	updates := map[string]interface{}{
		"guru_id":           guruID,
		"mata_pelajaran_id": mapelID,
		"hari_ke":           hariKe,
		"jam_mulai":         jamMulai,
		"jam_selesai":       jamSelesai,
	}
	if err := config.DB.Model(&jadwal).Updates(updates).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate jadwal")
		return
	}

	middlewares.SetAuditEntityID(c, jadwal.ID)
	config.DB.
		Preload("Kelas.Jurusan").Preload("Guru").
		Preload("MataPelajaran").Preload("Semester.TahunAjaran").
		First(&jadwal, jadwal.ID)

	utils.ResponseOK(c, "Jadwal berhasil diupdate", jadwal)
}

func DeleteJadwal(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var jadwal models.Jadwal
	if err := config.DB.First(&jadwal, id).Error; err != nil {
		utils.ResponseNotFound(c, "Jadwal tidak ditemukan")
		return
	}

	var absensiCount int64
	config.DB.Model(&models.Absensi{}).Where("jadwal_id = ?", jadwal.ID).Count(&absensiCount)
	if absensiCount > 0 {
		utils.ResponseBadRequest(c,
			"Jadwal tidak bisa dihapus karena sudah memiliki "+strconv.FormatInt(absensiCount, 10)+" data absensi",
			nil,
		)
		return
	}

	var pertemuanCount int64
	config.DB.Model(&models.Pertemuan{}).Where("jadwal_id = ?", jadwal.ID).Count(&pertemuanCount)
	if pertemuanCount > 0 {
		utils.ResponseBadRequest(c,
			"Jadwal tidak bisa dihapus karena sudah memiliki "+strconv.FormatInt(pertemuanCount, 10)+" pertemuan e-learning",
			nil,
		)
		return
	}

	if err := config.DB.Delete(&jadwal).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus jadwal")
		return
	}

	middlewares.SetAuditEntityID(c, jadwal.ID)
	utils.ResponseOK(c, "Jadwal berhasil dihapus", nil)
}

func BulkCreateJadwal(c *gin.Context) {
	var req struct {
		Jadwal []CreateJadwalRequest `json:"jadwal" binding:"required,min=1,max=50"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	type HasilItem struct {
		Index    int                     `json:"index"`
		Berhasil bool                    `json:"berhasil"`
		Pesan    string                  `json:"pesan"`
		Konflik  *services.HasilValidasi `json:"konflik,omitempty"`
		Jadwal   *models.Jadwal          `json:"jadwal,omitempty"`
	}

	var results []HasilItem
	berhasil := 0

	for i, item := range req.Jadwal {
		res := HasilItem{Index: i + 1}

		if !utils.IsValidHHMM(item.JamMulai) || !utils.IsValidHHMM(item.JamSelesai) {
			res.Berhasil = false
			res.Pesan = "Format jam harus HH:MM"
			results = append(results, res)
			continue
		}
		if item.JamMulai >= item.JamSelesai {
			res.Berhasil = false
			res.Pesan = "Jam mulai harus lebih awal dari jam selesai"
			results = append(results, res)
			continue
		}

		if msg := checkJadwalFKExist(item.KelasID, item.GuruID, item.MataPelajaranID, item.SemesterID); msg != "" {
			res.Berhasil = false
			res.Pesan = msg
			results = append(results, res)
			continue
		}

		hasil := services.ValidasiKonflikJadwal(
			item.SemesterID, item.KelasID, item.GuruID,
			item.HariKe, item.JamMulai, item.JamSelesai, 0,
		)
		if hasil.AdaKonflik {
			res.Berhasil = false
			res.Pesan = "Jadwal bentrok"
			res.Konflik = &hasil
			results = append(results, res)
			continue
		}

		jadwal := models.Jadwal{
			KelasID: item.KelasID, GuruID: item.GuruID,
			MataPelajaranID: item.MataPelajaranID, SemesterID: item.SemesterID,
			HariKe: item.HariKe, JamMulai: item.JamMulai, JamSelesai: item.JamSelesai,
		}
		if err := config.DB.Create(&jadwal).Error; err != nil {
			res.Berhasil = false
			res.Pesan = "Gagal menyimpan"
		} else {
			config.DB.Preload("Kelas").Preload("Guru").Preload("MataPelajaran").First(&jadwal, jadwal.ID)
			res.Berhasil = true
			res.Pesan = "Berhasil disimpan"
			res.Jadwal = &jadwal
			berhasil++
		}
		results = append(results, res)
	}

	statusCode := 201
	if berhasil < len(req.Jadwal) {
		statusCode = 207
	}

	c.JSON(statusCode, utils.APIResponse{
		Success: berhasil > 0,
		Message: "Proses batch selesai: " + strconv.Itoa(berhasil) + "/" + strconv.Itoa(len(req.Jadwal)) + " jadwal berhasil",
		Data:    results,
	})
}

// ── Helpers ───────────────────────────────────────────────────

func checkJadwalFKExist(kelasID, guruID, mapelID, semesterID uint) string {
	var count int64
	if config.DB.Model(&models.Kelas{}).Where("id = ?", kelasID).Count(&count); count == 0 {
		return "Kelas tidak ditemukan"
	}
	if config.DB.Model(&models.Guru{}).Where("id = ?", guruID).Count(&count); count == 0 {
		return "Guru tidak ditemukan"
	}
	if config.DB.Model(&models.MataPelajaran{}).Where("id = ?", mapelID).Count(&count); count == 0 {
		return "Mata pelajaran tidak ditemukan"
	}
	if config.DB.Model(&models.Semester{}).Where("id = ?", semesterID).Count(&count); count == 0 {
		return "Semester tidak ditemukan"
	}
	return ""
}

func validateJadwalFK(c *gin.Context, kelasID, guruID, mapelID, semesterID uint) error {
	if msg := checkJadwalFKExist(kelasID, guruID, mapelID, semesterID); msg != "" {
		utils.ResponseBadRequest(c, msg, nil)
		return gormErrNotFound()
	}
	return nil
}

func gormErrNotFound() error {
	return &fkError{}
}

type fkError struct{}

func (*fkError) Error() string { return "foreign key tidak ditemukan" }
