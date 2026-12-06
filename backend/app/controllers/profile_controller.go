package controllers

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"

	"github.com/gin-gonic/gin"
)

const maxFotoProfilSize int64 = 2 * 1024 * 1024 // 2 MB

// ── GET /profile ───────────────────────────────────────────────────────────
func GetProfile(c *gin.Context) {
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

	utils.ResponseOK(c, "Data profil", gin.H{
		"id":          user.ID,
		"nama":        user.Nama,
		"email":       user.Email,
		"telepon":     user.Telepon,
		"foto_profil": buildFotoURL(c, user.FotoProfil),
		"is_active":   user.IsActive,
		"last_login":  user.LastLogin,
		"created_at":  user.CreatedAt,
		"role": gin.H{
			"id":        user.Role.ID,
			"nama_role": user.Role.Nama,
		},
	})
}

// ── PUT /profile ───────────────────────────────────────────────────────────
func UpdateProfile(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	var req struct {
		Nama    string `json:"nama" binding:"required,min=2,max=100"`
		Telepon string `json:"telepon" binding:"max=20"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	var user models.User
	if err := config.DB.Preload("Role").First(&user, claims.UserID).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}

	nama := strings.TrimSpace(req.Nama)
	telepon := strings.TrimSpace(req.Telepon)

	updates := map[string]interface{}{
		"nama":    nama,
		"telepon": telepon,
	}
	if err := config.DB.Model(&user).Updates(updates).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal memperbarui profil")
		return
	}

	// Sinkronkan struct di memori agar response mengembalikan data terbaru
	user.Nama = nama
	user.Telepon = telepon

	utils.ResponseOK(c, "Profil berhasil diperbarui", gin.H{
		"id":          user.ID,
		"nama":        user.Nama,
		"email":       user.Email,
		"telepon":     user.Telepon,
		"foto_profil": buildFotoURL(c, user.FotoProfil),
		"role": gin.H{
			"id":        user.Role.ID,
			"nama_role": user.Role.Nama,
		},
	})
}

// ── POST /profile/foto ─────────────────────────────────────────────────────
func UploadFotoProfil(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	// Batasi body request sebelum multipart diproses di memori
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxFotoProfilSize+512*1024)

	file, header, err := c.Request.FormFile("foto")
	if err != nil {
		utils.ResponseBadRequest(c, "File tidak ditemukan atau melebihi batas ukuran (maks 2 MB)", err.Error())
		return
	}
	defer file.Close()

	ext, err := utils.ValidateUploadFile(header, utils.AllowedImageExts, maxFotoProfilSize)
	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	uploadDir := "uploads/foto-profil"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		utils.ResponseInternalError(c, "Gagal membuat direktori upload")
		return
	}

	var user models.User
	if err := config.DB.First(&user, claims.UserID).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}
	oldFotoPath := user.FotoProfil

	// Simpan file baru terlebih dahulu sebelum menghapus foto lama
	fileName := fmt.Sprintf("foto_%d_%d%s", claims.UserID, time.Now().UnixMilli(), ext)
	filePath := filepath.Join(uploadDir, fileName)

	if err := c.SaveUploadedFile(header, filePath); err != nil {
		utils.ResponseInternalError(c, "Gagal menyimpan file")
		return
	}

	if err := config.DB.Model(&user).Update("foto_profil", filePath).Error; err != nil {
		_ = os.Remove(filePath)
		utils.ResponseInternalError(c, "Gagal menyimpan path foto")
		return
	}

	// Hapus foto lama setelah DB berhasil diperbarui
	if oldFotoPath != "" && oldFotoPath != filePath {
		_ = os.Remove(strings.TrimPrefix(oldFotoPath, "/"))
	}

	utils.ResponseOK(c, "Foto profil berhasil diperbarui", gin.H{
		"foto_profil": buildFotoURL(c, filePath),
	})
}

// ── DELETE /profile/foto ───────────────────────────────────────────────────
func DeleteFotoProfil(c *gin.Context) {
	claims := middlewares.GetCurrentUser(c)
	if claims == nil {
		utils.ResponseUnauthorized(c, "Tidak terautentikasi")
		return
	}

	var user models.User
	if err := config.DB.First(&user, claims.UserID).Error; err != nil {
		utils.ResponseNotFound(c, "User tidak ditemukan")
		return
	}

	if user.FotoProfil == "" {
		utils.ResponseBadRequest(c, "Tidak ada foto profil untuk dihapus", nil)
		return
	}

	oldPath := strings.TrimPrefix(user.FotoProfil, "/")
	if err := config.DB.Model(&user).Update("foto_profil", "").Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus foto profil")
		return
	}
	_ = os.Remove(oldPath)

	utils.ResponseOK(c, "Foto profil dihapus", nil)
}

// ── Helper ─────────────────────────────────────────────────────────────────
func buildFotoURL(c *gin.Context, path string) string {
	if path == "" {
		return ""
	}
	if strings.HasPrefix(path, "http://") || strings.HasPrefix(path, "https://") {
		return path
	}
	cleanPath := strings.TrimPrefix(filepath.ToSlash(path), "/")
	if c == nil || c.Request == nil {
		return "/" + cleanPath
	}
	scheme := "http"
	if c.Request.TLS != nil || strings.EqualFold(c.GetHeader("X-Forwarded-Proto"), "https") {
		scheme = "https"
	}
	return fmt.Sprintf("%s://%s/%s", scheme, c.Request.Host, cleanPath)
}
