package services

import "testing"

func TestCheckTimeOverlap(t *testing.T) {
	cases := []struct {
		name               string
		s1, e1, s2, e2     string
		wantOverlap        bool
	}{
		{"sebelum tanpa sentuh", "07:00", "08:00", "08:30", "09:30", false},
		{"bersentuhan persis (tidak bentrok)", "07:00", "08:30", "08:30", "10:00", false},
		{"overlap sebagian akhir", "07:00", "08:30", "08:00", "09:30", true},
		{"overlap sebagian awal", "08:00", "09:30", "07:00", "08:30", true},
		{"di dalam slot lain", "07:30", "08:00", "07:00", "09:00", true},
		{"identik persis", "07:00", "08:30", "07:00", "08:30", true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := CheckTimeOverlap(tc.s1, tc.e1, tc.s2, tc.e2)
			if got != tc.wantOverlap {
				t.Fatalf("CheckTimeOverlap(%s-%s, %s-%s) = %v, want %v", tc.s1, tc.e1, tc.s2, tc.e2, got, tc.wantOverlap)
			}
		})
	}
}

func TestNamaHari(t *testing.T) {
	if NamaHari(1) != "Senin" {
		t.Fatalf("hari 1 harus Senin, dapat %s", NamaHari(1))
	}
	if NamaHari(6) != "Sabtu" {
		t.Fatalf("hari 6 harus Sabtu, dapat %s", NamaHari(6))
	}
	if NamaHari(99) != "Tidak diketahui" {
		t.Fatalf("hari 99 harus Tidak diketahui, dapat %s", NamaHari(99))
	}
}
