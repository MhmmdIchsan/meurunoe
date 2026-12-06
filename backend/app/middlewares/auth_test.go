package middlewares

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/models"
	"sim-sekolah/utils"
)

func init() {
	gin.SetMode(gin.TestMode)
}

func TestAuthAndRoleMiddleware(t *testing.T) {
	t.Setenv("JWT_SECRET", "middleware-test-secret-key-32-chars")

	r := gin.New()
	r.GET("/admin-only", AuthMiddleware(), RoleMiddleware(models.RoleAdmin), func(c *gin.Context) {
		utils.ResponseOK(c, "ok", nil)
	})

	t.Run("tanpa header Authorization -> 401", func(t *testing.T) {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/admin-only", nil)
		r.ServeHTTP(w, req)
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("want 401, got %d", w.Code)
		}
	})

	t.Run("refresh token ditolak di AuthMiddleware -> 401", func(t *testing.T) {
		rt, _ := utils.GenerateRefreshToken(1)
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/admin-only", nil)
		req.Header.Set("Authorization", "Bearer "+rt)
		r.ServeHTTP(w, req)
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("want 401, got %d", w.Code)
		}
	})

	t.Run("role siswa akses endpoint admin -> 403", func(t *testing.T) {
		tok, _ := utils.GenerateToken(2, 5, "Siswa", "siswa@test.id", models.RoleSiswa)
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/admin-only", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		r.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("want 403, got %d", w.Code)
		}
	})

	t.Run("role admin akses endpoint admin -> 200", func(t *testing.T) {
		tok, _ := utils.GenerateToken(1, 1, "Admin", "admin@test.id", models.RoleAdmin)
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/admin-only", nil)
		req.Header.Set("Authorization", "Bearer "+tok)
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("want 200, got %d", w.Code)
		}
	})
}
