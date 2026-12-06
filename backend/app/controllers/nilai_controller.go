package controllers

import (
	"fmt"
	"math"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── DTOs ──────────────────────────────────────────────────────

type InputNilaiRequest struct {
	SiswaID         uint    `json:"siswa_id" binding:"required"`
	MataPelajaranID uint    `json:"mata_pelajaran_id" binding:"required"`
	SemesterID      uint    `json:"semester_id" binding:"required"`
	NilaiHarian     float64 `json:"nilai_harian" binding:"min=0,max=100"`
	NilaiUTS        float64 `json:"nilai_uts" binding:"min=0,max=100"`
	NilaiUAS        float64 `json:"nilai_uas" binding:"min=0,max=100"`
}

// ── Handlers ──────────────────────────────────────────────────

func GetNilai(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)

	siswaID, hasSiswa, ok := utils.ParseUintQuery(c, "siswa_id")
	if !ok {
		return
	}
	mapelID, hasMapel, ok := utils.ParseUintQuery(c, "mata_pelajaran_id")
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

	query := config.DB.Model(&models.Nilai{}).
		Preload("Siswa.Kelas").
		Preload("MataPelajaran").
		Preload("Semester.TahunAjaran")

	// Batasi cakupan untuk siswa & orang tua (mencegah IDOR)
	if claims != nil {
		switch claims.Role {
		case models.RoleSiswa:
			siswa, err := getSiswaByUserID(claims.UserID)
			if err != nil {
				utils.ResponseOK(c, "Daftar nilai", []models.Nilai{})
				return
			}
			query = query.Where("nilais.siswa_id = ?", siswa.ID)
		case models.RoleOrangTua:
			ot, err := getOrangTuaByUserID(claims.UserID)
			if err != nil {
				utils.ResponseOK(c, "Daftar nilai", []models.Nilai{})
				return
			}
			var links []models.OrangTuaSiswa
			config.DB.Where("orang_tua_id = ?", ot.ID).Find(&links)
			if len(links) == 0 {
				utils.ResponseOK(c, "Daftar nilai", []models.Nilai{})
				return
			}
			allowedIDs := make([]uint, len(links))
			for i, l := range links {
				allowedIDs[i] = l.SiswaID
			}
			query = query.Where("nilais.siswa_id IN ?", allowedIDs)
		}
	}

	if hasSiswa {
		query = query.Where("nilais.siswa_id = ?", siswaID)
	}
	if hasMapel {
		query = query.Where("nilais.mata_pelajaran_id = ?", mapelID)
	}
	if hasSem {
		query = query.Where("nilais.semester_id = ?", semID)
	}
	if hasKelas {
		query = query.Joins("JOIN siswas ON siswas.id = nilais.siswa_id AND siswas.deleted_at IS NULL").
			Where("siswas.kelas_id = ?", kelasID)
	}

	var list []models.Nilai
	if err := query.Order("nilais.semester_id DESC, nilais.siswa_id ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data nilai")
		return
	}
	utils.ResponseOK(c, "Daftar nilai", list)
}

func GetNilaiByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var nilai models.Nilai
	err := config.DB.
		Preload("Siswa.Kelas").
		Preload("MataPelajaran").
		Preload("Semester.TahunAjaran").
		First(&nilai, id).Error
	if err != nil {
		utils.ResponseNotFound(c, "Data nilai tidak ditemukan")
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canAccessSiswaData(claims, nilai.SiswaID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke nilai ini")
		return
	}

	utils.ResponseOK(c, "Detail nilai", nilai)
}

func InputNilai(c *gin.Context) {
	var req InputNilaiRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var siswa models.Siswa
	if err := config.DB.First(&siswa, req.SiswaID).Error; err != nil {
		utils.ResponseBadRequest(c, "Siswa tidak ditemukan", nil)
		return
	}
	var mapel models.MataPelajaran
	if err := config.DB.First(&mapel, req.MataPelajaranID).Error; err != nil {
		utils.ResponseBadRequest(c, "Mata pelajaran tidak ditemukan", nil)
		return
	}
	var semester models.Semester
	if err := config.DB.First(&semester, req.SemesterID).Error; err != nil {
		utils.ResponseBadRequest(c, "Semester tidak ditemukan", nil)
		return
	}

	var existing models.Nilai
	err := config.DB.Where("siswa_id = ? AND mata_pelajaran_id = ? AND semester_id = ?",
		req.SiswaID, req.MataPelajaranID, req.SemesterID).First(&existing).Error
	if err == nil {
		utils.ResponseBadRequest(c, "Nilai untuk siswa, mapel, dan semester ini sudah ada. Gunakan PUT untuk update.", nil)
		return
	}

	nilaiAkhir := HitungNilaiAkhir(req.NilaiHarian, req.NilaiUTS, req.NilaiUAS)
	predikat := TentukanPredikat(nilaiAkhir)

	nilai := models.Nilai{
		SiswaID:         req.SiswaID,
		MataPelajaranID: req.MataPelajaranID,
		SemesterID:      req.SemesterID,
		NilaiHarian:     req.NilaiHarian,
		NilaiUTS:        req.NilaiUTS,
		NilaiUAS:        req.NilaiUAS,
		NilaiAkhir:      nilaiAkhir,
		Predikat:        predikat,
	}
	if err := config.DB.Create(&nilai).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan nilai")
		return
	}

	middlewares.SetAuditEntityID(c, nilai.ID)

	notifySiswaAndOrangTua(
		siswa.ID,
		models.NotifNilai,
		"📝",
		"Nilai Baru: "+mapel.Nama,
		fmt.Sprintf("Nilai %s untuk %s: %.2f (Predikat %s)", mapel.Nama, siswa.Nama, nilaiAkhir, predikat),
		"/nilai-saya",
		"/nilai-anak",
	)

	config.DB.Preload("Siswa").Preload("MataPelajaran").Preload("Semester").First(&nilai, nilai.ID)
	utils.ResponseCreated(c, "Nilai berhasil diinput", nilai)
}

func UpdateNilai(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var nilai models.Nilai
	if err := config.DB.Preload("Siswa").Preload("MataPelajaran").First(&nilai, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data nilai tidak ditemukan")
		return
	}

	var req struct {
		NilaiHarian *float64 `json:"nilai_harian" binding:"omitempty,min=0,max=100"`
		NilaiUTS    *float64 `json:"nilai_uts" binding:"omitempty,min=0,max=100"`
		NilaiUAS    *float64 `json:"nilai_uas" binding:"omitempty,min=0,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.NilaiHarian != nil {
		nilai.NilaiHarian = *req.NilaiHarian
	}
	if req.NilaiUTS != nil {
		nilai.NilaiUTS = *req.NilaiUTS
	}
	if req.NilaiUAS != nil {
		nilai.NilaiUAS = *req.NilaiUAS
	}

	nilai.NilaiAkhir = HitungNilaiAkhir(nilai.NilaiHarian, nilai.NilaiUTS, nilai.NilaiUAS)
	nilai.Predikat = TentukanPredikat(nilai.NilaiAkhir)

	if err := config.DB.Save(&nilai).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate nilai")
		return
	}

	middlewares.SetAuditEntityID(c, nilai.ID)

	notifySiswaAndOrangTua(
		nilai.SiswaID,
		models.NotifNilai,
		"📝",
		"Nilai Diperbarui: "+nilai.MataPelajaran.Nama,
		fmt.Sprintf("Nilai %s untuk %s diperbarui menjadi %.2f (Predikat %s)", nilai.MataPelajaran.Nama, nilai.Siswa.Nama, nilai.NilaiAkhir, nilai.Predikat),
		"/nilai-saya",
		"/nilai-anak",
	)

	config.DB.Preload("Siswa").Preload("MataPelajaran").Preload("Semester").First(&nilai, nilai.ID)
	utils.ResponseOK(c, "Nilai berhasil diupdate", nilai)
}

func DeleteNilai(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var nilai models.Nilai
	if err := config.DB.First(&nilai, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data nilai tidak ditemukan")
		return
	}
	if err := config.DB.Delete(&nilai).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus nilai")
		return
	}

	middlewares.SetAuditEntityID(c, nilai.ID)
	utils.ResponseOK(c, "Nilai berhasil dihapus", nil)
}

// ── Rekap & Personal ──────────────────────────────────────────

func buildNilaiSiswaResponse(c *gin.Context, siswaID, semesterID uint) {
	var siswa models.Siswa
	if err := config.DB.Preload("Kelas.Jurusan").First(&siswa, siswaID).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	var nilaiList []models.Nilai
	if err := config.DB.
		Preload("MataPelajaran").
		Where("siswa_id = ? AND semester_id = ?", siswaID, semesterID).
		Order("mata_pelajaran_id ASC").
		Find(&nilaiList).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil nilai siswa")
		return
	}

	total := 0.0
	for _, n := range nilaiList {
		total += n.NilaiAkhir
	}
	rataRata := 0.0
	predikatUmum := "-"
	if len(nilaiList) > 0 {
		rataRata = math.Round((total/float64(len(nilaiList)))*100) / 100
		predikatUmum = TentukanPredikat(rataRata)
	}

	utils.ResponseOK(c, "Daftar nilai siswa", gin.H{
		"siswa":         siswa,
		"nilai":         nilaiList,
		"total_mapel":   len(nilaiList),
		"rata_rata":     rataRata,
		"predikat_umum": predikatUmum,
	})
}

func GetNilaiSiswa(c *gin.Context) {
	siswaID, ok := utils.ParseUintParam(c, "siswa_id")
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

	claims := middlewares.GetCurrentUser(c)
	if !canAccessSiswaData(claims, siswaID) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke nilai siswa ini")
		return
	}

	buildNilaiSiswaResponse(c, siswaID, semesterID)
}

func GetNilaiSaya(c *gin.Context) {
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
		buildNilaiSiswaResponse(c, siswa.ID, semesterID)

	case models.RoleOrangTua:
		siswa, ok := resolveOrangTuaTargetSiswa(c, claims.UserID)
		if !ok {
			return
		}
		buildNilaiSiswaResponse(c, siswa.ID, semesterID)

	default:
		utils.ResponseForbidden(c, "Role ini tidak memiliki nilai personal")
	}
}

// ── Helper Functions ──────────────────────────────────────────

// HitungNilaiAkhir dengan bobot: Harian 40%, UTS 30%, UAS 30% (dibulatkan 2 desimal)
func HitungNilaiAkhir(harian, uts, uas float64) float64 {
	raw := (harian * 0.4) + (uts * 0.3) + (uas * 0.3)
	return math.Round(raw*100) / 100
}

// TentukanPredikat berdasarkan nilai akhir
func TentukanPredikat(nilaiAkhir float64) string {
	if nilaiAkhir >= 90 {
		return "A"
	} else if nilaiAkhir >= 80 {
		return "B"
	} else if nilaiAkhir >= 70 {
		return "C"
	} else if nilaiAkhir >= 60 {
		return "D"
	}
	return "E"
}
