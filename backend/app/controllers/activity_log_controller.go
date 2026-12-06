package controllers

import (
	"strings"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// GetActivityLogs mengembalikan riwayat audit log (Admin only, paginated & filterable)
func GetActivityLogs(c *gin.Context) {
	page, limit, offset := utils.ParsePagination(c, 20, 100)

	userID, hasUserID, ok := utils.ParseUintQuery(c, "user_id")
	if !ok {
		return
	}

	action := strings.TrimSpace(c.Query("action"))
	entity := strings.TrimSpace(c.Query("entity"))
	search := strings.TrimSpace(c.Query("search"))

	query := config.DB.Model(&models.ActivityLog{}).Preload("User.Role")

	if hasUserID {
		query = query.Where("activity_logs.user_id = ?", userID)
	}
	if action != "" {
		query = query.Where("activity_logs.action = ?", strings.ToUpper(action))
	}
	if entity != "" {
		query = query.Where("activity_logs.entity = ?", strings.ToLower(entity))
	}
	if search != "" {
		query = query.Joins("LEFT JOIN users ON users.id = activity_logs.user_id").
			Where("users.nama ILIKE ? OR users.email ILIKE ? OR activity_logs.action ILIKE ? OR activity_logs.entity ILIKE ?",
				"%"+search+"%", "%"+search+"%", "%"+search+"%", "%"+search+"%")
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal menghitung data activity log")
		return
	}

	var logs []models.ActivityLog
	if err := query.Offset(offset).Limit(limit).Order("activity_logs.created_at DESC").Find(&logs).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data activity log")
		return
	}

	utils.ResponsePaginated(c, "Daftar activity log", logs, page, limit, total)
}
