import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAbsensiRows, buildNilaiRows } from '../excelExport.js';

test('buildAbsensiRows formats student attendance summary accurately', () => {
  const rows = buildAbsensiRows([
    {
      nisn: '0012345678',
      nama: 'Andi Pratama',
      total_pertemuan: 10,
      hadir: 9,
      izin: 1,
      sakit: 0,
      alfa: 0,
      persentase_hadir: 90,
    },
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0]['No'], 1);
  assert.equal(rows[0]['NISN'], '0012345678');
  assert.equal(rows[0]['Nama Siswa'], 'Andi Pratama');
  assert.equal(rows[0]['% Kehadiran'], '90.0%');
});

test('buildNilaiRows creates summary + subject rows per student', () => {
  const rows = buildNilaiRows([
    {
      siswa: { nama: 'Bunga', nisn: '0012345679' },
      rata_rata: 85.5,
      predikat: 'B',
      nilai: [
        {
          mata_pelajaran: { nama: 'Matematika' },
          nilai_harian: 80,
          nilai_uts: 85,
          nilai_uas: 90,
          nilai_akhir: 84.5,
          predikat: 'B',
        },
      ],
    },
  ]);

  // 1 summary row + 1 mapel row + 1 separator row
  assert.equal(rows.length, 3);
  assert.equal(rows[0]['Nama Siswa'], 'Bunga');
  assert.equal(rows[0]['Akhir'], '85.50');
  assert.equal(rows[1]['Mata Pelajaran'], 'Matematika');
  assert.equal(rows[1]['Akhir'], '84.50');
});
