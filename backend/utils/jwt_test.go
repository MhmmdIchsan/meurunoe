package utils

import (
	"testing"
)

func TestValidateJWTConfig(t *testing.T) {
	t.Run("gagal jika JWT_SECRET kosong", func(t *testing.T) {
		t.Setenv("JWT_SECRET", "")
		t.Setenv("APP_ENV", "development")
		if err := ValidateJWTConfig(); err == nil {
			t.Fatal("diharapkan error ketika JWT_SECRET kosong")
		}
	})

	t.Run("gagal jika production dan secret terlalu pendek", func(t *testing.T) {
		t.Setenv("JWT_SECRET", "short-secret")
		t.Setenv("APP_ENV", "production")
		if err := ValidateJWTConfig(); err == nil {
			t.Fatal("diharapkan error ketika JWT_SECRET < 32 karakter di production")
		}
	})

	t.Run("sukses jika secret valid", func(t *testing.T) {
		t.Setenv("JWT_SECRET", "0123456789abcdef0123456789abcdef")
		t.Setenv("APP_ENV", "production")
		if err := ValidateJWTConfig(); err != nil {
			t.Fatalf("tidak diharapkan error: %v", err)
		}
	})
}

func TestAccessAndRefreshTokens(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret-key-minimal-32-chars-ok")

	accessToken, err := GenerateToken(42, 1, "Admin Test", "admin@test.id", "admin")
	if err != nil {
		t.Fatalf("GenerateToken gagal: %v", err)
	}

	claims, err := ValidateToken(accessToken)
	if err != nil {
		t.Fatalf("ValidateToken gagal: %v", err)
	}
	if claims.UserID != 42 || claims.Role != "admin" || claims.TokenType != TokenTypeAccess {
		t.Fatalf("claims tidak sesuai: %+v", claims)
	}

	// Access token tidak boleh diterima sebagai refresh token
	if _, err := ValidateRefreshToken(accessToken); err == nil {
		t.Fatal("access token seharusnya ditolak oleh ValidateRefreshToken")
	}

	refreshToken, err := GenerateRefreshToken(42)
	if err != nil {
		t.Fatalf("GenerateRefreshToken gagal: %v", err)
	}

	uid, err := ValidateRefreshToken(refreshToken)
	if err != nil || uid != 42 {
		t.Fatalf("ValidateRefreshToken gagal: uid=%d err=%v", uid, err)
	}

	// Refresh token tidak boleh diterima sebagai access token
	if _, err := ValidateToken(refreshToken); err == nil {
		t.Fatal("refresh token seharusnya ditolak oleh ValidateToken")
	}
}
