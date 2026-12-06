package controllers

import (
	"encoding/json"
	"fmt"
	"io"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

func GetOrangTua(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c, 20, 100)
	search := strings.TrimSpace(c.Query("search"))

	query := config.DB.Model(&models.OrangTua{}).
		Preload("User").
		Preload("Anak").
		Preload("Anak.Siswa.Kelas")

	if search != "" {
		query = query.Where("nama ILIKE ?", "%"+search+"%")
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung data orang tua")
		return
	}

	var list []models.OrangTua
	if err := query.Offset(offset).Limit(limit).Order("nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data orang tua")
		return
	}

	utils.ResponsePaginated(c, "Daftar orang tua", list, page, limit, total)
}

func GetOrangTuaByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ot models.OrangTua
	if err := config.DB.Preload("User").Preload("Anak.Siswa.Kelas.Jurusan").First(&ot, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data orang tua tidak ditemukan")
		return
	}

	utils.ResponseOK(c, "Detail orang tua", ot)
}

func GetAnakByOrangTuaID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ot models.OrangTua
	if err := config.DB.First(&ot, id).Error; err != nil {
		utils.ResponseNotFound(c, "Orang tua tidak ditemukan")
		return
	}

	var anakList []models.OrangTuaSiswa
	if err := config.DB.
		Preload("Siswa.Kelas.Jurusan").
		Where("orang_tua_id = ?", ot.ID).
		Find(&anakList).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil daftar anak")
		return
	}

	utils.ResponseOK(c, "Daftar anak", gin.H{
		"anak": anakList,
	})
}

func CreateOrangTua(c *gin.Context) {
	var req struct {
		UserID    *uint  `json:"user_id"`
		Email     string `json:"email" binding:"omitempty,email"`
		Password  string `json:"password" binding:"omitempty,min=8"`
		Nama      string `json:"nama" binding:"required,min=3,max=100"`
		Telepon   string `json:"telepon" binding:"max=20"`
		Pekerjaan string `json:"pekerjaan" binding:"max=100"`
		Alamat    string `json:"alamat"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.UserID == nil && (strings.TrimSpace(req.Email) == "" || req.Password == "") {
		utils.ResponseBadRequest(c, "Email & password (min 8 karakter) wajib diisi, atau pilih user yang sudah ada", nil)
		return
	}

	var roleOT models.Role
	if err := config.DB.Where("nama = ?", models.RoleOrangTua).First(&roleOT).Error; err != nil {
		utils.ResponseInternalError(c, "Role orang tua tidak ditemukan")
		return
	}

	var ot models.OrangTua
	err := config.DB.Transaction(func(tx *gorm.DB) error {
		var userID uint
		nama := strings.TrimSpace(req.Nama)
		email := strings.TrimSpace(strings.ToLower(req.Email))

		if req.UserID != nil {
			var user models.User
			if err := tx.Preload("Role").First(&user, *req.UserID).Error; err != nil {
				return fmt.Errorf("user tidak ditemukan")
			}
			if user.RoleID != roleOT.ID {
				return fmt.Errorf("user yang dipilih bukan role orang tua")
			}
			var existing models.OrangTua
			if err := tx.Where("user_id = ?", user.ID).First(&existing).Error; err == nil {
				return fmt.Errorf("user ini sudah memiliki data orang tua")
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
			var count int64
			tx.Unscoped().Model(&models.User{}).Where("LOWER(email) = ?", email).Count(&count)
			if count > 0 {
				return fmt.Errorf("email sudah digunakan")
			}
			user := models.User{
				RoleID:   roleOT.ID,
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

		ot = models.OrangTua{
			UserID:    userID,
			Nama:      nama,
			Telepon:   strings.TrimSpace(req.Telepon),
			Pekerjaan: strings.TrimSpace(req.Pekerjaan),
			Alamat:    strings.TrimSpace(req.Alamat),
		}
		return tx.Create(&ot).Error
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, ot.ID)
	config.DB.Preload("User").First(&ot, ot.ID)
	utils.ResponseCreated(c, "Orang tua berhasil didaftarkan", ot)
}

func UpdateOrangTua(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ot models.OrangTua
	if err := config.DB.First(&ot, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data orang tua tidak ditemukan")
		return
	}

	var req struct {
		Nama      string  `json:"nama" binding:"omitempty,min=3,max=100"`
		Telepon   *string `json:"telepon" binding:"omitempty,max=20"`
		Pekerjaan *string `json:"pekerjaan" binding:"omitempty,max=100"`
		Alamat    *string `json:"alamat"`
		Email     string  `json:"email" binding:"omitempty,email"`
		IsActive  *bool   `json:"is_active"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		otUpdates := map[string]interface{}{}
		if req.Nama != "" {
			otUpdates["nama"] = strings.TrimSpace(req.Nama)
		}
		if req.Telepon != nil {
			otUpdates["telepon"] = strings.TrimSpace(*req.Telepon)
		}
		if req.Pekerjaan != nil {
			otUpdates["pekerjaan"] = strings.TrimSpace(*req.Pekerjaan)
		}
		if req.Alamat != nil {
			otUpdates["alamat"] = strings.TrimSpace(*req.Alamat)
		}
		if len(otUpdates) > 0 {
			if err := tx.Model(&ot).Updates(otUpdates).Error; err != nil {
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
			if err := tx.Unscoped().Where("LOWER(email) = ? AND id != ?", email, ot.UserID).First(&existing).Error; err == nil {
				return fmt.Errorf("email sudah digunakan user lain")
			}
			userUpdates["email"] = email
		}
		if req.IsActive != nil {
			userUpdates["is_active"] = *req.IsActive
		}
		if len(userUpdates) > 0 {
			return tx.Model(&models.User{}).Where("id = ?", ot.UserID).Updates(userUpdates).Error
		}
		return nil
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, ot.ID)
	config.DB.Preload("User").First(&ot, ot.ID)
	utils.ResponseOK(c, "Data orang tua berhasil diupdate", ot)
}

func DeleteOrangTua(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ot models.OrangTua
	if err := config.DB.First(&ot, id).Error; err != nil {
		utils.ResponseNotFound(c, "Data orang tua tidak ditemukan")
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("orang_tua_id = ?", ot.ID).Delete(&models.OrangTuaSiswa{}).Error; err != nil {
			return err
		}
		if err := tx.Delete(&ot).Error; err != nil {
			return err
		}
		return tx.Model(&models.User{}).Where("id = ?", ot.UserID).Update("is_active", false).Error
	}); err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus data orang tua")
		return
	}

	middlewares.SetAuditEntityID(c, ot.ID)
	utils.ResponseOK(c, "Data orang tua berhasil dihapus", nil)
}

func GetAnakByOrangTua(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	var ot models.OrangTua
	if err := config.DB.Where("user_id = ?", claims.UserID).First(&ot).Error; err != nil {
		utils.ResponseNotFound(c, "Data orang tua tidak ditemukan")
		return
	}

	var anakList []models.OrangTuaSiswa
	config.DB.
		Preload("Siswa.Kelas.Jurusan").
		Preload("Siswa.User").
		Where("orang_tua_id = ?", ot.ID).
		Order("id ASC").
		Find(&anakList)

	siswaList := make([]map[string]interface{}, 0, len(anakList))
	for _, anak := range anakList {
		if anak.Siswa.ID == 0 {
			continue
		}
		siswaList = append(siswaList, map[string]interface{}{
			"id":       anak.Siswa.ID,
			"nama":     anak.Siswa.Nama,
			"nisn":     anak.Siswa.NISN,
			"hubungan": anak.Hubungan,
			"kelas":    anak.Siswa.Kelas,
		})
	}

	utils.ResponseOK(c, "Daftar anak", gin.H{
		"siswa": siswaList,
	})
}

func normalizeHubungan(raw string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "", "wali":
		return "Wali", true
	case "ayah":
		return "Ayah", true
	case "ibu":
		return "Ibu", true
	default:
		return "", false
	}
}

func AssignSiswa(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var ot models.OrangTua
	if err := config.DB.First(&ot, id).Error; err != nil {
		utils.ResponseNotFound(c, "Orang tua tidak ditemukan")
		return
	}

	// Batasi pembacaan body (maks 1 MB)
	bodyBytes, err := io.ReadAll(io.LimitReader(c.Request.Body, 1<<20))
	if err != nil {
		utils.ResponseBadRequest(c, "Gagal membaca request body", nil)
		return
	}

	var rawPayload struct {
		Assignments *[]struct {
			SiswaID  uint   `json:"siswa_id"`
			Hubungan string `json:"hubungan"`
		} `json:"assignments"`
		SiswaIDs *[]uint `json:"siswa_ids"`
	}
	if err := json.Unmarshal(bodyBytes, &rawPayload); err != nil {
		utils.ResponseBadRequest(c, "Format JSON tidak valid", err.Error())
		return
	}
	if rawPayload.Assignments == nil && rawPayload.SiswaIDs == nil {
		utils.ResponseBadRequest(c, "Field assignments atau siswa_ids wajib dikirim", nil)
		return
	}

	seen := map[uint]bool{}
	siswaAssignments := make([]models.OrangTuaSiswa, 0)

	if rawPayload.Assignments != nil {
		for _, assign := range *rawPayload.Assignments {
			if assign.SiswaID == 0 || seen[assign.SiswaID] {
				continue
			}
			hub, valid := normalizeHubungan(assign.Hubungan)
			if !valid {
				utils.ResponseBadRequest(c, "Hubungan harus berupa Ayah, Ibu, atau Wali", nil)
				return
			}
			seen[assign.SiswaID] = true
			siswaAssignments = append(siswaAssignments, models.OrangTuaSiswa{
				OrangTuaID: ot.ID,
				SiswaID:    assign.SiswaID,
				Hubungan:   hub,
			})
		}
	} else if rawPayload.SiswaIDs != nil {
		for _, siswaID := range *rawPayload.SiswaIDs {
			if siswaID == 0 || seen[siswaID] {
				continue
			}
			seen[siswaID] = true
			siswaAssignments = append(siswaAssignments, models.OrangTuaSiswa{
				OrangTuaID: ot.ID,
				SiswaID:    siswaID,
				Hubungan:   "Wali",
			})
		}
	}

	// Validasi semua siswa_id benar-benar ada
	if len(siswaAssignments) > 0 {
		ids := make([]uint, 0, len(siswaAssignments))
		for _, a := range siswaAssignments {
			ids = append(ids, a.SiswaID)
		}
		var count int64
		config.DB.Model(&models.Siswa{}).Where("id IN ?", ids).Count(&count)
		if int(count) != len(ids) {
			utils.ResponseBadRequest(c, "Terdapat siswa_id yang tidak ditemukan", nil)
			return
		}
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("orang_tua_id = ?", ot.ID).Delete(&models.OrangTuaSiswa{}).Error; err != nil {
			return err
		}
		for i := range siswaAssignments {
			if err := tx.Create(&siswaAssignments[i]).Error; err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan relasi siswa")
		return
	}

	middlewares.SetAuditEntityID(c, ot.ID)
	utils.ResponseOK(c, "Siswa berhasil di-assign", gin.H{
		"total": len(siswaAssignments),
	})
}
