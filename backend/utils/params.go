package utils

import (
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// MaxUploadSizeDefault adalah batas ukuran file upload tugas & materi (10 MB)
const MaxUploadSizeDefault int64 = 10 * 1024 * 1024

// AllowedDocExts daftar ekstensi aman untuk upload tugas & materi e-learning
var AllowedDocExts = map[string]bool{
	".pdf":  true,
	".doc":  true,
	".docx": true,
	".ppt":  true,
	".pptx": true,
	".xls":  true,
	".xlsx": true,
	".zip":  true,
	".jpg":  true,
	".jpeg": true,
	".png":  true,
}

// AllowedImageExts daftar ekstensi aman untuk foto profil
var AllowedImageExts = map[string]bool{
	".jpg":  true,
	".jpeg": true,
	".png":  true,
	".webp": true,
}

var (
	hhmmRegex     = regexp.MustCompile(`^([01]\d|2[0-3]):([0-5]\d)$`)
	safeNameRegex = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)
)

// ParseUintParam mem-parsing path param ID sebagai uint positif.
// Mengirim HTTP 400 secara otomatis bila tidak valid.
func ParseUintParam(c *gin.Context, param string) (uint, bool) {
	raw := strings.TrimSpace(c.Param(param))
	id, err := strconv.ParseUint(raw, 10, 64)
	if err != nil || id == 0 {
		ResponseBadRequest(c, fmt.Sprintf("Parameter %s harus berupa angka positif yang valid", param), nil)
		return 0, false
	}
	return uint(id), true
}

// ParseUintQuery mem-parsing query param opsional sebagai uint positif.
// Mengembalikan (val, present, ok). Jika present && !ok, sudah mengirim HTTP 400.
func ParseUintQuery(c *gin.Context, key string) (uint, bool, bool) {
	raw := strings.TrimSpace(c.Query(key))
	if raw == "" {
		return 0, false, true
	}
	id, err := strconv.ParseUint(raw, 10, 64)
	if err != nil || id == 0 {
		ResponseBadRequest(c, fmt.Sprintf("Query parameter %s harus berupa angka positif yang valid", key), nil)
		return 0, true, false
	}
	return uint(id), true, true
}

// ParsePagination mem-parsing query page & limit secara aman (mencegah divide-by-zero & limit berlebih).
func ParsePagination(c *gin.Context, defaultLimit, maxLimit int) (page, limit, offset int) {
	if defaultLimit <= 0 {
		defaultLimit = 10
	}
	if maxLimit <= 0 {
		maxLimit = 100
	}

	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil || page < 1 {
		page = 1
	}

	limit, err = strconv.Atoi(c.DefaultQuery("limit", strconv.Itoa(defaultLimit)))
	if err != nil || limit < 1 {
		limit = defaultLimit
	}
	if limit > maxLimit {
		limit = maxLimit
	}

	offset = (page - 1) * limit
	return page, limit, offset
}

// IsValidHHMM memvalidasi format jam ketat HH:MM (00:00 - 23:59).
func IsValidHHMM(s string) bool {
	return hhmmRegex.MatchString(strings.TrimSpace(s))
}

// AppLocation mengembalikan timezone aplikasi dari env DB_TIMEZONE (default Asia/Jakarta).
func AppLocation() *time.Location {
	tz := strings.TrimSpace(os.Getenv("DB_TIMEZONE"))
	if tz == "" {
		tz = "Asia/Jakarta"
	}
	loc, err := time.LoadLocation(tz)
	if err != nil {
		return time.FixedZone("WIB", 7*3600)
	}
	return loc
}

// SanitizeFilename membersihkan nama file dari karakter path traversal & karakter berbahaya.
func SanitizeFilename(name string) string {
	base := filepath.Base(name)
	clean := safeNameRegex.ReplaceAllString(base, "_")
	clean = strings.Trim(clean, "._-")
	if clean == "" {
		return "file"
	}
	if len(clean) > 100 {
		ext := filepath.Ext(clean)
		clean = clean[:100-len(ext)] + ext
	}
	return clean
}

// ValidateUploadFile memeriksa ukuran, ekstensi whitelist, dan magic bytes file upload.
func ValidateUploadFile(header *multipart.FileHeader, allowedExts map[string]bool, maxSize int64) (string, error) {
	if header == nil {
		return "", errors.New("file wajib diunggah")
	}
	if header.Size <= 0 {
		return "", errors.New("file tidak boleh kosong")
	}
	if header.Size > maxSize {
		return "", fmt.Errorf("ukuran file melebihi batas maksimal %d MB", maxSize/(1024*1024))
	}

	ext := strings.ToLower(filepath.Ext(header.Filename))
	if !allowedExts[ext] {
		return "", fmt.Errorf("tipe file %q tidak diizinkan", ext)
	}

	f, err := header.Open()
	if err != nil {
		return "", errors.New("gagal membaca file unggahan")
	}
	defer f.Close()

	buf := make([]byte, 512)
	n, err := f.Read(buf)
	if err != nil && !errors.Is(err, io.EOF) {
		return "", errors.New("gagal memeriksa konten file")
	}

	mimeType := strings.ToLower(http.DetectContentType(buf[:n]))
	// Tolak HTML/XML/SVG/script untuk mencegah Stored XSS
	if strings.Contains(mimeType, "text/html") ||
		strings.Contains(mimeType, "image/svg") ||
		strings.Contains(mimeType, "javascript") {
		return "", errors.New("konten file berbahaya tidak diizinkan")
	}

	// Validasi khusus gambar
	if ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".webp" {
		if !strings.HasPrefix(mimeType, "image/") {
			return "", errors.New("file bukan gambar yang valid")
		}
	}

	// Validasi khusus PDF
	if ext == ".pdf" && !strings.HasPrefix(mimeType, "application/pdf") {
		return "", errors.New("file bukan dokumen PDF yang valid")
	}

	return ext, nil
}
