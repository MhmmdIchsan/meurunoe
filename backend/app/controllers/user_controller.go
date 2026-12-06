package controllers

import (
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// ── DTOs ───────────────────────────────────────────────────────

type CreateUserRequest struct {
	RoleID   uint   `json:"role_id" binding:"required"`
	Nama     string `json:"nama" binding:"required,min=3,max=100"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8"`
}

type UpdateUserRequest struct {
	RoleID   uint   `json:"role_id"`
	Nama     string `json:"nama" binding:"omitempty,min=3,max=100"`
	Email    string `json:"email" binding:"omitempty,email"`
	Password string `json:"password" binding:"omitempty,min=8"`
	IsActive *bool  `json:"is_active"`
}

// ── Handlers ───────────────────────────────────────────────────

func GetUsers(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c, 10, 100)
	search := strings.TrimSpace(c.Query("search"))

	roleID, hasRoleID, ok := utils.ParseUintQuery(c, "role_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.User{}).Preload("Role")

	if search != "" {
		query = query.Where("nama ILIKE ? OR email ILIKE ?", "%"+search+"%", "%"+search+"%")
	}
	if hasRoleID {
		query = query.Where("role_id = ?", roleID)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung data user")
		return
	}

	var users []models.User
	if err := query.Offset(offset).Limit(limit).Order("created_at DESC").Find(&users).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data user")
		return
	}

	utils.ResponsePaginated(c, "Daftar user", users, page, limit, total)
}

func GetUserByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var user models.User
	if err := config.DB.Preload("Role").First(&user, id).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail user", user)
}

func CreateUser(c *gin.Context) {
	var req CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))

	var existing models.User
	if err := config.DB.Unscoped().Where("LOWER(email) = ?", email).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Email sudah digunakan", nil)
		return
	}

	var role models.Role
	if err := config.DB.First(&role, req.RoleID).Error; err != nil {
		utils.ResponseBadRequest(c, "Role tidak ditemukan", nil)
		return
	}

	user := models.User{
		RoleID:   req.RoleID,
		Nama:     strings.TrimSpace(req.Nama),
		Email:    email,
		Password: req.Password, // akan di-hash oleh BeforeCreate hook
		IsActive: true,
	}

	if err := config.DB.Create(&user).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal membuat user")
		return
	}

	middlewares.SetAuditEntityID(c, user.ID)
	config.DB.Preload("Role").First(&user, user.ID)
	utils.ResponseCreated(c, "User berhasil dibuat", user)
}

func UpdateUser(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}

	var req UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	claims := middlewares.GetCurrentUser(c)

	updates := map[string]interface{}{}
	if req.Nama != "" {
		updates["nama"] = strings.TrimSpace(req.Nama)
	}
	if req.Email != "" {
		email := strings.TrimSpace(strings.ToLower(req.Email))
		if email != strings.ToLower(user.Email) {
			var existing models.User
			if err := config.DB.Unscoped().Where("LOWER(email) = ? AND id != ?", email, user.ID).First(&existing).Error; err == nil {
				utils.ResponseBadRequest(c, "Email sudah digunakan user lain", nil)
				return
			}
			updates["email"] = email
		}
	}
	if req.RoleID != 0 {
		var role models.Role
		if err := config.DB.First(&role, req.RoleID).Error; err != nil {
			utils.ResponseBadRequest(c, "Role tidak ditemukan", nil)
			return
		}
		if claims != nil && claims.UserID == user.ID && role.Nama != models.RoleAdmin {
			utils.ResponseBadRequest(c, "Anda tidak dapat menurunkan role akun Anda sendiri", nil)
			return
		}
		updates["role_id"] = req.RoleID
	}
	if req.IsActive != nil {
		if claims != nil && claims.UserID == user.ID && !*req.IsActive {
			utils.ResponseBadRequest(c, "Anda tidak dapat menonaktifkan akun Anda sendiri", nil)
			return
		}
		updates["is_active"] = *req.IsActive
	}
	if req.Password != "" {
		tmp := models.User{}
		if err := tmp.HashPassword(req.Password); err != nil {
			utils.ResponseInternalError(c, "Gagal memproses password")
			return
		}
		updates["password"] = tmp.Password
	}

	if len(updates) > 0 {
		if err := config.DB.Model(&user).Updates(updates).Error; err != nil {
			utils.ResponseInternalError(c, "Gagal mengupdate user")
			return
		}
	}

	middlewares.SetAuditEntityID(c, user.ID)
	config.DB.Preload("Role").First(&user, user.ID)
	utils.ResponseOK(c, "User berhasil diupdate", user)
}

func DeleteUser(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	claims := middlewares.GetCurrentUser(c)
	if claims != nil && claims.UserID == id {
		utils.ResponseBadRequest(c, "Anda tidak dapat menghapus akun Anda sendiri", nil)
		return
	}

	var user models.User
	if err := config.DB.First(&user, id).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&user).Update("is_active", false).Error; err != nil {
			return err
		}
		return tx.Delete(&user).Error
	}); err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus user")
		return
	}

	middlewares.SetAuditEntityID(c, user.ID)
	utils.ResponseOK(c, "User berhasil dihapus", nil)
}
