package controllers

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"sim-sekolah/app/middlewares"
	"sim-sekolah/app/models"
	"sim-sekolah/config"
	"sim-sekolah/utils"
)

// nullableUint membedakan field JSON tidak dikirim vs dikirim null/0 (untuk melepas wali kelas)
type nullableUint struct {
	Set   bool
	Value *uint
}

func (n *nullableUint) UnmarshalJSON(data []byte) error {
	n.Set = true
	trimmed := strings.TrimSpace(string(data))
	if trimmed == "null" || trimmed == `""` {
		n.Value = nil
		return nil
	}
	var v uint
	if err := json.Unmarshal(data, &v); err != nil {
		return err
	}
	if v == 0 {
		n.Value = nil
		return nil
	}
	n.Value = &v
	return nil
}

func GetKelas(c *gin.Context) {
	taID, hasTaID, ok := utils.ParseUintQuery(c, "tahun_ajaran_id")
	if !ok {
		return
	}
	jID, hasJID, ok := utils.ParseUintQuery(c, "jurusan_id")
	if !ok {
		return
	}

	query := config.DB.Model(&models.Kelas{}).
		Preload("Jurusan").
		Preload("WaliKelas").
		Preload("TahunAjaran")

	if hasTaID {
		query = query.Where("tahun_ajaran_id = ?", taID)
	}
	if hasJID {
		query = query.Where("jurusan_id = ?", jID)
	}
	if tingkat := strings.TrimSpace(c.Query("tingkat")); tingkat != "" {
		query = query.Where("tingkat = ?", tingkat)
	}

	var list []models.Kelas
	if err := query.Order("tingkat ASC, nama ASC").Find(&list).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data kelas")
		return
	}
	utils.ResponseOK(c, "Daftar kelas", list)
}

func GetKelasWithJumlahSiswa(c *gin.Context) {
	type KelasResult struct {
		models.Kelas
		JumlahSiswa int64 `json:"jumlah_siswa"`
	}

	var kelasList []models.Kelas
	if err := config.DB.Preload("Jurusan").Preload("WaliKelas").Preload("TahunAjaran").
		Order("tingkat ASC, nama ASC").Find(&kelasList).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil data kelas")
		return
	}

	// Satu query GROUP BY (hilangkan N+1)
	type CountRow struct {
		KelasID uint
		Total   int64
	}
	var countRows []CountRow
	config.DB.Model(&models.Siswa{}).
		Select("kelas_id, COUNT(*) as total").
		Where("kelas_id IS NOT NULL").
		Group("kelas_id").
		Scan(&countRows)

	countMap := make(map[uint]int64, len(countRows))
	for _, r := range countRows {
		countMap[r.KelasID] = r.Total
	}

	results := make([]KelasResult, len(kelasList))
	for i, k := range kelasList {
		results[i] = KelasResult{Kelas: k, JumlahSiswa: countMap[k.ID]}
	}

	utils.ResponseOK(c, "Daftar kelas dengan jumlah siswa", results)
}

func GetKelasByID(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var kelas models.Kelas
	if err := config.DB.
		Preload("Jurusan").Preload("WaliKelas").Preload("TahunAjaran").
		First(&kelas, id).Error; err != nil {
		utils.ResponseNotFound(c, "Kelas tidak ditemukan")
		return
	}
	utils.ResponseOK(c, "Detail kelas", kelas)
}

func GetSiswaByKelas(c *gin.Context) {
	kelasID, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var kelas models.Kelas
	if err := config.DB.Preload("Jurusan").Preload("WaliKelas").First(&kelas, kelasID).Error; err != nil {
		utils.ResponseNotFound(c, "Kelas tidak ditemukan")
		return
	}

	var siswaList []models.Siswa
	if err := config.DB.Preload("User").Where("kelas_id = ?", kelasID).Order("nama ASC").Find(&siswaList).Error; err != nil {
		utils.ResponseInternalError(c, "Gagal mengambil daftar siswa")
		return
	}

	utils.ResponseOK(c, "Daftar siswa dalam kelas "+kelas.Nama, gin.H{
		"kelas": kelas,
		"siswa": siswaList,
		"total": len(siswaList),
	})
}

func CreateKelas(c *gin.Context) {
	var req struct {
		Nama          string `json:"nama" binding:"required,max=20"`
		Tingkat       string `json:"tingkat" binding:"required,oneof=X XI XII"`
		JurusanID     uint   `json:"jurusan_id" binding:"required"`
		TahunAjaranID uint   `json:"tahun_ajaran_id" binding:"required"`
		WaliKelasID   *uint  `json:"wali_kelas_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	nama := strings.TrimSpace(req.Nama)

	var jurusan models.Jurusan
	if err := config.DB.First(&jurusan, req.JurusanID).Error; err != nil {
		utils.ResponseBadRequest(c, "Jurusan tidak ditemukan", nil)
		return
	}
	var ta models.TahunAjaran
	if err := config.DB.First(&ta, req.TahunAjaranID).Error; err != nil {
		utils.ResponseBadRequest(c, "Tahun ajaran tidak ditemukan", nil)
		return
	}

	var existing models.Kelas
	if err := config.DB.Where("nama = ? AND tahun_ajaran_id = ?", nama, req.TahunAjaranID).First(&existing).Error; err == nil {
		utils.ResponseBadRequest(c, "Nama kelas sudah ada untuk tahun ajaran ini", nil)
		return
	}

	kelas := models.Kelas{
		Nama:          nama,
		Tingkat:       req.Tingkat,
		JurusanID:     req.JurusanID,
		TahunAjaranID: req.TahunAjaranID,
		WaliKelasID:   req.WaliKelasID,
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if req.WaliKelasID != nil && *req.WaliKelasID > 0 {
			var guru models.Guru
			if err := tx.First(&guru, *req.WaliKelasID).Error; err != nil {
				return fmt.Errorf("guru wali kelas tidak ditemukan")
			}
			// 1 guru maksimal 1 kelas wali per tahun ajaran
			var existingWali int64
			tx.Model(&models.Kelas{}).
				Where("wali_kelas_id = ? AND tahun_ajaran_id = ?", *req.WaliKelasID, req.TahunAjaranID).
				Count(&existingWali)
			if existingWali > 0 {
				return fmt.Errorf("guru tersebut sudah menjadi wali kelas di kelas lain pada tahun ajaran ini")
			}

			var roleWK models.Role
			if err := tx.Where("nama = ?", models.RoleWaliKelas).First(&roleWK).Error; err != nil {
				return fmt.Errorf("role wali_kelas tidak ditemukan")
			}
			if err := tx.Model(&models.User{}).Where("id = ?", guru.UserID).Update("role_id", roleWK.ID).Error; err != nil {
				return err
			}
		} else {
			kelas.WaliKelasID = nil
		}

		return tx.Create(&kelas).Error
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, kelas.ID)
	config.DB.Preload("Jurusan").Preload("WaliKelas").Preload("TahunAjaran").First(&kelas, kelas.ID)
	utils.ResponseCreated(c, "Kelas berhasil dibuat", kelas)
}

func UpdateKelas(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var kelas models.Kelas
	if err := config.DB.First(&kelas, id).Error; err != nil {
		utils.ResponseNotFound(c, "Kelas tidak ditemukan")
		return
	}

	var req struct {
		Nama          string       `json:"nama" binding:"omitempty,max=20"`
		Tingkat       string       `json:"tingkat" binding:"omitempty,oneof=X XI XII"`
		JurusanID     uint         `json:"jurusan_id"`
		TahunAjaranID uint         `json:"tahun_ajaran_id"`
		WaliKelasID   nullableUint `json:"wali_kelas_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.ResponseBadRequest(c, "Validasi gagal", err.Error())
		return
	}

	targetTA := kelas.TahunAjaranID
	if req.TahunAjaranID != 0 {
		var ta models.TahunAjaran
		if err := config.DB.First(&ta, req.TahunAjaranID).Error; err != nil {
			utils.ResponseBadRequest(c, "Tahun ajaran tidak ditemukan", nil)
			return
		}
		targetTA = req.TahunAjaranID
	}

	targetNama := kelas.Nama
	if req.Nama != "" {
		targetNama = strings.TrimSpace(req.Nama)
	}

	if targetNama != kelas.Nama || targetTA != kelas.TahunAjaranID {
		var existing models.Kelas
		if err := config.DB.Where("nama = ? AND tahun_ajaran_id = ? AND id != ?", targetNama, targetTA, kelas.ID).
			First(&existing).Error; err == nil {
			utils.ResponseBadRequest(c, "Nama kelas sudah ada untuk tahun ajaran ini", nil)
			return
		}
	}

	if req.JurusanID != 0 {
		var j models.Jurusan
		if err := config.DB.First(&j, req.JurusanID).Error; err != nil {
			utils.ResponseBadRequest(c, "Jurusan tidak ditemukan", nil)
			return
		}
		kelas.JurusanID = req.JurusanID
	}

	kelas.Nama = targetNama
	kelas.TahunAjaranID = targetTA
	if req.Tingkat != "" {
		kelas.Tingkat = req.Tingkat
	}

	oldWaliID := kelas.WaliKelasID

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if req.WaliKelasID.Set {
			newWaliID := req.WaliKelasID.Value

			// Validasi guru baru & aturan 1 guru maks 1 kelas per TA
			if newWaliID != nil {
				var guruBaru models.Guru
				if err := tx.First(&guruBaru, *newWaliID).Error; err != nil {
					return fmt.Errorf("guru wali kelas tidak ditemukan")
				}
				var existingWali int64
				tx.Model(&models.Kelas{}).
					Where("wali_kelas_id = ? AND tahun_ajaran_id = ? AND id != ?", *newWaliID, kelas.TahunAjaranID, kelas.ID).
					Count(&existingWali)
				if existingWali > 0 {
					return fmt.Errorf("guru tersebut sudah menjadi wali kelas di kelas lain pada tahun ajaran ini")
				}

				var roleWK models.Role
				if err := tx.Where("nama = ?", models.RoleWaliKelas).First(&roleWK).Error; err != nil {
					return fmt.Errorf("role wali_kelas tidak ditemukan")
				}
				if err := tx.Model(&models.User{}).Where("id = ?", guruBaru.UserID).Update("role_id", roleWK.ID).Error; err != nil {
					return err
				}
			}

			kelas.WaliKelasID = newWaliID
		}

		if err := tx.Save(&kelas).Error; err != nil {
			return err
		}

		// Kembalikan role wali lama ke guru HANYA jika tidak lagi menjadi wali di kelas mana pun
		if req.WaliKelasID.Set && oldWaliID != nil && (req.WaliKelasID.Value == nil || *oldWaliID != *req.WaliKelasID.Value) {
			var guruLama models.Guru
			if err := tx.First(&guruLama, *oldWaliID).Error; err == nil {
				var otherKelas int64
				tx.Model(&models.Kelas{}).
					Where("wali_kelas_id = ? AND id != ?", *oldWaliID, kelas.ID).
					Count(&otherKelas)
				if otherKelas == 0 {
					var roleGuru models.Role
					if err := tx.Where("nama = ?", models.RoleGuru).First(&roleGuru).Error; err == nil {
						if err := tx.Model(&models.User{}).Where("id = ?", guruLama.UserID).Update("role_id", roleGuru.ID).Error; err != nil {
							return err
						}
					}
				}
			}
		}

		return nil
	})

	if err != nil {
		utils.ResponseBadRequest(c, err.Error(), nil)
		return
	}

	middlewares.SetAuditEntityID(c, kelas.ID)
	config.DB.Preload("Jurusan").Preload("WaliKelas").Preload("TahunAjaran").First(&kelas, kelas.ID)
	utils.ResponseOK(c, "Kelas berhasil diupdate", kelas)
}

func DeleteKelas(c *gin.Context) {
	id, ok := utils.ParseUintParam(c, "id")
	if !ok {
		return
	}

	var kelas models.Kelas
	if err := config.DB.First(&kelas, id).Error; err != nil {
		utils.ResponseNotFound(c, "Kelas tidak ditemukan")
		return
	}

	var siswaCount int64
	config.DB.Model(&models.Siswa{}).Where("kelas_id = ?", kelas.ID).Count(&siswaCount)
	if siswaCount > 0 {
		utils.ResponseBadRequest(c, "Kelas masih memiliki "+strconv.FormatInt(siswaCount, 10)+" siswa", nil)
		return
	}

	var jadwalCount int64
	config.DB.Model(&models.Jadwal{}).Where("kelas_id = ?", kelas.ID).Count(&jadwalCount)
	if jadwalCount > 0 {
		utils.ResponseBadRequest(c, "Kelas masih memiliki "+strconv.FormatInt(jadwalCount, 10)+" jadwal pelajaran", nil)
		return
	}

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&kelas).Error; err != nil {
			return err
		}
		if kelas.WaliKelasID != nil {
			var guru models.Guru
			if err := tx.First(&guru, *kelas.WaliKelasID).Error; err == nil {
				var otherKelas int64
				tx.Model(&models.Kelas{}).
					Where("wali_kelas_id = ? AND id != ?", *kelas.WaliKelasID, kelas.ID).
					Count(&otherKelas)
				if otherKelas == 0 {
					var roleGuru models.Role
					if err := tx.Where("nama = ?", models.RoleGuru).First(&roleGuru).Error; err == nil {
						if err := tx.Model(&models.User{}).Where("id = ?", guru.UserID).Update("role_id", roleGuru.ID).Error; err != nil {
							return err
						}
					}
				}
			}
		}
		return nil
	})
	if err != nil {
		utils.ResponseInternalError(c, "Gagal menghapus kelas")
		return
	}

	middlewares.SetAuditEntityID(c, kelas.ID)
	utils.ResponseOK(c, "Kelas berhasil dihapus", nil)
}
