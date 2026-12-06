package controllers

import (
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── DTOs ──────────────────────────────────────────────────────

type InputAbsensiRequest struct {
	JadwalID   uint   `json:"jadwal_id" binding:"required"`
	Tanggal    string `json:"tanggal" binding:"required"` // "2025-02-12"
	SiswaID    uint   `json:"siswa_id" binding:"required"`
	Status     string `json:"status" binding:"required,oneof=hadir izin sakit alfa"`
	Keterangan string `json:"keterangan"`
}

type BulkAbsensiRequest struct {
	JadwalID uint   `json:"jadwal_id" binding:"required"`
	Tanggal  string `json:"tanggal" binding:"required"`
	Absensi  []struct {
		SiswaID    uint   `json:"siswa_id" binding:"required"`
		Status     string `json:"status" binding:"required,oneof=hadir izin sakit alfa"`
		Keterangan string `json:"keterangan"`
	} `json:"absensi" binding:"required,min=1,max=100"`
}

func absensiStatusIcon(status string) string {
	switch status {
	case "hadir":
		return "✅"
	case "izin":
		return "📝"
	case "sakit":
		return "🏥"
	case "alfa":
		return "❌"
	default:
		return "📋"
	}
}

// ── Handlers ──────────────────────────────────────────────────

func GetAbsensi(c *gin.Context) {
	jadwalID, hasJadwal, ok := utils.ParseUintQuery(c, "jadwal_id")
	if !ok {
		return
	}
	siswaID, hasSiswa, ok := utils.ParseUintQuery(c, "siswa_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Absensi{}).
		Preload("Siswa").
		Preload("Jadwal.Kelas").
		Preload("Jadwal.Guru").
		Preload("Jadwal.MataPelajaran")

	if hasJadwal {
		query = query.Where("jadwal_id = ?", jadwalID)
	}
	if hasSiswa {
		query = query.Where("siswa_id = ?", siswaID)
	}
	if v := strings.TrimSpace(c.Query("tanggal")); v != "" {
		if _, err := time.Parse("2006-01-02", v); err != nil {
			utils.ResponseBadRequest(c, "Format tanggal harus YYYY-MM-DD", nil)
			return
		}
		query = query.Where("DATE(tanggal) = ?", v)
	}
	if v := strings.TrimSpace(c.Query("status")); v != "" {
		query = query.Where("status = ?", v)
	}

	var list []models.Absensi
	if err := query.Order("tanggal DESC, created_at DESC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data absensi")
		return
	}
	utils.ResponseOK(c, "Daftar absensi", list)
}

func GetAbsensiByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var abs models.Absensi
	err := config.DB.
		Preload("Siswa.Kelas").
		Preload("Jadwal.Kelas").
		Preload("Jadwal.Guru").
		Preload("Jadwal.MataPelajaran").
		First(&abs, id).Error
	if err != nil {
		utils.ResponseNotFound(c, "Data absensi tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail absensi", abs)
}

func InputAbsensi(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)

	var req InputAbsensiRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	tanggal, err := time.Parse("2006-01-02", req.Tanggal)
	if err != nil {
		utils.ResponseBadRequest(c, "Format tanggal salah, gunakan YYYY-MM-DD", nil)
		return
	}

	var jadwal models.Jadwal
	if err := config.DB.Preload("MataPelajaran").First(&jadwal, req.JadwalID).Error; err != nil {
		utils.ResponseBadRequest(c, "Jadwal tidak ditemukan", nil)
		return
	}

	// Pastikan guru/wali_kelas hanya menginput untuk jadwal yang diajar
	if claims != nil && (claims.Role == models.RoleGuru || claims.Role == models.RoleWaliKelas) {
		if !guruTeachesJadwal(claims.UserID, jadwal.ID) {
			utils.ResponseForbidden(c, "Anda tidak mengajar pada jadwal ini")
			return
		}
	}

	var siswa models.Siswa
	if err := config.DB.First(&siswa, req.SiswaID).Error; err != nil {
		utils.ResponseBadRequest(c, "Siswa tidak ditemukan", nil)
		return
	}
	if siswa.KelasID == nil || *siswa.KelasID != jadwal.KelasID {
		utils.ResponseBadRequest(c, "Siswa bukan anggota kelas pada jadwal ini", nil)
		return
	}

	var existing models.Absensi
	if err := config.DB.Where("jadwal_id = ? AND siswa_id = ? AND DATE(tanggal) = ?",
		req.JadwalID, req.SiswaID, req.Tanggal).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Absensi siswa ini sudah diinput untuk jadwal dan tanggal tersebut", nil)
		return
	}

	abs := models.Absensi{
		JadwalID:   req.JadwalID,
		SiswaID:    req.SiswaID,
		Tanggal:    tanggal,
		Status:     req.Status,
		Keterangan: strings.TrimSpace(req.Keterangan),
	}
	if err := config.DB.Create(&abs).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan absensi")
		return
	}

	middlewares.SetAuditEntityID(c, abs.ID)

	// Kirim notifikasi otomatis ke siswa & orang tua (FR-NOTIF-03)
	mapelNama := jadwal.MataPelajaran.Nama
	if mapelNama == "" {
		mapelNama = "Pelajaran"
	}
	notifySiswaAndOrangTua(
		siswa.ID,
		models.NotifAbsensi,
		absensiStatusIcon(req.Status),
		"Absensi "+strings.ToUpper(req.Status),
		fmt.Sprintf("%s tercatat %s pada %s (%s)", siswa.Nama, req.Status, mapelNama, req.Tanggal),
		"/dashboard",
		"/orang-tua",
	)

	config.DB.Preload("Siswa").Preload("Jadwal").First(&abs, abs.ID)
	utils.ResponseCreated(c, "Absensi berhasil diinput", abs)
}

func BulkInputAbsensi(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)

	var req BulkAbsensiRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	tanggal, err := time.Parse("2006-01-02", req.Tanggal)
	if err != nil {
		utils.ResponseBadRequest(c, "Format tanggal salah, gunakan YYYY-MM-DD", nil)
		return
	}

	var jadwal models.Jadwal
	if err := config.DB.Preload("Kelas").Preload("MataPelajaran").First(&jadwal, req.JadwalID).Error; err != nil {
		utils.ResponseBadRequest(c, "Jadwal tidak ditemukan", nil)
		return
	}

	if claims != nil && (claims.Role == models.RoleGuru || claims.Role == models.RoleWaliKelas) {
		if !guruTeachesJadwal(claims.UserID, jadwal.ID) {
			utils.ResponseForbidden(c, "Anda tidak mengajar pada jadwal ini")
			return
		}
	}

	// Preload seluruh siswa di kelas jadwal ini untuk menghindari N+1
	var siswaKelas []models.Siswa
	config.DB.Where("kelas_id = ?", jadwal.KelasID).Find(&siswaKelas)
	siswaMap := make(map[uint]models.Siswa, len(siswaKelas))
	for _, s := range siswaKelas {
		siswaMap[s.ID] = s
	}

	// Preload absensi existing di jadwal+tanggal ini
	var existingAbs []models.Absensi
	config.DB.Where("jadwal_id = ? AND DATE(tanggal) = ?", req.JadwalID, req.Tanggal).Find(&existingAbs)
	existingSet := make(map[uint]bool, len(existingAbs))
	for _, a := range existingAbs {
		existingSet[a.SiswaID] = true
	}

	type HasilItem struct {
		SiswaID  uint   `json:"siswa_id"`
		Berhasil bool   `json:"berhasil"`
		Pesan    string `json:"pesan"`
	}

	results := make([]HasilItem, 0, len(req.Absensi))
	berhasil := 0
	mapelNama := jadwal.MataPelajaran.Nama
	if mapelNama == "" {
		mapelNama = "Pelajaran"
	}

	for _, item := range req.Absensi {
		res := HasilItem{SiswaID: item.SiswaID}

		siswa, inKelas := siswaMap[item.SiswaID]
		if !inKelas {
			res.Berhasil = false
			res.Pesan = "Siswa tidak ditemukan di kelas jadwal ini"
			results = append(results, res)
			continue
		}

		if existingSet[item.SiswaID] {
			res.Berhasil = false
			res.Pesan = "Sudah diinput sebelumnya"
			results = append(results, res)
			continue
		}

		abs := models.Absensi{
			JadwalID:   req.JadwalID,
			SiswaID:    item.SiswaID,
			Tanggal:    tanggal,
			Status:     item.Status,
			Keterangan: strings.TrimSpace(item.Keterangan),
		}
		if err := config.DB.Create(&abs).Error; err != nil {
			res.Berhasil = false
			res.Pesan = "Gagal menyimpan"
		} else {
			existingSet[item.SiswaID] = true
			res.Berhasil = true
			res.Pesan = "Berhasil"
			berhasil++

			notifySiswaAndOrangTua(
				siswa.ID,
				models.NotifAbsensi,
				absensiStatusIcon(item.Status),
				"Absensi "+strings.ToUpper(item.Status),
				fmt.Sprintf("%s tercatat %s pada %s (%s)", siswa.Nama, item.Status, mapelNama, req.Tanggal),
				"/dashboard",
				"/orang-tua",
			)
		}
		results = append(results, res)
	}

	statusCode := 201
	if berhasil < len(req.Absensi) {
		statusCode = 207
	}

	c.JSON(statusCode, utils.APIResponse{
		Success: berhasil > 0,
		Message: "Proses batch selesai: " + strconv.Itoa(berhasil) + "/" + strconv.Itoa(len(req.Absensi)) + " absensi berhasil",
		Data:    results,
	})
}

func UpdateAbsensi(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var abs models.Absensi
	if err := config.DB.First(&abs, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data absensi tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if claims != nil && (claims.Role == models.RoleGuru || claims.Role == models.RoleWaliKelas) {
		if !guruTeachesJadwal(claims.UserID, abs.JadwalID) {
			utils.ResponseForbidden(c, "Anda tidak mengajar pada jadwal absensi ini")
			return
		}
	}

	var req struct {
		Status     string  `json:"status" binding:"omitempty,oneof=hadir izin sakit alfa"`
		Keterangan *string `json:"keterangan"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.Status != "" {
		abs.Status = req.Status
	}
	if req.Keterangan != nil {
		abs.Keterangan = strings.TrimSpace(*req.Keterangan)
	}

	if err := config.DB.Save(&abs).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate absensi")
		return
	}

	middlewares.SetAuditEntityID(c, abs.ID)
	config.DB.Preload("Siswa").Preload("Jadwal").First(&abs, abs.ID)
	utils.ResponseOK(c, "Absensi berhasil diupdate", abs)
}

func DeleteAbsensi(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var abs models.Absensi
	if err := config.DB.First(&abs, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data absensi tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if claims != nil && (claims.Role == models.RoleGuru || claims.Role == models.RoleWaliKelas) {
		if !guruTeachesJadwal(claims.UserID, abs.JadwalID) {
			utils.ResponseForbidden(c, "Anda tidak mengajar pada jadwal absensi ini")
			return
		}
	}

	if err := config.DB.Delete(&abs).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus absensi")
		return
	}

	middlewares.SetAuditEntityID(c, abs.ID)
	utils.ResponseOK(c, "Absensi berhasil dihapus", nil)
}

// ── Rekap ─────────────────────────────────────────────────────

func buildRekapAbsensiSiswa(c *gin.Context, siswaID uint) {
	var siswa models.Siswa
	if err := config.DB.Preload("Kelas.Jurusan").First(&siswa, siswaID).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	semID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Absensi{}).Where("absensis.siswa_id = ?", siswaID)

	if hasSem {
		query = query.Joins("JOIN jadwals ON jadwals.id = absensis.jadwal_id").
			Where("jadwals.semester_id = ?", semID)
	}
	if dari := strings.TrimSpace(c.Query("dari")); dari != "" {
		if _, err := time.Parse("2006-01-02", dari); err != nil {
			utils.ResponseBadRequest(c, "Format parameter dari harus YYYY-MM-DD", nil)
			return
		}
		query = query.Where("DATE(absensis.tanggal) >= ?", dari)
	}
	if sampai := strings.TrimSpace(c.Query("sampai")); sampai != "" {
		if _, err := time.Parse("2006-01-02", sampai); err != nil {
			utils.ResponseBadRequest(c, "Format parameter sampai harus YYYY-MM-DD", nil)
			return
		}
		query = query.Where("DATE(absensis.tanggal) <= ?", sampai)
	}

	type RekapStatus struct {
		Status string `json:"status"`
		Jumlah int64  `json:"jumlah"`
	}

	var rekap []RekapStatus
	if err := query.
		Select("absensis.status as status, COUNT(*) as jumlah").
		Group("absensis.status").
		Scan(&rekap).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung rekap absensi")
		return
	}

	total := int64(0)
	counts := map[string]int64{"hadir": 0, "izin": 0, "sakit": 0, "alfa": 0}
	for _, r := range rekap {
		counts[r.Status] = r.Jumlah
		total += r.Jumlah
	}

	persentaseHadir := float64(0)
	if total > 0 {
		persentaseHadir = (float64(counts["hadir"]) / float64(total)) * 100
	}

	utils.ResponseOK(c, "Rekap absensi siswa", gin.H{
		"siswa":            siswa,
		"total_pertemuan":  total,
		"hadir":            counts["hadir"],
		"izin":             counts["izin"],
		"sakit":            counts["sakit"],
		"alfa":             counts["alfa"],
		"persentase_hadir": persentaseHadir,
		"detail_rekap":     rekap,
	})
}

func GetRekapAbsensiSiswa(c *gin.Context) {
	siswaID, ok := utils.ParseUintParam(c, "siswa_id")
	if !ok {
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canAccessSiswaData(claims, siswaID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke rekap absensi siswa ini")
		return
	}

	buildRekapAbsensiSiswa(c, siswaID)
}

func GetRekapAbsensiKelas(c *gin.Context) {
	kelasID, ok := utils.ParseUintParam(c, "kelas_id")
	if !ok {
		return
	}
	semID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}
	if !hasSem {
		utils.ResponseBadRequest(c, "Parameter semester_id wajib diisi", nil)
		return
	}

	var kelas models.Kelas
	if err := config.DB.Preload("Jurusan").First(&kelas, kelasID).Error; err != nil {
		utils.ResponseNotFound(c, "Kelas tidak ditemukan")
		return
	}

	var siswaList []models.Siswa
	if err := config.DB.Where("kelas_id = ?", kelasID).Order("nama ASC").Find(&siswaList).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data siswa kelas")
		return
	}

	// Satu query agregasi GROUP BY (hilangkan N+1)
	type AggRow struct {
		SiswaID uint
		Status  string
		Jumlah  int64
	}
	var aggRows []AggRow
	if len(siswaList) > 0 {
		siswaIDs := make([]uint, len(siswaList))
		for i, s := range siswaList {
			siswaIDs[i] = s.ID
		}
		config.DB.Model(&models.Absensi{}).
			Select("absensis.siswa_id, absensis.status, COUNT(*) as jumlah").
			Joins("JOIN jadwals ON jadwals.id = absensis.jadwal_id").
			Where("absensis.siswa_id IN ? AND jadwals.semester_id = ?", siswaIDs, semID).
			Group("absensis.siswa_id, absensis.status").
			Scan(&aggRows)
	}

	aggMap := make(map[uint]map[string]int64, len(siswaList))
	for _, r := range aggRows {
		if aggMap[r.SiswaID] == nil {
			aggMap[r.SiswaID] = map[string]int64{}
		}
		aggMap[r.SiswaID][r.Status] = r.Jumlah
	}

	type RekapSiswa struct {
		SiswaID         uint    `json:"siswa_id"`
		NISN            string  `json:"nisn"`
		Nama            string  `json:"nama"`
		TotalPertemuan  int64   `json:"total_pertemuan"`
		Hadir           int64   `json:"hadir"`
		Izin            int64   `json:"izin"`
		Sakit           int64   `json:"sakit"`
		Alfa            int64   `json:"alfa"`
		PersentaseHadir float64 `json:"persentase_hadir"`
	}

	rekapList := make([]RekapSiswa, 0, len(siswaList))
	for _, s := range siswaList {
		counts := aggMap[s.ID]
		hadir := counts["hadir"]
		izin := counts["izin"]
		sakit := counts["sakit"]
		alfa := counts["alfa"]
		total := hadir + izin + sakit + alfa
		persen := float64(0)
		if total > 0 {
			persen = (float64(hadir) / float64(total)) * 100
		}

		rekapList = append(rekapList, RekapSiswa{
			SiswaID:         s.ID,
			NISN:            s.NISN,
			Nama:            s.Nama,
			TotalPertemuan:  total,
			Hadir:           hadir,
			Izin:            izin,
			Sakit:           sakit,
			Alfa:            alfa,
			PersentaseHadir: persen,
		})
	}

	utils.ResponseOK(c, "Rekap absensi kelas "+kelas.Nama, gin.H{
		"kelas":       kelas,
		"total_siswa": len(siswaList),
		"rekap":       rekapList,
	})
}

func GetAbsensiSaya(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	if strings.TrimSpace(c.Query("semester_id")) == "" {
		utils.ResponseBadRequest(c, "Parameter semester_id wajib diisi", nil)
		return
	}

	switch claims.Role {
	case models.RoleSiswa:
		siswa, err := getSiswaByUserID(claims.UserID)
		if err != nil {
			utils.ResponseNotFound(c, "Data siswa tidak ditemukan")
			return
		}
		buildRekapAbsensiSiswa(c, siswa.ID)

	case models.RoleOrangTua:
		siswa, ok := resolveOrangTuaTargetSiswa(c, claims.UserID)
		if !ok {
			return
		}
		buildRekapAbsensiSiswa(c, siswa.ID)

	default:
		utils.ResponseForbidden(c, "Role ini tidak memiliki absensi personal")
	}
}
