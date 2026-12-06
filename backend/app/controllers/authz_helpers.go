package controllers

import (
	"log"
	"strings"

	"github.com/gin-gonic/gin"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

func strPtrOrNil(s string) *string {
	trimmed := strings.TrimSpace(s)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}

func getGuruByUserID(userID uint) (*models.Guru, error) {
	var guru models.Guru
	if err := config.DB.Where("user_id = ?", userID).First(&guru).Error; err != nil {
		return nil, err
	}
	return &guru, nil
}

func getSiswaByUserID(userID uint) (*models.Siswa, error) {
	var siswa models.Siswa
	if err := config.DB.Preload("Kelas.Jurusan").Where("user_id = ?", userID).First(&siswa).Error; err != nil {
		return nil, err
	}
	return &siswa, nil
}

func getOrangTuaByUserID(userID uint) (*models.OrangTua, error) {
	var ot models.OrangTua
	if err := config.DB.Where("user_id = ?", userID).First(&ot).Error; err != nil {
		return nil, err
	}
	return &ot, nil
}

func isOrangTuaOfSiswa(userID, siswaID uint) bool {
	ot, err := getOrangTuaByUserID(userID)
	if err != nil {
		return false
	}
	var count int64
	config.DB.Model(&models.OrangTuaSiswa{}).
		Where("orang_tua_id = ? AND siswa_id = ?", ot.ID, siswaID).
		Count(&count)
	return count > 0
}

// canAccessSiswaData memverifikasi apakah user berhak membaca data akademik siswa tertentu (mencegah IDOR).
func canAccessSiswaData(claims *utils.JWTClaims, siswaID uint) bool {
	if claims == nil {
		return false
	}
	switch claims.Role {
	case models.RoleAdmin, models.RoleKepalaSekolah, models.RoleGuru, models.RoleWaliKelas:
		return true
	case models.RoleSiswa:
		siswa, err := getSiswaByUserID(claims.UserID)
		return err == nil && siswa.ID == siswaID
	case models.RoleOrangTua:
		return isOrangTuaOfSiswa(claims.UserID, siswaID)
	default:
		return false
	}
}

// resolveOrangTuaTargetSiswa memilih anak berdasarkan query ?siswa_id= (dengan validasi relasi)
// atau fallback ke anak pertama jika ?siswa_id= tidak dikirim.
func resolveOrangTuaTargetSiswa(c *gin.Context, userID uint) (*models.Siswa, bool) {
	ot, err := getOrangTuaByUserID(userID)
	if err != nil {
		utils.ResponseNotFound(c, "Data orang tua tidak ditemukan")
		return nil, false
	}

	reqSiswaID, hasSiswaID, ok := utils.ParseUintQuery(c, "siswa_id")
	if !ok {
		return nil, false
	}

	var link models.OrangTuaSiswa
	q := config.DB.Preload("Siswa.Kelas.Jurusan").Where("orang_tua_id = ?", ot.ID)
	if hasSiswaID {
		if err := q.Where("siswa_id = ?", reqSiswaID).First(&link).Error; err != nil {
			utils.ResponseForbidden(c, "Anda tidak memiliki akses ke data siswa tersebut")
			return nil, false
		}
	} else {
		if err := q.Order("id ASC").First(&link).Error; err != nil {
			utils.ResponseBadRequest(c, "Belum ada data anak terdaftar", nil)
			return nil, false
		}
	}

	return &link.Siswa, true
}

// isWaliKelasOfSiswa memverifikasi apakah user adalah wali kelas dari kelas siswa tersebut.
func isWaliKelasOfSiswa(userID uint, siswa *models.Siswa) bool {
	if siswa == nil || siswa.KelasID == nil {
		return false
	}
	guru, err := getGuruByUserID(userID)
	if err != nil {
		return false
	}
	var count int64
	config.DB.Model(&models.Kelas{}).
		Where("id = ? AND wali_kelas_id = ?", *siswa.KelasID, guru.ID).
		Count(&count)
	return count > 0
}

// guruTeachesJadwal memverifikasi apakah guru/wali_kelas merupakan pengajar jadwal terkait.
func guruTeachesJadwal(userID, jadwalID uint) bool {
	guru, err := getGuruByUserID(userID)
	if err != nil {
		return false
	}
	var count int64
	config.DB.Model(&models.Jadwal{}).
		Where("id = ? AND guru_id = ?", jadwalID, guru.ID).
		Count(&count)
	return count > 0
}

// guruTeachesPertemuan memverifikasi apakah guru/wali_kelas mengajar jadwal dari pertemuan terkait.
func guruTeachesPertemuan(userID, pertemuanID uint) bool {
	var p models.Pertemuan
	if err := config.DB.First(&p, pertemuanID).Error; err != nil {
		return false
	}
	return guruTeachesJadwal(userID, p.JadwalID)
}

// siswaInPertemuanClass memverifikasi apakah siswa berada di kelas yang sesuai dengan pertemuan.
func siswaInPertemuanClass(userID, pertemuanID uint) bool {
	siswa, err := getSiswaByUserID(userID)
	if err != nil || siswa.KelasID == nil {
		return false
	}
	var count int64
	config.DB.Model(&models.Pertemuan{}).
		Joins("JOIN jadwals ON jadwals.id = pertemuans.jadwal_id").
		Where("pertemuans.id = ? AND jadwals.kelas_id = ?", pertemuanID, *siswa.KelasID).
		Count(&count)
	return count > 0
}

// notifySiswaAndOrangTua mengirim notifikasi otomatis ke akun siswa dan seluruh orang tua tertaut.
func notifySiswaAndOrangTua(siswaID uint, notifType models.NotificationType, icon, title, message, linkSiswa, linkOrtu string) {
	if config.DB == nil || siswaID == 0 {
		return
	}
	go func() {
		var siswa models.Siswa
		if err := config.DB.First(&siswa, siswaID).Error; err != nil {
			return
		}
		if siswa.UserID > 0 {
			SendNotification(siswa.UserID, notifType, icon, title, message, linkSiswa)
		}

		var links []models.OrangTuaSiswa
		if err := config.DB.Preload("OrangTua").Where("siswa_id = ?", siswaID).Find(&links).Error; err != nil {
			log.Printf("⚠️  Gagal mengambil relasi orang tua untuk notifikasi siswa %d: %v", siswaID, err)
			return
		}
		for _, l := range links {
			if l.OrangTua.UserID > 0 {
				SendNotification(l.OrangTua.UserID, notifType, icon, title, message, linkOrtu)
			}
		}
	}()
}

// notifyKelasStudents mengirim notifikasi otomatis ke semua siswa pada satu kelas (mis. tugas/quiz baru).
func notifyKelasStudents(kelasID uint, notifType models.NotificationType, icon, title, message, linkSiswa string) {
	if config.DB == nil || kelasID == 0 {
		return
	}
	go func() {
		var siswaList []models.Siswa
		if err := config.DB.Where("kelas_id = ?", kelasID).Find(&siswaList).Error; err != nil {
			return
		}
		for _, s := range siswaList {
			if s.UserID > 0 {
				SendNotification(s.UserID, notifType, icon, title, message, linkSiswa)
			}
		}
	}()
}
