package utils

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func init() {
	gin.SetMode(gin.TestMode)
}

func TestParseUintParam_BlocksSQLInjection(t *testing.T) {
	cases := []struct {
		name   string
		raw    string
		wantOK bool
		wantID uint
	}{
		{"valid numeric", "15", true, 15},
		{"sql injection OR", "1 OR 1=1", false, 0},
		{"sql injection semicolon", "1; DROP TABLE users;--", false, 0},
		{"zero", "0", false, 0},
		{"negative", "-3", false, 0},
		{"non-numeric", "abc", false, 0},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Params = gin.Params{{Key: "id", Value: tc.raw}}

			id, ok := ParseUintParam(c, "id")
			if ok != tc.wantOK || id != tc.wantID {
				t.Fatalf("ParseUintParam(%q) = (%d, %v), want (%d, %v)", tc.raw, id, ok, tc.wantID, tc.wantOK)
			}
			if !tc.wantOK && w.Code != http.StatusBadRequest {
				t.Fatalf("diharapkan status 400, dapat %d", w.Code)
			}
		})
	}
}

func TestParsePagination_PreventsDivideByZero(t *testing.T) {
	cases := []struct {
		query     string
		wantPage  int
		wantLimit int
	}{
		{"", 1, 10},
		{"?page=0&limit=0", 1, 10},
		{"?page=-2&limit=-5", 1, 10},
		{"?page=abc&limit=xyz", 1, 10},
		{"?page=3&limit=500", 3, 100},
		{"?page=2&limit=25", 2, 25},
	}

	for _, tc := range cases {
		t.Run(tc.query, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = httptest.NewRequest(http.MethodGet, "/test"+tc.query, nil)

			page, limit, offset := ParsePagination(c, 10, 100)
			if page != tc.wantPage || limit != tc.wantLimit {
				t.Fatalf("ParsePagination(%q) = (page=%d, limit=%d), want (page=%d, limit=%d)", tc.query, page, limit, tc.wantPage, tc.wantLimit)
			}
			if offset != (page-1)*limit {
				t.Fatalf("offset tidak sesuai: %d", offset)
			}
		})
	}
}

func TestIsValidHHMM(t *testing.T) {
	valid := []string{"00:00", "07:30", "12:45", "23:59"}
	invalid := []string{"7:00", "24:00", "12:60", "ab:cd", "07:00:00", ""}

	for _, v := range valid {
		if !IsValidHHMM(v) {
			t.Errorf("IsValidHHMM(%q) seharusnya true", v)
		}
	}
	for _, v := range invalid {
		if IsValidHHMM(v) {
			t.Errorf("IsValidHHMM(%q) seharusnya false", v)
		}
	}
}

func TestSanitizeFilename(t *testing.T) {
	got := SanitizeFilename("../../etc/passwd")
	if got != "passwd" {
		t.Fatalf("SanitizeFilename path traversal = %q, want %q", got, "passwd")
	}

	got2 := SanitizeFilename("tugas <script> 1.pdf")
	if got2 != "tugas_script_1.pdf" {
		t.Fatalf("SanitizeFilename = %q", got2)
	}
}
