package controllers

import (
	"strings"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

var coreSystemRoles = map[string]bool{
	models.RoleAdmin:         true,
	models.RoleKepalaSekolah: true,
	models.RoleGuru:          true,
	models.RoleWaliKelas:     true,
	models.RoleSiswa:         true,
	models.RoleOrangTua:      true,
}

func GetRoles(c *gin.Context) {
	var roles []models.Role
	if err := config.DB.Order("id ASC").Find(&roles).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data role")
		return
	}
	utils.ResponseOK(c, "Daftar role", roles)
}

func GetRoleByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var role models.Role
	if err := config.DB.First(&role, id).Error; err != nil {
		utils.ResponseNotFound(c, "Role tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail role", role)
}

func CreateRole(c *gin.Context) {
	var req struct {
		Nama      string `json:"nama" binding:"required,min=3,max=50"`
		Deskripsi string `json:"deskripsi" binding:"max=255"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	nama := strings.TrimSpace(strings.ToLower(req.Nama))

	var existing models.Role
	if err := config.DB.Where("nama = ?", nama).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Nama role sudah digunakan", nil)
		return
	}

	role := models.Role{Nama: nama, Deskripsi: strings.TrimSpace(req.Deskripsi)}
	if err := config.DB.Create(&role).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal membuat role")
		return
	}

	utils.ResponseCreated(c, "Role berhasil dibuat", role)
}

func UpdateRole(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var role models.Role
	if err := config.DB.First(&role, id).Error; err != nil {
		utils.ResponseNotFound(c, "Role tidak ditemukan")
		return
	}

	var req struct {
		Nama      string  `json:"nama" binding:"omitempty,min=3,max=50"`
		Deskripsi *string `json:"deskripsi" binding:"omitempty,max=255"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	if req.Nama != "" {
		newNama := strings.TrimSpace(strings.ToLower(req.Nama))
		if coreSystemRoles[role.Nama] && newNama != role.Nama {
			utils.ResponseBadRequest(c, "Nama role bawaan sistem tidak dapat diubah", nil)
			return
		}
		if newNama != role.Nama {
			var existing models.Role
			if err := config.DB.Where("nama = ? AND id != ?", newNama, role.ID).First(&existing).Error; err == nil {
				utils.ResponseBadRequest(c, "Nama role sudah digunakan", nil)
				return
			}
			role.Nama = newNama
		}
	}
	if req.Deskripsi != nil {
		role.Deskripsi = strings.TrimSpace(*req.Deskripsi)
	}

	if err := config.DB.Save(&role).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengupdate role")
		return
	}

	utils.ResponseOK(c, "Role berhasil diupdate", role)
}

func DeleteRole(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var role models.Role
	if err := config.DB.First(&role, id).Error; err != nil {
		utils.ResponseNotFound(c, "Role tidak ditemukan")
		return
	}

	if coreSystemRoles[role.Nama] {
		utils.ResponseBadRequest(c, "Role bawaan sistem tidak dapat dihapus", nil)
		return
	}

	var count int64
	config.DB.Model(&models.User{}).Where("role_id = ?", role.ID).Count(&count)
	if count > 0 {
		utils.ResponseBadRequest(c, "Role masih digunakan oleh user, tidak bisa dihapus", nil)
		return
	}

	if err := config.DB.Delete(&role).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus role")
		return
	}

	utils.ResponseOK(c, "Role berhasil dihapus", nil)
}
