package controllers

import (
	"strings"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── Jurusan ───────────────────────────────────────────────────

func GetJurusan(c *gin.Context) {
	var list []models.Jurusan
	if err := config.DB.Order("nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data jurusan")
		return
	}
	utils.ResponseOK(c, "Daftar jurusan", list)
}

func GetJurusanByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var j models.Jurusan
	if err := config.DB.First(&j, id).Error; err != nil {
		utils.ResponseNotFound(c, "Jurusan tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail jurusan", j)
}

func CreateJurusan(c *gin.Context) {
	var req struct {
		Kode string `json:"kode" binding:"required,max=10"`
		Nama string `json:"nama" binding:"required,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	kode := strings.TrimSpace(strings.ToUpper(req.Kode))
	var existing models.Jurusan
	if err := config.DB.Where("kode = ?", kode).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Kode jurusan sudah digunakan", nil)
		return
	}

	j := models.Jurusan{Kode: kode, Nama: strings.TrimSpace(req.Nama)}
	if err := config.DB.Create(&j).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal membuat jurusan")
		return
	}
	utils.ResponseCreated(c, "Jurusan berhasil dibuat", j)
}

func UpdateJurusan(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var j models.Jurusan
	if err := config.DB.First(&j, id).Error; err != nil {
		utils.ResponseNotFound(c, "Jurusan tidak ditemukan")
		return
	}

	var req struct {
		Kode string `json:"kode" binding:"omitempty,max=10"`
		Nama string `json:"nama" binding:"omitempty,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.Kode != "" {
		kode := strings.TrimSpace(strings.ToUpper(req.Kode))
		var existing models.Jurusan
		if err := config.DB.Where("kode = ? AND id != ?", kode, j.ID).First(&existing).Error; err == nil {
			utils.ResponseBadRequest(c, "Kode jurusan sudah digunakan", nil)
			return
		}
		j.Kode = kode
	}
	if req.Nama != "" {
		j.Nama = strings.TrimSpace(req.Nama)
	}

	if err := config.DB.Save(&j).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate jurusan")
		return
	}
	utils.ResponseOK(c, "Jurusan berhasil diupdate", j)
}

func DeleteJurusan(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var j models.Jurusan
	if err := config.DB.First(&j, id).Error; err != nil {
		utils.ResponseNotFound(c, "Jurusan tidak ditemukan")
		return
	}

	var count int64
	config.DB.Model(&models.Kelas{}).Where("jurusan_id = ?", j.ID).Count(&count)
	if count > 0 {
		utils.ResponseBadRequest(c, "Jurusan masih memiliki kelas, tidak bisa dihapus", nil)
		return
	}

	if err := config.DB.Delete(&j).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus jurusan")
		return
	}
	utils.ResponseOK(c, "Jurusan berhasil dihapus", nil)
}

// ── Mata Pelajaran ────────────────────────────────────────────

func GetMataPelajaran(c *gin.Context) {
	query := config.DB.Model(&models.MataPelajaran{})
	if search := strings.TrimSpace(c.Query("search")); search != "" {
		query = query.Where("nama ILIKE ? OR kode ILIKE ?", "%"+search+"%", "%"+search+"%")
	}

	var list []models.MataPelajaran
	if err := query.Order("nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data mata pelajaran")
		return
	}
	utils.ResponseOK(c, "Daftar mata pelajaran", list)
}

func GetMataPelajaranByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var mp models.MataPelajaran
	if err := config.DB.First(&mp, id).Error; err != nil {
		utils.ResponseNotFound(c, "Mata pelajaran tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail mata pelajaran", mp)
}

func CreateMataPelajaran(c *gin.Context) {
	var req struct {
		Kode string   `json:"kode" binding:"required,max=20"`
		Nama string   `json:"nama" binding:"required,max=100"`
		KKM  *float64 `json:"kkm" binding:"omitempty,min=0,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	kode := strings.TrimSpace(strings.ToUpper(req.Kode))
	var existing models.MataPelajaran
	if err := config.DB.Where("kode = ?", kode).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Kode mata pelajaran sudah digunakan", nil)
		return
	}

	kkm := 75.0
	if req.KKM != nil {
		kkm = *req.KKM
	}

	mp := models.MataPelajaran{Kode: kode, Nama: strings.TrimSpace(req.Nama), KKM: kkm}
	if err := config.DB.Create(&mp).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal membuat mata pelajaran")
		return
	}
	utils.ResponseCreated(c, "Mata pelajaran berhasil dibuat", mp)
}

func UpdateMataPelajaran(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var mp models.MataPelajaran
	if err := config.DB.First(&mp, id).Error; err != nil {
		utils.ResponseNotFound(c, "Mata pelajaran tidak ditemukan")
		return
	}

	var req struct {
		Kode string   `json:"kode" binding:"omitempty,max=20"`
		Nama string   `json:"nama" binding:"omitempty,max=100"`
		KKM  *float64 `json:"kkm" binding:"omitempty,min=0,max=100"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.Kode != "" {
		kode := strings.TrimSpace(strings.ToUpper(req.Kode))
		var existing models.MataPelajaran
		if err := config.DB.Where("kode = ? AND id != ?", kode, mp.ID).First(&existing).Error; err == nil {
			utils.ResponseBadRequest(c, "Kode mata pelajaran sudah digunakan", nil)
			return
		}
		mp.Kode = kode
	}
	if req.Nama != "" {
		mp.Nama = strings.TrimSpace(req.Nama)
	}
	if req.KKM != nil {
		mp.KKM = *req.KKM
	}

	if err := config.DB.Save(&mp).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate mata pelajaran")
		return
	}
	utils.ResponseOK(c, "Mata pelajaran berhasil diupdate", mp)
}

func DeleteMataPelajaran(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var mp models.MataPelajaran
	if err := config.DB.First(&mp, id).Error; err != nil {
		utils.ResponseNotFound(c, "Mata pelajaran tidak ditemukan")
		return
	}

	var jadwalCount, nilaiCount int64
	config.DB.Model(&models.Jadwal{}).Where("mata_pelajaran_id = ?", mp.ID).Count(&jadwalCount)
	config.DB.Model(&models.Nilai{}).Where("mata_pelajaran_id = ?", mp.ID).Count(&nilaiCount)
	if jadwalCount > 0 || nilaiCount > 0 {
		utils.ResponseBadRequest(c, "Mata pelajaran masih digunakan di jadwal atau nilai", nil)
		return
	}

	if err := config.DB.Delete(&mp).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus mata pelajaran")
		return
	}
	utils.ResponseOK(c, "Mata pelajaran berhasil dihapus", nil)
}
