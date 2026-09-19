import { useState, useEffect } from 'react';
import { kelasService } from '../../services/kelasService';
import { semesterService } from '../../services/semesterService';
import { absensiService } from '../../services/absensiService';
import { nilaiService } from '../../services/nilaiService';
import { exportAbsensiToExcel, exportNilaiToExcel } from '../../utils/excelExport';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import Alert from '../../components/Common/Alert';
import PageHeader from '../../components/Common/PageHeader';

const TYPES = [
  { value: 'absensi', label: 'Laporan Absensi', desc: 'Rekap kehadiran siswa per kelas', icon: '✅' },
  { value: 'nilai', label: 'Laporan Nilai', desc: 'Nilai & predikat siswa per kelas', icon: '📝' },
];

export default function LaporanList() {
  const [kelasList, setKelasList] = useState([]);
  const [semesterList, setSemesterList] = useState([]);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [laporanType, setLaporanType] = useState('absensi');

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [success, setSuccess] = useState('');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => { init(); }, []);

  async function init() {
    setLoading(true);
    try {
      const [semRes, semAktifRes, kelasRes] = await Promise.all([
        semesterService.getAll(),
        semesterService.getAktif().catch(() => ({ data: null })),
        kelasService.getAll(),
      ]);

      const rawSem = semRes.data;
      setSemesterList(Array.isArray(rawSem) ? rawSem : (rawSem?.data || []));

      const aktif = semAktifRes.data;
      if (aktif) setSelectedSemester(String(aktif.id));

      const rawKelas = kelasRes.data;
      setKelasList(Array.isArray(rawKelas) ? rawKelas : (rawKelas?.data || []));
    } catch (e) {
      console.error('Error:', e);
      setErrMsg('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate() {
    if (!selectedKelas || !selectedSemester) {
      setErrMsg('Pilih kelas dan semester terlebih dahulu');
      return;
    }

    setGenerating(true);
    setErrMsg('');
    setSuccess('');

    try {
      const kelasObj = kelasList.find(k => k.id === Number(selectedKelas));
      const semesterObj = semesterList.find(s => s.id === Number(selectedSemester));

      if (laporanType === 'absensi') {
        const res = await absensiService.getRekapKelas(selectedKelas, {
          semester_id: selectedSemester,
        });
        const rekap = Array.isArray(res.data) ? res.data : (res.data?.data || []);

        exportAbsensiToExcel({
          kelas: kelasObj,
          semester: semesterObj,
          rekapAbsensi: rekap,
        });

        setSuccess('Laporan Absensi berhasil di-export!');
      } else {
        const siswaRes = await kelasService.getSiswaByKelas(selectedKelas);
        const rawSiswa = siswaRes.data;
        const siswa = Array.isArray(rawSiswa) ? rawSiswa : (rawSiswa?.siswa || []);

        const nilaiPromises = siswa.map(s =>
          nilaiService.getNilaiSiswa(s.id, { semester_id: selectedSemester })
            .then(res => ({
              siswa: s,
              nilai: res.data?.nilai || [],
              rata_rata: res.data?.rata_rata || 0,
              predikat: res.data?.predikat_umum || '-',
            }))
            .catch(() => ({
              siswa: s,
              nilai: [],
              rata_rata: 0,
              predikat: '-',
            }))
        );
        const nilaiData = await Promise.all(nilaiPromises);

        exportNilaiToExcel({
          kelas: kelasObj,
          semester: semesterObj,
          nilaiData: nilaiData,
        });

        setSuccess('Laporan Nilai berhasil di-export!');
      }

      setTimeout(() => setSuccess(''), 4000);
    } catch (e) {
      console.error('Error:', e);
      const msg = e.response?.data?.message || e.message || 'Gagal generate laporan';
      setErrMsg(msg);
    } finally {
      setGenerating(false);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-96"><LoadingSpinner size="lg" /></div>
  );

  const currentType = TYPES.find(t => t.value === laporanType);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        icon="📈"
        iconBg="from-emerald-500 to-teal-600 shadow-emerald-600/20"
        title="Laporan Akademik"
        subtitle="Export laporan absensi dan nilai ke format Excel (.xlsx)"
      />

      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
      {errMsg && <Alert type="error" message={errMsg} onClose={() => setErrMsg('')} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Type Selector */}
        <div className="space-y-4">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            📄 Jenis Laporan
          </h3>
          {TYPES.map(t => (
            <button
              key={t.value}
              onClick={() => { setLaporanType(t.value); setErrMsg(''); setSuccess(''); }}
              className={`w-full p-5 rounded-2xl border-2 text-left transition-all duration-200 ${
                laporanType === t.value
                  ? 'border-emerald-500 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 shadow-lg shadow-emerald-500/10 hover:border-emerald-400'
                  : 'border-slate-200 dark:border-slate-800 bg-surface dark:bg-slate-900 hover:border-emerald-300 dark:hover:border-emerald-700 hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-2xl ${
                  laporanType === t.value
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-emerald-500'
                }`}>
                  {t.icon}
                </div>
                <div className="flex-1">
                  <p className="font-extrabold text-slate-900 dark:text-white">{t.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.desc}</p>
                </div>
              </div>
            </button>
          ))}

          <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 text-sm text-blue-800 dark:text-blue-300">
            <strong>💡 Info:</strong> Laporan yang dipilih akan di-export ke format Excel.
            Klik <strong>Export</strong> untuk mengunduh file.
          </div>
        </div>

        {/* Input Card */}
        <div className="lg:col-span-2 card p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 rounded-3xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl">
              ⚙️
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 dark:text-white">{currentType?.label}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Lengkapi parameter di bawah untuk membuat laporan</p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Kelas *</label>
                <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className="input-field">
                  <option value="">-- Pilih Kelas --</option>
                  {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Semester *</label>
                <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)} className="input-field">
                  <option value="">-- Pilih Semester --</option>
                  {semesterList.map(s => <option key={s.id} value={s.id}>{s.nama} - {s.tahun_ajaran?.nama}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kelas Dipilih</p>
                <p className="text-sm font-black text-slate-700 dark:text-slate-200 mt-1">{kelasList.find(k => k.id === Number(selectedKelas))?.nama || '-'}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Semester</p>
                <p className="text-sm font-black text-slate-700 dark:text-slate-200 mt-1">{semesterList.find(s => s.id === Number(selectedSemester))?.nama || '-'}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tahun Ajaran</p>
                <p className="text-sm font-black text-slate-700 dark:text-slate-200 mt-1">{semesterList.find(s => s.id === Number(selectedSemester))?.tahun_ajaran?.nama || '-'}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">Format Export</p>
                <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-1">MS Excel</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
              <button
                onClick={() => { setSelectedKelas(''); setSuccess(''); setErrMsg(''); }}
                className="btn-secondary"
              >
                🔄 Reset
              </button>
              <button
                onClick={handleGenerate}
                disabled={generating || !selectedKelas || !selectedSemester}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
              >
                {generating ? '⏳ Generating...' : `📊 Export ${currentType?.label.split(' ')[1] || 'Laporan'} ke Excel`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}