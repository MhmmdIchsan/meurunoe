import * as XLSX from 'xlsx';

export function buildAbsensiRows(rekapAbsensi = []) {
  return rekapAbsensi.map((r, i) => ({
    'No': i + 1,
    'NISN': r.nisn || '-',
    'Nama Siswa': r.nama || '-',
    'Total Pertemuan': r.total_pertemuan || 0,
    'Hadir': r.hadir || 0,
    'Izin': r.izin || 0,
    'Sakit': r.sakit || 0,
    'Alfa': r.alfa || 0,
    '% Kehadiran': `${Number(r.persentase_hadir || 0).toFixed(1)}%`,
  }));
}

export function buildNilaiRows(nilaiData = []) {
  const rows = [];
  nilaiData.forEach(({ siswa, nilai = [], rata_rata = 0, predikat = '-' }) => {
    rows.push({
      'Nama Siswa': siswa?.nama || '-',
      'NISN': siswa?.nisn || '-',
      'Mata Pelajaran': 'RINGKASAN',
      'Harian': '',
      'UTS': '',
      'UAS': '',
      'Akhir': Number(rata_rata || 0).toFixed(2),
      'Predikat': predikat || '-',
    });

    nilai.forEach(n => {
      rows.push({
        'Nama Siswa': '',
        'NISN': '',
        'Mata Pelajaran': n.mata_pelajaran?.nama || '-',
        'Harian': Number(n.nilai_harian || 0).toFixed(1),
        'UTS': Number(n.nilai_uts || 0).toFixed(1),
        'UAS': Number(n.nilai_uas || 0).toFixed(1),
        'Akhir': Number(n.nilai_akhir || 0).toFixed(2),
        'Predikat': n.predikat || '-',
      });
    });

    rows.push({});
  });
  return rows;
}

/**
 * Export Rekap Absensi ke Excel (header judul di A1:A2, tabel mulai A4 agar tidak menimpa baris 1–2)
 */
export function exportAbsensiToExcel(options) {
  const { kelas, semester, rekapAbsensi } = options;
  const data = buildAbsensiRows(rekapAbsensi);

  const ws = XLSX.utils.aoa_to_sheet([
    [`Rekap Absensi Kelas ${kelas?.nama || '-'}`],
    [`Semester ${semester?.nama || '-'} • ${semester?.tahun_ajaran?.nama || '-'}`],
    [],
  ]);

  XLSX.utils.sheet_add_json(ws, data, { origin: 'A4' });

  ws['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 25 },
    { wch: 15 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 13 },
  ];

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Absensi');

  const filename = `Absensi_${kelas?.nama || 'Kelas'}_${semester?.nama || 'Semester'}.xlsx`;
  XLSX.writeFile(wb, filename);
}

/**
 * Export Nilai ke Excel
 */
export function exportNilaiToExcel(options) {
  const { kelas, semester, nilaiData } = options;
  const rows = buildNilaiRows(nilaiData);

  const ws = XLSX.utils.aoa_to_sheet([
    [`Daftar Nilai Kelas ${kelas?.nama || '-'}`],
    [`Semester ${semester?.nama || '-'} • ${semester?.tahun_ajaran?.nama || '-'}`],
    [],
  ]);

  XLSX.utils.sheet_add_json(ws, rows, { origin: 'A4' });

  ws['!cols'] = [
    { wch: 25 },
    { wch: 15 },
    { wch: 28 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
  ];

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Nilai');

  const filename = `Nilai_${kelas?.nama || 'Kelas'}_${semester?.nama || 'Semester'}.xlsx`;
  XLSX.writeFile(wb, filename);
}
