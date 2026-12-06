package utils

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const (
	TokenTypeAccess  = "access"
	TokenTypeRefresh = "refresh"
)

type JWTClaims struct {
	UserID    uint   `json:"user_id"`
	RoleID    uint   `json:"role_id"`
	Nama      string `json:"nama"`
	Email     string `json:"email"`
	Role      string `json:"role"`
	TokenType string `json:"token_type"`
	jwt.RegisteredClaims
}

// ValidateJWTConfig memastikan JWT_SECRET tersedia sebelum server mulai melayani request.
func ValidateJWTConfig() error {
	secret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if secret == "" {
		return errors.New("JWT_SECRET wajib diatur di environment variable (.env)")
	}
	if os.Getenv("APP_ENV") == "production" && len(secret) < 32 {
		return errors.New("JWT_SECRET di production harus minimal 32 karakter")
	}
	return nil
}

func getJWTSecret() ([]byte, error) {
	secret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if secret == "" {
		return nil, errors.New("JWT_SECRET belum dikonfigurasi")
	}
	return []byte(secret), nil
}

// GenerateToken membuat JWT access token (berlaku 24 jam)
func GenerateToken(userID, roleID uint, nama, email, role string) (string, error) {
	secret, err := getJWTSecret()
	if err != nil {
		return "", err
	}

	expHours := 24
	claims := JWTClaims{
		UserID:    userID,
		RoleID:    roleID,
		Nama:      nama,
		Email:     email,
		Role:      role,
		TokenType: TokenTypeAccess,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   fmt.Sprintf("%d", userID),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Duration(expHours) * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			Issuer:    "sim-sekolah",
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(secret)
}

// GenerateRefreshToken membuat refresh token (berlaku 7 hari)
func GenerateRefreshToken(userID uint) (string, error) {
	secret, err := getJWTSecret()
	if err != nil {
		return "", err
	}

	claims := JWTClaims{
		UserID:    userID,
		TokenType: TokenTypeRefresh,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   fmt.Sprintf("%d", userID),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(7 * 24 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			Issuer:    "sim-sekolah",
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(secret)
}

// ValidateToken memvalidasi dan mengurai JWT access token
func ValidateToken(tokenString string) (*JWTClaims, error) {
	secret, err := getJWTSecret()
	if err != nil {
		return nil, err
	}

	token, err := jwt.ParseWithClaims(tokenString, &JWTClaims{}, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("metode signing tidak valid")
		}
		return secret, nil
	})
	if err != nil {
		return nil, err
	}

	claims, ok := token.Claims.(*JWTClaims)
	if !ok || !token.Valid {
		return nil, errors.New("token tidak valid")
	}
	if claims.TokenType != TokenTypeAccess {
		return nil, errors.New("jenis token tidak valid untuk akses API")
	}

	return claims, nil
}

// ValidateRefreshToken memvalidasi JWT refresh token dan mengembalikan userID
func ValidateRefreshToken(tokenString string) (uint, error) {
	secret, err := getJWTSecret()
	if err != nil {
		return 0, err
	}

	token, err := jwt.ParseWithClaims(tokenString, &JWTClaims{}, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("metode signing tidak valid")
		}
		return secret, nil
	})
	if err != nil {
		return 0, err
	}

	claims, ok := token.Claims.(*JWTClaims)
	if !ok || !token.Valid {
		return 0, errors.New("refresh token tidak valid")
	}
	if claims.TokenType != TokenTypeRefresh {
		return 0, errors.New("token bukan refresh token")
	}

	if claims.UserID > 0 {
		return claims.UserID, nil
	}
	subID, err := strconv.ParseUint(claims.Subject, 10, 64)
	if err != nil || subID == 0 {
		return 0, errors.New("subject refresh token tidak valid")
	}
	return uint(subID), nil
}
