package controllers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

func canReadPertemuan(claims *utils.JWTClaims, pertemuanID uint) bool {
	if claims == nil {
		return false
	}
	switch claims.Role {
	case models.RoleAdmin, models.RoleKepalaSekolah:
		return true
	case models.RoleGuru, models.RoleWaliKelas:
		return guruTeachesPertemuan(claims.UserID, pertemuanID)
	case models.RoleSiswa:
		return siswaInPertemuanClass(claims.UserID, pertemuanID)
	case models.RoleOrangTua:
		ot, err := getOrangTuaByUserID(claims.UserID)
		if err != nil {
			return false
		}
		var count int64
		config.DB.Model(&models.Pertemuan{}).
			Joins("JOIN jadwals ON jadwals.id = pertemuans.jadwal_id").
			Joins("JOIN siswas ON siswas.kelas_id = jadwals.kelas_id AND siswas.deleted_at IS NULL").
			Joins("JOIN orang_tua_siswas ON orang_tua_siswas.siswa_id = siswas.id").
			Where("pertemuans.id = ? AND orang_tua_siswas.orang_tua_id = ?", pertemuanID, ot.ID).
			Count(&count)
		return count > 0
	default:
		return false
	}
}

func canManagePertemuan(claims *utils.JWTClaims, pertemuanID uint) bool {
	if claims == nil {
		return false
	}
	if claims.Role == models.RoleAdmin {
		return true
	}
	if claims.Role == models.RoleGuru || claims.Role == models.RoleWaliKelas {
		return guruTeachesPertemuan(claims.UserID, pertemuanID)
	}
	return false
}

func isSafeExternalURL(raw string) bool {
	u := strings.TrimSpace(raw)
	if u == "" {
		return true
	}
	lower := strings.ToLower(u)
	return strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://")
}

// ═══════════════════════════════════════════════════════════════
// PERTEMUAN
// ═══════════════════════════════════════════════════════════════

func GetPertemuan(c *gin.Context) {
	jadwalID, hasJadwal, ok := utils.ParseUintQuery(c, "jadwal_id")
	if !ok {
		return
	}
	kelasID, hasKelas, ok := utils.ParseUintQuery(c, "kelas_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Pertemuan{}).
		Preload("Jadwal.Kelas").
		Preload("Jadwal.MataPelajaran").
		Preload("Jadwal.Guru").
		Preload("Materi").
		Order("pertemuan_ke ASC")

	if hasJadwal {
		query = query.Where("jadwal_id = ?", jadwalID)
	}
	if hasKelas {
		query = query.Where("jadwal_id IN (SELECT id FROM jadwals WHERE kelas_id = ?)", kelasID)
	}

	claims := middlewares.GetCurrentUser(c)
	if claims != nil {
		switch claims.Role {
		case models.RoleGuru, models.RoleWaliKelas:
			query = query.Where("jadwal_id IN (SELECT id FROM jadwals WHERE guru_id = (SELECT id FROM gurus WHERE user_id = ? AND deleted_at IS NULL))", claims.UserID)
		case models.RoleSiswa:
			query = query.Where("jadwal_id IN (SELECT id FROM jadwals WHERE kelas_id = (SELECT kelas_id FROM siswas WHERE user_id = ? AND deleted_at IS NULL))", claims.UserID)
		case models.RoleOrangTua:
			query = query.Where("jadwal_id IN (SELECT j.id FROM jadwals j JOIN siswas s ON s.kelas_id = j.kelas_id AND s.deleted_at IS NULL JOIN orang_tua_siswas ots ON ots.siswa_id = s.id JOIN orang_tuas ot ON ot.id = ots.orang_tua_id WHERE ot.user_id = ?)", claims.UserID)
		}
	}

	var list []models.Pertemuan
	if err := query.Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil daftar pertemuan")
		return
	}
	utils.ResponseOK(c, "Daftar pertemuan", list)
}

func GetPertemuanByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canReadPertemuan(claims, id) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke pertemuan ini")
		return
	}

	var p models.Pertemuan
	q := config.DB.
		Preload("Jadwal.Kelas").
		Preload("Jadwal.MataPelajaran").
		Preload("Jadwal.Guru").
		Preload("Materi")

	// Siswa tidak perlu melihat daftar kehadiran siswa lain
	if claims != nil && claims.Role == models.RoleSiswa {
		if siswa, err := getSiswaByUserID(claims.UserID); err == nil {
			q = q.Preload("Kehadiran", "siswa_id = ?", siswa.ID).Preload("Kehadiran.Siswa")
		}
	} else {
		q = q.Preload("Kehadiran.Siswa")
	}

	if err := q.First(&p, id).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail pertemuan", p)
}

func CreatePertemuan(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)

	var req struct {
		JadwalID    uint   `json:"jadwal_id" binding:"required"`
		PertemuanKe int    `json:"pertemuan_ke" binding:"required,min=1,max=18"`
		Tanggal     string `json:"tanggal" binding:"required"`
		Topik       string `json:"topik" binding:"max=255"`
		Deskripsi   string `json:"deskripsi"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal (pertemuan harus 1–18)", err.Error())
		return
	}

	var jadwal models.Jadwal
	if err := config.DB.First(&jadwal, req.JadwalID).Error; err != nil {
		utils.ResponseBadRequest(c, "Jadwal tidak ditemukan", nil)
		return
	}
	if claims != nil && (claims.Role == models.RoleGuru || claims.Role == models.RoleWaliKelas) {
		if !guruTeachesJadwal(claims.UserID, jadwal.ID) {
			utils.ResponseForbidden(c, "Anda tidak mengajar pada jadwal ini")
			return
		}
	}

	tanggal, err := time.Parse("2006-01-02", strings.TrimSpace(req.Tanggal))
	if err != nil {
		utils.ResponseBadRequest(c, "Format tanggal tidak valid (gunakan YYYY-MM-DD)", nil)
		return
	}

	var existing models.Pertemuan
	if err := config.DB.Where("jadwal_id = ? AND pertemuan_ke = ?", req.JadwalID, req.PertemuanKe).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, fmt.Sprintf("Pertemuan ke-%d sudah ada pada jadwal ini", req.PertemuanKe), nil)
		return
	}

	p := models.Pertemuan{
		JadwalID:    req.JadwalID,
		PertemuanKe: req.PertemuanKe,
		Tanggal:     tanggal,
		Topik:       strings.TrimSpace(req.Topik),
		Deskripsi:   strings.TrimSpace(req.Deskripsi),
	}
	if err := config.DB.Create(&p).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal membuat pertemuan")
		return
	}
	utils.ResponseCreated(c, "Pertemuan berhasil dibuat", p)
}

func UpdatePertemuan(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var p models.Pertemuan
	if err := config.DB.First(&p, id).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin mengubah pertemuan ini")
		return
	}

	var req struct {
		PertemuanKe *int    `json:"pertemuan_ke" binding:"omitempty,min=1,max=18"`
		Topik       *string `json:"topik" binding:"omitempty,max=255"`
		Deskripsi   *string `json:"deskripsi"`
		Tanggal     string  `json:"tanggal"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	updates := map[string]interface{}{}
	if req.PertemuanKe != nil {
		var existing models.Pertemuan
		if err := config.DB.Where("jadwal_id = ? AND pertemuan_ke = ? AND id != ?", p.JadwalID, *req.PertemuanKe, p.ID).First(&existing).Error; err == nil {
			utils.ResponseBadRequest(c, fmt.Sprintf("Pertemuan ke-%d sudah ada pada jadwal ini", *req.PertemuanKe), nil)
			return
		}
		updates["pertemuan_ke"] = *req.PertemuanKe
	}
	if req.Topik != nil {
		updates["topik"] = strings.TrimSpace(*req.Topik)
	}
	if req.Deskripsi != nil {
		updates["deskripsi"] = strings.TrimSpace(*req.Deskripsi)
	}
	if strings.TrimSpace(req.Tanggal) != "" {
		t, err := time.Parse("2006-01-02", strings.TrimSpace(req.Tanggal))
		if err != nil {
			utils.ResponseBadRequest(c, "Format tanggal tidak valid (gunakan YYYY-MM-DD)", nil)
			return
		}
		updates["tanggal"] = t
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&p).Updates(updates).Error; err != nil {
			utils.ResponseInternalError(c, "Gagal mengupdate pertemuan")
			return
		}
	}

	config.DB.First(&p, p.ID)
	utils.ResponseOK(c, "Pertemuan berhasil diupdate", p)
}

func DeletePertemuan(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var p models.Pertemuan
	if err := config.DB.First(&p, id).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin menghapus pertemuan ini")
		return
	}

	// Kumpulkan file fisik materi & pengumpulan untuk dibersihkan
	var filesToRemove []string
	var materis []models.Materi
	config.DB.Where("pertemuan_id = ?", p.ID).Find(&materis)
	for _, m := range materis {
		if m.FilePath != "" {
			filesToRemove = append(filesToRemove, m.FilePath)
		}
	}

	var tugasList []models.Tugas
	config.DB.Where("pertemuan_id = ?", p.ID).Find(&tugasList)
	tugasIDs := make([]uint, 0, len(tugasList))
	for _, t := range tugasList {
		tugasIDs = append(tugasIDs, t.ID)
	}
	if len(tugasIDs) > 0 {
		var pengumpulans []models.Pengumpulan
		config.DB.Where("tugas_id IN ?", tugasIDs).Find(&pengumpulans)
		for _, pg := range pengumpulans {
			if pg.FilePath != "" {
				filesToRemove = append(filesToRemove, pg.FilePath)
			}
		}
	}

	var quizList []models.Quiz
	config.DB.Where("pertemuan_id = ?", p.ID).Find(&quizList)
	quizIDs := make([]uint, 0, len(quizList))
	for _, q := range quizList {
		quizIDs = append(quizIDs, q.ID)
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("pertemuan_id = ?", p.ID).Delete(&models.Kehadiran{}).Error; err != nil {
			return err
		}
		if err := tx.Where("pertemuan_id = ?", p.ID).Delete(&models.Materi{}).Error; err != nil {
			return err
		}
		if len(quizIDs) > 0 {
			if err := tx.Where("quiz_id IN ?", quizIDs).Delete(&models.QuizJawaban{}).Error; err != nil {
				return err
			}
			if err := tx.Where("quiz_id IN ?", quizIDs).Delete(&models.QuizSoal{}).Error; err != nil {
				return err
			}
			if err := tx.Where("pertemuan_id = ?", p.ID).Delete(&models.Quiz{}).Error; err != nil {
				return err
			}
		}
		if len(tugasIDs) > 0 {
			if err := tx.Where("tugas_id IN ?", tugasIDs).Delete(&models.Pengumpulan{}).Error; err != nil {
				return err
			}
			if err := tx.Where("pertemuan_id = ?", p.ID).Delete(&models.Tugas{}).Error; err != nil {
				return err
			}
		}
		return tx.Delete(&p).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus pertemuan")
		return
	}

	for _, f := range filesToRemove {
		_ = os.Remove(f)
	}

	utils.ResponseOK(c, "Pertemuan berhasil dihapus", nil)
}

// ═══════════════════════════════════════════════════════════════
// KEHADIRAN (per pertemuan)
// ═══════════════════════════════════════════════════════════════

type KehadiranItem struct {
	SiswaID    uint   `json:"siswa_id" binding:"required"`
	Status     string `json:"status" binding:"required,oneof=hadir izin sakit alfa"`
	Keterangan string `json:"keterangan"`
}

func GetKehadiran(c *gin.Context) {
	pertemuanID, hasPertemuan, ok := utils.ParseUintQuery(c, "pertemuan_id")
	if !ok {
		return
	}
	if !hasPertemuan {
		utils.ResponseBadRequest(c, "Parameter pertemuan_id wajib diisi", nil)
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canReadPertemuan(claims, pertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke kehadiran pertemuan ini")
		return
	}

	query := config.DB.Model(&models.Kehadiran{}).Preload("Siswa").Where("pertemuan_id = ?", pertemuanID)
	if claims != nil && claims.Role == models.RoleSiswa {
		if siswa, err := getSiswaByUserID(claims.UserID); err == nil {
			query = query.Where("siswa_id = ?", siswa.ID)
		}
	}

	var list []models.Kehadiran
	if err := query.Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data kehadiran")
		return
	}
	utils.ResponseOK(c, "Daftar kehadiran", list)
}

func InputKehadiran(c *gin.Context) {
	var req struct {
		PertemuanID uint            `json:"pertemuan_id" binding:"required"`
		Kehadiran   []KehadiranItem `json:"kehadiran" binding:"required,min=1,max=100,dive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var p models.Pertemuan
	if err := config.DB.Preload("Jadwal").First(&p, req.PertemuanID).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin mengisi kehadiran pertemuan ini")
		return
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		for _, item := range req.Kehadiran {
			var k models.Kehadiran
			if err := tx.Where("pertemuan_id = ? AND siswa_id = ?", req.PertemuanID, item.SiswaID).First(&k).Error; err == nil {
				if err := tx.Model(&k).Updates(map[string]interface{}{
					"status":     item.Status,
					"keterangan": strings.TrimSpace(item.Keterangan),
				}).Error; err != nil {
					return err
				}
			} else {
				if err := tx.Create(&models.Kehadiran{
					PertemuanID: req.PertemuanID,
					SiswaID:     item.SiswaID,
					Status:      item.Status,
					Keterangan:  strings.TrimSpace(item.Keterangan),
				}).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan kehadiran")
		return
	}

	utils.ResponseOK(c, "Kehadiran berhasil disimpan", nil)
}

// ═══════════════════════════════════════════════════════════════
// MATERI
// ═══════════════════════════════════════════════════════════════

func GetMateri(c *gin.Context) {
	pertemuanID, hasPertemuan, ok := utils.ParseUintQuery(c, "pertemuan_id")
	if !ok {
		return
	}
	if !hasPertemuan {
		utils.ResponseBadRequest(c, "Parameter pertemuan_id wajib diisi", nil)
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canReadPertemuan(claims, pertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke materi pertemuan ini")
		return
	}

	var list []models.Materi
	if err := config.DB.Where("pertemuan_id = ?", pertemuanID).Order("created_at DESC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data materi")
		return
	}
	utils.ResponseOK(c, "Daftar materi", list)
}

func CreateMateri(c *gin.Context) {
	var req struct {
		PertemuanID uint   `json:"pertemuan_id" binding:"required"`
		Judul       string `json:"judul" binding:"required,max=255"`
		Tipe        string `json:"tipe" binding:"required,oneof=video dokumen link"`
		FilePath    string `json:"file_path"`
		URL         string `json:"url"`
		Deskripsi   string `json:"deskripsi"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var p models.Pertemuan
	if err := config.DB.First(&p, req.PertemuanID).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin menambah materi pada pertemuan ini")
		return
	}

	if !isSafeExternalURL(req.URL) {
		utils.ResponseBadRequest(c, "URL materi harus diawali http:// atau https://", nil)
		return
	}

	m := models.Materi{
		PertemuanID: req.PertemuanID,
		Judul:       strings.TrimSpace(req.Judul),
		Tipe:        req.Tipe,
		URL:         strings.TrimSpace(req.URL),
		Deskripsi:   strings.TrimSpace(req.Deskripsi),
	}
	if err := config.DB.Create(&m).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menambahkan materi")
		return
	}
	utils.ResponseCreated(c, "Materi berhasil ditambahkan", m)
}

// UploadMateri mengunggah file dokumen materi (FR-EL-07) dengan validasi ekstensi & ukuran (maks 10 MB)
func UploadMateri(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, utils.MaxUploadSizeDefault+512*1024)

	pertemuanIDRaw, err := strconv.ParseUint(strings.TrimSpace(c.PostForm("pertemuan_id")), 10, 64)
	if err != nil || pertemuanIDRaw == 0 {
		utils.ResponseBadRequest(c, "pertemuan_id wajib berupa angka positif", nil)
		return
	}
	pertemuanID := uint(pertemuanIDRaw)

	judul := strings.TrimSpace(c.PostForm("judul"))
	if judul == "" {
		utils.ResponseBadRequest(c, "Judul materi wajib diisi", nil)
		return
	}
	tipe := strings.TrimSpace(c.PostForm("tipe"))
	if tipe == "" {
		tipe = "dokumen"
	}
	if tipe != "video" && tipe != "dokumen" && tipe != "link" {
		utils.ResponseBadRequest(c, "Tipe materi harus video, dokumen, atau link", nil)
		return
	}
	deskripsi := strings.TrimSpace(c.PostForm("deskripsi"))

	var p models.Pertemuan
	if err := config.DB.First(&p, pertemuanID).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin mengunggah materi pada pertemuan ini")
		return
	}

	header, err := c.FormFile("file")
	if err != nil {
		utils.ResponseBadRequest(c, "File materi wajib diunggah atau melebihi batas 10 MB", err.Error())
		return
	}

	if _, err := utils.ValidateUploadFile(header, utils.AllowedDocExts, utils.MaxUploadSizeDefault); err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	uploadDir := "storage/materi"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		utils.ResponseInternalError(c, "Gagal membuat direktori materi")
		return
	}

	safeName := utils.SanitizeFilename(header.Filename)
	filePath := filepath.Join(uploadDir, fmt.Sprintf("materi_%d_%d_%s", pertemuanID, time.Now().UnixMilli(), safeName))
	if err := c.SaveUploadedFile(header, filePath); err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan file materi")
		return
	}

	m := models.Materi{
		PertemuanID: pertemuanID,
		Judul:       judul,
		Tipe:        tipe,
		FilePath:    filePath,
		Deskripsi:   deskripsi,
	}
	if err := config.DB.Create(&m).Error; err != nil {
		_ = os.Remove(filePath)
		utils.ResponseInternalError(c, "Gagal menyimpan data materi")
		return
	}

	utils.ResponseCreated(c, "File materi berhasil diunggah", m)
}

// DownloadMateri mengunduh file materi dengan verifikasi autentikasi & akses kelas
func DownloadMateri(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var m models.Materi
	if err := config.DB.First(&m, id).Error; err != nil {
		utils.ResponseNotFound(c, "Materi tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canReadPertemuan(claims, m.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke materi ini")
		return
	}

	if m.FilePath == "" {
		utils.ResponseNotFound(c, "Materi ini tidak memiliki file lampiran")
		return
	}
	if _, err := os.Stat(m.FilePath); os.IsNotExist(err) {
		utils.ResponseNotFound(c, "File materi tidak ditemukan di server")
		return
	}

	c.Header("Content-Disposition", "attachment; filename="+filepath.Base(m.FilePath))
	c.Header("X-Content-Type-Options", "nosniff")
	c.File(m.FilePath)
}

func DeleteMateri(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var m models.Materi
	if err := config.DB.First(&m, id).Error; err != nil {
		utils.ResponseNotFound(c, "Materi tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, m.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin menghapus materi ini")
		return
	}

	if err := config.DB.Delete(&m).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus materi")
		return
	}
	if m.FilePath != "" {
		_ = os.Remove(m.FilePath)
	}
	utils.ResponseOK(c, "Materi berhasil dihapus", nil)
}

// ═══════════════════════════════════════════════════════════════
// QUIZ
// ═══════════════════════════════════════════════════════════════

type CreateSoalRequest struct {
	Nomor        int     `json:"nomor" binding:"required,min=1"`
	Pertanyaan   string  `json:"pertanyaan" binding:"required"`
	PilihanA     string  `json:"pilihan_a" binding:"required"`
	PilihanB     string  `json:"pilihan_b" binding:"required"`
	PilihanC     string  `json:"pilihan_c"`
	PilihanD     string  `json:"pilihan_d"`
	JawabanBenar string  `json:"jawaban_benar" binding:"required,oneof=a b c d A B C D"`
	Bobot        float64 `json:"bobot" binding:"min=0"`
}

func stripQuizAnswersForNonStaff(claims *utils.JWTClaims, quizzes []models.Quiz) {
	if claims == nil {
		return
	}
	if claims.Role == models.RoleSiswa || claims.Role == models.RoleOrangTua {
		for qi := range quizzes {
			for si := range quizzes[qi].Soal {
				quizzes[qi].Soal[si].JawabanBenar = ""
			}
		}
	}
}

func GetQuiz(c *gin.Context) {
	pertemuanID, hasPertemuan, ok := utils.ParseUintQuery(c, "pertemuan_id")
	if !ok {
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if hasPertemuan && !canReadPertemuan(claims, pertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke quiz pertemuan ini")
		return
	}

	query := config.DB.Model(&models.Quiz{}).Preload("Soal")
	if hasPertemuan {
		query = query.Where("pertemuan_id = ?", pertemuanID)
	}

	var list []models.Quiz
	if err := query.Order("created_at DESC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data quiz")
		return
	}

	// Tutup kebocoran kunci jawaban ke siswa/orang tua
	stripQuizAnswersForNonStaff(claims, list)

	utils.ResponseOK(c, "Daftar quiz", list)
}

func GetQuizByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var q models.Quiz
	if err := config.DB.Preload("Soal").First(&q, id).Error; err != nil {
		utils.ResponseNotFound(c, "Quiz tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canReadPertemuan(claims, q.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke quiz ini")
		return
	}

	if claims != nil && (claims.Role == models.RoleSiswa || claims.Role == models.RoleOrangTua) {
		for i := range q.Soal {
			q.Soal[i].JawabanBenar = ""
		}
	}

	utils.ResponseOK(c, "Detail quiz", q)
}

func CreateQuiz(c *gin.Context) {
	var req struct {
		PertemuanID uint                `json:"pertemuan_id" binding:"required"`
		Judul       string              `json:"judul" binding:"required,max=255"`
		Deskripsi   string              `json:"deskripsi"`
		Deadline    string              `json:"deadline"`
		DurasiMenit int                 `json:"durasi_menit"`
		Soal        []CreateSoalRequest `json:"soal" binding:"required,min=1,dive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var p models.Pertemuan
	if err := config.DB.Preload("Jadwal.MataPelajaran").First(&p, req.PertemuanID).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin membuat quiz pada pertemuan ini")
		return
	}

	var deadline time.Time
	if strings.TrimSpace(req.Deadline) != "" {
		parsed, err := time.ParseInLocation("2006-01-02T15:04", strings.TrimSpace(req.Deadline), utils.AppLocation())
		if err != nil {
			utils.ResponseBadRequest(c, "Format deadline harus YYYY-MM-DDTHH:mm", nil)
			return
		}
		deadline = parsed
	}
	if req.DurasiMenit <= 0 {
		req.DurasiMenit = 30
	}

	quiz := models.Quiz{
		PertemuanID: req.PertemuanID,
		Judul:       strings.TrimSpace(req.Judul),
		Deskripsi:   strings.TrimSpace(req.Deskripsi),
		Deadline:    deadline,
		DurasiMenit: req.DurasiMenit,
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&quiz).Error; err != nil {
			return err
		}
		for _, s := range req.Soal {
			bobot := s.Bobot
			if bobot <= 0 {
				bobot = 10
			}
			soal := models.QuizSoal{
				QuizID:       quiz.ID,
				Nomor:        s.Nomor,
				Pertanyaan:   strings.TrimSpace(s.Pertanyaan),
				PilihanA:     strings.TrimSpace(s.PilihanA),
				PilihanB:     strings.TrimSpace(s.PilihanB),
				PilihanC:     strings.TrimSpace(s.PilihanC),
				PilihanD:     strings.TrimSpace(s.PilihanD),
				JawabanBenar: strings.ToLower(strings.TrimSpace(s.JawabanBenar)),
				Bobot:        bobot,
			}
			if err := tx.Create(&soal).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat quiz")
		return
	}

	notifyKelasStudents(
		p.Jadwal.KelasID,
		models.NotifGeneral,
		"❓",
		"Quiz Baru: "+quiz.Judul,
		fmt.Sprintf("Quiz baru pada %s (Pertemuan %d) tersedia di E-Learning.", p.Jadwal.MataPelajaran.Nama, p.PertemuanKe),
		"/elearning",
	)

	config.DB.Preload("Soal").First(&quiz, quiz.ID)
	utils.ResponseCreated(c, "Quiz berhasil dibuat", quiz)
}

func DeleteQuiz(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var quiz models.Quiz
	if err := config.DB.First(&quiz, id).Error; err != nil {
		utils.ResponseNotFound(c, "Quiz tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, quiz.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin menghapus quiz ini")
		return
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("quiz_id = ?", quiz.ID).Delete(&models.QuizJawaban{}).Error; err != nil {
			return err
		}
		if err := tx.Where("quiz_id = ?", quiz.ID).Delete(&models.QuizSoal{}).Error; err != nil {
			return err
		}
		return tx.Delete(&quiz).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus quiz")
		return
	}
	utils.ResponseOK(c, "Quiz berhasil dihapus", nil)
}

func SubmitJawaban(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)

	var req struct {
		QuizID  uint              `json:"quiz_id" binding:"required"`
		Jawaban map[string]string `json:"jawaban" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	siswa, err := getSiswaByUserID(claims.UserID)
	if err != nil {
		utils.ResponseBadRequest(c, "Data siswa tidak ditemukan", nil)
		return
	}

	var quiz models.Quiz
	if err := config.DB.First(&quiz, req.QuizID).Error; err != nil {
		utils.ResponseNotFound(c, "Quiz tidak ditemukan")
		return
	}

	if !siswaInPertemuanClass(claims.UserID, quiz.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak terdaftar pada kelas quiz ini")
		return
	}

	if !quiz.Deadline.IsZero() && time.Now().In(utils.AppLocation()).After(quiz.Deadline) {
		utils.ResponseBadRequest(c, "Quiz sudah melewati deadline", nil)
		return
	}

	var soalList []models.QuizSoal
	config.DB.Where("quiz_id = ?", req.QuizID).Find(&soalList)

	benar := 0
	totalBobot := 0.0
	for _, s := range soalList {
		key := strconv.Itoa(s.Nomor)
		jawabanSiswa, ok := req.Jawaban[key]
		if ok && strings.EqualFold(strings.TrimSpace(jawabanSiswa), strings.TrimSpace(s.JawabanBenar)) {
			benar++
			totalBobot += s.Bobot
		}
	}

	jawabanJSON, _ := json.Marshal(req.Jawaban)
	now := time.Now()

	var existing models.QuizJawaban
	if err := config.DB.Where("quiz_id = ? AND siswa_id = ?", req.QuizID, siswa.ID).First(&existing).Error; err == nil {
		if err := config.DB.Model(&existing).Updates(map[string]interface{}{
			"jawaban":      string(jawabanJSON),
			"nilai":        totalBobot,
			"selesai_pada": now,
		}).Error; err != nil {
			utils.ResponseInternalError(c, "Gagal memperbarui jawaban quiz")
			return
		}
	} else {
		if err := config.DB.Create(&models.QuizJawaban{
			QuizID:      req.QuizID,
			SiswaID:     siswa.ID,
			Jawaban:     string(jawabanJSON),
			Nilai:       totalBobot,
			SelesaiPada: &now,
		}).Error; err != nil {
			utils.ResponseInternalError(c, "Gagal menyimpan jawaban quiz")
			return
		}
	}

	utils.ResponseOK(c, "Jawaban berhasil dikirim", gin.H{
		"benar":      benar,
		"total_soal": len(soalList),
		"nilai":      totalBobot,
	})
}

func GetQuizJawaban(c *gin.Context) {
	quizID, hasQuiz, ok := utils.ParseUintQuery(c, "quiz_id")
	if !ok {
		return
	}
	if !hasQuiz {
		utils.ResponseBadRequest(c, "Parameter quiz_id wajib diisi", nil)
		return
	}

	var quiz models.Quiz
	if err := config.DB.First(&quiz, quizID).Error; err != nil {
		utils.ResponseNotFound(c, "Quiz tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	query := config.DB.Preload("Siswa").Where("quiz_id = ?", quizID)

	// Tutup IDOR: siswa hanya boleh lihat jawabannya sendiri; guru hanya untuk kelasnya
	switch claims.Role {
	case models.RoleAdmin, models.RoleKepalaSekolah:
		// boleh melihat semua
	case models.RoleGuru, models.RoleWaliKelas:
		if !guruTeachesPertemuan(claims.UserID, quiz.PertemuanID) {
			utils.ResponseForbidden(c, "Anda tidak mengajar pada kelas quiz ini")
			return
		}
	case models.RoleSiswa:
		siswa, err := getSiswaByUserID(claims.UserID)
		if err != nil {
			utils.ResponseOK(c, "Daftar jawaban quiz", []models.QuizJawaban{})
			return
		}
		query = query.Where("siswa_id = ?", siswa.ID)
	default:
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke jawaban quiz")
		return
	}

	var list []models.QuizJawaban
	if err := query.Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil jawaban quiz")
		return
	}
	utils.ResponseOK(c, "Daftar jawaban quiz", list)
}

// ═══════════════════════════════════════════════════════════════
// TUGAS & PENGUMPULAN
// ═══════════════════════════════════════════════════════════════

func GetTugas(c *gin.Context) {
	pertemuanID, hasPertemuan, ok := utils.ParseUintQuery(c, "pertemuan_id")
	if !ok {
		return
	}
	if !hasPertemuan {
		utils.ResponseBadRequest(c, "Parameter pertemuan_id wajib diisi", nil)
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canReadPertemuan(claims, pertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke tugas pertemuan ini")
		return
	}

	q := config.DB.Where("pertemuan_id = ?", pertemuanID)
	// Siswa hanya melihat pengumpulannya sendiri (mencegah IDOR file/nilai teman)
	if claims != nil && claims.Role == models.RoleSiswa {
		if siswa, err := getSiswaByUserID(claims.UserID); err == nil {
			q = q.Preload("Pengumpulan", "siswa_id = ?", siswa.ID).Preload("Pengumpulan.Siswa")
		}
	} else {
		q = q.Preload("Pengumpulan.Siswa")
	}

	var list []models.Tugas
	if err := q.Order("created_at DESC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil daftar tugas")
		return
	}
	utils.ResponseOK(c, "Daftar tugas", list)
}

func CreateTugas(c *gin.Context) {
	var req struct {
		PertemuanID uint   `json:"pertemuan_id" binding:"required"`
		Judul       string `json:"judul" binding:"required,max=255"`
		Deskripsi   string `json:"deskripsi"`
		Deadline    string `json:"deadline"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var p models.Pertemuan
	if err := config.DB.Preload("Jadwal.MataPelajaran").First(&p, req.PertemuanID).Error; err != nil {
		utils.ResponseNotFound(c, "Pertemuan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, p.ID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin membuat tugas pada pertemuan ini")
		return
	}

	var deadline time.Time
	if strings.TrimSpace(req.Deadline) != "" {
		parsed, err := time.ParseInLocation("2006-01-02T15:04", strings.TrimSpace(req.Deadline), utils.AppLocation())
		if err != nil {
			utils.ResponseBadRequest(c, "Format deadline harus YYYY-MM-DDTHH:mm", nil)
			return
		}
		deadline = parsed
	}

	t := models.Tugas{
		PertemuanID: req.PertemuanID,
		Judul:       strings.TrimSpace(req.Judul),
		Deskripsi:   strings.TrimSpace(req.Deskripsi),
		Deadline:    deadline,
	}
	if err := config.DB.Create(&t).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal membuat tugas")
		return
	}

	notifyKelasStudents(
		p.Jadwal.KelasID,
		models.NotifGeneral,
		"📤",
		"Tugas Baru: "+t.Judul,
		fmt.Sprintf("Tugas baru pada %s (Pertemuan %d) tersedia di E-Learning.", p.Jadwal.MataPelajaran.Nama, p.PertemuanKe),
		"/elearning",
	)

	utils.ResponseCreated(c, "Tugas berhasil dibuat", t)
}

func DeleteTugas(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var t models.Tugas
	if err := config.DB.First(&t, id).Error; err != nil {
		utils.ResponseNotFound(c, "Tugas tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, t.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin menghapus tugas ini")
		return
	}

	var pengumpulans []models.Pengumpulan
	config.DB.Where("tugas_id = ?", t.ID).Find(&pengumpulans)

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("tugas_id = ?", t.ID).Delete(&models.Pengumpulan{}).Error; err != nil {
			return err
		}
		return tx.Delete(&t).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus tugas")
		return
	}

	for _, pg := range pengumpulans {
		if pg.FilePath != "" {
			_ = os.Remove(pg.FilePath)
		}
	}

	utils.ResponseOK(c, "Tugas berhasil dihapus", nil)
}

func UploadPengumpulan(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, utils.MaxUploadSizeDefault+512*1024)

	siswa, err := getSiswaByUserID(claims.UserID)
	if err != nil {
		utils.ResponseBadRequest(c, "Data siswa tidak ditemukan", nil)
		return
	}

	tugasIDRaw, err := strconv.ParseUint(strings.TrimSpace(c.PostForm("tugas_id")), 10, 64)
	if err != nil || tugasIDRaw == 0 {
		utils.ResponseBadRequest(c, "tugas_id wajib berupa angka positif", nil)
		return
	}
	tugasID := uint(tugasIDRaw)
	catatan := strings.TrimSpace(c.PostForm("catatan"))

	var tugas models.Tugas
	if err := config.DB.First(&tugas, tugasID).Error; err != nil {
		utils.ResponseNotFound(c, "Tugas tidak ditemukan")
		return
	}
	if !siswaInPertemuanClass(claims.UserID, tugas.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak terdaftar pada kelas tugas ini")
		return
	}
	if !tugas.Deadline.IsZero() && time.Now().In(utils.AppLocation()).After(tugas.Deadline) {
		utils.ResponseBadRequest(c, "Tugas sudah melewati batas waktu pengumpulan", nil)
		return
	}

	header, err := c.FormFile("file")
	if err != nil {
		utils.ResponseBadRequest(c, "File wajib diunggah atau melebihi batas 10 MB", err.Error())
		return
	}

	if _, err := utils.ValidateUploadFile(header, utils.AllowedDocExts, utils.MaxUploadSizeDefault); err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	uploadDir := "storage/tugas"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		utils.ResponseInternalError(c, "Gagal membuat direktori penyimpanan tugas")
		return
	}

	safeName := utils.SanitizeFilename(header.Filename)
	filePath := filepath.Join(uploadDir, fmt.Sprintf("tugas_%d_siswa_%d_%d_%s", tugasID, siswa.ID, time.Now().UnixMilli(), safeName))
	if err := c.SaveUploadedFile(header, filePath); err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan file tugas")
		return
	}

	var existing models.Pengumpulan
	if err := config.DB.Where("tugas_id = ? AND siswa_id = ?", tugasID, siswa.ID).First(&existing).Error; err == nil {
		oldPath := existing.FilePath
		if err := config.DB.Model(&existing).Updates(map[string]interface{}{
			"file_path":        filePath,
			"catatan":          catatan,
			"dikumpulkan_pada": time.Now(),
		}).Error; err != nil {
			_ = os.Remove(filePath)
			utils.ResponseInternalError(c, "Gagal memperbarui pengumpulan tugas")
			return
		}
		if oldPath != "" && oldPath != filePath {
			_ = os.Remove(oldPath)
		}
	} else {
		if err := config.DB.Create(&models.Pengumpulan{
			TugasID:         tugasID,
			SiswaID:         siswa.ID,
			FilePath:        filePath,
			Catatan:         catatan,
			DikumpulkanPada: time.Now(),
		}).Error; err != nil {
			_ = os.Remove(filePath)
			utils.ResponseInternalError(c, "Gagal menyimpan pengumpulan tugas")
			return
		}
	}

	utils.ResponseOK(c, "Tugas berhasil dikumpulkan", nil)
}

// DownloadPengumpulan mengunduh file tugas siswa dengan autentikasi & verifikasi hak akses
func DownloadPengumpulan(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var pg models.Pengumpulan
	if err := config.DB.Preload("Tugas").First(&pg, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data pengumpulan tugas tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	authorized := false
	switch claims.Role {
	case models.RoleAdmin:
		authorized = true
	case models.RoleGuru, models.RoleWaliKelas:
		authorized = guruTeachesPertemuan(claims.UserID, pg.Tugas.PertemuanID)
	case models.RoleSiswa:
		if siswa, err := getSiswaByUserID(claims.UserID); err == nil && siswa.ID == pg.SiswaID {
			authorized = true
		}
	}
	if !authorized {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke file tugas ini")
		return
	}

	if pg.FilePath == "" {
		utils.ResponseNotFound(c, "File pengumpulan tidak tersedia")
		return
	}
	if _, err := os.Stat(pg.FilePath); os.IsNotExist(err) {
		utils.ResponseNotFound(c, "File tugas tidak ditemukan di server")
		return
	}

	c.Header("Content-Disposition", "attachment; filename="+filepath.Base(pg.FilePath))
	c.Header("X-Content-Type-Options", "nosniff")
	c.File(pg.FilePath)
}

func NilaiPengumpulan(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var pg models.Pengumpulan
	if err := config.DB.Preload("Tugas").First(&pg, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data pengumpulan tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canManagePertemuan(claims, pg.Tugas.PertemuanID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki izin menilai tugas ini")
		return
	}

	var req struct {
		Nilai *float64 `json:"nilai" binding:"required,min=0,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Nilai wajib berupa angka antara 0 hingga 100", err.Error())
		return
	}

	if err := config.DB.Model(&pg).Update("nilai", *req.Nilai).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan nilai tugas")
		return
	}

	notifySiswaAndOrangTua(
		pg.SiswaID,
		models.NotifNilai,
		"✅",
		"Tugas Dinilai: "+pg.Tugas.Judul,
		fmt.Sprintf("Pengumpulan tugas %s telah dinilai: %.1f", pg.Tugas.Judul, *req.Nilai),
		"/elearning",
		"/orang-tua",
	)

	utils.ResponseOK(c, "Nilai berhasil disimpan", nil)
}
