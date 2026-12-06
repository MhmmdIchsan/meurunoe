package controllers

import (
	"strings"
	"time"

	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"

	"github.com/gin-gonic/gin"
)

// ── Request DTOs ───────────────────────────────────────────────

type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=6"`
}

func formatAuthUser(c *gin.Context, user models.User) gin.H {
	return gin.H{
		"id":          user.ID,
		"nama":        user.Nama,
		"email":       user.Email,
		"telepon":     user.Telepon,
		"foto_profil": buildFotoURL(c, user.FotoProfil),
		"is_active":   user.IsActive,
		"last_login":  user.LastLogin,
		"role": gin.H{
			"id":        user.Role.ID,
			"nama_role": user.Role.Nama,
		},
	}
}

// ── Handlers ───────────────────────────────────────────────────

// Login godoc
// @Summary Login pengguna
// @Tags Auth
// @Accept json
// @Produce json
// @Router /auth/login [post]
func Login(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	email := strings.TrimSpace(strings.ToLower(req.Email))

	var user models.User
	if err := config.DB.Preload("Role").Where("LOWER(email) = ?", email).First(&user).Error; err != nil {
		utils.ResponseUnauthorized(c, "Email atau password salah")
		return
	}

	if !user.IsActive {
		utils.ResponseUnauthorized(c, "Akun Anda sedang dinonaktifkan. Hubungi admin.")
		return
	}

	if !user.CheckPassword(req.Password) {
		utils.ResponseUnauthorized(c, "Email atau password salah")
		return
	}

	token, err := utils.GenerateToken(user.ID, user.RoleID, user.Nama, user.Email, user.Role.Nama)
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat access token")
		return
	}

	refreshToken, err := utils.GenerateRefreshToken(user.ID)
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat refresh token")
		return
	}

	now := time.Now()
	user.LastLogin = &now
	config.DB.Model(&user).Update("last_login", now)

	utils.ResponseOK(c, "Login berhasil", gin.H{
		"token":         token,
		"refresh_token": refreshToken,
		"user":          formatAuthUser(c, user),
	})
}

// RefreshToken godoc
// @Summary Perbarui access token menggunakan refresh token
// @Tags Auth
// @Accept json
// @Produce json
// @Router /auth/refresh [post]
func RefreshToken(c *gin.Context) {
	var req struct {
		RefreshToken string `json:"refresh_token" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Refresh token wajib diisi", err.Error())
		return
	}

	userID, err := utils.ValidateRefreshToken(req.RefreshToken)
	if err != nil {
		utils.ResponseUnauthorized(c, "Refresh token tidak valid atau sudah kadaluarsa")
		return
	}

	var user models.User
	if err := config.DB.Preload("Role").First(&user, userID).Error; err != nil || !user.IsActive {
		utils.ResponseUnauthorized(c, "Akun tidak aktif atau tidak ditemukan")
		return
	}

	token, err := utils.GenerateToken(user.ID, user.RoleID, user.Nama, user.Email, user.Role.Nama)
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat access token baru")
		return
	}

	newRefreshToken, err := utils.GenerateRefreshToken(user.ID)
	if err != nil {
		utils.ResponseInternalError(c, "Gagal membuat refresh token baru")
		return
	}

	utils.ResponseOK(c, "Token berhasil diperbarui", gin.H{
		"token":         token,
		"refresh_token": newRefreshToken,
		"user":          formatAuthUser(c, user),
	})
}

// Me godoc
// @Summary Ambil data pengguna yang sedang login
// @Tags Auth
// @Security BearerAuth
// @Produce json
// @Router /auth/me [get]
func Me(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	var user models.User
	if err := config.DB.Preload("Role").First(&user, claims.UserID).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}

	utils.ResponseOK(c, "Data pengguna", formatAuthUser(c, user))
}

// ChangePassword godoc
// @Summary Ganti password pengguna yang sedang login
// @Tags Auth
// @Security BearerAuth
// @Accept json
// @Produce json
// @Router /auth/change-password [put]
func ChangePassword(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	var req struct {
		PasswordLama string `json:"password_lama" binding:"required"`
		PasswordBaru string `json:"password_baru" binding:"required,min=8"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var user models.User
	if err := config.DB.First(&user, claims.UserID).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}

	if !user.CheckPassword(req.PasswordLama) {
		utils.ResponseBadRequest(c, "Password lama salah", nil)
		return
	}

	if err := user.HashPassword(req.PasswordBaru); err != nil {
		utils.ResponseInternalError(c, "Gagal memproses password")
		return
	}

	// Simpan langsung (bypass BeforeCreate hook)
	if err := config.DB.Model(&user).Update("password", user.Password).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan password baru")
		return
	}

	utils.ResponseOK(c, "Password berhasil diubah", nil)
}
