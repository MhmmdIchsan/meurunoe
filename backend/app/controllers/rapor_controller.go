package controllers

import (
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jung-kurt/gofpdf"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── Handlers ──────────────────────────────────────────────────

func GetRapor(c *gin.Context) {
	siswaID, hasSiswa, ok := utils.ParseUintQuery(c, "siswa_id")
	if !ok {
		return
	}
	semID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}
	kelasID, hasKelas, ok := utils.ParseUintQuery(c, "kelas_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Rapor{}).
		Preload("Siswa.Kelas.Jurusan").
		Preload("Semester.TahunAjaran")

	// Wali kelas hanya melihat rapor kelas bimbingannya secara default
	claims := middlewares.GetCurrentUser(c)
	if claims != nil && claims.Role == models.RoleWaliKelas {
		if guru, err := getGuruByUserID(claims.UserID); err == nil {
			query = query.Joins("JOIN siswas ON siswas.id = rapors.siswa_id AND siswas.deleted_at IS NULL").
				Joins("JOIN kelas ON kelas.id = siswas.kelas_id").
				Where("kelas.wali_kelas_id = ?", guru.ID)
		}
	}

	if hasSiswa {
		query = query.Where("rapors.siswa_id = ?", siswaID)
	}
	if hasSem {
		query = query.Where("rapors.semester_id = ?", semID)
	}
	if hasKelas {
		query = query.Where("rapors.siswa_id IN (SELECT id FROM siswas WHERE kelas_id = ? AND deleted_at IS NULL)", kelasID)
	}
	if status := c.Query("status"); status != "" {
		query = query.Where("rapors.status = ?", status)
	}

	var list []models.Rapor
	if err := query.Order("rapors.created_at DESC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data rapor")
		return
	}
	utils.ResponseOK(c, "Daftar rapor", list)
}

func GetRaporByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var rapor models.Rapor
	err := config.DB.
		Preload("Siswa.Kelas.Jurusan").
		Preload("Semester.TahunAjaran").
		First(&rapor, id).Error
	if err != nil {
		utils.ResponseNotFound(c, "Rapor tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canAccessSiswaData(claims, rapor.SiswaID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke rapor ini")
		return
	}
	if claims != nil && (claims.Role == models.RoleSiswa || claims.Role == models.RoleOrangTua) && rapor.Status != "published" {
		utils.ResponseNotFound(c, "Rapor belum dipublikasikan")
		return
	}

	utils.ResponseOK(c, "Detail rapor", rapor)
}

func GenerateRapor(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)

	var req struct {
		SiswaID    uint `json:"siswa_id" binding:"required"`
		SemesterID uint `json:"semester_id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var siswa models.Siswa
	if err := config.DB.Preload("Kelas.Jurusan").Preload("Kelas.WaliKelas").First(&siswa, req.SiswaID).Error; err != nil {
		utils.ResponseBadRequest(c, "Siswa tidak ditemukan", nil)
		return
	}

	// Wali kelas hanya boleh generate rapor untuk siswa di kelas bimbingannya
	if claims != nil && claims.Role == models.RoleWaliKelas {
		if !isWaliKelasOfSiswa(claims.UserID, &siswa) {
			utils.ResponseForbidden(c, "Anda hanya dapat menggenerate rapor untuk siswa di kelas bimbingan Anda")
			return
		}
	}

	var semester models.Semester
	if err := config.DB.Preload("TahunAjaran").First(&semester, req.SemesterID).Error; err != nil {
		utils.ResponseBadRequest(c, "Semester tidak ditemukan", nil)
		return
	}

	var nilaiList []models.Nilai
	config.DB.Preload("MataPelajaran").
		Where("siswa_id = ? AND semester_id = ?", req.SiswaID, req.SemesterID).
		Order("mata_pelajaran_id ASC").
		Find(&nilaiList)

	if len(nilaiList) == 0 {
		utils.ResponseBadRequest(c, "Belum ada nilai untuk siswa di semester ini", nil)
		return
	}

	var absensiRekap AbsensiRekap
	if err := config.DB.Model(&models.Absensi{}).
		Select("COALESCE(SUM(CASE WHEN status='hadir' THEN 1 ELSE 0 END), 0) as hadir, "+
			"COALESCE(SUM(CASE WHEN status='izin' THEN 1 ELSE 0 END), 0) as izin, "+
			"COALESCE(SUM(CASE WHEN status='sakit' THEN 1 ELSE 0 END), 0) as sakit, "+
			"COALESCE(SUM(CASE WHEN status='alfa' THEN 1 ELSE 0 END), 0) as alfa").
		Joins("JOIN jadwals ON jadwals.id = absensis.jadwal_id").
		Where("absensis.siswa_id = ? AND jadwals.semester_id = ?", req.SiswaID, req.SemesterID).
		Scan(&absensiRekap).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung rekap absensi rapor")
		return
	}

	filename := fmt.Sprintf("rapor_%d_sem%d_%d.pdf", req.SiswaID, req.SemesterID, time.Now().UnixMilli())
	outputDir := "./storage/rapor"
	if err := os.MkdirAll(outputDir, 0755); err != nil {
		utils.ResponseInternalError(c, "Gagal membuat direktori penyimpanan rapor")
		return
	}
	pdfPath := filepath.Join(outputDir, filename)

	if err := buatPDFRapor(pdfPath, siswa, semester, nilaiList, absensiRekap); err != nil {
		utils.ResponseInternalError(c, "Gagal membuat PDF rapor: "+err.Error())
		return
	}

	rapor := models.Rapor{
		SiswaID:    req.SiswaID,
		SemesterID: req.SemesterID,
		FilePath:   pdfPath,
		Status:     "published",
	}
	if err := config.DB.Create(&rapor).Error; err != nil {
		_ = os.Remove(pdfPath)
		utils.ResponseInternalError(c, "Gagal menyimpan record rapor")
		return
	}

	middlewares.SetAuditEntityID(c, rapor.ID)

	notifySiswaAndOrangTua(
		siswa.ID,
		models.NotifRapor,
		"📄",
		"Rapor Tersedia",
		fmt.Sprintf("Rapor %s untuk %s %s telah diterbitkan dan siap diunduh.", siswa.Nama, semester.TahunAjaran.Nama, semester.Nama),
		"/rapor",
		"/rapor-anak",
	)

	config.DB.Preload("Siswa.Kelas.Jurusan").Preload("Semester.TahunAjaran").First(&rapor, rapor.ID)
	utils.ResponseCreated(c, "Rapor berhasil digenerate", gin.H{
		"rapor":    rapor,
		"download": "/api/v1/rapor/" + strconv.Itoa(int(rapor.ID)) + "/download",
	})
}

func DownloadRapor(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var rapor models.Rapor
	if err := config.DB.First(&rapor, id).Error; err != nil {
		utils.ResponseNotFound(c, "Rapor tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canAccessSiswaData(claims, rapor.SiswaID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses untuk mengunduh rapor ini")
		return
	}
	if claims != nil && (claims.Role == models.RoleSiswa || claims.Role == models.RoleOrangTua) && rapor.Status != "published" {
		utils.ResponseNotFound(c, "Rapor belum dipublikasikan")
		return
	}

	if _, err := os.Stat(rapor.FilePath); os.IsNotExist(err) {
		utils.ResponseNotFound(c, "File rapor tidak ditemukan di server")
		return
	}

	c.Header("Content-Description", "File Transfer")
	c.Header("Content-Transfer-Encoding", "binary")
	c.Header("Content-Disposition", "attachment; filename="+filepath.Base(rapor.FilePath))
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Content-Type", "application/pdf")
	c.File(rapor.FilePath)
}

func GetRaporSaya(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	semID, hasSem, ok := utils.ParseUintQuery(c, "semester_id")
	if !ok {
		return
	}

	switch claims.Role {
	case models.RoleSiswa:
		siswa, err := getSiswaByUserID(claims.UserID)
		if err != nil {
			utils.ResponseNotFound(c, "Data siswa tidak ditemukan")
			return
		}
		q := config.DB.Preload("Semester.TahunAjaran").Preload("Siswa.Kelas.Jurusan").
			Where("siswa_id = ? AND status = ?", siswa.ID, "published")
		if hasSem {
			q = q.Where("semester_id = ?", semID)
		}
		var raporList []models.Rapor
		q.Order("created_at DESC").Find(&raporList)
		utils.ResponseOK(c, "Daftar rapor saya", raporList)

	case models.RoleOrangTua:
		siswa, ok := resolveOrangTuaTargetSiswa(c, claims.UserID)
		if !ok {
			return
		}
		q := config.DB.Preload("Semester.TahunAjaran").Preload("Siswa.Kelas.Jurusan").
			Where("siswa_id = ? AND status = ?", siswa.ID, "published")
		if hasSem {
			q = q.Where("semester_id = ?", semID)
		}
		var raporList []models.Rapor
		q.Order("created_at DESC").Find(&raporList)
		utils.ResponseOK(c, "Daftar rapor anak", raporList)

	default:
		utils.ResponseForbidden(c, "Role ini tidak memiliki rapor personal")
	}
}

func DeleteRapor(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var rapor models.Rapor
	if err := config.DB.Preload("Siswa").First(&rapor, id).Error; err != nil {
		utils.ResponseNotFound(c, "Rapor tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if claims != nil && claims.Role == models.RoleWaliKelas {
		if !isWaliKelasOfSiswa(claims.UserID, &rapor.Siswa) {
			utils.ResponseForbidden(c, "Anda hanya dapat mengarsipkan rapor siswa di kelas bimbingan Anda")
			return
		}
	}

	if err := config.DB.Model(&rapor).Update("status", "draft").Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengarsipkan rapor")
		return
	}

	middlewares.SetAuditEntityID(c, rapor.ID)
	utils.ResponseOK(c, "Rapor berhasil diarsipkan (status: draft)", nil)
}

// ── PDF Generator ─────────────────────────────────────────────

type AbsensiRekap struct {
	Hadir int64
	Izin  int64
	Sakit int64
	Alfa  int64
}

var bulanID = [...]string{
	"", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
	"Juli", "Agustus", "September", "Oktober", "November", "Desember",
}

func formatTanggalID(t time.Time) string {
	return fmt.Sprintf("%02d %s %d", t.Day(), bulanID[t.Month()], t.Year())
}

func truncateText(s string, maxLen int) string {
	runes := []rune(s)
	if len(runes) <= maxLen {
		return s
	}
	return string(runes[:maxLen-3]) + "..."
}

func buatPDFRapor(
	outputPath string,
	siswa models.Siswa,
	semester models.Semester,
	nilaiList []models.Nilai,
	absensi AbsensiRekap,
) error {
	pdf := gofpdf.New("P", "mm", "A4", "")
	tr := pdf.UnicodeTranslatorFromDescriptor("")
	pdf.AddPage()

	// Header
	pdf.SetFont("Arial", "B", 16)
	pdf.Cell(0, 10, tr("RAPOR HASIL BELAJAR SISWA"))
	pdf.Ln(6)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(0, 6, tr("Tahun Ajaran: "+semester.TahunAjaran.Nama+" - Semester "+semester.Nama))
	pdf.Ln(10)

	// Identitas Siswa
	pdf.SetFont("Arial", "B", 11)
	pdf.Cell(0, 6, tr("IDENTITAS SISWA"))
	pdf.Ln(6)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(40, 6, "Nama")
	pdf.Cell(5, 6, ":")
	pdf.Cell(0, 6, tr(siswa.Nama))
	pdf.Ln(5)
	pdf.Cell(40, 6, "NISN")
	pdf.Cell(5, 6, ":")
	pdf.Cell(0, 6, tr(siswa.NISN))
	pdf.Ln(5)
	if siswa.Kelas != nil {
		pdf.Cell(40, 6, "Kelas")
		pdf.Cell(5, 6, ":")
		pdf.Cell(0, 6, tr(siswa.Kelas.Nama))
		pdf.Ln(5)
	}
	pdf.Ln(5)

	// Tabel Nilai
	pdf.SetFont("Arial", "B", 11)
	pdf.Cell(0, 6, "DAFTAR NILAI")
	pdf.Ln(6)

	pdf.SetFont("Arial", "B", 9)
	pdf.SetFillColor(220, 220, 220)
	pdf.CellFormat(10, 7, "No", "1", 0, "C", true, 0, "")
	pdf.CellFormat(70, 7, "Mata Pelajaran", "1", 0, "C", true, 0, "")
	pdf.CellFormat(20, 7, "Harian", "1", 0, "C", true, 0, "")
	pdf.CellFormat(20, 7, "UTS", "1", 0, "C", true, 0, "")
	pdf.CellFormat(20, 7, "UAS", "1", 0, "C", true, 0, "")
	pdf.CellFormat(25, 7, "Akhir", "1", 0, "C", true, 0, "")
	pdf.CellFormat(25, 7, "Predikat", "1", 0, "C", true, 0, "")
	pdf.Ln(-1)

	pdf.SetFont("Arial", "", 9)
	totalNilai := 0.0
	for i, n := range nilaiList {
		pdf.CellFormat(10, 6, strconv.Itoa(i+1), "1", 0, "C", false, 0, "")
		pdf.CellFormat(70, 6, tr(truncateText(n.MataPelajaran.Nama, 36)), "1", 0, "L", false, 0, "")
		pdf.CellFormat(20, 6, fmt.Sprintf("%.1f", n.NilaiHarian), "1", 0, "C", false, 0, "")
		pdf.CellFormat(20, 6, fmt.Sprintf("%.1f", n.NilaiUTS), "1", 0, "C", false, 0, "")
		pdf.CellFormat(20, 6, fmt.Sprintf("%.1f", n.NilaiUAS), "1", 0, "C", false, 0, "")
		pdf.CellFormat(25, 6, fmt.Sprintf("%.2f", n.NilaiAkhir), "1", 0, "C", false, 0, "")
		pdf.CellFormat(25, 6, n.Predikat, "1", 0, "C", false, 0, "")
		pdf.Ln(-1)
		totalNilai += n.NilaiAkhir
	}

	rataRata := math.Round((totalNilai/float64(len(nilaiList)))*100) / 100
	pdf.SetFont("Arial", "B", 9)
	pdf.CellFormat(140, 6, "RATA-RATA", "1", 0, "R", false, 0, "")
	pdf.CellFormat(25, 6, fmt.Sprintf("%.2f", rataRata), "1", 0, "C", false, 0, "")
	pdf.CellFormat(25, 6, TentukanPredikat(rataRata), "1", 0, "C", false, 0, "")
	pdf.Ln(10)

	// Kehadiran
	pdf.SetFont("Arial", "B", 11)
	pdf.Cell(0, 6, "KEHADIRAN")
	pdf.Ln(6)
	pdf.SetFont("Arial", "", 10)
	pdf.Cell(40, 6, "Hadir")
	pdf.Cell(5, 6, ":")
	pdf.Cell(0, 6, fmt.Sprintf("%d hari", absensi.Hadir))
	pdf.Ln(5)
	pdf.Cell(40, 6, "Izin")
	pdf.Cell(5, 6, ":")
	pdf.Cell(0, 6, fmt.Sprintf("%d hari", absensi.Izin))
	pdf.Ln(5)
	pdf.Cell(40, 6, "Sakit")
	pdf.Cell(5, 6, ":")
	pdf.Cell(0, 6, fmt.Sprintf("%d hari", absensi.Sakit))
	pdf.Ln(5)
	pdf.Cell(40, 6, "Alfa")
	pdf.Cell(5, 6, ":")
	pdf.Cell(0, 6, fmt.Sprintf("%d hari", absensi.Alfa))
	pdf.Ln(15)

	// TTD
	pdf.SetFont("Arial", "", 9)
	pdf.Cell(100, 6, "")
	pdf.Cell(0, 6, tr("Dicetak pada "+formatTanggalID(time.Now().In(utils.AppLocation()))))
	pdf.Ln(5)
	pdf.Cell(100, 6, "Orang Tua / Wali")
	pdf.Cell(0, 6, "Wali Kelas")
	pdf.Ln(20)
	pdf.Cell(100, 6, "___________________")
	if siswa.Kelas != nil && siswa.Kelas.WaliKelas != nil {
		pdf.Cell(0, 6, tr(siswa.Kelas.WaliKelas.Nama))
	} else {
		pdf.Cell(0, 6, "___________________")
	}

	return pdf.OutputFileAndClose(outputPath)
}
