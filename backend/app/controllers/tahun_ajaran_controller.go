package controllers

import (
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── Tahun Ajaran ──────────────────────────────────────────────

func GetTahunAjaran(c *gin.Context) {
	var list []models.TahunAjaran
	if err := config.DB.Order("nama DESC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data tahun ajaran")
		return
	}
	utils.ResponseOK(c, "Daftar tahun ajaran", list)
}

func GetTahunAjaranByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ta models.TahunAjaran
	if err := config.DB.First(&ta, id).Error; err != nil {
		utils.ResponseNotFound(c, "Tahun ajaran tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail tahun ajaran", ta)
}

func CreateTahunAjaran(c *gin.Context) {
	var req struct {
		Nama    string `json:"nama" binding:"required,max=20"` // "2025/2026"
		IsAktif bool   `json:"is_aktif"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	nama := strings.TrimSpace(req.Nama)
	var existing models.TahunAjaran
	if err := config.DB.Where("nama = ?", nama).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Tahun ajaran sudah ada", nil)
		return
	}

	ta := models.TahunAjaran{Nama: nama, IsAktif: req.IsAktif}
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if req.IsAktif {
			if err := tx.Model(&models.TahunAjaran{}).Where("is_aktif = true").Update("is_aktif", false).Error; err != nil {
				return err
			}
		}
		return tx.Create(&ta).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat tahun ajaran")
		return
	}
	utils.ResponseCreated(c, "Tahun ajaran berhasil dibuat", ta)
}

func UpdateTahunAjaran(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ta models.TahunAjaran
	if err := config.DB.First(&ta, id).Error; err != nil {
		utils.ResponseNotFound(c, "Tahun ajaran tidak ditemukan")
		return
	}

	var req struct {
		Nama    string `json:"nama" binding:"omitempty,max=20"`
		IsAktif *bool  `json:"is_aktif"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.Nama != "" {
		nama := strings.TrimSpace(req.Nama)
		var existing models.TahunAjaran
		if err := config.DB.Where("nama = ? AND id != ?", nama, ta.ID).First(&existing).Error; err == nil {
			utils.ResponseBadRequest(c, "Nama tahun ajaran sudah digunakan", nil)
			return
		}
		ta.Nama = nama
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if req.IsAktif != nil {
			if *req.IsAktif {
				if err := tx.Model(&models.TahunAjaran{}).Where("id != ?", ta.ID).Update("is_aktif", false).Error; err != nil {
					return err
				}
			}
			ta.IsAktif = *req.IsAktif
		}
		return tx.Save(&ta).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate tahun ajaran")
		return
	}
	utils.ResponseOK(c, "Tahun ajaran berhasil diupdate", ta)
}

func DeleteTahunAjaran(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ta models.TahunAjaran
	if err := config.DB.First(&ta, id).Error; err != nil {
		utils.ResponseNotFound(c, "Tahun ajaran tidak ditemukan")
		return
	}

	var semCount, kelasCount int64
	config.DB.Model(&models.Semester{}).Where("tahun_ajaran_id = ?", ta.ID).Count(&semCount)
	config.DB.Model(&models.Kelas{}).Where("tahun_ajaran_id = ?", ta.ID).Count(&kelasCount)
	if semCount > 0 || kelasCount > 0 {
		utils.ResponseBadRequest(c, "Tahun ajaran masih digunakan oleh semester atau kelas, tidak bisa dihapus", nil)
		return
	}

	if err := config.DB.Delete(&ta).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus tahun ajaran")
		return
	}
	utils.ResponseOK(c, "Tahun ajaran berhasil dihapus", nil)
}

// ── Semester ──────────────────────────────────────────────────

func GetSemester(c *gin.Context) {
	taID, hasTaID, ok := utils.ParseUintQuery(c, "tahun_ajaran_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Semester{}).Preload("TahunAjaran")
	if hasTaID {
		query = query.Where("tahun_ajaran_id = ?", taID)
	}
	var list []models.Semester
	if err := query.Order("tahun_ajaran_id DESC, nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data semester")
		return
	}
	utils.ResponseOK(c, "Daftar semester", list)
}

func GetSemesterAktif(c *gin.Context) {
	var sem models.Semester
	if err := config.DB.Where("is_aktif = ?", true).Preload("TahunAjaran").First(&sem).Error; err != nil {
		utils.ResponseNotFound(c, "Semester aktif tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Semester aktif", sem)
}

func CreateSemester(c *gin.Context) {
	var req struct {
		TahunAjaranID uint   `json:"tahun_ajaran_id" binding:"required"`
		Nama          string `json:"nama" binding:"required,max=20"` // "Ganjil" / "Genap"
		IsAktif       bool   `json:"is_aktif"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var ta models.TahunAjaran
	if err := config.DB.First(&ta, req.TahunAjaranID).Error; err != nil {
		utils.ResponseBadRequest(c, "Tahun ajaran tidak ditemukan", nil)
		return
	}

	nama := strings.TrimSpace(req.Nama)
	var existing models.Semester
	if err := config.DB.Where("tahun_ajaran_id = ? AND nama = ?", req.TahunAjaranID, nama).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Semester sudah ada untuk tahun ajaran ini", nil)
		return
	}

	sem := models.Semester{TahunAjaranID: req.TahunAjaranID, Nama: nama, IsAktif: req.IsAktif}
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if req.IsAktif {
			if err := tx.Model(&models.Semester{}).Where("is_aktif = true").Update("is_aktif", false).Error; err != nil {
				return err
			}
		}
		return tx.Create(&sem).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat semester")
		return
	}

	config.DB.Preload("TahunAjaran").First(&sem, sem.ID)
	utils.ResponseCreated(c, "Semester berhasil dibuat", sem)
}

func UpdateSemester(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var sem models.Semester
	if err := config.DB.First(&sem, id).Error; err != nil {
		utils.ResponseNotFound(c, "Semester tidak ditemukan")
		return
	}

	var req struct {
		Nama    string `json:"nama" binding:"omitempty,max=20"`
		IsAktif *bool  `json:"is_aktif"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.Nama != "" {
		nama := strings.TrimSpace(req.Nama)
		var existing models.Semester
		if err := config.DB.Where("tahun_ajaran_id = ? AND nama = ? AND id != ?", sem.TahunAjaranID, nama, sem.ID).First(&existing).Error; err == nil {
			utils.ResponseBadRequest(c, "Nama semester sudah ada untuk tahun ajaran ini", nil)
			return
		}
		sem.Nama = nama
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if req.IsAktif != nil {
			if *req.IsAktif {
				if err := tx.Model(&models.Semester{}).Where("id != ?", sem.ID).Update("is_aktif", false).Error; err != nil {
					return err
				}
			}
			sem.IsAktif = *req.IsAktif
		}
		return tx.Save(&sem).Error
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate semester")
		return
	}

	config.DB.Preload("TahunAjaran").First(&sem, sem.ID)
	utils.ResponseOK(c, "Semester berhasil diupdate", sem)
}

func DeleteSemester(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var sem models.Semester
	if err := config.DB.First(&sem, id).Error; err != nil {
		utils.ResponseNotFound(c, "Semester tidak ditemukan")
		return
	}

	var jadwalCount, nilaiCount, raporCount int64
	config.DB.Model(&models.Jadwal{}).Where("semester_id = ?", sem.ID).Count(&jadwalCount)
	config.DB.Model(&models.Nilai{}).Where("semester_id = ?", sem.ID).Count(&nilaiCount)
	config.DB.Model(&models.Rapor{}).Where("semester_id = ?", sem.ID).Count(&raporCount)
	if jadwalCount > 0 || nilaiCount > 0 || raporCount > 0 {
		utils.ResponseBadRequest(c, "Semester masih digunakan oleh jadwal, nilai, atau rapor", nil)
		return
	}

	if err := config.DB.Delete(&sem).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus semester")
		return
	}
	utils.ResponseOK(c, "Semester berhasil dihapus", nil)
}
