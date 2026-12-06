package middlewares

import (
	"log"
	"strconv"

	"sim-sekolah/app/models"
	"sim-sekolah/config"

	"github.com/gin-gonic/gin"
)

const AuditEntityIDKey = "auditEntityID"

// SetAuditEntityID dapat dipanggil controller untuk mencatat entity_id pada ActivityLog
func SetAuditEntityID(c *gin.Context, id uint) {
	if id > 0 {
		c.Set(AuditEntityIDKey, id)
	}
}

// ActivityLogger mencatat aktivitas user secara otomatis
func ActivityLogger(action, entity string) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()

		// Hanya log setelah request berhasil (2xx)
		if c.Writer.Status() >= 200 && c.Writer.Status() < 300 {
			claims := GetCurrentUser(c)
			if claims == nil || config.DB == nil {
				return
			}

			var entityID *uint
			if rawID, ok := c.Get(AuditEntityIDKey); ok {
				if uid, ok2 := rawID.(uint); ok2 && uid > 0 {
					entityID = &uid
				}
			} else if paramID := c.Param("id"); paramID != "" {
				if parsed, err := strconv.ParseUint(paramID, 10, 64); err == nil && parsed > 0 {
					uid := uint(parsed)
					entityID = &uid
				}
			}

			entry := models.ActivityLog{
				UserID:    claims.UserID,
				Action:    action,
				Entity:    entity,
				EntityID:  entityID,
				IPAddress: c.ClientIP(),
				UserAgent: c.Request.UserAgent(),
			}
			// Fire and forget — jangan blok response, namun catat error jika gagal
			go func(item models.ActivityLog) {
				if err := config.DB.Create(&item).Error; err != nil {
					log.Printf("⚠️  Gagal mencatat activity log (%s %s): %v", item.Action, item.Entity, err)
				}
			}(entry)
		}
	}
}
