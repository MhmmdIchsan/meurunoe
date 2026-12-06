package controllers

import "testing"

func TestHitungNilaiAkhir(t *testing.T) {
	cases := []struct {
		name               string
		harian, uts, uas   float64
		want               float64
	}{
		{"sempurna 100", 100, 100, 100, 100},
		{"nol semua", 0, 0, 0, 0},
		{"kombinasi standar", 80, 90, 85, 84.5},
		{"batas presisi 90", 90, 90, 90, 90},
		{"desimal dibulatkan 2 angka", 83.33, 77.77, 88.88, 83.33},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := HitungNilaiAkhir(tc.harian, tc.uts, tc.uas)
			if got != tc.want {
				t.Fatalf("HitungNilaiAkhir(%.2f, %.2f, %.2f) = %.2f, want %.2f", tc.harian, tc.uts, tc.uas, got, tc.want)
			}
		})
	}
}

func TestTentukanPredikat(t *testing.T) {
	cases := []struct {
		nilai float64
		want  string
	}{
		{100, "A"},
		{90, "A"},
		{89.99, "B"},
		{80, "B"},
		{79.99, "C"},
		{70, "C"},
		{69.99, "D"},
		{60, "D"},
		{59.99, "E"},
		{0, "E"},
	}

	for _, tc := range cases {
		if got := TentukanPredikat(tc.nilai); got != tc.want {
			t.Fatalf("TentukanPredikat(%.2f) = %s, want %s", tc.nilai, got, tc.want)
		}
	}
}
