package controllers

import (
	"fmt"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── DTOs ──────────────────────────────────────────────────────

type CreateSiswaRequest struct {
	UserID       *uint  `json:"user_id"`
	Email        string `json:"email" binding:"omitempty,email"`
	Password     string `json:"password" binding:"omitempty,min=8"`
	NISN         string `json:"nisn" binding:"required,max=20"`
	NIS          string `json:"nis" binding:"max=20"`
	Nama         string `json:"nama" binding:"required,min=3,max=100"`
	JenisKelamin string `json:"jenis_kelamin" binding:"oneof=L P ''"`
	TanggalLahir string `json:"tanggal_lahir"` // format "2006-01-02"
	Alamat       string `json:"alamat"`
	KelasID      *uint  `json:"kelas_id"`
}

type UpdateSiswaRequest struct {
	NISN         string  `json:"nisn" binding:"omitempty,max=20"`
	NIS          *string `json:"nis" binding:"omitempty,max=20"`
	Nama         string  `json:"nama" binding:"omitempty,min=3,max=100"`
	JenisKelamin string  `json:"jenis_kelamin" binding:"omitempty,oneof=L P"`
	TanggalLahir string  `json:"tanggal_lahir"`
	Alamat       *string `json:"alamat"`
	KelasID      *uint   `json:"kelas_id"`
	Email        string  `json:"email" binding:"omitempty,email"`
	IsActive     *bool   `json:"is_active"`
}

// ── Handlers ──────────────────────────────────────────────────

func GetSiswa(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c, 15, 100)
	search := strings.TrimSpace(c.Query("search"))

	kelasID, hasKelasID, ok := utils.ParseUintQuery(c, "kelas_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Siswa{}).
		Preload("User").
		Preload("Kelas.Jurusan")

	if search != "" {
		query = query.Where("nama ILIKE ? OR nisn ILIKE ? OR nis ILIKE ?",
			"%"+search+"%", "%"+search+"%", "%"+search+"%")
	}
	if hasKelasID {
		query = query.Where("kelas_id = ?", kelasID)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung data siswa")
		return
	}

	var list []models.Siswa
	if err := query.Offset(offset).Limit(limit).Order("nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data siswa")
		return
	}

	utils.ResponsePaginated(c, "Daftar siswa", list, page, limit, total)
}

func GetSiswaByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if !canAccessSiswaData(claims, id) {
		utils.ResponseForbidden(c, "Anda tidak memiliki akses ke data siswa ini")
		return
	}

	var siswa models.Siswa
	if err := config.DB.
		Preload("User").
		Preload("Kelas.Jurusan").
		Preload("Kelas.WaliKelas").
		First(&siswa, id).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	var orangTuaList []models.OrangTuaSiswa
	config.DB.Preload("OrangTua.User").Where("siswa_id = ?", siswa.ID).Find(&orangTuaList)

	utils.ResponseOK(c, "Detail siswa", gin.H{
		"siswa":     siswa,
		"orang_tua": orangTuaList,
	})
}

func CreateSiswa(c *gin.Context) {
	var req CreateSiswaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.UserID == nil && (strings.TrimSpace(req.Email) == "" || req.Password == "") {
		utils.ResponseBadRequest(c, "Email & password (min 8 karakter) wajib diisi, atau pilih user yang sudah ada", nil)
		return
	}

	nisn := strings.TrimSpace(req.NISN)
	var existingSiswa models.Siswa
	if err := config.DB.Unscoped().Where("nisn = ?", nisn).First(&existingSiswa).Error; err == nil {
		utils.ResponseBadRequest(c, "NISN sudah terdaftar", nil)
		return
	}

	nisPtr := strPtrOrNil(req.NIS)
	if nisPtr != nil {
		if err := config.DB.Unscoped().Where("nis = ?", *nisPtr).First(&existingSiswa).Error; err == nil {
			utils.ResponseBadRequest(c, "NIS sudah terdaftar", nil)
			return
		}
	}

	if req.KelasID != nil && *req.KelasID > 0 {
		var kelas models.Kelas
		if err := config.DB.First(&kelas, *req.KelasID).Error; err != nil {
			utils.ResponseBadRequest(c, "Kelas tidak ditemukan", nil)
			return
		}
	}

	var roleSiswa models.Role
	if err := config.DB.Where("nama = ?", models.RoleSiswa).First(&roleSiswa).Error; err != nil {
		utils.ResponseInternalError(c, "Role siswa tidak ditemukan")
		return
	}

	var tanggalLahir *time.Time
	if strings.TrimSpace(req.TanggalLahir) != "" {
		t, err := time.Parse("2006-01-02", strings.TrimSpace(req.TanggalLahir))
		if err != nil {
			utils.ResponseBadRequest(c, "Format tanggal lahir tidak valid (gunakan YYYY-MM-DD)", nil)
			return
		}
		tanggalLahir = &t
	}

	var siswa models.Siswa
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var userID uint
		nama := strings.TrimSpace(req.Nama)
		email := strings.TrimSpace(strings.ToLower(req.Email))

		if req.UserID != nil {
			var user models.User
			if err := tx.Preload("Role").First(&user, *req.UserID).Error; err != nil {
				return fmt.Errorf("user tidak ditemukan")
			}
			if user.RoleID != roleSiswa.ID {
				return fmt.Errorf("user yang dipilih bukan role siswa")
			}
			var existing models.Siswa
			if err := tx.Unscoped().Where("user_id = ?", user.ID).First(&existing).Error; err == nil {
				return fmt.Errorf("user ini sudah memiliki data siswa")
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
				RoleID:   roleSiswa.ID,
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

		kelasID := req.KelasID
		if kelasID != nil && *kelasID == 0 {
			kelasID = nil
		}

		siswa = models.Siswa{
			UserID:       userID,
			NISN:         nisn,
			NIS:          nisPtr,
			Nama:         nama,
			JenisKelamin: req.JenisKelamin,
			TanggalLahir: tanggalLahir,
			Alamat:       strings.TrimSpace(req.Alamat),
			KelasID:      kelasID,
		}
		return tx.Create(&siswa).Error
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, siswa.ID)
	config.DB.Preload("User").Preload("Kelas.Jurusan").First(&siswa, siswa.ID)
	utils.ResponseCreated(c, "Siswa berhasil didaftarkan", siswa)
}

func UpdateSiswa(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var siswa models.Siswa
	if err := config.DB.Preload("User").First(&siswa, id).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	var req UpdateSiswaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	// Validasi tanggal lahir di luar transaksi agar menghasilkan 400
	var parsedTglLahir *time.Time
	if strings.TrimSpace(req.TanggalLahir) != "" {
		t, err := time.Parse("2006-01-02", strings.TrimSpace(req.TanggalLahir))
		if err != nil {
			utils.ResponseBadRequest(c, "Format tanggal lahir tidak valid (gunakan YYYY-MM-DD)", nil)
			return
		}
		parsedTglLahir = &t
	}

	if req.KelasID != nil && *req.KelasID > 0 {
		var kelas models.Kelas
		if err := config.DB.First(&kelas, *req.KelasID).Error; err != nil {
			utils.ResponseBadRequest(c, "Kelas tidak ditemukan", nil)
			return
		}
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		siswaUpdates := map[string]interface{}{}
		if req.NISN != "" {
			nisn := strings.TrimSpace(req.NISN)
			var existing models.Siswa
			if err := tx.Unscoped().Where("nisn = ? AND id != ?", nisn, siswa.ID).First(&existing).Error; err == nil {
				return fmt.Errorf("NISN sudah digunakan siswa lain")
			}
			siswaUpdates["nisn"] = nisn
		}
		if req.NIS != nil {
			nisPtr := strPtrOrNil(*req.NIS)
			if nisPtr != nil {
				var existing models.Siswa
				if err := tx.Unscoped().Where("nis = ? AND id != ?", *nisPtr, siswa.ID).First(&existing).Error; err == nil {
					return fmt.Errorf("NIS sudah digunakan siswa lain")
				}
			}
			siswaUpdates["nis"] = nisPtr
		}
		if req.Nama != "" {
			siswaUpdates["nama"] = strings.TrimSpace(req.Nama)
		}
		if req.JenisKelamin != "" {
			siswaUpdates["jenis_kelamin"] = req.JenisKelamin
		}
		if req.Alamat != nil {
			siswaUpdates["alamat"] = strings.TrimSpace(*req.Alamat)
		}
		if req.KelasID != nil {
			if *req.KelasID == 0 {
				siswaUpdates["kelas_id"] = nil
			} else {
				siswaUpdates["kelas_id"] = *req.KelasID
			}
		}
		if parsedTglLahir != nil {
			siswaUpdates["tanggal_lahir"] = parsedTglLahir
		}
		if len(siswaUpdates) > 0 {
			if err := tx.Model(&siswa).Updates(siswaUpdates).Error; err != nil {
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
			if err := tx.Unscoped().Where("LOWER(email) = ? AND id != ?", email, siswa.UserID).First(&existing).Error; err == nil {
				return fmt.Errorf("email sudah digunakan user lain")
			}
			userUpdates["email"] = email
		}
		if req.IsActive != nil {
			userUpdates["is_active"] = *req.IsActive
		}
		if len(userUpdates) > 0 {
			return tx.Model(&models.User{}).Where("id = ?", siswa.UserID).Updates(userUpdates).Error
		}
		return nil
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, siswa.ID)
	config.DB.Preload("User").Preload("Kelas.Jurusan").First(&siswa, siswa.ID)
	utils.ResponseOK(c, "Data siswa berhasil diupdate", siswa)
}

func PindahKelas(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var siswa models.Siswa
	if err := config.DB.First(&siswa, id).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	var req struct {
		KelasID uint   `json:"kelas_id" binding:"required"`
		Alasan  string `json:"alasan"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var kelas models.Kelas
	if err := config.DB.Preload("Jurusan").First(&kelas, req.KelasID).Error; err != nil {
		utils.ResponseBadRequest(c, "Kelas tujuan tidak ditemukan", nil)
		return
	}

	if err := config.DB.Model(&siswa).Update("kelas_id", req.KelasID).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal memindahkan kelas siswa")
		return
	}

	middlewares.SetAuditEntityID(c, siswa.ID)
	config.DB.Preload("User").Preload("Kelas.Jurusan").First(&siswa, siswa.ID)
	utils.ResponseOK(c, "Siswa berhasil dipindah ke kelas "+kelas.Nama, siswa)
}

func DeleteSiswa(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var siswa models.Siswa
	if err := config.DB.First(&siswa, id).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&siswa).Error; err != nil {
			return err
		}
		return tx.Model(&models.User{}).Where("id = ?", siswa.UserID).Update("is_active", false).Error
	}); err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus data siswa")
		return
	}

	middlewares.SetAuditEntityID(c, siswa.ID)
	utils.ResponseOK(c, "Data siswa berhasil dihapus", nil)
}

func LinkOrangTuaSiswa(c *gin.Context) {
	siswaID, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var siswa models.Siswa
	if err := config.DB.First(&siswa, siswaID).Error; err != nil {
		utils.ResponseNotFound(c, "Siswa tidak ditemukan")
		return
	}

	var req struct {
		OrangTuaID uint   `json:"orang_tua_id" binding:"required"`
		Hubungan   string `json:"hubungan" binding:"required,oneof=Ayah Ibu Wali"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var ot models.OrangTua
	if err := config.DB.First(&ot, req.OrangTuaID).Error; err != nil {
		utils.ResponseBadRequest(c, "Data orang tua tidak ditemukan", nil)
		return
	}

	var existing models.OrangTuaSiswa
	if err := config.DB.Where("orang_tua_id = ? AND siswa_id = ?", req.OrangTuaID, siswaID).
		First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Relasi orang tua – siswa sudah ada", nil)
		return
	}

	link := models.OrangTuaSiswa{
		OrangTuaID: req.OrangTuaID,
		SiswaID:    siswaID,
		Hubungan:   req.Hubungan,
	}
	if err := config.DB.Create(&link).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghubungkan orang tua dengan siswa")
		return
	}
	utils.ResponseCreated(c, "Orang tua berhasil dihubungkan", link)
}
