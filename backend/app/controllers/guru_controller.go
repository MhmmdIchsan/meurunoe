package controllers

import (
	"fmt"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── DTOs ──────────────────────────────────────────────────────

type CreateGuruRequest struct {
	UserID       *uint  `json:"user_id"`
	Email        string `json:"email" binding:"omitempty,email"`
	Password     string `json:"password" binding:"omitempty,min=8"`
	NIP          string `json:"nip" binding:"max=30"`
	Nama         string `json:"nama" binding:"required,min=3,max=100"`
	JenisKelamin string `json:"jenis_kelamin" binding:"oneof=L P ''"`
	Alamat       string `json:"alamat"`
	Telepon      string `json:"telepon" binding:"max=20"`
}

type UpdateGuruRequest struct {
	NIP          *string `json:"nip" binding:"omitempty,max=30"`
	Nama         string  `json:"nama" binding:"omitempty,min=3,max=100"`
	JenisKelamin string  `json:"jenis_kelamin" binding:"omitempty,oneof=L P"`
	Alamat       *string `json:"alamat"`
	Telepon      *string `json:"telepon" binding:"omitempty,max=20"`
	Email        string  `json:"email" binding:"omitempty,email"`
	IsActive     *bool   `json:"is_active"`
}

// ── Handlers ──────────────────────────────────────────────────

func GetGuru(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c, 10, 100)
	search := strings.TrimSpace(c.Query("search"))

	query := config.DB.Model(&models.Guru{}).Preload("User.Role")
	if search != "" {
		query = query.Where("nama ILIKE ? OR nip ILIKE ?", "%"+search+"%", "%"+search+"%")
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung data guru")
		return
	}

	var list []models.Guru
	if err := query.Offset(offset).Limit(limit).Order("nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data guru")
		return
	}

	utils.ResponsePaginated(c, "Daftar guru", list, page, limit, total)
}

func GetGuruByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var guru models.Guru
	if err := config.DB.Preload("User.Role").First(&guru, id).Error; err != nil {
		utils.ResponseNotFound(c, "Guru tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail guru", guru)
}

func CreateGuru(c *gin.Context) {
	var req CreateGuruRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.UserID == nil && (strings.TrimSpace(req.Email) == "" || req.Password == "") {
		utils.ResponseBadRequest(c, "Email & password (min 8 karakter) wajib diisi, atau pilih user yang sudah ada", nil)
		return
	}

	nipPtr := strPtrOrNil(req.NIP)
	if nipPtr != nil {
		var existingGuru models.Guru
		if err := config.DB.Unscoped().Where("nip = ?", *nipPtr).First(&existingGuru).Error; err == nil {
			utils.ResponseBadRequest(c, "NIP sudah digunakan", nil)
			return
		}
	}

	var roleGuru models.Role
	if err := config.DB.Where("nama = ?", models.RoleGuru).First(&roleGuru).Error; err != nil {
		utils.ResponseInternalError(c, "Role guru tidak ditemukan")
		return
	}

	var guru models.Guru
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var userID uint
		nama := strings.TrimSpace(req.Nama)
		email := strings.TrimSpace(strings.ToLower(req.Email))

		if req.UserID != nil {
			var user models.User
			if err := tx.Preload("Role").First(&user, *req.UserID).Error; err != nil {
				return fmt.Errorf("user tidak ditemukan")
			}
			if user.RoleID != roleGuru.ID {
				return fmt.Errorf("user yang dipilih bukan role guru")
			}
			var existing models.Guru
			if err := tx.Unscoped().Where("user_id = ?", user.ID).First(&existing).Error; err == nil {
				return fmt.Errorf("user ini sudah memiliki data guru")
			}
			updates := map[string]interface{}{}
			if nama != "" {
				updates["nama"] = nama
			}
			if email != "" && email != strings.ToLower(user.Email) {
				var existingEmail models.User
				if err := tx.Unscoped().Where("LOWER(email) = ? AND id != ?", email, user.ID).First(&existingEmail).Error; err == nil {
					return fmt.Errorf("email sudah digunakan")
				}
				updates["email"] = email
			}
			if len(updates) > 0 {
				if err := tx.Model(&user).Updates(updates).Error; err != nil {
					return err
				}
			}
			userID = user.ID
		} else {
			var existingUser models.User
			if err := tx.Unscoped().Where("LOWER(email) = ?", email).First(&existingUser).Error; err == nil {
				return fmt.Errorf("email sudah digunakan")
			}
			user := models.User{
				RoleID:   roleGuru.ID,
				Nama:     nama,
				Email:    email,
				Password: req.Password,
				IsActive: true,
			}
			if err := tx.Create(&user).Error; err != nil {
				return err
			}
			userID = user.ID
		}

		guru = models.Guru{
			UserID:       userID,
			NIP:          nipPtr,
			Nama:         nama,
			JenisKelamin: req.JenisKelamin,
			Alamat:       strings.TrimSpace(req.Alamat),
			Telepon:      strings.TrimSpace(req.Telepon),
		}
		return tx.Create(&guru).Error
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, guru.ID)
	config.DB.Preload("User.Role").First(&guru, guru.ID)
	utils.ResponseCreated(c, "Guru berhasil ditambahkan", guru)
}

func UpdateGuru(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var guru models.Guru
	if err := config.DB.Preload("User").First(&guru, id).Error; err != nil {
		utils.ResponseNotFound(c, "Guru tidak ditemukan")
		return
	}

	var req UpdateGuruRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		guruUpdates := map[string]interface{}{}
		if req.NIP != nil {
			nipPtr := strPtrOrNil(*req.NIP)
			if nipPtr != nil {
				var existing models.Guru
				if err := tx.Unscoped().Where("nip = ? AND id != ?", *nipPtr, guru.ID).First(&existing).Error; err == nil {
					return fmt.Errorf("NIP sudah digunakan guru lain")
				}
			}
			guruUpdates["nip"] = nipPtr
		}
		if req.Nama != "" {
			guruUpdates["nama"] = strings.TrimSpace(req.Nama)
		}
		if req.JenisKelamin != "" {
			guruUpdates["jenis_kelamin"] = req.JenisKelamin
		}
		if req.Alamat != nil {
			guruUpdates["alamat"] = strings.TrimSpace(*req.Alamat)
		}
		if req.Telepon != nil {
			guruUpdates["telepon"] = strings.TrimSpace(*req.Telepon)
		}
		if len(guruUpdates) > 0 {
			if err := tx.Model(&guru).Updates(guruUpdates).Error; err != nil {
				return err
			}
		}

		userUpdates := map[string]interface{}{}
		if req.Nama != "" {
			userUpdates["nama"] = strings.TrimSpace(req.Nama)
		}
		if req.Email != "" {
			email := strings.TrimSpace(strings.ToLower(req.Email))
			var existing models.User
			if err := tx.Unscoped().Where("LOWER(email) = ? AND id != ?", email, guru.UserID).First(&existing).Error; err == nil {
				return fmt.Errorf("email sudah digunakan user lain")
			}
			userUpdates["email"] = email
		}
		if req.IsActive != nil {
			userUpdates["is_active"] = *req.IsActive
		}
		if len(userUpdates) > 0 {
			return tx.Model(&models.User{}).Where("id = ?", guru.UserID).Updates(userUpdates).Error
		}
		return nil
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, guru.ID)
	config.DB.Preload("User.Role").First(&guru, guru.ID)
	utils.ResponseOK(c, "Data guru berhasil diupdate", guru)
}

func DeleteGuru(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var guru models.Guru
	if err := config.DB.First(&guru, id).Error; err != nil {
		utils.ResponseNotFound(c, "Guru tidak ditemukan")
		return
	}

	var kelasCount int64
	config.DB.Model(&models.Kelas{}).Where("wali_kelas_id = ?", guru.ID).Count(&kelasCount)
	if kelasCount > 0 {
		utils.ResponseBadRequest(c, "Guru masih menjadi wali kelas, lepaskan dulu dari kelas sebelum menghapus", nil)
		return
	}

	var jadwalCount int64
	config.DB.Model(&models.Jadwal{}).Where("guru_id = ?", guru.ID).Count(&jadwalCount)
	if jadwalCount > 0 {
		utils.ResponseBadRequest(c, "Guru masih memiliki jadwal mengajar, hapus atau alihkan jadwal terlebih dahulu", nil)
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&guru).Error; err != nil {
			return err
		}
		return tx.Model(&models.User{}).Where("id = ?", guru.UserID).Update("is_active", false).Error
	}); err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus data guru")
		return
	}

	middlewares.SetAuditEntityID(c, guru.ID)
	utils.ResponseOK(c, "Data guru berhasil dihapus", nil)
}
